"use strict";
/* Побег обезьянки 3D — игра от первого лица на Three.js (r128, локальный файл).
   Ты — обезьянка: видны её лапы, собираешь бананы в джунглях-лабиринте,
   монстры-гориллы гоняются за тобой, надо добежать до золотого кольца храма. */

(function () {
  var el = {};
  ["hud", "hp-fill", "hp-text", "energy-fill", "energy-text", "objective",
   "day-label", "banana-label", "score-count", "minimap", "sound-btn", "pause-btn",
   "danger-vignette", "damage-flash", "crosshair", "toast",
   "joystick", "joystick-stick", "touch-buttons", "btn-sprint", "btn-jump", "look-hint",
   "three-error", "menu-screen", "start-btn", "menu-best",
   "pause-screen", "resume-btn", "pause-menu-btn",
   "level-screen", "level-title", "level-stats", "next-day-btn",
   "gameover-screen", "death-text", "stat-days", "stat-bananas", "stat-score",
   "stat-best", "new-record", "again-btn", "menu-btn", "scene-container"].forEach(function (id) {
    el[id] = document.getElementById(id);
  });

  if (typeof THREE === "undefined") {
    el["three-error"].classList.remove("hidden");
    el["menu-screen"].classList.add("hidden");
    return;
  }

  // ---------------- Утилиты ----------------
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist2d(x1, z1, x2, z2) { var dx = x2 - x1, dz = z2 - z1; return Math.sqrt(dx * dx + dz * dz); }
  function angleLerp(a, b, t) {
    var d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }
  function fmtHearts(hp, maxHp) {
    var s = "";
    for (var i = 0; i < maxHp; i++) s += i < hp ? "♥" : "♡";
    return s;
  }

  // ---------------- Звук ----------------
  var audioCtx = null, muted = false, noiseBuf = null;
  function initAudio() {
    if (audioCtx) { if (audioCtx.state === "suspended") audioCtx.resume(); return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      var len = Math.floor(audioCtx.sampleRate * 0.4);
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { audioCtx = null; }
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!audioCtx || muted) return;
    var t = audioCtx.currentTime + (delay || 0);
    var osc = audioCtx.createOscillator();
    var g = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + dur + 0.03);
  }
  function noiseS(dur, vol, delay, freq) {
    if (!audioCtx || muted || !noiseBuf) return;
    var t = audioCtx.currentTime + (delay || 0);
    var src = audioCtx.createBufferSource(); src.buffer = noiseBuf;
    var f = audioCtx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq || 800;
    var g = audioCtx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(audioCtx.destination);
    src.start(t); src.stop(t + dur + 0.03);
  }
  var sfx = {
    click: function () { tone(700, 0.06, "square", 0.07); },
    pickup: function () { tone(660, 0.09, "square", 0.09); tone(990, 0.15, "square", 0.09, 0.07); },
    golden: function () { [880, 1174, 1568].forEach(function (f, i) { tone(f, 0.11, "square", 0.1, i * 0.08); }); },
    jump: function () { tone(300, 0.16, "sine", 0.12, 0, 560); },
    step: function (loud) { noiseS(0.07, loud ? 0.11 : 0.06, 0, 420); },
    heartbeat: function () { tone(52, 0.12, "sine", 0.4); tone(48, 0.1, "sine", 0.3, 0.16); },
    roar: function () {
      tone(85, 0.55, "sawtooth", 0.24, 0, 42); tone(120, 0.4, "square", 0.12, 0.05, 60);
      noiseS(0.5, 0.2, 0, 260);
    },
    sting: function () { tone(920, 0.32, "sawtooth", 0.1, 0, 280); },
    hurt: function () { tone(150, 0.22, "sawtooth", 0.2, 0, 65); noiseS(0.16, 0.16, 0, 380); },
    win: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.24, "triangle", 0.15, i * 0.11); }); },
    gameover: function () { [392, 330, 262, 185].forEach(function (f, i) { tone(f, 0.36, "triangle", 0.16, i * 0.2); }); }
  };

  // ---------------- Константы ----------------
  var WORLD_HALF = 34;           // игровая зона ±34 м
  var EYE = 1.62;
  var EXIT_POS = { x: -27, z: -27 };

  // ---------------- Состояние ----------------
  var state = "menu"; // menu | playing | paused | levelcomplete | gameover
  var day = 1, score = 0, totalBananas = 0, elapsed = 0;
  var bestScore = 0;
  try { bestScore = parseInt(localStorage.getItem("monkey3dBest") || "0", 10) || 0; } catch (e) { bestScore = 0; }

  var player = {
    x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0,
    yaw: 0, pitch: 0, vy: 0, jumpY: 0, grounded: true,
    hearts: 3, maxHearts: 3, stamina: 100, exhausted: false, staminaDelay: 0,
    invulnT: 0, bobPhase: 0, lastStep: 0, moving: false, sprinting: false
  };

  var circleColliders = []; // {x,z,r}
  var wallColliders = [];   // {minX,maxX,minZ,maxZ}
  var trees = [];           // {x,z}
  var bananas = [];         // {group,x,z,golden,collected,ring,baseY}
  var monsters = [];        // {group,x,z,yaw,speed,state,...}
  var bursts = [];          // вспышки при сборе банана
  var exitObj = null;
  var exitActive = false;
  var levelBananaTotal = 0, levelBananaGot = 0;
  var shake = 0, damageFlash = 0, dangerLevel = 0;
  var heartbeatT = 0, lastChaseToast = -10;
  var clouds = [];

  // ---------------- Three.js: сцена ----------------
  var renderer, scene, camera, armsGroup, armL, armR, dynamicGroup, fireflies;
  var minimapBase = null;

  function makeCanvasTexture(size, drawFn, repeat) {
    var c = document.createElement("canvas");
    c.width = size; c.height = size;
    var g = c.getContext("2d");
    drawFn(g, size);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeat) tex.repeat.set(repeat, repeat);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function grassTexture() {
    return makeCanvasTexture(256, function (g, s) {
      g.fillStyle = "#4c7f36"; g.fillRect(0, 0, s, s);
      for (var i = 0; i < 260; i++) {
        g.fillStyle = ["#426e2f", "#578c3f", "#5d9a45", "#3a6629"][randInt(0, 3)];
        g.beginPath();
        g.ellipse(rand(0, s), rand(0, s), rand(6, 26), rand(4, 14), rand(0, 3), 0, Math.PI * 2);
        g.fill();
      }
      g.lineWidth = 1.6; g.lineCap = "round";
      for (var j = 0; j < 420; j++) {
        var x = rand(0, s), y = rand(0, s);
        g.strokeStyle = ["#6db355", "#7fc267", "#54863c"][randInt(0, 2)];
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3), y - rand(3, 8)); g.stroke();
      }
    }, 14);
  }

  function stoneTexture() {
    return makeCanvasTexture(256, function (g, s) {
      g.fillStyle = "#8d8d84"; g.fillRect(0, 0, s, s);
      var rowH = 42, brickW = 84;
      for (var y = 0, row = 0; y < s; y += rowH, row++) {
        for (var x = -brickW; x < s + brickW; x += brickW) {
          var ox = x + (row % 2 ? brickW / 2 : 0);
          g.fillStyle = ["#9a9a91", "#84847b", "#a3a398", "#7c7c72"][randInt(0, 3)];
          g.fillRect(ox + 3, y + 3, brickW - 6, rowH - 6);
        }
      }
      g.strokeStyle = "rgba(40,40,36,0.55)"; g.lineWidth = 3;
      for (var y2 = 0; y2 <= s; y2 += rowH) { g.beginPath(); g.moveTo(0, y2); g.lineTo(s, y2); g.stroke(); }
      for (var i = 0; i < 500; i++) {
        g.fillStyle = "rgba(60,60,52," + rand(0.08, 0.3) + ")";
        g.fillRect(rand(0, s), rand(0, s), rand(1, 4), rand(1, 4));
      }
    }, 1);
  }

  function barkTexture() {
    return makeCanvasTexture(128, function (g, s) {
      g.fillStyle = "#6d4c2f"; g.fillRect(0, 0, s, s);
      for (var i = 0; i < 60; i++) {
        g.strokeStyle = ["#5d3d22", "#7d5a38", "#4c3018"][randInt(0, 2)];
        g.lineWidth = rand(2, 6);
        var x = rand(0, s);
        g.beginPath(); g.moveTo(x, 0);
        g.bezierCurveTo(x + rand(-6, 6), s * 0.33, x + rand(-6, 6), s * 0.66, x + rand(-4, 4), s);
        g.stroke();
      }
    }, 2);
  }

  var MAT = {};
  function initThree() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    el["scene-container"].appendChild(renderer.domElement);
    renderer.domElement.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      el["three-error"].classList.remove("hidden");
    });

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8ec9e8);
    scene.fog = new THREE.Fog(0x8ec9e8, 10, 52);

    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 160);
    camera.rotation.order = "YXZ";
    camera.position.set(0, EYE, 0);
    scene.add(camera);

    var hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3a6b35, 0.95);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff1c4, 0.85);
    sun.position.set(24, 42, 14);
    scene.add(sun);

    MAT.grass = new THREE.MeshLambertMaterial({ map: grassTexture() });
    MAT.stone = new THREE.MeshLambertMaterial({ map: stoneTexture() });
    MAT.bark = new THREE.MeshLambertMaterial({ map: barkTexture() });
    MAT.leafA = new THREE.MeshLambertMaterial({ color: 0x3f8f3a });
    MAT.leafB = new THREE.MeshLambertMaterial({ color: 0x57a34a });
    MAT.leafC = new THREE.MeshLambertMaterial({ color: 0x2e7031 });
    MAT.rock = new THREE.MeshLambertMaterial({ color: 0x8a8d85 });
    MAT.fur = new THREE.MeshLambertMaterial({ color: 0x8b5a2b });
    MAT.skin = new THREE.MeshLambertMaterial({ color: 0xe8b07d });
    MAT.banana = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x554400 });
    MAT.bananaGold = new THREE.MeshLambertMaterial({ color: 0xffc93f, emissive: 0xaa7300 });
    MAT.stem = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
    MAT.eyeRed = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    MAT.tooth = new THREE.MeshLambertMaterial({ color: 0xf5efdd });
    MAT.mouth = new THREE.MeshBasicMaterial({ color: 0x14090a });
    MAT.belly = new THREE.MeshLambertMaterial({ color: 0xc9a06b });
    MAT.shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });

    buildWorld();
    buildArms();
    buildFireflies();
    setupLevel(1);

    window.addEventListener("resize", onResize);
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function addBlobShadow(parent, x, z, r) {
    var m = new THREE.Mesh(new THREE.CircleGeometry(r, 18), MAT.shadow);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    parent.add(m);
    return m;
  }

  function buildWorld() {
    var world = new THREE.Group();
    scene.add(world);

    // земля
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), MAT.grass);
    ground.rotation.x = -Math.PI / 2;
    world.add(ground);

    // облака
    var cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x666666 });
    for (var ci = 0; ci < 7; ci++) {
      var cloud = new THREE.Group();
      for (var cj = 0; cj < 4; cj++) {
        var puff = new THREE.Mesh(new THREE.SphereGeometry(rand(2.2, 4.2), 10, 8), cloudMat);
        puff.position.set(cj * rand(2.4, 3.6) - 5, rand(-0.5, 0.5), rand(-1.5, 1.5));
        puff.scale.y = 0.45;
        cloud.add(puff);
      }
      cloud.position.set(rand(-45, 45), rand(24, 34), rand(-45, 45));
      world.add(cloud);
      clouds.push(cloud);
    }

    function clearOfCenterAndExit(x, z) {
      return dist2d(x, z, 0, 0) > 5.5 && dist2d(x, z, EXIT_POS.x, EXIT_POS.z) > 6;
    }

    // деревья
    var leafMats = [MAT.leafA, MAT.leafB, MAT.leafC];
    var placed = 0, guard = 0;
    while (placed < 46 && guard < 600) {
      guard++;
      var tx = rand(-33, 33), tz = rand(-33, 33);
      if (!clearOfCenterAndExit(tx, tz)) continue;
      var ok = true;
      for (var i = 0; i < trees.length; i++) {
        if (dist2d(tx, tz, trees[i].x, trees[i].z) < 3.4) { ok = false; break; }
      }
      if (!ok) continue;
      trees.push({ x: tx, z: tz });
      var tree = new THREE.Group();
      var h = rand(3.6, 5.2);
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, h, 8), MAT.bark);
      trunk.position.y = h / 2;
      tree.add(trunk);
      var blobs = randInt(3, 5);
      for (var b = 0; b < blobs; b++) {
        var leaf = new THREE.Mesh(new THREE.SphereGeometry(rand(1.4, 2.4), 10, 8), leafMats[randInt(0, 2)]);
        leaf.position.set(rand(-1.3, 1.3), h + rand(0.2, 1.6), rand(-1.3, 1.3));
        leaf.scale.y = 0.82;
        tree.add(leaf);
      }
      tree.position.set(tx, 0, tz);
      tree.rotation.y = rand(0, Math.PI * 2);
      world.add(tree);
      addBlobShadow(world, tx + 0.7, tz + 0.5, 2.1);
      circleColliders.push({ x: tx, z: tz, r: 0.62 });
      placed++;
    }

    // камни
    var rockPlaced = 0; guard = 0;
    while (rockPlaced < 14 && guard < 300) {
      guard++;
      var rx = rand(-32, 32), rz = rand(-32, 32);
      if (!clearOfCenterAndExit(rx, rz)) continue;
      var s = rand(0.7, 1.6);
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MAT.rock);
      rock.position.set(rx, s * 0.45, rz);
      rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      rock.scale.y = 0.75;
      world.add(rock);
      circleColliders.push({ x: rx, z: rz, r: s * 0.95 });
      rockPlaced++;
    }

    // руины-стены (только повороты 0/90 — для простых коллизий)
    for (var wi = 0; wi < 9; wi++) {
      var wx, wz, tries = 0;
      do {
        wx = rand(-26, 26); wz = rand(-26, 26); tries++;
      } while (tries < 40 && !clearOfCenterAndExit(wx, wz));
      var len = rand(5, 9), height = rand(2.2, 3.1), thick = 0.8;
      var alongX = Math.random() < 0.5;
      var wall = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : thick, height, alongX ? thick : len), MAT.stone);
      wall.position.set(wx, height / 2, wz);
      world.add(wall);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len + 0.3 : thick + 0.3, 0.35, alongX ? thick + 0.3 : len + 0.3), MAT.stone);
      cap.position.set(wx, height + 0.17, wz);
      world.add(cap);
      wallColliders.push({
        minX: wx - (alongX ? len / 2 : thick / 2), maxX: wx + (alongX ? len / 2 : thick / 2),
        minZ: wz - (alongX ? thick / 2 : len / 2), maxZ: wz + (alongX ? thick / 2 : len / 2)
      });
    }

    // сломанные колонны храма
    for (var pi = 0; pi < 6; pi++) {
      var px = rand(-28, 28), pz = rand(-28, 28);
      if (dist2d(px, pz, 0, 0) < 6) continue;
      var ph = rand(1.4, 3.4);
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, ph, 10), MAT.stone);
      col.position.set(px, ph / 2, pz);
      world.add(col);
      circleColliders.push({ x: px, z: pz, r: 0.75 });
    }

    // трава и цветочки
    var tuftGeo = new THREE.ConeGeometry(0.32, 0.75, 6);
    for (var gi = 0; gi < 80; gi++) {
      var tuft = new THREE.Mesh(tuftGeo, leafMats[randInt(0, 2)]);
      tuft.position.set(rand(-33, 33), 0.34, rand(-33, 33));
      tuft.rotation.y = rand(0, 3);
      tuft.scale.setScalar(rand(0.7, 1.5));
      world.add(tuft);
    }
    var flowerCols = [0xff8fb2, 0xffd23f, 0xffffff, 0xb388ff];
    for (var fi = 0; fi < 26; fi++) {
      var fx = rand(-32, 32), fz = rand(-32, 32);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6),
        new THREE.MeshLambertMaterial({ color: flowerCols[randInt(0, 3)], emissive: 0x333333 }));
      head.position.set(fx, 0.42, fz);
      world.add(head);
    }

    // граница из густых кустов по периметру
    var bushGeo = new THREE.SphereGeometry(2.1, 10, 8);
    for (var bx = -WORLD_HALF - 2; bx <= WORLD_HALF + 2; bx += 4.4) {
      [-WORLD_HALF - 2.5, WORLD_HALF + 2.5].forEach(function (bz) {
        var bush = new THREE.Mesh(bushGeo, MAT.leafC);
        bush.position.set(bx + rand(-0.6, 0.6), rand(1.4, 2.1), bz + rand(-0.5, 0.5));
        bush.scale.y = 1.15;
        world.add(bush);
      });
    }
    for (var bz2 = -WORLD_HALF - 2; bz2 <= WORLD_HALF + 2; bz2 += 4.4) {
      [-WORLD_HALF - 2.5, WORLD_HALF + 2.5].forEach(function (bx2) {
        var bush2 = new THREE.Mesh(bushGeo, MAT.leafC);
        bush2.position.set(bx2 + rand(-0.5, 0.5), rand(1.4, 2.1), bz2 + rand(-0.6, 0.6));
        bush2.scale.y = 1.15;
        world.add(bush2);
      });
    }
  }

  function buildFireflies() {
    var n = 130;
    var pos = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = rand(-33, 33);
      pos[i * 3 + 1] = rand(0.6, 4.2);
      pos[i * 3 + 2] = rand(-33, 33);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      color: 0xffe98a, size: 0.16, transparent: true, opacity: 0.8,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    fireflies = new THREE.Points(geo, mat);
    scene.add(fireflies);
  }

  // Руки обезьянки перед камерой (вид от первого лица)
  function buildArms() {
    armsGroup = new THREE.Group();
    function makeArm(side) {
      var g = new THREE.Group();
      var upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.58, 8), MAT.fur);
      upper.position.y = -0.29;
      g.add(upper);
      var cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 8), MAT.skin);
      cuff.position.y = -0.52;
      g.add(cuff);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), MAT.skin);
      hand.position.set(0, -0.62, 0.02);
      hand.scale.set(1, 0.75, 1.25);
      g.add(hand);
      for (var f = -1; f <= 1; f++) {
        var finger = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.17, 6), MAT.skin);
        finger.position.set(f * 0.055, -0.72, 0.07);
        finger.rotation.x = 0.55;
        g.add(finger);
      }
      g.rotation.x = 1.12;
      g.rotation.z = side < 0 ? 0.28 : -0.28;
      g.position.set(side * 0.36, -0.3, -0.12);
      return g;
    }
    armL = makeArm(-1);
    armR = makeArm(1);
    // бананчик в правой лапе — мило и понятно, что ты обезьянка
    var mini = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 6, 12, 2.2), MAT.banana);
    mini.position.set(0, -0.68, 0.1);
    mini.rotation.set(0.4, 0.2, 2.4);
    armR.add(mini);
    armsGroup.add(armL);
    armsGroup.add(armR);
    armsGroup.position.set(0, -0.52, -0.78);
    armsGroup.visible = false;
    camera.add(armsGroup);
  }

  function makeBananaMesh(golden) {
    var g = new THREE.Group();
    var mat = golden ? MAT.bananaGold : MAT.banana;
    for (var i = -1; i <= 1; i++) {
      var arc = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 8, 14, 2.2), mat);
      arc.position.set(i * 0.1, 0.08, i * 0.04);
      arc.rotation.z = -0.75 + i * 0.42;
      arc.rotation.y = i * 0.3;
      g.add(arc);
    }
    var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.3, 6), MAT.stem);
    stem.position.set(0.05, 0.38, 0);
    stem.rotation.z = 0.35;
    g.add(stem);
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.045, 8, 28),
      new THREE.MeshBasicMaterial({ color: golden ? 0xffd23f : 0xffe98a, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.62;
    g.add(ring);
    return { group: g, ring: ring };
  }

  function makeMonsterMesh(tint) {
    var root = new THREE.Group();
    var bodyMat = new THREE.MeshLambertMaterial({ color: tint });
    var bodyG = new THREE.Group();
    bodyG.position.y = 0.95;
    root.add(bodyG);

    var torso = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), bodyMat);
    torso.position.y = 0.52;
    torso.scale.set(1, 1.28, 0.85);
    bodyG.add(torso);
    var belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), MAT.belly);
    belly.position.set(0, 0.42, 0.3);
    belly.scale.set(0.9, 1.15, 0.62);
    bodyG.add(belly);

    // шипы на спине
    for (var si = 0; si < 3; si++) {
      var spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), MAT.tooth);
      spike.position.set(0, 1.05 - si * 0.38, -0.42 - si * 0.05);
      spike.rotation.x = -0.45;
      bodyG.add(spike);
    }

    // голова
    var headG = new THREE.Group();
    headG.position.set(0, 1.32, 0.1);
    bodyG.add(headG);
    var skull = new THREE.Mesh(new THREE.SphereGeometry(0.47, 14, 12), bodyMat);
    skull.scale.set(1, 0.95, 0.95);
    headG.add(skull);
    [-1, 1].forEach(function (side) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), MAT.belly);
      ear.position.set(side * 0.44, 0.1, 0);
      headG.add(ear);
      var horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), MAT.tooth);
      horn.position.set(side * 0.3, 0.44, -0.04);
      horn.rotation.z = side * -0.4;
      headG.add(horn);
      var brow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.12), bodyMat);
      brow.position.set(side * 0.17, 0.18, 0.38);
      brow.rotation.z = side * 0.5;
      headG.add(brow);
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), MAT.eyeRed);
      eye.position.set(side * 0.16, 0.02, 0.41);
      headG.add(eye);
    });
    var muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), MAT.belly);
    muzzle.position.set(0, -0.14, 0.3);
    muzzle.scale.set(1.15, 0.78, 0.82);
    headG.add(muzzle);
    var mouth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.1), MAT.mouth);
    mouth.position.set(0, -0.22, 0.5);
    headG.add(mouth);
    for (var ti = -1; ti <= 1; ti++) {
      var toothTop = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 5), MAT.tooth);
      toothTop.position.set(ti * 0.11, -0.15, 0.54);
      toothTop.rotation.x = Math.PI;
      headG.add(toothTop);
      var toothBot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 5), MAT.tooth);
      toothBot.position.set(ti * 0.11 + 0.05, -0.29, 0.54);
      headG.add(toothBot);
    }

    // длинные руки с когтями (пивот в плече)
    function makeArm(side) {
      var sh = new THREE.Group();
      sh.position.set(side * 0.6, 0.95, 0);
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.5, 8), bodyMat);
      arm.position.y = -0.75;
      sh.add(arm);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), bodyMat);
      hand.position.y = -1.52;
      sh.add(hand);
      for (var ci = -1; ci <= 1; ci++) {
        var claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), MAT.tooth);
        claw.position.set(ci * 0.11, -1.68, 0.08);
        claw.rotation.x = Math.PI * 0.92;
        sh.add(claw);
      }
      sh.rotation.z = side * 0.14;
      bodyG.add(sh);
      return sh;
    }
    var armLm = makeArm(-1);
    var armRm = makeArm(1);

    // ноги
    function makeLeg(side) {
      var hip = new THREE.Group();
      hip.position.set(side * 0.28, 0.95, 0);
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.9, 8), bodyMat);
      leg.position.y = -0.45;
      hip.add(leg);
      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.48), bodyMat);
      foot.position.set(0, -0.9, 0.1);
      hip.add(foot);
      root.add(hip);
      return hip;
    }
    var legLm = makeLeg(-1);
    var legRm = makeLeg(1);

    return { root: root, bodyG: bodyG, headG: headG, armL: armLm, armR: armRm, legL: legLm, legR: legRm };
  }

  function makeExitMesh() {
    var g = new THREE.Group();
    var ringMat = new THREE.MeshLambertMaterial({ color: 0x8a8271, emissive: 0x000000 });
    [-1.9, 1.9].forEach(function (px) {
      var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.4, 0.85), MAT.stone);
      pillar.position.set(px, 2.2, 0);
      g.add(pillar);
    });
    var lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.75, 1.0), MAT.stone);
    lintel.position.y = 4.65;
    g.add(lintel);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.17, 10, 36), ringMat);
    ring.position.set(0, 2.35, 0.15);
    g.add(ring);
    var beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 11, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 5.2;
    beam.visible = false;
    g.add(beam);
    var step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 1.8), MAT.stone);
    step.position.set(0, 0.15, 1.3);
    g.add(step);
    g.position.set(EXIT_POS.x, 0, EXIT_POS.z);
    g.rotation.y = Math.PI / 4;
    return { group: g, ringMat: ringMat, ring: ring, beam: beam };
  }

  // ---------------- Позиции и коллизии ----------------
  function findSpot(minFromPlayer, minFromOthers, existing) {
    for (var t = 0; t < 80; t++) {
      var x = rand(-WORLD_HALF + 2, WORLD_HALF - 2);
      var z = rand(-WORLD_HALF + 2, WORLD_HALF - 2);
      if (dist2d(x, z, 0, 0) < minFromPlayer) continue;
      if (dist2d(x, z, EXIT_POS.x, EXIT_POS.z) < 4.5) continue;
      var ok = true;
      var i;
      for (i = 0; i < circleColliders.length; i++) {
        var c = circleColliders[i];
        if (dist2d(x, z, c.x, c.z) < c.r + 1.1) { ok = false; break; }
      }
      if (!ok) continue;
      for (i = 0; i < wallColliders.length; i++) {
        var w = wallColliders[i];
        if (x > w.minX - 1.2 && x < w.maxX + 1.2 && z > w.minZ - 1.2 && z < w.maxZ + 1.2) { ok = false; break; }
      }
      if (!ok) continue;
      if (existing) {
        for (i = 0; i < existing.length; i++) {
          if (dist2d(x, z, existing[i].x, existing[i].z) < minFromOthers) { ok = false; break; }
        }
        if (!ok) continue;
      }
      return { x: x, z: z };
    }
    return { x: rand(-20, 20), z: rand(-20, 20) };
  }

  function resolveCollisions(pos, radius) {
    var i, c, dx, dz, d, minD;
    for (i = 0; i < circleColliders.length; i++) {
      c = circleColliders[i];
      dx = pos.x - c.x; dz = pos.z - c.z;
      minD = c.r + radius;
      d = Math.sqrt(dx * dx + dz * dz);
      if (d > 0.001 && d < minD) {
        pos.x = c.x + dx / d * minD;
        pos.z = c.z + dz / d * minD;
      } else if (d <= 0.001) {
        pos.x = c.x + minD;
      }
    }
    for (i = 0; i < wallColliders.length; i++) {
      var w = wallColliders[i];
      var nx = clamp(pos.x, w.minX, w.maxX);
      var nz = clamp(pos.z, w.minZ, w.maxZ);
      dx = pos.x - nx; dz = pos.z - nz;
      d = Math.sqrt(dx * dx + dz * dz);
      if (d > 0.001 && d < radius) {
        pos.x = nx + dx / d * radius;
        pos.z = nz + dz / d * radius;
      } else if (d <= 0.001) {
        // внутри стены — вытолкнуть по ближайшей грани
        var left = pos.x - w.minX, right = w.maxX - pos.x, top = pos.z - w.minZ, bot = w.maxZ - pos.z;
        var m = Math.min(left, right, top, bot);
        if (m === left) pos.x = w.minX - radius;
        else if (m === right) pos.x = w.maxX + radius;
        else if (m === top) pos.z = w.minZ - radius;
        else pos.z = w.maxZ + radius;
      }
    }
    pos.x = clamp(pos.x, -WORLD_HALF + 0.6, WORLD_HALF - 0.6);
    pos.z = clamp(pos.z, -WORLD_HALF + 0.6, WORLD_HALF - 0.6);
  }

  function segPointDist(x1, z1, x2, z2, px, pz) {
    var dx = x2 - x1, dz = z2 - z1;
    var len2 = dx * dx + dz * dz;
    var t = len2 > 0 ? ((px - x1) * dx + (pz - z1) * dz) / len2 : 0;
    t = clamp(t, 0, 1);
    return dist2d(x1 + dx * t, z1 + dz * t, px, pz);
  }

  function segIntersectsAABB(x1, z1, x2, z2, w) {
    var dx = x2 - x1, dz = z2 - z1;
    var tmin = 0, tmax = 1;
    if (Math.abs(dx) < 1e-8) {
      if (x1 < w.minX || x1 > w.maxX) return false;
    } else {
      var inv = 1 / dx;
      var t1 = (w.minX - x1) * inv, t2 = (w.maxX - x1) * inv;
      if (t1 > t2) { var tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
    if (Math.abs(dz) < 1e-8) {
      if (z1 < w.minZ || z1 > w.maxZ) return false;
    } else {
      var inv2 = 1 / dz;
      var t3 = (w.minZ - z1) * inv2, t4 = (w.maxZ - z1) * inv2;
      if (t3 > t4) { var tmp2 = t3; t3 = t4; t4 = tmp2; }
      tmin = Math.max(tmin, t3); tmax = Math.min(tmax, t4);
      if (tmin > tmax) return false;
    }
    return true;
  }

  function hasLOS(x1, z1, x2, z2) {
    var i;
    for (i = 0; i < wallColliders.length; i++) {
      if (segIntersectsAABB(x1, z1, x2, z2, wallColliders[i])) return false;
    }
    for (i = 0; i < trees.length; i++) {
      var t = trees[i];
      var dx = t.x - x1, dz = t.z - z1;
      if (dx * dx + dz * dz > 900) continue;
      if (segPointDist(x1, z1, x2, z2, t.x, t.z) < 0.85) return false;
    }
    return true;
  }

  // ---------------- Уровни ----------------
  function levelConfig(d) {
    return {
      bananas: Math.min(5 + d, 11),
      monsters: Math.min(d, 4),
      monsterSpeed: 3.8 + d * 0.35
    };
  }

  function setupLevel(d) {
    if (dynamicGroup) scene.remove(dynamicGroup);
    dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    bananas = [];
    monsters = [];
    bursts = [];
    exitActive = false;
    levelBananaGot = 0;

    var cfg = levelConfig(d);
    levelBananaTotal = cfg.bananas;

    // бананы (последний — золотой, лечит)
    var placedSpots = [];
    for (var bi = 0; bi < cfg.bananas; bi++) {
      var golden = bi === cfg.bananas - 1;
      var spot = findSpot(6, 5, placedSpots);
      placedSpots.push(spot);
      var made = makeBananaMesh(golden);
      made.group.position.set(spot.x, 1.15, spot.z);
      dynamicGroup.add(made.group);
      addBlobShadow(dynamicGroup, spot.x + 0.3, spot.z + 0.25, 0.7);
      bananas.push({
        group: made.group, ring: made.ring, x: spot.x, z: spot.z,
        golden: golden, collected: false, baseY: 1.15, phase: rand(0, 6)
      });
    }

    // монстры
    var tints = [0x3a2f2a, 0x31402f, 0x3d2f42, 0x2f3436];
    for (var mi = 0; mi < cfg.monsters; mi++) {
      var mspot = findSpot(20, 10, placedSpots.concat(monsters));
      var mesh = makeMonsterMesh(tints[mi % tints.length]);
      var scale = rand(0.98, 1.14);
      mesh.root.scale.setScalar(scale);
      mesh.root.position.set(mspot.x, 0, mspot.z);
      dynamicGroup.add(mesh.root);
      monsters.push({
        mesh: mesh, x: mspot.x, z: mspot.z, yaw: rand(0, Math.PI * 2),
        state: "wander", speed: cfg.monsterSpeed * rand(0.92, 1.08),
        wanderX: mspot.x, wanderZ: mspot.z, waitT: rand(0, 2),
        lastSeenX: mspot.x, lastSeenZ: mspot.z, seen: false, loseT: 0, searchT: 0,
        phase: rand(0, 6), detectT: rand(0, 0.2), attackCd: 0, roarCd: 0, scale: scale, moving: false
      });
    }

    // выход — золотое кольцо храма
    exitObj = makeExitMesh();
    dynamicGroup.add(exitObj.group);

    renderMinimapBase();
    updateObjective();
  }

  function resetPlayer() {
    player.x = 0; player.z = 0;
    player.vx = 0; player.vz = 0; player.kx = 0; player.kz = 0;
    player.yaw = Math.PI * 0.25; // вперёд (-sin,-cos) = (-0.7,-0.7): смотрим к храму на северо-запад
    player.pitch = 0;
    player.vy = 0; player.jumpY = 0; player.grounded = true;
    player.invulnT = 0; player.bobPhase = 0;
    player.stamina = 100; player.exhausted = false; player.staminaDelay = 0;
  }

  // ---------------- Ввод ----------------
  var keys = {};
  var joy = { x: 0, y: 0, active: false };
  var sprintTouch = false;
  var lookId = null, lookLastX = 0, lookLastY = 0;

  window.addEventListener("keydown", function (e) {
    var k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) !== -1) e.preventDefault();
    keys[k] = true; keys[e.key] = true;
    if (k === " ") tryJump();
    if (k === "p" || k === "escape") togglePause();
    if (k === "m") toggleMute();
    if (k === "enter" && state === "menu") startGame();
    if (k === "enter" && state === "levelcomplete") nextDay();
  });
  window.addEventListener("keyup", function (e) {
    var k = e.key.toLowerCase();
    keys[k] = false; keys[e.key] = false;
  });

  function showTouchControls() {
    el["joystick"].classList.remove("hidden-touch");
    el["touch-buttons"].classList.remove("hidden-touch");
    el["look-hint"].classList.remove("hidden-touch");
  }
  window.addEventListener("touchstart", showTouchControls, { passive: true });
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) showTouchControls();

  var joyId = null;
  el["joystick"].addEventListener("pointerdown", function (e) {
    joyId = e.pointerId;
    try { el["joystick"].setPointerCapture(joyId); } catch (err) {}
    joy.active = true;
    moveJoy(e);
    e.preventDefault();
  });
  el["joystick"].addEventListener("pointermove", function (e) {
    if (e.pointerId !== joyId) return;
    moveJoy(e);
  });
  function endJoy(e) {
    if (e.pointerId !== joyId) return;
    joyId = null; joy.active = false; joy.x = 0; joy.y = 0;
    el["joystick-stick"].style.transform = "translate(0px, 0px)";
  }
  el["joystick"].addEventListener("pointerup", endJoy);
  el["joystick"].addEventListener("pointercancel", endJoy);
  function moveJoy(e) {
    var rect = el["joystick"].getBoundingClientRect();
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    var dx = e.clientX - cx, dy = e.clientY - cy;
    var d = Math.sqrt(dx * dx + dy * dy);
    var max = 46;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    joy.x = dx / max; joy.y = dy / max;
    if (d < 8) { joy.x = 0; joy.y = 0; }
    el["joystick-stick"].style.transform = "translate(" + dx + "px," + dy + "px)";
  }

  function holdButton(id, downFn, upFn) {
    var node = el[id];
    node.addEventListener("pointerdown", function (e) { e.preventDefault(); initAudio(); downFn(); });
    node.addEventListener("pointerup", function (e) { e.preventDefault(); if (upFn) upFn(); });
    node.addEventListener("pointerleave", function () { if (upFn) upFn(); });
    node.addEventListener("pointercancel", function () { if (upFn) upFn(); });
  }
  holdButton("btn-sprint", function () { sprintTouch = true; }, function () { sprintTouch = false; });
  holdButton("btn-jump", function () { tryJump(); });

  function tryJump() {
    if (state !== "playing") return;
    if (player.grounded) {
      player.vy = 4.4;
      player.grounded = false;
      sfx.jump();
    }
  }

  // Осмотр: зажать и вести мышь/палец по экрану (кроме джойстика и кнопок)
  function attachLook() {
    var dom = renderer.domElement;
    dom.addEventListener("pointerdown", function (e) {
      if (state !== "playing" || lookId !== null) return;
      lookId = e.pointerId;
      lookLastX = e.clientX; lookLastY = e.clientY;
      try { dom.setPointerCapture(lookId); } catch (err) {}
    });
    dom.addEventListener("pointermove", function (e) {
      if (e.pointerId !== lookId || state !== "playing") return;
      var dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
      lookLastX = e.clientX; lookLastY = e.clientY;
      player.yaw -= dx * 0.0034;
      player.pitch = clamp(player.pitch - dy * 0.0028, -1.1, 1.1);
    });
    function endLook(e) { if (e.pointerId === lookId) lookId = null; }
    dom.addEventListener("pointerup", endLook);
    dom.addEventListener("pointercancel", endLook);
  }

  // ---------------- Звук: кнопки ----------------
  function toggleMute() {
    muted = !muted;
    el["sound-btn"].textContent = muted ? "Звук: выкл" : "Звук: вкл";
    if (!muted) { initAudio(); sfx.click(); }
  }
  function togglePause() {
    if (state === "playing") {
      state = "paused";
      el["pause-screen"].classList.remove("hidden");
      sfx.click();
    } else if (state === "paused") {
      state = "playing";
      el["pause-screen"].classList.add("hidden");
      sfx.click();
    }
  }

  // ---------------- Тост ----------------
  var toastTimer = null;
  function showToast(text) {
    var t = el["toast"];
    t.textContent = text;
    t.classList.remove("hidden", "fade-out");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.add("fade-out");
      setTimeout(function () { t.classList.add("hidden"); }, 550);
    }, 2600);
  }

  // ---------------- HUD и миникарта ----------------
  var lastStaminaInt = -1;
  function updateHud() {
    el["hp-fill"].style.width = clamp(player.hearts / player.maxHearts * 100, 0, 100) + "%";
    el["hp-text"].textContent = fmtHearts(Math.max(0, player.hearts), player.maxHearts);
    el["energy-fill"].style.width = clamp(player.stamina, 0, 100) + "%";
    var si = Math.round(player.stamina);
    if (si !== lastStaminaInt) {
      lastStaminaInt = si;
      el["energy-text"].textContent = si + "%";
    }
    el["day-label"].textContent = "День " + day;
    el["banana-label"].textContent = "Бананы: " + levelBananaGot + "/" + levelBananaTotal;
    el["score-count"].textContent = String(Math.floor(score));
  }

  function updateObjective() {
    if (exitActive) {
      el["objective"].textContent = "Все бананы собраны! Беги к золотому кольцу храма (на миникарте — жёлтое кольцо в углу)!";
    } else {
      el["objective"].textContent = "Собери все бананы и добегай до золотого кольца храма. Не дай монстрам себя поймать!";
    }
  }

  function mmXY(x, z, size) {
    return {
      x: (x + WORLD_HALF + 2) / (WORLD_HALF * 2 + 4) * size,
      y: (z + WORLD_HALF + 2) / (WORLD_HALF * 2 + 4) * size
    };
  }

  function renderMinimapBase() {
    var size = el["minimap"].width || 150;
    minimapBase = document.createElement("canvas");
    minimapBase.width = size; minimapBase.height = size;
    var g = minimapBase.getContext("2d");
    g.fillStyle = "#1d4d24";
    g.fillRect(0, 0, size, size);
    var i;
    for (i = 0; i < 160; i++) {
      g.fillStyle = i % 2 ? "rgba(120,220,110,0.10)" : "rgba(0,0,0,0.12)";
      g.beginPath();
      g.arc(rand(0, size), rand(0, size), rand(4, 14), 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#397a35";
    trees.forEach(function (t) {
      var p = mmXY(t.x, t.z, size);
      g.beginPath(); g.arc(p.x, p.y, 2.4, 0, Math.PI * 2); g.fill();
    });
    g.fillStyle = "#9a9a91";
    wallColliders.forEach(function (w) {
      var a = mmXY(w.minX, w.minZ, size), b = mmXY(w.maxX, w.maxZ, size);
      g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    });
    var ep = mmXY(EXIT_POS.x, EXIT_POS.z, size);
    g.strokeStyle = "#8a8271";
    g.lineWidth = 3;
    g.beginPath(); g.arc(ep.x, ep.y, 6, 0, Math.PI * 2); g.stroke();
  }

  function drawMinimap(time) {
    if (state === "menu" || !minimapBase) return;
    var cv = el["minimap"];
    var size = cv.width || 150;
    var g = cv.getContext("2d");
    g.clearRect(0, 0, size, size);
    g.drawImage(minimapBase, 0, 0);
    var i, p;
    // выход
    p = mmXY(EXIT_POS.x, EXIT_POS.z, size);
    if (exitActive) {
      g.strokeStyle = "#ffd23f";
      g.lineWidth = 2.5 + Math.sin(time * 5) * 1;
      g.beginPath(); g.arc(p.x, p.y, 7, 0, Math.PI * 2); g.stroke();
    }
    // бананы
    bananas.forEach(function (b) {
      if (b.collected) return;
      p = mmXY(b.x, b.z, size);
      g.fillStyle = b.golden ? "#ffe066" : "#ffd23f";
      g.beginPath();
      g.arc(p.x, p.y, b.golden ? 3.6 : 2.6, 0, Math.PI * 2);
      g.fill();
      if (b.golden) {
        g.strokeStyle = "#fff3b0"; g.lineWidth = 1.4;
        g.beginPath(); g.arc(p.x, p.y, 5.4 + Math.sin(time * 4) * 1.2, 0, Math.PI * 2); g.stroke();
      }
    });
    // монстры
    monsters.forEach(function (m) {
      p = mmXY(m.x, m.z, size);
      g.fillStyle = m.state === "chase" ? "#ff3524" : "#ff7a5e";
      g.beginPath(); g.arc(p.x, p.y, m.state === "chase" ? 4 : 3.2, 0, Math.PI * 2); g.fill();
      if (m.state === "chase") {
        g.strokeStyle = "#ffffff"; g.lineWidth = 1.4;
        g.beginPath(); g.arc(p.x, p.y, 6, 0, Math.PI * 2); g.stroke();
      }
    });
    // игрок со стрелкой направления
    p = mmXY(player.x, player.z, size);
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    g.strokeStyle = "#ffffff"; g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + fx * 11, p.y + fz * 11);
    g.stroke();
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(p.x, p.y, 3.4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#ffd23f"; g.lineWidth = 1.6; g.stroke();
  }

  // ---------------- Эффекты ----------------
  var sparkGeo = new THREE.SphereGeometry(0.07, 6, 5);
  function spawnBurst(x, y, z, color) {
    var mat = new THREE.MeshBasicMaterial({ color: color });
    var parts = [];
    for (var i = 0; i < 10; i++) {
      var m = new THREE.Mesh(sparkGeo, mat);
      m.position.set(x, y, z);
      var a = rand(0, Math.PI * 2);
      parts.push({
        mesh: m, vx: Math.cos(a) * rand(1, 3.2), vy: rand(2, 4.5), vz: Math.sin(a) * rand(1, 3.2)
      });
      dynamicGroup.add(m);
    }
    bursts.push({ parts: parts, life: 0 });
  }

  function updateBursts(dt) {
    for (var i = bursts.length - 1; i >= 0; i--) {
      var b = bursts[i];
      b.life += dt;
      b.parts.forEach(function (pt) {
        pt.vy -= 7 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        var s = Math.max(0.2, 1 - b.life * 1.8);
        pt.mesh.scale.setScalar(s);
      });
      if (b.life > 0.55) {
        b.parts.forEach(function (pt) { dynamicGroup.remove(pt.mesh); });
        bursts.splice(i, 1);
      }
    }
  }

  // ---------------- Игровая логика ----------------
  function damagePlayer(fromX, fromZ) {
    if (state !== "playing" || player.invulnT > 0) return;
    player.hearts -= 1;
    player.invulnT = 1.6;
    damageFlash = 0.9;
    shake = 0.55;
    var dx = player.x - fromX, dz = player.z - fromZ;
    var d = Math.sqrt(dx * dx + dz * dz) || 1;
    player.kx = dx / d * 9;
    player.kz = dz / d * 9;
    sfx.hurt();
    sfx.roar();
    el["damage-flash"].style.opacity = "0.95";
    updateHud();
    if (player.hearts <= 0) {
      player.hearts = 0;
      gameOver();
    } else {
      showToast("Монстр поймал тебя за хвост! Осталось сердец: " + player.hearts);
    }
  }

  function animateMonster(m, dt, moveSpeed) {
    var swing = clamp(moveSpeed / 4, 0.25, 1.35);
    m.phase += dt * (2.2 + moveSpeed * 1.7);
    var s = Math.sin(m.phase);
    m.mesh.armL.rotation.x = s * 0.75 * swing;
    m.mesh.armR.rotation.x = -s * 0.75 * swing;
    m.mesh.legL.rotation.x = -s * 0.65 * swing;
    m.mesh.legR.rotation.x = s * 0.65 * swing;
    m.mesh.bodyG.rotation.x = m.state === "chase" ? 0.22 : 0.06 + Math.sin(m.phase * 0.5) * 0.03;
    m.mesh.bodyG.position.y = 0.95 + Math.abs(Math.sin(m.phase)) * 0.07 * swing;
    m.mesh.headG.rotation.x = Math.sin(m.phase * 0.7) * 0.08 + (m.state === "chase" ? 0.12 : 0);
    m.mesh.headG.rotation.y = Math.sin(m.phase * 0.33) * (m.state === "chase" ? 0.06 : 0.3);
  }

  function updateMonsters(dt) {
    var p = player;
    monsters.forEach(function (m) {
      m.attackCd = Math.max(0, m.attackCd - dt);
      m.roarCd = Math.max(0, m.roarCd - dt);
      var d = dist2d(m.x, m.z, p.x, p.z);

      // обнаружение — не каждый кадр, а по таймеру
      m.detectT -= dt;
      if (m.detectT <= 0) {
        m.detectT = 0.15 + Math.random() * 0.15;
        var los = hasLOS(m.x, m.z, p.x, p.z);
        m.seen = (d < 17 && los) || d < 4.5;
        if (m.seen) {
          if (m.state !== "chase") {
            sfx.sting();
            if (elapsed - lastChaseToast > 4) {
              lastChaseToast = elapsed;
              showToast("Монстр тебя заметил! БЕГИ!");
            }
            if (m.roarCd <= 0) { sfx.roar(); m.roarCd = 5; }
          }
          m.state = "chase";
          m.lastSeenX = p.x; m.lastSeenZ = p.z;
          m.loseT = 0;
        }
      }

      var targetX, targetZ, speed, turnRate;
      if (m.state === "chase") {
        m.loseT += dt;
        if (m.seen) m.loseT = 0;
        if (m.loseT > 3.2) {
          m.state = "search";
          m.searchT = 2.2;
        }
        targetX = m.lastSeenX; targetZ = m.lastSeenZ;
        speed = m.speed;
        turnRate = 3.4;
      } else if (m.state === "search") {
        targetX = m.lastSeenX; targetZ = m.lastSeenZ;
        speed = m.speed * 0.72;
        turnRate = 2.6;
        if (dist2d(m.x, m.z, targetX, targetZ) < 1.6) {
          m.searchT -= dt;
          m.yaw += dt * 1.4; // оглядывается
          speed = 0;
          if (m.searchT <= 0) {
            m.state = "wander";
            m.waitT = 0;
          }
        }
      } else {
        // wander
        if (m.waitT > 0) {
          m.waitT -= dt;
          speed = 0;
          targetX = m.x; targetZ = m.z;
        } else {
          if (dist2d(m.x, m.z, m.wanderX, m.wanderZ) < 1.6) {
            var spot = findSpot(2, 0, null);
            m.wanderX = spot.x; m.wanderZ = spot.z;
            if (Math.random() < 0.3) m.waitT = rand(0.8, 2.4);
          }
          targetX = m.wanderX; targetZ = m.wanderZ;
          speed = m.speed * 0.38;
        }
        turnRate = 1.7;
      }

      var moving = 0;
      if (speed > 0) {
        var desired = Math.atan2(targetX - m.x, targetZ - m.z);
        var diff = (desired - m.yaw) % (Math.PI * 2);
        if (diff > Math.PI) diff -= Math.PI * 2;
        if (diff < -Math.PI) diff += Math.PI * 2;
        var turn = clamp(diff, -turnRate * dt, turnRate * dt);
        m.yaw += turn;
        if (Math.abs(diff) < 1.1 || m.state !== "wander") {
          var mvx = Math.sin(m.yaw) * speed;
          var mvz = Math.cos(m.yaw) * speed;
          m.x += mvx * dt;
          m.z += mvz * dt;
          moving = speed;
        }
      }
      m.moving = moving > 0;

      // не налезают друг на друга
      monsters.forEach(function (other) {
        if (other === m) return;
        var dd = dist2d(m.x, m.z, other.x, other.z);
        if (dd > 0.01 && dd < 2.1) {
          var push = (2.1 - dd) * 0.5;
          var ux = (m.x - other.x) / dd, uz = (m.z - other.z) / dd;
          m.x += ux * push * dt * 6;
          m.z += uz * push * dt * 6;
        }
      });

      var posObj = { x: m.x, z: m.z };
      resolveCollisions(posObj, 0.85 * m.scale);
      m.x = posObj.x; m.z = posObj.z;

      m.mesh.root.position.set(m.x, 0, m.z);
      m.mesh.root.rotation.y = m.yaw;
      animateMonster(m, dt, moving);

      // поймал!
      if (d < 1.9 * m.scale && m.attackCd <= 0 && p.invulnT <= 0 && state === "playing") {
        m.attackCd = 1.4;
        damagePlayer(m.x, m.z);
      }
    });
  }

  function updatePlayer(dt) {
    var p = player;

    // поворот стрелками влево/вправо
    if (keys["arrowleft"]) p.yaw += 2.3 * dt;
    if (keys["arrowright"]) p.yaw -= 2.3 * dt;

    var ix = 0, iz = 0;
    if (keys["w"] || keys["arrowup"]) iz += 1;
    if (keys["s"] || keys["arrowdown"]) iz -= 1;
    if (keys["a"]) ix -= 1;
    if (keys["d"]) ix += 1;
    if (joy.x !== 0 || joy.y !== 0) { ix = joy.x; iz = -joy.y; }

    var len = Math.sqrt(ix * ix + iz * iz);
    var joyMag = Math.sqrt(joy.x * joy.x + joy.y * joy.y);
    var moving = len > 0.08;
    if (len > 1) { ix /= len; iz /= len; len = 1; }

    var wantSprint = (keys["shift"] || keys["Shift"] || sprintTouch || joyMag > 0.92) && moving && iz > 0.2;
    var sprinting = wantSprint && p.stamina > 0 && !p.exhausted && p.grounded;
    if (sprinting) {
      p.stamina = Math.max(0, p.stamina - 17 * dt);
      p.staminaDelay = 0.55;
      if (p.stamina <= 0) p.exhausted = true;
    } else {
      p.staminaDelay = Math.max(0, p.staminaDelay - dt);
      if (p.staminaDelay <= 0) {
        p.stamina = Math.min(100, p.stamina + 13 * dt);
        if (p.exhausted && p.stamina > 25) p.exhausted = false;
      }
    }
    p.sprinting = sprinting;
    p.moving = moving;

    var speed = sprinting ? 8.3 : 5.0;
    var sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
    // вперёд: (-sin, -cos), вправо: (cos, -sin)
    var wishX = (-sinY * iz + cosY * ix) * speed;
    var wishZ = (-cosY * iz - sinY * ix) * speed;

    var accel = Math.min(1, dt * 9);
    p.vx += (wishX - p.vx) * accel;
    p.vz += (wishZ - p.vz) * accel;

    p.kx *= Math.pow(0.001, dt);
    p.kz *= Math.pow(0.001, dt);

    p.x += (p.vx + p.kx) * dt;
    p.z += (p.vz + p.kz) * dt;

    var posObj = { x: p.x, z: p.z };
    resolveCollisions(posObj, 0.55);
    p.x = posObj.x; p.z = posObj.z;

    // прыжок
    if (!p.grounded) {
      p.vy -= 11 * dt;
      p.jumpY += p.vy * dt;
      if (p.jumpY <= 0) { p.jumpY = 0; p.vy = 0; p.grounded = true; }
    }

    // покачивание при ходьбе + шаги
    var hSpeed = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
    if (moving && p.grounded && hSpeed > 0.6) {
      p.bobPhase += dt * (sprinting ? 11.5 : 8);
      var stepIdx = Math.floor(p.bobPhase / Math.PI);
      if (stepIdx !== p.lastStep) {
        p.lastStep = stepIdx;
        sfx.step(sprinting);
      }
    }

    // камера
    shake = Math.max(0, shake - dt * 1.6);
    var bobY = (moving && p.grounded) ? Math.abs(Math.sin(p.bobPhase)) * 0.055 : 0;
    camera.position.set(
      p.x + rand(-1, 1) * shake * 0.12,
      EYE + p.jumpY + bobY,
      p.z + rand(-1, 1) * shake * 0.12
    );
    camera.rotation.y = p.yaw;
    camera.rotation.x = p.pitch;
    camera.rotation.z = (moving && p.grounded) ? Math.sin(p.bobPhase) * 0.008 : 0;

    // руки качаются
    if (armsGroup) {
      var pump = moving ? Math.sin(p.bobPhase) : Math.sin(elapsed * 1.7) * 0.25;
      var amp = sprinting ? 0.5 : 0.32;
      armL.rotation.x = 1.12 + pump * amp;
      armR.rotation.x = 1.12 - pump * amp;
      armsGroup.position.y = -0.52 + (moving ? Math.abs(Math.sin(p.bobPhase)) * 0.03 : Math.sin(elapsed * 1.7) * 0.008);
    }

    if (p.invulnT > 0) p.invulnT -= dt;

    // сбор бананов
    bananas.forEach(function (b) {
      if (b.collected) return;
      if (dist2d(p.x, p.z, b.x, b.z) < 1.55) collectBanana(b);
    });

    // выход
    if (exitActive && dist2d(p.x, p.z, EXIT_POS.x + 1.1, EXIT_POS.z + 1.1) < 2.5) {
      levelComplete();
    }

    updateHud();
  }

  function collectBanana(b) {
    b.collected = true;
    b.group.visible = false;
    levelBananaGot++;
    totalBananas++;
    if (b.golden) {
      score += 120;
      player.hearts = Math.min(player.maxHearts, player.hearts + 1);
      spawnBurst(b.x, 1.3, b.z, 0xffd23f);
      showToast("Золотой банан! +120 и +1 сердечко");
      sfx.golden();
    } else {
      score += 50;
      spawnBurst(b.x, 1.3, b.z, 0xffe066);
      sfx.pickup();
    }
    if (levelBananaGot >= levelBananaTotal && !exitActive) {
      exitActive = true;
      exitObj.beam.visible = true;
      showToast("Все бананы собраны! Беги к золотому кольцу храма!");
      sfx.win();
      updateObjective();
    }
    updateHud();
  }

  function nearestMonsterDist() {
    var best = 999;
    monsters.forEach(function (m) {
      var d = dist2d(player.x, player.z, m.x, m.z);
      if (d < best) best = d;
    });
    return best;
  }

  function updateDanger(dt, time) {
    var d = nearestMonsterDist();
    var target = 0;
    if (state === "playing" && d < 16) {
      target = clamp(1 - (d - 3) / 13, 0, 1) * (0.6 + 0.4 * Math.sin(time * 6));
    }
    dangerLevel = lerp(dangerLevel, target, Math.min(1, dt * 8));
    el["danger-vignette"].style.opacity = dangerLevel.toFixed(3);

    if (state === "playing" && d < 15) {
      heartbeatT -= dt;
      if (heartbeatT <= 0) {
        sfx.heartbeat();
        var k = clamp((15 - d) / 12, 0, 1);
        heartbeatT = lerp(1.15, 0.38, k);
      }
    } else {
      heartbeatT = 0;
    }

    if (damageFlash > 0) {
      damageFlash = Math.max(0, damageFlash - dt * 1.8);
      el["damage-flash"].style.opacity = (damageFlash * 0.95).toFixed(3);
    }
  }

  function updateAmbient(dt, time) {
    bananas.forEach(function (b) {
      if (b.collected) return;
      b.group.rotation.y += dt * 2.2;
      b.group.position.y = b.baseY + Math.sin(time * 2.4 + b.phase) * 0.16;
      var rs = 1 + Math.sin(time * 3.2 + b.phase) * 0.16;
      b.ring.scale.set(rs, rs, 1);
    });
    if (exitObj && exitActive) {
      exitObj.ring.rotation.z += dt * 1.2;
      exitObj.beam.material.opacity = 0.16 + Math.sin(time * 3) * 0.07;
    }
    if (fireflies) {
      fireflies.rotation.y += dt * 0.016;
      fireflies.position.y = Math.sin(time * 0.5) * 0.25;
    }
    clouds.forEach(function (c) {
      c.position.x += dt * 0.7;
      if (c.position.x > 55) c.position.x = -55;
    });
    updateBursts(dt);
  }

  function updateGame(dt, time) {
    elapsed += dt;
    score += dt * 2 * day;
    updatePlayer(dt);
    if (state !== "playing") { updateDanger(dt, time); return; }
    updateMonsters(dt);
    updateAmbient(dt, time);
    updateDanger(dt, time);
    drawMinimap(time);
  }

  // ---------------- Поток игры ----------------
  function showOnlyScreen(id) {
    ["menu-screen", "pause-screen", "level-screen", "gameover-screen"].forEach(function (s) {
      el[s].classList.toggle("hidden", s !== id);
    });
  }

  function setHudVisible(v) {
    el["hud"].classList.toggle("hidden", !v);
    el["crosshair"].classList.toggle("hidden", !v);
    if (armsGroup) armsGroup.visible = v;
  }

  function startGame() {
    initAudio();
    day = 1;
    score = 0;
    totalBananas = 0;
    elapsed = 0;
    player.hearts = player.maxHearts;
    setupLevel(1);
    resetPlayer();
    state = "playing";
    showOnlyScreen(null);
    setHudVisible(true);
    updateHud();
    updateObjective();
    showToast("День 1: собери бананы, а потом беги к золотому кольцу!");
    sfx.click();
  }

  function nextDay() {
    initAudio();
    day++;
    player.hearts = Math.min(player.maxHearts, player.hearts + 1);
    setupLevel(day);
    resetPlayer();
    state = "playing";
    showOnlyScreen(null);
    setHudVisible(true);
    updateHud();
    updateObjective();
    showToast("День " + day + ". Монстров стало больше, а бананов — тоже!");
    sfx.click();
  }

  function levelComplete() {
    if (state !== "playing") return;
    score += 250 * day;
    state = "levelcomplete";
    el["level-title"].textContent = "День " + day + " пройден!";
    el["level-stats"].textContent = "Бананов собрано: " + levelBananaGot + " · Очки: " + Math.floor(score);
    showOnlyScreen("level-screen");
    setHudVisible(false);
    sfx.win();
    updateHud();
  }

  function gameOver() {
    if (state === "gameover") return;
    state = "gameover";
    sfx.gameover();
    var isRecord = score > bestScore;
    if (isRecord) {
      bestScore = Math.floor(score);
      try { localStorage.setItem("monkey3dBest", String(bestScore)); } catch (e) {}
    }
    el["stat-days"].textContent = String(day);
    el["stat-bananas"].textContent = String(totalBananas);
    el["stat-score"].textContent = String(Math.floor(score));
    el["stat-best"].textContent = String(bestScore);
    el["new-record"].classList.toggle("hidden", !isRecord);
    setHudVisible(false);
    setTimeout(function () {
      if (state === "gameover") showOnlyScreen("gameover-screen");
    }, 700);
  }

  function goToMenu() {
    state = "menu";
    player.hearts = player.maxHearts;
    setupLevel(1);
    resetPlayer();
    showOnlyScreen("menu-screen");
    setHudVisible(false);
    showMenuBest();
  }

  function showMenuBest() {
    if (bestScore > 0) {
      el["menu-best"].textContent = "Твой рекорд: " + bestScore + " очков";
      el["menu-best"].classList.remove("hidden");
    } else {
      el["menu-best"].classList.add("hidden");
    }
  }

  // ---------------- Кнопки ----------------
  el["start-btn"].addEventListener("click", startGame);
  el["again-btn"].addEventListener("click", startGame);
  el["next-day-btn"].addEventListener("click", nextDay);
  el["resume-btn"].addEventListener("click", togglePause);
  el["pause-btn"].addEventListener("click", function () { initAudio(); togglePause(); });
  el["sound-btn"].addEventListener("click", toggleMute);
  el["menu-btn"].addEventListener("click", function () { initAudio(); sfx.click(); goToMenu(); });
  el["pause-menu-btn"].addEventListener("click", function () { initAudio(); sfx.click(); goToMenu(); });
  document.querySelectorAll(".js-restart").forEach(function (b) {
    b.addEventListener("click", startGame);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && state === "playing") togglePause();
  });

  // ---------------- Главный цикл ----------------
  var lastTs = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    var now = ts / 1000;
    var dt = Math.min(0.05, lastTs ? now - lastTs : 0.016);
    lastTs = now;
    var time = now;

    if (state === "playing") {
      updateGame(dt, time);
    } else if (state === "menu") {
      // камера медленно кружит над джунглями для фона меню
      camera.position.set(Math.sin(time * 0.07) * 15, 6.8 + Math.sin(time * 0.13) * 1.3, Math.cos(time * 0.07) * 15);
      camera.lookAt(0, 1.2, 0);
      monsters.forEach(function (m) { animateMonster(m, dt, 0.4); });
      updateAmbient(dt, time);
    } else if (state === "levelcomplete" || state === "gameover") {
      monsters.forEach(function (m) { animateMonster(m, dt, 0.2); });
      updateAmbient(dt, time);
      updateDanger(dt, time);
    }
    // paused: кадр заморожен, просто перерисовываемся

    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  // ---------------- Инициализация ----------------
  try {
    initThree();
    attachLook();
    resetPlayer();
    player.hearts = player.maxHearts;
    updateHud();
    showMenuBest();
    setHudVisible(false);
    requestAnimationFrame(loop);
  } catch (err) {
    el["three-error"].classList.remove("hidden");
    el["menu-screen"].classList.add("hidden");
    if (window.console) console.error(err);
  }

  window.__monkey3d = {
    get state() { return state; },
    get player() { return player; },
    get day() { return day; },
    get score() { return Math.floor(score); },
    get bananas() { return bananas; },
    get monsters() { return monsters; },
    get exitActive() { return exitActive; },
    get hearts() { return player.hearts; }
  };
})();
