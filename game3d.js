"use strict";
/* Побег обезьянки 3D v2 — богатая версия:
   4 локации (джунгли, руины, пещера с фонарём, вулкан), тени и солнце,
   3 вида монстров + босс с замахиванием, кокосы для оглушения,
   выбор обезьянки/сложности/улучшений, звёзды и разблокировка локаций. */

(function () {
  var el = {};
  ["hud", "hp-fill", "hp-text", "energy-fill", "energy-text", "objective",
   "day-label", "banana-label", "boss-bar", "boss-fill", "coconut-count", "score-count",
   "minimap", "sound-btn", "pause-btn", "danger-vignette", "damage-flash", "crosshair", "toast",
   "joystick", "joystick-stick", "touch-buttons", "btn-sprint", "btn-jump", "btn-throw", "look-hint",
   "three-error", "menu-screen", "start-btn", "menu-best", "location-cards", "skin-name",
   "skin-0", "skin-1", "skin-2", "skin-3", "diff-0", "diff-1", "diff-2", "quality-high", "quality-low",
   "pause-screen", "resume-btn", "pause-menu-btn",
   "upgrade-screen", "upgrade-cards",
   "level-screen", "level-title", "level-stats", "level-stars", "level-unlock", "loc-continue-btn", "loc-menu-btn",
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
  function fmtHearts(hp, maxHp) {
    var s = "";
    for (var i = 0; i < maxHp; i++) s += i < hp ? "♥" : "♡";
    return s;
  }

  // ---------------- Конфигурации ----------------
  var LOCATIONS = [
    {
      id: "jungle", name: "Джунгли", desc: "Зелень, пруд и бабочки", bananas: 6, monsters: 1,
      leafy: 46, bare: 0, stalag: 0, walls: 8, rocks: 12, columns: 5, tufts: 80, flowers: 24,
      ground: "grass", wall: "stone", border: "jungle", decor: "pond",
      skyTop: 0x5db3e8, skyBottom: 0xcfead0, fog: 0x9fd3a8, fogNear: 10, fogFar: 54,
      hemiSky: 0xcfe8ff, hemiGround: 0x3a6b35, hemiInt: 0.95, sun: 0xfff1c4, sunInt: 0.9, sunTint: 0xffe9a8,
      monsterSpeedMul: 1.0, lantern: false, butterflies: true,
      pMode: "float", pColor: 0xffe98a, pSize: 0.15, pOpacity: 0.75, pAdd: true
    },
    {
      id: "ruins", name: "Руины храма", desc: "Закат, стены и факелы", bananas: 7, monsters: 2,
      leafy: 18, bare: 12, stalag: 0, walls: 14, rocks: 10, columns: 10, tufts: 36, flowers: 10,
      ground: "sand", wall: "ruins", border: "ruins", decor: "torch",
      skyTop: 0x5468b8, skyBottom: 0xffc27d, fog: 0xe8a56b, fogNear: 8, fogFar: 46,
      hemiSky: 0xffd9b0, hemiGround: 0x6b4a2f, hemiInt: 0.8, sun: 0xffb36b, sunInt: 0.8, sunTint: 0xffbe78,
      monsterSpeedMul: 1.05, lantern: false, butterflies: true,
      pMode: "float", pColor: 0xffd9a0, pSize: 0.1, pOpacity: 0.55, pAdd: true
    },
    {
      id: "cave", name: "Пещера кристаллов", desc: "Темно! Включится фонарь", bananas: 8, monsters: 2,
      leafy: 0, bare: 0, stalag: 18, walls: 10, rocks: 16, columns: 6, tufts: 0, flowers: 0,
      ground: "dark", wall: "cave", border: "cave", decor: "crystal",
      skyTop: 0x05070f, skyBottom: 0x14202e, fog: 0x0a121e, fogNear: 4, fogFar: 30,
      hemiSky: 0x8fb8ff, hemiGround: 0x22262e, hemiInt: 0.5, sun: 0x9db8ff, sunInt: 0.22, sunTint: 0xaFC4ff,
      monsterSpeedMul: 0.95, lantern: true, butterflies: false,
      pMode: "fall", pColor: 0x9db8ff, pSize: 0.08, pOpacity: 0.55, pAdd: false
    },
    {
      id: "volcano", name: "Вулкан", desc: "Лава, пепел и жара", bananas: 9, monsters: 3,
      leafy: 0, bare: 14, stalag: 0, walls: 8, rocks: 22, columns: 7, tufts: 0, flowers: 0,
      ground: "lava", wall: "volcano", border: "volcano", decor: "lava",
      skyTop: 0x2b1626, skyBottom: 0xff8a4a, fog: 0x8a3b26, fogNear: 7, fogFar: 44,
      hemiSky: 0xff9a6b, hemiGround: 0x3a2018, hemiInt: 0.65, sun: 0xff8c4a, sunInt: 0.75, sunTint: 0xff9a55,
      monsterSpeedMul: 1.1, lantern: false, butterflies: false,
      pMode: "fall", pColor: 0xffa050, pSize: 0.13, pOpacity: 0.9, pAdd: false
    }
  ];

  var DIFFS = [
    { name: "Лёгко", speedMul: 0.85, detectMul: 0.8, hearts: 4, scoreMul: 1.0 },
    { name: "Норм", speedMul: 1.0, detectMul: 1.0, hearts: 3, scoreMul: 1.2 },
    { name: "Хард!", speedMul: 1.18, detectMul: 1.15, hearts: 3, scoreMul: 1.6 }
  ];

  var SKINS = [
    { name: "Коричневая", color: 0x8b5a2b },
    { name: "Серая", color: 0x8a8d90 },
    { name: "Золотая", color: 0xd9a91f },
    { name: "Розовая", color: 0xd67a9a }
  ];

  var UPGRADES = [
    { id: "boots", badge: "»", name: "Быстрые ноги", desc: "+12% к скорости бега и ходьбы." },
    { id: "heart", badge: "+1", name: "Большое сердце", desc: "+1 к максимуму сердец, и сразу лечение на 1." },
    { id: "stamina", badge: "СИЛЫ", name: "Второй запас сил", desc: "Силы восстанавливаются на 40% быстрее." },
    { id: "camo", badge: "ТЕНЬ", name: "Лесной камуфляж", desc: "Монстры замечают тебя на 20% дальше — то есть реже." },
    { id: "bag", badge: "×3", name: "Сумка кокосов", desc: "+3 кокоса сейчас, а оглушённые монстры лежат дольше." },
    { id: "nose", badge: "НЮХ", name: "Острый нюх", desc: "Бананы и кокосы подбираются с заметно большего расстояния." },
    { id: "jump", badge: "ПРЫЖОК", name: "Пружинные лапы", desc: "Прыжок на 35% выше — красиво удрать от лап!" },
    { id: "luck", badge: "+++", name: "Удача джунглей", desc: "Золотой банан лечит полностью, а очки за день +50%." }
  ];

  function defaultMods() {
    return { speedMul: 1, staminaRegenMul: 1, detectMul: 1, pickupR: 1.55, stunMul: 1, jumpMul: 1, scoreDayMul: 1 };
  }

  // ---------------- Сохранение ----------------
  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v && typeof v === "object" ? v : fallback;
    } catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  var settings = loadJSON("monkey3dSettings", { skin: 0, diff: 1, quality: "high", loc: 0 });
  if (typeof settings.skin !== "number") settings.skin = 0;
  if (typeof settings.diff !== "number" || settings.diff < 0 || settings.diff > 2) settings.diff = 1;
  if (settings.quality !== "low" && settings.quality !== "high") settings.quality = "high";
  if (typeof settings.loc !== "number") settings.loc = 0;

  var progress = loadJSON("monkey3dProgress", { unlocked: 0, stars: [0, 0, 0, 0] });
  if (typeof progress.unlocked !== "number") progress.unlocked = 0;
  if (!Array.isArray(progress.stars) || progress.stars.length !== 4) progress.stars = [0, 0, 0, 0];

  var bestScore = 0;
  try { bestScore = parseInt(localStorage.getItem("monkey3dBest") || "0", 10) || 0; } catch (e) { bestScore = 0; }

  var selLoc = clamp(settings.loc | 0, 0, progress.unlocked);
  function curLoc() { return LOCATIONS[selLoc]; }
  function curDiff() { return DIFFS[settings.diff]; }
  function saveSettings() { settings.loc = selLoc; saveJSON("monkey3dSettings", settings); }
  function saveProgress() { saveJSON("monkey3dProgress", progress); }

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
    coconut: function () { tone(320, 0.08, "sine", 0.15); tone(480, 0.12, "sine", 0.13, 0.06); },
    throw_: function () { noiseS(0.16, 0.13, 0, 1500); tone(400, 0.14, "sine", 0.05, 0, 900); },
    hitMonster: function () { noiseS(0.12, 0.2, 0, 500); tone(200, 0.14, "square", 0.14, 0, 90); tone(1250, 0.1, "triangle", 0.08, 0.05); },
    jump: function () { tone(300, 0.16, "sine", 0.12, 0, 560); },
    step: function (loud) { noiseS(0.07, loud ? 0.11 : 0.06, 0, 420); },
    heartbeat: function () { tone(52, 0.12, "sine", 0.4); tone(48, 0.1, "sine", 0.3, 0.16); },
    roar: function () {
      tone(82, 0.55, "sawtooth", 0.24, 0, 40); tone(118, 0.4, "square", 0.12, 0.05, 58);
      noiseS(0.5, 0.2, 0, 260);
    },
    sting: function () { tone(920, 0.32, "sawtooth", 0.1, 0, 280); },
    slam: function () { tone(58, 0.3, "sine", 0.5, 0, 30); noiseS(0.25, 0.25, 0, 200); },
    hurt: function () { tone(150, 0.22, "sawtooth", 0.2, 0, 65); noiseS(0.16, 0.16, 0, 380); },
    win: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.24, "triangle", 0.15, i * 0.11); }); },
    gameover: function () { [392, 330, 262, 185].forEach(function (f, i) { tone(f, 0.36, "triangle", 0.16, i * 0.2); }); }
  };

  // ---------------- Константы и состояние ----------------
  var WORLD_HALF = 34;
  var EYE = 1.62;
  var EXIT_POS = { x: -27, z: -27 };

  var state = "menu"; // menu | playing | paused | upgrade | levelcomplete | gameover
  var day = 1, score = 0, totalBananas = 0, levelTime = 0, elapsed = 0;
  var endless = false;
  var mods = defaultMods();
  var qualityHigh = settings.quality === "high";

  var player = {
    x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0,
    yaw: 0, pitch: 0, vy: 0, jumpY: 0, grounded: true,
    hearts: 3, maxHearts: 3, stamina: 100, exhausted: false, staminaDelay: 0,
    ammo: 3, maxAmmo: 15, throwCd: 0,
    invulnT: 0, bobPhase: 0, lastStep: 0, moving: false, sprinting: false
  };

  var circleColliders = [];
  var wallColliders = [];
  var trees = [];      // для LOS: стволы/сталагмиты
  var bananas = [];
  var coconuts = [];   // {group,x,z,taken}
  var monsters = [];
  var projectiles = [];
  var bursts = [];
  var tufts = [], flames = [], lavaPools = [], butterflies = [], fxLights = [];
  var exitObj = null, exitActive = false;
  var levelBananaTotal = 0, levelBananaGot = 0;
  var shake = 0, damageFlash = 0, dangerLevel = 0;
  var heartbeatT = 0, lastChaseToast = -10, lastBossToast = -10;
  var clouds = [];
  var bossAlive = null;

  var renderer, scene, camera, sunLight, hemiLight, lanternLight, sunSprite, skyMesh, skyGeo;
  var armsGroup, armL, armR, dynamicGroup, worldGroup;
  var ambientPts = null, ambientGeo = null, ambientSpeeds = null, ambientMode = "float";
  var minimapBase = null;
  var MAT = {};

  // ---------------- Текстуры (Canvas) ----------------
  function makeCanvasTexture(size, drawFn, repeat) {
    var c = document.createElement("canvas");
    c.width = size; c.height = size;
    drawFn(c.getContext("2d"), size);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeat) tex.repeat.set(repeat, repeat);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function groundTexture(kind) {
    return makeCanvasTexture(256, function (g, s) {
      var palettes = {
        grass: ["#4c7f36", "#426e2f", "#578c3f", "#5d9a45", "#3a6629"],
        sand: ["#c2a15c", "#b08d4c", "#d1b06a", "#a98444", "#cbb276"],
        dark: ["#4a4d52", "#3a3d44", "#5a5e66", "#33363d", "#565b63"],
        lava: ["#2b2320", "#1e1917", "#3d2f28", "#241d1a", "#45352a"]
      };
      var pal = palettes[kind] || palettes.grass;
      g.fillStyle = pal[0]; g.fillRect(0, 0, s, s);
      for (var i = 0; i < 250; i++) {
        g.fillStyle = pal[randInt(0, pal.length - 1)];
        g.beginPath();
        g.ellipse(rand(0, s), rand(0, s), rand(6, 26), rand(4, 14), rand(0, 3), 0, Math.PI * 2);
        g.fill();
      }
      if (kind === "grass") {
        g.lineWidth = 1.6; g.lineCap = "round";
        for (var j = 0; j < 420; j++) {
          var x = rand(0, s), y = rand(0, s);
          g.strokeStyle = ["#6db355", "#7fc267", "#54863c"][randInt(0, 2)];
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3), y - rand(3, 8)); g.stroke();
        }
      } else if (kind === "sand") {
        for (var k = 0; k < 700; k++) {
          g.fillStyle = "rgba(120,90,40," + rand(0.1, 0.35) + ")";
          g.fillRect(rand(0, s), rand(0, s), rand(1, 3), rand(1, 3));
        }
      } else if (kind === "dark") {
        g.strokeStyle = "rgba(16,18,22,0.6)"; g.lineWidth = 3;
        for (var y2 = 0; y2 <= s; y2 += 52) { g.beginPath(); g.moveTo(0, y2); g.lineTo(s, y2); g.stroke(); }
        for (var x2 = 0; x2 <= s; x2 += 64) { g.beginPath(); g.moveTo(x2, 0); g.lineTo(x2, s); g.stroke(); }
      } else if (kind === "lava") {
        g.strokeStyle = "#ff6a00"; g.lineCap = "round";
        for (var c2 = 0; c2 < 14; c2++) {
          g.lineWidth = rand(1.5, 4);
          g.shadowColor = "#ff7700"; g.shadowBlur = 7;
          var cx = rand(0, s), cy = rand(0, s);
          g.beginPath(); g.moveTo(cx, cy);
          for (var seg = 0; seg < 5; seg++) {
            cx += rand(-42, 42); cy += rand(-42, 42);
            g.lineTo(cx, cy);
          }
          g.stroke();
        }
        g.shadowBlur = 0;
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

  function glowTexture() {
    var c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,240,200,0.85)");
    grad.addColorStop(0.6, "rgba(255,200,120,0.28)");
    grad.addColorStop(1, "rgba(255,180,80,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function initMaterials() {
    MAT.ground = {
      grass: new THREE.MeshLambertMaterial({ map: groundTexture("grass") }),
      sand: new THREE.MeshLambertMaterial({ map: groundTexture("sand") }),
      dark: new THREE.MeshLambertMaterial({ map: groundTexture("dark") }),
      lava: new THREE.MeshLambertMaterial({ map: groundTexture("lava") })
    };
    var stoneTex = stoneTexture();
    MAT.wall = {
      stone: new THREE.MeshLambertMaterial({ map: stoneTex, color: 0xffffff }),
      ruins: new THREE.MeshLambertMaterial({ map: stoneTex, color: 0xe6c896 }),
      cave: new THREE.MeshLambertMaterial({ map: stoneTex, color: 0x707a8c }),
      volcano: new THREE.MeshLambertMaterial({ map: stoneTex, color: 0x8a6250 })
    };
    MAT.border = {
      jungle: new THREE.MeshLambertMaterial({ color: 0x2e7031 }),
      ruins: new THREE.MeshLambertMaterial({ color: 0x77743c }),
      cave: new THREE.MeshLambertMaterial({ color: 0x3c414a }),
      volcano: new THREE.MeshLambertMaterial({ color: 0x33261f })
    };
    MAT.bark = new THREE.MeshLambertMaterial({ map: barkTexture() });
    MAT.leafA = new THREE.MeshLambertMaterial({ color: 0x3f8f3a });
    MAT.leafB = new THREE.MeshLambertMaterial({ color: 0x57a34a });
    MAT.leafC = new THREE.MeshLambertMaterial({ color: 0x2e7031 });
    MAT.tuftDry = new THREE.MeshLambertMaterial({ color: 0xa8905a });
    MAT.rock = new THREE.MeshLambertMaterial({ color: 0x8a8d85 });
    MAT.rockDark = new THREE.MeshLambertMaterial({ color: 0x4a4f58 });
    MAT.fur = new THREE.MeshLambertMaterial({ color: SKINS[settings.skin].color });
    MAT.skin = new THREE.MeshLambertMaterial({ color: 0xe8b07d });
    MAT.banana = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x554400 });
    MAT.bananaGold = new THREE.MeshLambertMaterial({ color: 0xffc93f, emissive: 0xaa7300 });
    MAT.coconut = new THREE.MeshLambertMaterial({ color: 0x6d4c2f });
    MAT.stem = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
    MAT.tooth = new THREE.MeshLambertMaterial({ color: 0xf5efdd });
    MAT.mouth = new THREE.MeshBasicMaterial({ color: 0x14090a });
    MAT.belly = new THREE.MeshLambertMaterial({ color: 0xc9a06b });
    MAT.shadowBlob = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false });
    MAT.flameOuter = new THREE.MeshBasicMaterial({ color: 0xff8c2a, transparent: true, opacity: 0.9 });
    MAT.flameInner = new THREE.MeshBasicMaterial({ color: 0xffd23f });
    MAT.crystal = [
      new THREE.MeshBasicMaterial({ color: 0x53e9ff }),
      new THREE.MeshBasicMaterial({ color: 0xb388ff }),
      new THREE.MeshBasicMaterial({ color: 0xff8fb2 })
    ];
    MAT.lavaPool = new THREE.MeshBasicMaterial({ color: 0xff6a00 });
    MAT.lavaInner = new THREE.MeshBasicMaterial({ color: 0xffb03a });
    MAT.pond = new THREE.MeshLambertMaterial({ color: 0x3fa7d6, transparent: true, opacity: 0.85 });
    MAT.cloud = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777 });
    MAT.butterfly = [
      new THREE.MeshBasicMaterial({ color: 0xff8fb2, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: 0x6db3ff, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide })
    ];
  }

  // ---------------- Three: инициализация ----------------
  function updateSkyColors() {
    if (!skyGeo) return;
    var loc = curLoc();
    var top = new THREE.Color(loc.skyTop);
    var bottom = new THREE.Color(loc.skyBottom);
    var posAttr = skyGeo.getAttribute("position");
    var colors = new Float32Array(posAttr.count * 3);
    var v = new THREE.Vector3();
    for (var i = 0; i < posAttr.count; i++) {
      v.fromBufferAttribute(posAttr, i).normalize();
      var t = Math.pow(clamp(v.y, 0, 1), 0.55);
      var c = bottom.clone().lerp(top, t);
      if (v.y < 0) c = bottom.clone().lerp(top, clamp(1 + v.y * 1.6, 0, 1) * 0.6);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    skyGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }

  function applyTheme(loc) {
    scene.background = new THREE.Color(loc.skyTop);
    scene.fog = new THREE.Fog(loc.fog, loc.fogNear, loc.fogFar);
    if (hemiLight) {
      hemiLight.color.setHex(loc.hemiSky);
      hemiLight.groundColor.setHex(loc.hemiGround);
      hemiLight.intensity = loc.hemiInt;
    }
    if (sunLight) {
      sunLight.color.setHex(loc.sun);
      sunLight.intensity = loc.sunInt;
    }
    if (lanternLight) lanternLight.visible = !!loc.lantern;
    if (sunSprite) {
      sunSprite.material.color.setHex(loc.sunTint);
      sunSprite.visible = loc.id !== "cave";
    }
    updateSkyColors();
  }

  function initThree() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = qualityHigh;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el["scene-container"].appendChild(renderer.domElement);
    renderer.domElement.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      el["three-error"].classList.remove("hidden");
    });

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 220);
    camera.rotation.order = "YXZ";
    camera.position.set(0, EYE, 0);
    scene.add(camera);

    // небо-градиент
    skyGeo = new THREE.SphereGeometry(110, 24, 16);
    var skyMat = new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false
    });
    skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.renderOrder = -100;
    skyMesh.frustumCulled = false;
    skyMesh.userData.noShadow = true;
    scene.add(skyMesh);

    // солнце (свет + свечение)
    hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x3a6b35, 0.95);
    scene.add(hemiLight);
    sunLight = new THREE.DirectionalLight(0xfff1c4, 0.9);
    sunLight.position.set(18, 32, 12);
    sunLight.castShadow = qualityHigh;
    sunLight.shadow.mapSize.set(1024, 1024);
    var sc = sunLight.shadow.camera;
    sc.left = -27; sc.right = 27; sc.top = 27; sc.bottom = -27; sc.near = 5; sc.far = 95;
    sc.updateProjectionMatrix();
    sunLight.shadow.bias = -0.0004;
    if (sunLight.shadow.normalBias !== undefined) sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);
    scene.add(sunLight.target);

    sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: 0xffe9a8, transparent: true, depthWrite: false, fog: false
    }));
    sunSprite.scale.set(30, 30, 1);
    sunSprite.renderOrder = -90;
    scene.add(sunSprite);

    // фонарь для пещеры (прикреплён к камере)
    lanternLight = new THREE.SpotLight(0xffe6b0, 1.6, 28, 0.62, 0.5, 1);
    lanternLight.position.set(0.15, -0.1, 0.05);
    var lanternTarget = new THREE.Object3D();
    lanternTarget.position.set(0, -0.05, -6);
    camera.add(lanternTarget);
    lanternLight.target = lanternTarget;
    camera.add(lanternLight);
    lanternLight.visible = false;

    initMaterials();
    buildArms();
    buildWorld(curLoc());
    setupLevel(1);

    window.addEventListener("resize", onResize);
  }

  function onResize() {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function disposeGroup(group) {
    if (!group) return;
    group.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
    });
  }

  function applyShadowFlags(forceMats) {
    if (!scene) return;
    var mats = {};
    scene.traverse(function (o) {
      if (o.isMesh) {
        var no = !!o.userData.noShadow;
        o.castShadow = qualityHigh && !no && !o.userData.noCast;
        o.receiveShadow = !no;
        if (forceMats) {
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (m) { if (m && m.isMaterial) mats[m.uuid] = m; });
        }
      }
    });
    if (forceMats) {
      Object.keys(mats).forEach(function (k) { mats[k].needsUpdate = true; });
    }
    if (armsGroup) {
      armsGroup.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    }
  }

  function applyQuality(high) {
    qualityHigh = !!high;
    settings.quality = high ? "high" : "low";
    saveSettings();
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, high ? 2 : 1.2));
    var needsUpdate = renderer.shadowMap.enabled !== high;
    renderer.shadowMap.enabled = high;
    if (sunLight) sunLight.castShadow = high;
    fxLights.forEach(function (l) { l.visible = high; });
    applyShadowFlags(needsUpdate);
    renderSettingsUI();
  }

  function addBlobShadow(parent, x, z, r) {
    var m = new THREE.Mesh(new THREE.CircleGeometry(r, 18), MAT.shadowBlob);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    m.userData.noShadow = true;
    parent.add(m);
    return m;
  }

  // ---------------- Мир локации ----------------
  function buildWorld(loc) {
    if (worldGroup) {
      scene.remove(worldGroup);
      disposeGroup(worldGroup);
    }
    circleColliders = []; wallColliders = []; trees = [];
    tufts = []; flames = []; lavaPools = []; butterflies = []; fxLights = []; clouds = [];
    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    applyTheme(loc);

    var ground = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), MAT.ground[loc.ground]);
    ground.rotation.x = -Math.PI / 2;
    ground.userData.noCast = true;
    worldGroup.add(ground);

    // облака
    for (var ci = 0; ci < 7; ci++) {
      var cloud = new THREE.Group();
      for (var cj = 0; cj < 4; cj++) {
        var puff = new THREE.Mesh(new THREE.SphereGeometry(rand(2.2, 4.2), 10, 8), MAT.cloud);
        puff.position.set(cj * rand(2.4, 3.6) - 5, rand(-0.5, 0.5), rand(-1.5, 1.5));
        puff.scale.y = 0.45;
        puff.userData.noCast = true;
        cloud.add(puff);
      }
      cloud.position.set(rand(-48, 48), rand(24, 34), rand(-48, 48));
      worldGroup.add(cloud);
      clouds.push(cloud);
    }

    var placedPts = [];
    function farEnough(x, z, spacing) {
      if (dist2d(x, z, 0, 0) < 5.5) return false;
      if (dist2d(x, z, EXIT_POS.x, EXIT_POS.z) < 6) return false;
      for (var i = 0; i < placedPts.length; i++) {
        if (dist2d(x, z, placedPts[i].x, placedPts[i].z) < spacing) return false;
      }
      return true;
    }
    function randomSpot(spacing, tries) {
      for (var t = 0; t < (tries || 60); t++) {
        var x = rand(-33, 33), z = rand(-33, 33);
        if (farEnough(x, z, spacing)) return { x: x, z: z };
      }
      return null;
    }

    function makeLeafyTree(x, z) {
      var tree = new THREE.Group();
      var h = rand(3.6, 5.2);
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, h, 8), MAT.bark);
      trunk.position.y = h / 2;
      tree.add(trunk);
      var leafMats = [MAT.leafA, MAT.leafB, MAT.leafC];
      var blobs = randInt(3, 5);
      for (var b = 0; b < blobs; b++) {
        var leaf = new THREE.Mesh(new THREE.SphereGeometry(rand(1.4, 2.4), 10, 8), leafMats[randInt(0, 2)]);
        leaf.position.set(rand(-1.3, 1.3), h + rand(0.2, 1.6), rand(-1.3, 1.3));
        leaf.scale.y = 0.82;
        tree.add(leaf);
      }
      tree.position.set(x, 0, z);
      tree.rotation.y = rand(0, Math.PI * 2);
      worldGroup.add(tree);
      addBlobShadow(worldGroup, x + 0.7, z + 0.5, 2.1);
      circleColliders.push({ x: x, z: z, r: 0.62 });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }

    function makeBareTree(x, z) {
      var tree = new THREE.Group();
      var h = rand(4, 5.6);
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.38, h, 7), MAT.bark);
      trunk.position.y = h / 2;
      trunk.rotation.z = rand(-0.06, 0.06);
      tree.add(trunk);
      for (var b = 0; b < 3; b++) {
        var branchG = new THREE.Group();
        branchG.position.y = h * rand(0.72, 0.95);
        branchG.rotation.y = rand(0, Math.PI * 2);
        branchG.rotation.z = rand(0.65, 1.05) * (b % 2 ? 1 : -1);
        var branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, rand(1.5, 2.3), 6), MAT.bark);
        branch.position.y = 0.85;
        branchG.add(branch);
        tree.add(branchG);
      }
      tree.position.set(x, 0, z);
      worldGroup.add(tree);
      circleColliders.push({ x: x, z: z, r: 0.5 });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }

    function makeStalagmite(x, z) {
      var r = rand(0.8, 1.6), h = rand(2.2, 5);
      var cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), MAT.rockDark);
      cone.position.set(x, h / 2, z);
      worldGroup.add(cone);
      circleColliders.push({ x: x, z: z, r: r * 0.72 });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }

    var i, spot;
    for (i = 0; i < loc.leafy; i++) { spot = randomSpot(3.4); if (spot) makeLeafyTree(spot.x, spot.z); }
    for (i = 0; i < loc.bare; i++) { spot = randomSpot(3.2); if (spot) makeBareTree(spot.x, spot.z); }
    for (i = 0; i < loc.stalag; i++) { spot = randomSpot(3.6); if (spot) makeStalagmite(spot.x, spot.z); }

    // сталактиты в пещере (декор сверху, без коллизий)
    if (loc.id === "cave") {
      for (i = 0; i < 16; i++) {
        var sh = rand(3, 6);
        var stal = new THREE.Mesh(new THREE.ConeGeometry(rand(0.7, 1.4), sh, 8), MAT.rockDark);
        stal.rotation.x = Math.PI;
        stal.position.set(rand(-33, 33), rand(7, 10), rand(-33, 33));
        stal.userData.noCast = true;
        worldGroup.add(stal);
      }
    }

    // камни
    for (i = 0; i < loc.rocks; i++) {
      spot = randomSpot(3);
      if (!spot) continue;
      var s = rand(0.7, 1.7);
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), loc.id === "cave" ? MAT.rockDark : MAT.rock);
      rock.position.set(spot.x, s * 0.42, spot.z);
      rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      rock.scale.y = 0.75;
      worldGroup.add(rock);
      circleColliders.push({ x: spot.x, z: spot.z, r: s * 0.95 });
      placedPts.push(spot);
    }

    // стены руин/скал
    var wallMat = MAT.wall[loc.wall];
    for (i = 0; i < loc.walls; i++) {
      var wLen = rand(5, 9), wHeight = rand(2.2, 3.1), wThick = 0.8;
      var alongX = Math.random() < 0.5;
      var wSpot = null;
      for (var wt = 0; wt < 60 && !wSpot; wt++) {
        var cx = rand(-26, 26), cz = rand(-26, 26);
        if (farEnough(cx, cz, wLen / 2 + 2.5)) wSpot = { x: cx, z: cz };
      }
      if (!wSpot) continue;
      var wall = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? wLen : wThick, wHeight, alongX ? wThick : wLen), wallMat);
      wall.position.set(wSpot.x, wHeight / 2, wSpot.z);
      worldGroup.add(wall);
      var cap = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? wLen + 0.3 : wThick + 0.3, 0.35, alongX ? wThick + 0.3 : wLen + 0.3), wallMat);
      cap.position.set(wSpot.x, wHeight + 0.17, wSpot.z);
      worldGroup.add(cap);
      wallColliders.push({
        minX: wSpot.x - (alongX ? wLen / 2 : wThick / 2), maxX: wSpot.x + (alongX ? wLen / 2 : wThick / 2),
        minZ: wSpot.z - (alongX ? wThick / 2 : wLen / 2), maxZ: wSpot.z + (alongX ? wThick / 2 : wLen / 2)
      });
      placedPts.push(wSpot);
    }

    // колонны
    for (i = 0; i < loc.columns; i++) {
      spot = randomSpot(3);
      if (!spot) continue;
      var ph = rand(1.4, 3.4);
      var col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, ph, 10), wallMat);
      col.position.set(spot.x, ph / 2, spot.z);
      worldGroup.add(col);
      circleColliders.push({ x: spot.x, z: spot.z, r: 0.75 });
      trees.push(spot);
      placedPts.push(spot);
    }

    // трава (качается в джунглях/руинах)
    var tuftGeo = new THREE.ConeGeometry(0.32, 0.75, 6);
    var tuftMat = loc.id === "ruins" ? MAT.tuftDry : MAT.leafB;
    for (i = 0; i < loc.tufts; i++) {
      var tuft = new THREE.Mesh(tuftGeo, tuftMat);
      tuft.position.set(rand(-33, 33), 0.34, rand(-33, 33));
      tuft.rotation.y = rand(0, 3);
      tuft.scale.setScalar(rand(0.7, 1.5));
      worldGroup.add(tuft);
      tufts.push({ mesh: tuft, phase: rand(0, 6) });
    }

    // цветы
    var flowerCols = [0xff8fb2, 0xffd23f, 0xffffff, 0xb388ff];
    for (i = 0; i < loc.flowers; i++) {
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6),
        new THREE.MeshLambertMaterial({ color: flowerCols[randInt(0, 3)], emissive: 0x333333 }));
      head.position.set(rand(-32, 32), 0.42, rand(-32, 32));
      head.userData.noCast = true;
      worldGroup.add(head);
    }

    // граница мира
    var borderMat = MAT.border[loc.border];
    var bushGeo = new THREE.SphereGeometry(2.1, 10, 8);
    for (var bx = -WORLD_HALF - 2; bx <= WORLD_HALF + 2; bx += 4.4) {
      [-WORLD_HALF - 2.5, WORLD_HALF + 2.5].forEach(function (bz) {
        var bush = new THREE.Mesh(bushGeo, borderMat);
        bush.position.set(bx + rand(-0.6, 0.6), rand(1.4, 2.1), bz + rand(-0.5, 0.5));
        bush.scale.y = 1.15;
        worldGroup.add(bush);
      });
    }
    for (var bz2 = -WORLD_HALF - 2; bz2 <= WORLD_HALF + 2; bz2 += 4.4) {
      [-WORLD_HALF - 2.5, WORLD_HALF + 2.5].forEach(function (bx2) {
        var bush2 = new THREE.Mesh(bushGeo, borderMat);
        bush2.position.set(bx2 + rand(-0.5, 0.5), rand(1.4, 2.1), bz2 + rand(-0.6, 0.6));
        bush2.scale.y = 1.15;
        worldGroup.add(bush2);
      });
    }

    buildDecor(loc);
    buildAmbientParticles(loc);
    if (loc.butterflies) buildButterflies();
    applyShadowFlags(false);
  }

  function buildDecor(loc) {
    var i, spot;
    if (loc.decor === "pond") {
      spot = findSpot(6, 0, null);
      var pond = new THREE.Mesh(new THREE.CircleGeometry(3.1, 26), MAT.pond);
      pond.rotation.x = -Math.PI / 2;
      pond.position.set(spot.x, 0.045, spot.z);
      pond.userData.noCast = true;
      worldGroup.add(pond);
      for (i = 0; i < 3; i++) {
        var pad = new THREE.Mesh(new THREE.CircleGeometry(rand(0.35, 0.55), 10), MAT.leafB);
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(spot.x + rand(-1.8, 1.8), 0.07, spot.z + rand(-1.8, 1.8));
        pad.userData.noCast = true;
        worldGroup.add(pad);
      }
      for (i = 0; i < 9; i++) {
        var a = (i / 9) * Math.PI * 2;
        var st = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.3, 0.55), 0), MAT.rock);
        st.position.set(spot.x + Math.cos(a) * 3.3, 0.18, spot.z + Math.sin(a) * 3.3);
        worldGroup.add(st);
      }
    } else if (loc.decor === "torch") {
      var placedDeco = [];
      for (i = 0; i < 6; i++) {
        spot = findSpot(5, 7, placedDeco);
        placedDeco.push(spot);
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.9, 7), MAT.bark);
        pole.position.set(spot.x, 0.95, spot.z);
        worldGroup.add(pole);
        var flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 8), MAT.flameOuter);
        flame.position.set(spot.x, 2.2, spot.z);
        flame.userData.noCast = true;
        worldGroup.add(flame);
        var flameIn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.4, 8), MAT.flameInner);
        flameIn.position.set(spot.x, 2.14, spot.z);
        flameIn.userData.noCast = true;
        worldGroup.add(flameIn);
        var light = new THREE.PointLight(0xff9040, 1.0, 11, 1);
        light.position.set(spot.x, 2.3, spot.z);
        light.visible = qualityHigh;
        worldGroup.add(light);
        fxLights.push(light);
        flames.push({ outer: flame, inner: flameIn, light: light, phase: rand(0, 9) });
        circleColliders.push({ x: spot.x, z: spot.z, r: 0.3 });
      }
    } else if (loc.decor === "crystal") {
      var placedCr = [];
      var lightCount = 0;
      for (i = 0; i < 10; i++) {
        spot = findSpot(4, 6.5, placedCr);
        placedCr.push(spot);
        var n = randInt(3, 5);
        var matC = MAT.crystal[i % 3];
        for (var cj = 0; cj < n; cj++) {
          var ch = rand(0.8, 2.1);
          var crystal = new THREE.Mesh(new THREE.ConeGeometry(rand(0.16, 0.34), ch, 6), matC);
          crystal.position.set(spot.x + rand(-0.6, 0.6), ch / 2, spot.z + rand(-0.6, 0.6));
          crystal.rotation.set(rand(-0.35, 0.35), rand(0, 3), rand(-0.35, 0.35));
          crystal.userData.noCast = true;
          worldGroup.add(crystal);
        }
        var base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), MAT.rockDark);
        base.position.set(spot.x, 0.25, spot.z);
        worldGroup.add(base);
        circleColliders.push({ x: spot.x, z: spot.z, r: 0.7 });
        if (lightCount < 3) {
          var cl = new THREE.PointLight([0x53e9ff, 0xb388ff, 0xff8fb2][i % 3], 0.8, 10, 1);
          cl.position.set(spot.x, 1.4, spot.z);
          cl.visible = qualityHigh;
          worldGroup.add(cl);
          fxLights.push(cl);
          lightCount++;
        }
      }
    } else if (loc.decor === "lava") {
      var placedLv = [];
      for (i = 0; i < 4; i++) {
        spot = findSpot(6, 9, placedLv);
        placedLv.push(spot);
        var r = rand(2.1, 3.2);
        var pool = new THREE.Mesh(new THREE.CircleGeometry(r, 22), MAT.lavaPool);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(spot.x, 0.045, spot.z);
        pool.userData.noCast = true;
        worldGroup.add(pool);
        var poolIn = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 18), MAT.lavaInner);
        poolIn.rotation.x = -Math.PI / 2;
        poolIn.position.set(spot.x, 0.06, spot.z);
        poolIn.userData.noCast = true;
        worldGroup.add(poolIn);
        lavaPools.push({ outer: pool, inner: poolIn, phase: rand(0, 9) });
        for (var ri = 0; ri < 5; ri++) {
          var ra = rand(0, Math.PI * 2);
          var rk = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.3, 0.6), 0), MAT.rockDark);
          rk.position.set(spot.x + Math.cos(ra) * (r + 0.4), 0.2, spot.z + Math.sin(ra) * (r + 0.4));
          worldGroup.add(rk);
        }
        if (i < 2) {
          var ll = new THREE.PointLight(0xff5500, 0.95, 13, 1);
          ll.position.set(spot.x, 1.2, spot.z);
          ll.visible = qualityHigh;
          worldGroup.add(ll);
          fxLights.push(ll);
        }
      }
    }
  }

  function buildAmbientParticles(loc) {
    var n = 130;
    var pos = new Float32Array(n * 3);
    ambientSpeeds = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = rand(-33, 33);
      pos[i * 3 + 1] = rand(0.5, 6.5);
      pos[i * 3 + 2] = rand(-33, 33);
      ambientSpeeds[i] = rand(0.25, 0.9);
    }
    ambientGeo = new THREE.BufferGeometry();
    ambientGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      color: loc.pColor, size: loc.pSize, transparent: true, opacity: loc.pOpacity,
      depthWrite: false, blending: loc.pAdd ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    ambientPts = new THREE.Points(ambientGeo, mat);
    ambientPts.userData.noShadow = true;
    ambientMode = loc.pMode;
    worldGroup.add(ambientPts);
  }

  function updateAmbientParticles(dt, time) {
    if (!ambientGeo) return;
    var attr = ambientGeo.getAttribute("position");
    var arr = attr.array;
    for (var i = 0; i < ambientSpeeds.length; i++) {
      var sp = ambientSpeeds[i];
      if (ambientMode === "fall") {
        arr[i * 3 + 1] -= sp * dt * (curLoc().id === "volcano" ? 2.2 : 0.55);
        arr[i * 3] += Math.sin(time * 0.9 + i) * dt * 0.5;
        if (arr[i * 3 + 1] < 0.1) {
          arr[i * 3] = rand(-33, 33);
          arr[i * 3 + 1] = rand(5.5, 7.5);
          arr[i * 3 + 2] = rand(-33, 33);
        }
      } else {
        arr[i * 3] += Math.sin(time * 0.6 + i * 1.7) * dt * 0.35;
        arr[i * 3 + 1] += Math.cos(time * 0.5 + i * 2.3) * dt * 0.22;
        if (arr[i * 3 + 1] < 0.3) arr[i * 3 + 1] = 0.3;
        if (arr[i * 3 + 1] > 6.5) arr[i * 3 + 1] = 6.5;
      }
    }
    attr.needsUpdate = true;
  }

  function buildButterflies() {
    for (var i = 0; i < 5; i++) {
      var spot = findSpot(4, 0, null);
      var g = new THREE.Group();
      var mat = MAT.butterfly[i % 3];
      var geoR = new THREE.PlaneGeometry(0.26, 0.19);
      geoR.rotateX(-Math.PI / 2); geoR.translate(0.14, 0, 0);
      var geoL = new THREE.PlaneGeometry(0.26, 0.19);
      geoL.rotateX(-Math.PI / 2); geoL.translate(-0.14, 0, 0);
      var wingR = new THREE.Mesh(geoR, mat);
      var wingL = new THREE.Mesh(geoL, mat);
      wingR.userData.noCast = true; wingL.userData.noCast = true;
      g.add(wingR); g.add(wingL);
      var bodyB = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 6), MAT.mouth);
      bodyB.rotation.x = Math.PI / 2;
      g.add(bodyB);
      g.position.set(spot.x, 1.2, spot.z);
      worldGroup.add(g);
      butterflies.push({ group: g, wingL: wingL, wingR: wingR, cx: spot.x, cz: spot.z, phase: rand(0, 9), px: spot.x, pz: spot.z });
    }
  }

  // Руки обезьянки
  function buildArms() {
    armsGroup = new THREE.Group();
    function makeArm(side) {
      var g = new THREE.Group();
      var upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.58, 8), MAT.fur);
      upper.position.y = -0.29;
      upper.userData.noShadow = true;
      g.add(upper);
      var cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 8), MAT.skin);
      cuff.position.y = -0.52;
      cuff.userData.noShadow = true;
      g.add(cuff);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), MAT.skin);
      hand.position.set(0, -0.62, 0.02);
      hand.scale.set(1, 0.75, 1.25);
      hand.userData.noShadow = true;
      g.add(hand);
      for (var f = -1; f <= 1; f++) {
        var finger = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.17, 6), MAT.skin);
        finger.position.set(f * 0.055, -0.72, 0.07);
        finger.rotation.x = 0.55;
        finger.userData.noShadow = true;
        g.add(finger);
      }
      g.rotation.x = 1.12;
      g.rotation.z = side < 0 ? 0.28 : -0.28;
      g.position.set(side * 0.36, -0.3, -0.12);
      return g;
    }
    armL = makeArm(-1);
    armR = makeArm(1);
    var mini = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 6, 12, 2.2), MAT.banana);
    mini.position.set(0, -0.68, 0.1);
    mini.rotation.set(0.4, 0.2, 2.4);
    mini.userData.noShadow = true;
    armR.add(mini);
    armsGroup.add(armL);
    armsGroup.add(armR);
    armsGroup.position.set(0, -0.52, -0.78);
    armsGroup.visible = false;
    camera.add(armsGroup);
  }

  // ---------------- Меши объектов ----------------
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
    ring.userData.noCast = true;
    g.add(ring);
    return { group: g, ring: ring };
  }

  var coconutGeoShared = null;
  function makeCoconutCluster() {
    if (!coconutGeoShared) coconutGeoShared = new THREE.SphereGeometry(0.24, 10, 8);
    var g = new THREE.Group();
    [[0, 0.24, 0], [0.3, 0.24, 0.12], [-0.28, 0.24, 0.14]].forEach(function (p) {
      var c = new THREE.Mesh(coconutGeoShared, MAT.coconut);
      c.position.set(p[0], p[1], p[2]);
      g.add(c);
    });
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xd7a16b, transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    ring.userData.noCast = true;
    g.add(ring);
    return { group: g, ring: ring };
  }

  var MONSTER_TYPES = {
    gorilla: { scale: [0.98, 1.14], speedMul: 1.0, detect: 17, tints: [0x3a2f2a, 0x453630], eye: 0xff2a1a, armLen: 1.5, armR: [0.11, 0.16], earR: 0.15, horn: 0.3, spikes: 3 },
    runner: { scale: [0.66, 0.78], speedMul: 1.38, detect: 20, tints: [0x5a6b46, 0x6b5a3a], eye: 0xffaa00, armLen: 1.78, armR: [0.09, 0.12], earR: 0.21, horn: 0.18, spikes: 0 },
    boss: { scale: [1.5, 1.6], speedMul: 0.92, detect: 19, tints: [0x241d20], eye: 0xff3355, armLen: 1.95, armR: [0.17, 0.23], earR: 0.17, horn: 0.52, spikes: 4 }
  };

  function makeMonsterMesh(tint, typeKey) {
    var cfg = MONSTER_TYPES[typeKey];
    var root = new THREE.Group();
    var bodyMat = new THREE.MeshLambertMaterial({ color: tint });
    var eyeMat = new THREE.MeshBasicMaterial({ color: cfg.eye });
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

    for (var si = 0; si < cfg.spikes; si++) {
      var spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 6), MAT.tooth);
      spike.position.set(0, 1.05 - si * 0.34, -0.42 - si * 0.05);
      spike.rotation.x = -0.45;
      bodyG.add(spike);
    }

    var headG = new THREE.Group();
    headG.position.set(0, 1.32, 0.1);
    bodyG.add(headG);
    var skull = new THREE.Mesh(new THREE.SphereGeometry(0.47, 14, 12), bodyMat);
    skull.scale.set(1, 0.95, 0.95);
    headG.add(skull);
    [-1, 1].forEach(function (side) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(cfg.earR, 8, 6), MAT.belly);
      ear.position.set(side * 0.44, 0.1, 0);
      headG.add(ear);
      var horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, cfg.horn, 6), MAT.tooth);
      horn.position.set(side * 0.3, 0.42, -0.04);
      horn.rotation.z = side * -0.4;
      headG.add(horn);
      var brow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.12), bodyMat);
      brow.position.set(side * 0.17, 0.18, 0.38);
      brow.rotation.z = side * 0.5;
      headG.add(brow);
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), eyeMat);
      eye.position.set(side * 0.16, 0.02, 0.41);
      eye.userData.noCast = true;
      headG.add(eye);
    });
    var muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), MAT.belly);
    muzzle.position.set(0, -0.14, 0.3);
    muzzle.scale.set(1.15, 0.78, 0.82);
    headG.add(muzzle);
    var mouth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.1), MAT.mouth);
    mouth.position.set(0, -0.22, 0.5);
    mouth.userData.noCast = true;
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
    // звёздочки оглушения над головой
    var starsG = new THREE.Group();
    starsG.position.y = 0.72;
    for (var sti = 0; sti < 3; sti++) {
      var starBall = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd23f }));
      var sa = (sti / 3) * Math.PI * 2;
      starBall.position.set(Math.cos(sa) * 0.32, 0, Math.sin(sa) * 0.32);
      starBall.userData.noCast = true;
      starsG.add(starBall);
    }
    starsG.visible = false;
    headG.add(starsG);

    function makeArm(side) {
      var sh = new THREE.Group();
      sh.position.set(side * 0.6, 0.95, 0);
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(cfg.armR[0], cfg.armR[1], cfg.armLen, 8), bodyMat);
      arm.position.y = -cfg.armLen / 2;
      sh.add(arm);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), bodyMat);
      hand.position.y = -cfg.armLen - 0.02;
      sh.add(hand);
      for (var ci = -1; ci <= 1; ci++) {
        var claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), MAT.tooth);
        claw.position.set(ci * 0.11, -cfg.armLen - 0.18, 0.08);
        claw.rotation.x = Math.PI * 0.92;
        sh.add(claw);
      }
      sh.rotation.z = side * 0.14;
      bodyG.add(sh);
      return sh;
    }
    var armLm = makeArm(-1);
    var armRm = makeArm(1);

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

    return { root: root, bodyG: bodyG, headG: headG, armL: armLm, armR: armRm, legL: legLm, legR: legRm, stars: starsG };
  }

  function makeExitMesh() {
    var g = new THREE.Group();
    var ringMat = new THREE.MeshLambertMaterial({ color: 0x8a8271, emissive: 0x000000 });
    [-1.9, 1.9].forEach(function (px) {
      var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.4, 0.85), MAT.wall.stone);
      pillar.position.set(px, 2.2, 0);
      g.add(pillar);
    });
    var lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.75, 1.0), MAT.wall.stone);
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
    beam.userData.noShadow = true;
    g.add(beam);
    var step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 1.8), MAT.wall.stone);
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
      var ok = true, i;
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
    var tmin = 0, tmax = 1, t1, t2, tmp;
    if (Math.abs(dx) < 1e-8) {
      if (x1 < w.minX || x1 > w.maxX) return false;
    } else {
      var inv = 1 / dx;
      t1 = (w.minX - x1) * inv; t2 = (w.maxX - x1) * inv;
      if (t1 > t2) { tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return false;
    }
    if (Math.abs(dz) < 1e-8) {
      if (z1 < w.minZ || z1 > w.maxZ) return false;
    } else {
      var inv2 = 1 / dz;
      t1 = (w.minZ - z1) * inv2; t2 = (w.maxZ - z1) * inv2;
      if (t1 > t2) { tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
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
  function monsterTypesFor(d, locCfg) {
    var count = Math.min(locCfg.monsters + (d - 1), 5);
    var pattern = ["gorilla", "runner", "gorilla", "gorilla", "runner"];
    if (d >= 3) pattern[2] = "boss";
    var types = pattern.slice(0, count);
    while (types.length < count) types.push("gorilla");
    return types;
  }

  function setupLevel(d) {
    if (dynamicGroup) {
      scene.remove(dynamicGroup);
      disposeGroup(dynamicGroup);
    }
    buildWorld(curLoc());
    dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    bananas = []; coconuts = []; monsters = []; projectiles = []; bursts = [];
    exitActive = false;
    levelBananaGot = 0;
    bossAlive = null;

    var loc = curLoc();
    var diff = curDiff();
    levelBananaTotal = Math.min(loc.bananas + (d - 1), 14);
    var placedSpots = [];

    for (var bi = 0; bi < levelBananaTotal; bi++) {
      var golden = bi === levelBananaTotal - 1;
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

    var coconutCount = Math.min(4 + d, 8);
    for (var coi = 0; coi < coconutCount; coi++) {
      var cspot = findSpot(5, 4, placedSpots);
      placedSpots.push(cspot);
      var cmade = makeCoconutCluster();
      cmade.group.position.set(cspot.x, 0, cspot.z);
      dynamicGroup.add(cmade.group);
      coconuts.push({ group: cmade.group, ring: cmade.ring, x: cspot.x, z: cspot.z, taken: false, phase: rand(0, 6) });
    }

    var types = monsterTypesFor(d, loc);
    var baseSpeed = (3.6 + Math.min(d, 6) * 0.3) * loc.monsterSpeedMul * diff.speedMul;
    types.forEach(function (typeKey) {
      var tc = MONSTER_TYPES[typeKey];
      var mspot = findSpot(20, 9, placedSpots.concat(monsters));
      var tint = tc.tints[randInt(0, tc.tints.length - 1)];
      var mesh = makeMonsterMesh(tint, typeKey);
      var scale = rand(tc.scale[0], tc.scale[1]);
      mesh.root.scale.setScalar(scale);
      mesh.root.position.set(mspot.x, 0, mspot.z);
      dynamicGroup.add(mesh.root);
      var mon = {
        mesh: mesh, type: typeKey, x: mspot.x, z: mspot.z, yaw: rand(0, Math.PI * 2),
        state: "wander", speed: baseSpeed * tc.speedMul * rand(0.92, 1.08),
        detectRange: tc.detect * diff.detectMul * mods.detectMul,
        wanderX: mspot.x, wanderZ: mspot.z, waitT: rand(0, 2),
        lastSeenX: mspot.x, lastSeenZ: mspot.z, seen: false, loseT: 0, searchT: 0, stateT: 0,
        phase: rand(0, 6), detectT: rand(0, 0.2), attackCd: 0, roarCd: 0, slamCd: 0,
        scale: scale, moving: false, dead: false,
        hp: typeKey === "boss" ? 3 : 999, maxHp: typeKey === "boss" ? 3 : 999
      };
      monsters.push(mon);
      if (typeKey === "boss") bossAlive = mon;
    });

    exitObj = makeExitMesh();
    dynamicGroup.add(exitObj.group);

    applyShadowFlags(false);
    renderMinimapBase();
    updateObjective();
    updateHud();
  }

  function resetPlayer() {
    var p = player;
    p.x = 0; p.z = 0;
    p.vx = 0; p.vz = 0; p.kx = 0; p.kz = 0;
    p.yaw = Math.PI * 0.25;
    p.pitch = 0;
    p.vy = 0; p.jumpY = 0; p.grounded = true;
    p.invulnT = 0; p.bobPhase = 0; p.throwCd = 0;
    p.stamina = 100; p.exhausted = false; p.staminaDelay = 0;
  }

  // ---------------- Ввод ----------------
  var keys = {};
  var joy = { x: 0, y: 0, active: false };
  var sprintTouch = false, throwTouch = false;
  var lookId = null, lookLastX = 0, lookLastY = 0;
  var lookStartX = 0, lookStartY = 0, lookStartT = 0, lookMoved = 0;

  window.addEventListener("keydown", function (e) {
    var k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) !== -1) e.preventDefault();
    keys[k] = true; keys[e.key] = true;
    if (k === " ") tryJump();
    if (k === "f" || k === "j") tryThrow();
    if (k === "p" || k === "escape") togglePause();
    if (k === "m") toggleMute();
    if (k === "enter" && state === "menu") startGame();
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
  holdButton("btn-throw", function () { throwTouch = true; tryThrow(); }, function () { throwTouch = false; });
  holdButton("btn-jump", function () { tryJump(); });

  function tryJump() {
    if (state !== "playing") return;
    if (player.grounded) {
      player.vy = 4.4 * mods.jumpMul;
      player.grounded = false;
      sfx.jump();
    }
  }

  var projGeo = null, projRot = 0;
  function tryThrow() {
    if (state !== "playing") return;
    var p = player;
    if (p.throwCd > 0) return;
    if (p.ammo <= 0) {
      p.throwCd = 0.3;
      showToast("Нет кокосов! Ищи коричневые кучки на земле");
      tone(240, 0.1, "square", 0.07);
      return;
    }
    if (!projGeo) projGeo = new THREE.SphereGeometry(0.17, 10, 8);
    p.ammo--;
    p.throwCd = 0.45;
    var cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    var dir = { x: -Math.sin(p.yaw) * cp, y: sp, z: -Math.cos(p.yaw) * cp };
    var origin = {
      x: p.x + dir.x * 0.7 + Math.cos(p.yaw) * 0.25,
      y: camera.position.y - 0.12,
      z: p.z + dir.z * 0.7 - Math.sin(p.yaw) * 0.25
    };
    var mesh = new THREE.Mesh(projGeo, MAT.coconut);
    mesh.position.set(origin.x, origin.y, origin.z);
    dynamicGroup.add(mesh);
    projectiles.push({
      mesh: mesh, x: origin.x, y: origin.y, z: origin.z,
      vx: dir.x * 23, vy: dir.y * 23 + 1.2, vz: dir.z * 23, life: 3
    });
    projRot += 1;
    sfx.throw_();
    updateHud();
  }

  function attachLook() {
    var dom = renderer.domElement;
    dom.addEventListener("pointerdown", function (e) {
      if (state !== "playing" || lookId !== null) return;
      lookId = e.pointerId;
      lookLastX = e.clientX; lookLastY = e.clientY;
      lookStartX = e.clientX; lookStartY = e.clientY;
      lookStartT = performance.now();
      lookMoved = 0;
      try { dom.setPointerCapture(lookId); } catch (err) {}
    });
    dom.addEventListener("pointermove", function (e) {
      if (e.pointerId !== lookId || state !== "playing") return;
      var dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
      lookMoved += Math.abs(dx) + Math.abs(dy);
      lookLastX = e.clientX; lookLastY = e.clientY;
      player.yaw -= dx * 0.0034;
      player.pitch = clamp(player.pitch - dy * 0.0028, -1.1, 1.1);
    });
    function endLook(e) {
      if (e.pointerId !== lookId) return;
      lookId = null;
      // короткий клик без движения — бросок кокоса (мышь)
      if (state === "playing" && e.type === "pointerup" &&
          performance.now() - lookStartT < 350 && lookMoved < 7) {
        tryThrow();
      }
    }
    dom.addEventListener("pointerup", endLook);
    dom.addEventListener("pointercancel", endLook);
  }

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
  var lastStaminaInt = -1, lastBossShown = null;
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
    el["coconut-count"].textContent = String(player.ammo);
    el["score-count"].textContent = String(Math.floor(score));
  }

  function updateBossBar() {
    var show = false;
    if (bossAlive && !bossAlive.dead && state === "playing") {
      var d = dist2d(player.x, player.z, bossAlive.x, bossAlive.z);
      show = bossAlive.state === "chase" || bossAlive.state === "bossAim" || d < 26;
      if (show) {
        el["boss-fill"].style.width = clamp(bossAlive.hp / bossAlive.maxHp * 100, 0, 100) + "%";
      }
    }
    if (show !== lastBossShown) {
      lastBossShown = show;
      el["boss-bar"].classList.toggle("hidden", !show);
    }
  }

  function updateObjective() {
    if (exitActive) {
      el["objective"].textContent = "Все бананы собраны! Беги к золотому кольцу храма (на миникарте — жёлтое кольцо в углу)!";
    } else {
      el["objective"].textContent = "Собери бананы и добегай до кольца храма. Кокосами (F / кнопка) оглушай монстров!";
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
    var loc = curLoc();
    g.fillStyle = loc.id === "cave" ? "#141a24" : loc.id === "volcano" ? "#331f18" : loc.id === "ruins" ? "#4d3d24" : "#1d4d24";
    g.fillRect(0, 0, size, size);
    var i;
    for (i = 0; i < 160; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.14)";
      g.beginPath();
      g.arc(rand(0, size), rand(0, size), rand(4, 14), 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = loc.id === "cave" ? "#5a7a8c" : "#397a35";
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
    var p;
    p = mmXY(EXIT_POS.x, EXIT_POS.z, size);
    if (exitActive) {
      g.strokeStyle = "#ffd23f";
      g.lineWidth = 2.5 + Math.sin(time * 5) * 1;
      g.beginPath(); g.arc(p.x, p.y, 7, 0, Math.PI * 2); g.stroke();
    }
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
    coconuts.forEach(function (c) {
      if (c.taken) return;
      p = mmXY(c.x, c.z, size);
      g.fillStyle = "#d7a16b";
      g.beginPath(); g.arc(p.x, p.y, 2.4, 0, Math.PI * 2); g.fill();
    });
    monsters.forEach(function (m) {
      if (m.dead) return;
      p = mmXY(m.x, m.z, size);
      var col = m.state === "stunned" ? "#cfd8dc" :
        m.type === "boss" ? "#ff3524" : m.type === "runner" ? "#ff9a3d" : (m.state === "chase" ? "#ff3524" : "#ff7a5e");
      g.fillStyle = col;
      var rr = m.type === "boss" ? 5 : (m.state === "chase" ? 4 : 3.1);
      g.beginPath(); g.arc(p.x, p.y, rr, 0, Math.PI * 2); g.fill();
      if (m.state === "chase" || m.state === "bossAim") {
        g.strokeStyle = "#ffffff"; g.lineWidth = 1.4;
        g.beginPath(); g.arc(p.x, p.y, rr + 2.2, 0, Math.PI * 2); g.stroke();
      }
    });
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
  var sparkGeo = null;
  function spawnBurst(x, y, z, color, n) {
    if (!sparkGeo) sparkGeo = new THREE.SphereGeometry(0.07, 6, 5);
    var mat = new THREE.MeshBasicMaterial({ color: color });
    var parts = [];
    var count = n || 10;
    for (var i = 0; i < count; i++) {
      var m = new THREE.Mesh(sparkGeo, mat);
      m.position.set(x, y, z);
      m.userData.noShadow = true;
      var a = rand(0, Math.PI * 2);
      parts.push({
        mesh: m, vx: Math.cos(a) * rand(1, 3.2), vy: rand(2, 4.5), vz: Math.sin(a) * rand(1, 3.2)
      });
      dynamicGroup.add(m);
    }
    bursts.push({ parts: parts, life: 0, mat: mat });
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
        if (b.mat) b.mat.dispose();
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

  function stunMonster(m, dur) {
    m.state = "stunned";
    m.stateT = dur;
    m.seen = false;
    m.mesh.stars.visible = true;
    spawnBurst(m.x, 2.4 * m.scale, m.z, 0xffd23f, 8);
  }

  function hitMonster(m) {
    sfx.hitMonster();
    if (m.type === "boss") {
      m.hp -= 1;
      if (m.hp <= 0) {
        m.dead = true;
        m.mesh.root.visible = false;
        m.mesh.stars.visible = false;
        var pts = Math.round(600 * curDiff().scoreMul);
        score += pts;
        spawnBurst(m.x, 1.6, m.z, 0xffd23f, 26);
        spawnBurst(m.x, 1.2, m.z, 0xff8a5e, 18);
        showToast("БОСС ПОБЕЖДЁН! +" + pts + " очков");
        sfx.roar();
        tone(200, 0.6, "sawtooth", 0.18, 0.1, 50);
        updateHud();
        return;
      }
      showToast("Босс оглушён! Оглуши ещё " + m.hp + " раз");
      stunMonster(m, 1.8 * mods.stunMul);
    } else {
      score += Math.round(30 * curDiff().scoreMul);
      stunMonster(m, 2.5 * mods.stunMul);
      updateHud();
    }
  }

  function animateMonster(m, dt, moveSpeed, time) {
    if (m.dead) return;
    var mesh = m.mesh;
    mesh.stars.visible = m.state === "stunned";
    if (m.state === "stunned") {
      mesh.stars.rotation.y += dt * 6;
      mesh.armL.rotation.x = 0.25 + Math.sin(time * 3 + m.phase) * 0.08;
      mesh.armR.rotation.x = 0.25 + Math.cos(time * 3 + m.phase) * 0.08;
      mesh.bodyG.rotation.x = 0.32;
      mesh.headG.rotation.x = 0.45;
      mesh.legL.rotation.x = 0; mesh.legR.rotation.x = 0;
      return;
    }
    m.phase += dt * (2.2 + moveSpeed * 1.7);
    var s = Math.sin(m.phase);
    var swing = clamp(moveSpeed / 4, 0.25, 1.35);
    if (m.state === "bossAim") {
      mesh.armL.rotation.x = -2.5;
      mesh.armR.rotation.x = -2.5;
      mesh.bodyG.rotation.x = -0.18;
      mesh.headG.rotation.x = -0.15;
      mesh.legL.rotation.x = 0; mesh.legR.rotation.x = 0;
      return;
    }
    if (m.state === "bossSlam") {
      mesh.armL.rotation.x = 0.95;
      mesh.armR.rotation.x = 0.95;
      mesh.bodyG.rotation.x = 0.5;
      mesh.headG.rotation.x = 0.2;
      mesh.legL.rotation.x = 0; mesh.legR.rotation.x = 0;
      return;
    }
    mesh.armL.rotation.x = s * 0.75 * swing;
    mesh.armR.rotation.x = -s * 0.75 * swing;
    mesh.legL.rotation.x = -s * 0.65 * swing;
    mesh.legR.rotation.x = s * 0.65 * swing;
    mesh.bodyG.rotation.x = (m.state === "chase" ? 0.22 : 0.06) + Math.sin(m.phase * 0.5) * 0.03;
    mesh.bodyG.position.y = 0.95 + Math.abs(Math.sin(m.phase)) * 0.07 * swing;
    mesh.headG.rotation.x = Math.sin(m.phase * 0.7) * 0.08 + (m.state === "chase" ? 0.12 : 0);
    mesh.headG.rotation.y = Math.sin(m.phase * 0.33) * (m.state === "chase" ? 0.06 : 0.3);
  }

  function updateMonsters(dt, time) {
    var p = player;
    monsters.forEach(function (m) {
      if (m.dead) return;
      m.attackCd = Math.max(0, m.attackCd - dt);
      m.roarCd = Math.max(0, m.roarCd - dt);
      m.slamCd = Math.max(0, m.slamCd - dt);
      var d = dist2d(m.x, m.z, p.x, p.z);

      // оглушение
      if (m.state === "stunned") {
        m.stateT -= dt;
        animateMonster(m, dt, 0, time);
        if (m.stateT <= 0) {
          m.state = "search";
          m.searchT = 1.8;
          m.lastSeenX = m.x; m.lastSeenZ = m.z;
          m.seen = false; m.loseT = 0;
        }
        return;
      }

      // обнаружение по таймеру
      m.detectT -= dt;
      if (m.detectT <= 0) {
        m.detectT = 0.15 + Math.random() * 0.15;
        var los = hasLOS(m.x, m.z, p.x, p.z);
        m.seen = (d < m.detectRange && los) || d < 4.5;
        if (m.seen) {
          if (m.state !== "chase" && m.state !== "bossAim" && m.state !== "bossSlam") {
            sfx.sting();
            if (elapsed - lastChaseToast > 4) {
              lastChaseToast = elapsed;
              showToast(m.type === "boss" ? "БОСС тебя заметил! Кидай кокосы и беги!" : "Монстр тебя заметил! БЕГИ!");
            }
            if (m.roarCd <= 0) { sfx.roar(); m.roarCd = 5; }
          }
          if (m.state !== "bossAim" && m.state !== "bossSlam") m.state = "chase";
          m.lastSeenX = p.x; m.lastSeenZ = p.z;
          m.loseT = 0;
        }
      }

      // замах босса
      if (m.state === "bossAim") {
        m.stateT -= dt;
        animateMonster(m, dt, 0, time);
        if (m.stateT <= 0) {
          m.state = "bossSlam";
          m.stateT = 0.3;
          sfx.slam();
          var dd = dist2d(m.x, m.z, p.x, p.z);
          if (dd < 6) shake = Math.max(shake, 0.35);
          if (dd < 3.6 * m.scale) damagePlayer(m.x, m.z);
        }
        return;
      }
      if (m.state === "bossSlam") {
        m.stateT -= dt;
        animateMonster(m, dt, 0, time);
        if (m.stateT <= 0) {
          m.state = "chase";
          m.slamCd = 2.6;
        }
        return;
      }

      var targetX, targetZ, speed, turnRate;
      if (m.state === "chase") {
        // босс: замах при приближении
        if (m.type === "boss" && d < 5.2 * m.scale && m.seen && m.slamCd <= 0) {
          m.state = "bossAim";
          m.stateT = 0.6;
          sfx.roar();
          if (elapsed - lastBossToast > 3) {
            lastBossToast = elapsed;
            showToast("БОСС ЗАМАХИВАЕТСЯ! Беги в сторону!");
          }
          animateMonster(m, dt, 0, time);
          return;
        }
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
          m.yaw += dt * 1.4;
          speed = 0;
          if (m.searchT <= 0) {
            m.state = "wander";
            m.waitT = 0;
          }
        }
      } else {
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
        m.yaw += clamp(diff, -turnRate * dt, turnRate * dt);
        if (Math.abs(diff) < 1.1 || m.state !== "wander") {
          m.x += Math.sin(m.yaw) * speed * dt;
          m.z += Math.cos(m.yaw) * speed * dt;
          moving = speed;
        }
      }
      m.moving = moving > 0;

      monsters.forEach(function (other) {
        if (other === m || other.dead) return;
        var dd2 = dist2d(m.x, m.z, other.x, other.z);
        if (dd2 > 0.01 && dd2 < 2.1) {
          var push = (2.1 - dd2) * 0.5;
          var ux = (m.x - other.x) / dd2, uz = (m.z - other.z) / dd2;
          m.x += ux * push * dt * 6;
          m.z += uz * push * dt * 6;
        }
      });

      var posObj = { x: m.x, z: m.z };
      resolveCollisions(posObj, 0.85 * m.scale);
      m.x = posObj.x; m.z = posObj.z;

      m.mesh.root.position.set(m.x, 0, m.z);
      m.mesh.root.rotation.y = m.yaw;
      animateMonster(m, dt, moving, time);

      if (m.type !== "boss" && d < 1.9 * m.scale && m.attackCd <= 0 && p.invulnT <= 0 && state === "playing") {
        m.attackCd = 1.4;
        damagePlayer(m.x, m.z);
      }
    });
  }

  function updateProjectiles(dt) {
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var pr = projectiles[i];
      pr.vy -= 18 * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.life -= dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);
      pr.mesh.rotation.x += dt * 10;
      pr.mesh.rotation.z += dt * 6;
      var dead = pr.life <= 0 || pr.y < 0.18 ||
        Math.abs(pr.x) > WORLD_HALF + 2 || Math.abs(pr.z) > WORLD_HALF + 2;
      if (!dead) {
        for (var j = 0; j < monsters.length; j++) {
          var m = monsters[j];
          if (m.dead || m.state === "stunned") continue;
          var dx = pr.x - m.x, dy = pr.y - 1.25 * m.scale, dz = pr.z - m.z;
          var rr = 1.05 * m.scale + 0.25;
          if (dx * dx + dy * dy + dz * dz < rr * rr) {
            hitMonster(m);
            dead = true;
            break;
          }
        }
      }
      if (dead) {
        spawnBurst(pr.x, Math.max(0.25, pr.y), pr.z, 0x9a6b43, 5);
        dynamicGroup.remove(pr.mesh);
        projectiles.splice(i, 1);
      }
    }
  }

  function updatePlayer(dt) {
    var p = player;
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
        p.stamina = Math.min(100, p.stamina + 13 * mods.staminaRegenMul * dt);
        if (p.exhausted && p.stamina > 25) p.exhausted = false;
      }
    }
    p.sprinting = sprinting;
    p.moving = moving;
    if (p.throwCd > 0) p.throwCd -= dt;
    if (throwTouch) tryThrow();

    var speed = (sprinting ? 8.3 : 5.0) * mods.speedMul;
    var sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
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

    if (!p.grounded) {
      p.vy -= 11 * dt;
      p.jumpY += p.vy * dt;
      if (p.jumpY <= 0) { p.jumpY = 0; p.vy = 0; p.grounded = true; }
    }

    var hSpeed = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
    if (moving && p.grounded && hSpeed > 0.6) {
      p.bobPhase += dt * (sprinting ? 11.5 : 8);
      var stepIdx = Math.floor(p.bobPhase / Math.PI);
      if (stepIdx !== p.lastStep) {
        p.lastStep = stepIdx;
        sfx.step(sprinting);
      }
    }

    shake = Math.max(0, shake - dt * 1.6);
    var bobY = (moving && p.grounded) ? Math.abs(Math.sin(p.bobPhase)) * 0.055 : 0;
    camera.position.set(
      p.x + rand(-1, 1) * shake * 0.14,
      EYE + p.jumpY + bobY + rand(-1, 1) * shake * 0.08,
      p.z + rand(-1, 1) * shake * 0.14
    );
    camera.rotation.y = p.yaw;
    camera.rotation.x = p.pitch;
    camera.rotation.z = (moving && p.grounded) ? Math.sin(p.bobPhase) * 0.008 : 0;

    if (armsGroup) {
      var pump = moving ? Math.sin(p.bobPhase) : Math.sin(elapsed * 1.7) * 0.25;
      var amp = sprinting ? 0.5 : 0.32;
      armL.rotation.x = 1.12 + pump * amp;
      armR.rotation.x = 1.12 - pump * amp;
      armsGroup.position.y = -0.52 + (moving ? Math.abs(Math.sin(p.bobPhase)) * 0.03 : Math.sin(elapsed * 1.7) * 0.008);
    }

    if (p.invulnT > 0) p.invulnT -= dt;

    bananas.forEach(function (b) {
      if (b.collected) return;
      if (dist2d(p.x, p.z, b.x, b.z) < mods.pickupR) collectBanana(b);
    });
    coconuts.forEach(function (c) {
      if (c.taken) return;
      if (dist2d(p.x, p.z, c.x, c.z) < mods.pickupR) {
        c.taken = true;
        c.group.visible = false;
        p.ammo = Math.min(p.maxAmmo, p.ammo + 2);
        spawnBurst(c.x, 0.6, c.z, 0xd7a16b, 7);
        sfx.coconut();
        showToast("+2 кокоса. Кидай в монстров клавишей F!");
        updateHud();
      }
    });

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
    var pts = Math.round((b.golden ? 120 : 50) * curDiff().scoreMul);
    score += pts;
    if (b.golden) {
      if (player.hearts < player.maxHearts) player.hearts += 1;
      spawnBurst(b.x, 1.3, b.z, 0xffd23f, 16);
      showToast("Золотой банан! +" + pts + (player.hearts >= player.maxHearts ? "" : " и +1 сердечко"));
      sfx.golden();
    } else {
      spawnBurst(b.x, 1.3, b.z, 0xffe066, 10);
      sfx.pickup();
    }
    if (levelBananaGot >= levelBananaTotal && !exitActive) {
      exitActive = true;
      exitObj.beam.visible = true;
      exitObj.ringMat.color.setHex(0xffc93f);
      exitObj.ringMat.emissive.setHex(0xcc7700);
      showToast("Все бананы собраны! Беги к золотому кольцу храма!");
      sfx.win();
      updateObjective();
    }
    updateHud();
  }

  function nearestMonsterDist() {
    var best = 999;
    monsters.forEach(function (m) {
      if (m.dead) return;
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
    updateBossBar();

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
    coconuts.forEach(function (c) {
      if (c.taken) return;
      c.ring.scale.setScalar(1 + Math.sin(time * 3 + c.phase) * 0.14);
    });
    if (exitObj && exitActive) {
      exitObj.ring.rotation.z += dt * 1.2;
      exitObj.beam.material.opacity = 0.16 + Math.sin(time * 3) * 0.07;
    }
    tufts.forEach(function (t) {
      t.mesh.rotation.z = Math.sin(time * 1.7 + t.phase) * 0.09;
      t.mesh.rotation.x = Math.cos(time * 1.3 + t.phase) * 0.06;
    });
    flames.forEach(function (f) {
      var flick = 1 + Math.sin(time * 11 + f.phase) * 0.16 + Math.sin(time * 23 + f.phase * 2) * 0.09;
      f.outer.scale.set(1, flick, 1);
      f.inner.scale.set(1, flick, 1);
      if (f.light) f.light.intensity = 0.95 + Math.sin(time * 13 + f.phase) * 0.18;
    });
    lavaPools.forEach(function (lp) {
      var s = 1 + Math.sin(time * 2.2 + lp.phase) * 0.07;
      lp.inner.scale.set(s, s, 1);
    });
    butterflies.forEach(function (bf) {
      var t = time * 0.55 + bf.phase;
      var nx = bf.cx + Math.sin(t * 0.9) * 2.4;
      var nz = bf.cz + Math.cos(t * 1.25) * 2.4;
      var ny = 1.15 + Math.sin(time * 1.4 + bf.phase * 2) * 0.35;
      var vx = nx - bf.px, vz = nz - bf.pz;
      if (vx * vx + vz * vz > 1e-8) bf.group.rotation.y = Math.atan2(vx, vz);
      bf.px = nx; bf.pz = nz;
      bf.group.position.set(nx, ny, nz);
      var flap = 0.25 + Math.sin(time * 17 + bf.phase * 3) * 0.95;
      bf.wingL.rotation.z = flap;
      bf.wingR.rotation.z = -flap;
    });
    clouds.forEach(function (c) {
      c.position.x += dt * 0.7;
      if (c.position.x > 58) c.position.x = -58;
    });
    updateAmbientParticles(dt, time);
    updateBursts(dt);
  }

  function updateSunFocus() {
    if (!sunLight) return;
    var fx = state === "menu" ? 0 : player.x;
    var fz = state === "menu" ? 0 : player.z;
    sunLight.position.set(fx + 18, 32, fz + 12);
    sunLight.target.position.set(fx, 0, fz);
    sunLight.target.updateMatrixWorld();
    if (sunSprite) sunSprite.position.set(fx + 40, 36, fz + 27);
  }

  function updateGame(dt, time) {
    elapsed += dt;
    levelTime += dt;
    score += dt * 2 * day * curDiff().scoreMul;
    updatePlayer(dt);
    if (state !== "playing") { updateDanger(dt, time); return; }
    updateMonsters(dt, time);
    if (state !== "playing") { updateDanger(dt, time); return; }
    updateProjectiles(dt);
    updateAmbient(dt, time);
    updateDanger(dt, time);
    drawMinimap(time);
  }

  // ---------------- Поток игры ----------------
  function showOnlyScreen(id) {
    ["menu-screen", "pause-screen", "upgrade-screen", "level-screen", "gameover-screen"].forEach(function (s) {
      el[s].classList.toggle("hidden", s !== id);
    });
  }

  function setHudVisible(v) {
    el["hud"].classList.toggle("hidden", !v);
    el["crosshair"].classList.toggle("hidden", !v);
    if (armsGroup) armsGroup.visible = v;
    if (!v && lastBossShown !== false) {
      lastBossShown = false;
      el["boss-bar"].classList.add("hidden");
    }
  }

  function startGame() {
    initAudio();
    day = 1;
    score = 0;
    totalBananas = 0;
    levelTime = 0;
    elapsed = 0;
    endless = false;
    mods = defaultMods();
    player.maxHearts = curDiff().hearts;
    player.hearts = player.maxHearts;
    player.ammo = 3;
    setupLevel(1);
    resetPlayer();
    state = "playing";
    showOnlyScreen(null);
    setHudVisible(true);
    updateHud();
    updateObjective();
    showToast("День 1 в локации «" + curLoc().name + "»: собери бананы, потом беги к кольцу!");
    sfx.click();
  }

  function applyUpgrade(id) {
    var p = player;
    if (id === "boots") mods.speedMul *= 1.12;
    else if (id === "heart") { p.maxHearts = Math.min(6, p.maxHearts + 1); p.hearts = Math.min(p.maxHearts, p.hearts + 1); }
    else if (id === "stamina") mods.staminaRegenMul *= 1.4;
    else if (id === "camo") mods.detectMul *= 0.8;
    else if (id === "bag") { p.ammo = Math.min(p.maxAmmo, p.ammo + 3); mods.stunMul *= 1.3; }
    else if (id === "nose") mods.pickupR = Math.min(3.2, mods.pickupR + 0.65);
    else if (id === "jump") mods.jumpMul = Math.min(1.8, mods.jumpMul + 0.35);
    else if (id === "luck") { mods.scoreDayMul *= 1.5; if (p.hearts < p.maxHearts) p.hearts += 1; }
  }

  function showUpgradeScreen() {
    state = "upgrade";
    showOnlyScreen("upgrade-screen");
    setHudVisible(false);
    var pool = UPGRADES.slice();
    var chosen = [];
    for (var i = 0; i < 3; i++) chosen.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
    var box = el["upgrade-cards"];
    box.innerHTML = "";
    chosen.forEach(function (up) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "upgrade-card";
      btn.innerHTML =
        '<div class="upgrade-badge">' + up.badge + "</div>" +
        '<div class="upgrade-name">' + up.name + "</div>" +
        '<div class="upgrade-desc">' + up.desc + "</div>";
      btn.addEventListener("click", function () {
        initAudio();
        applyUpgrade(up.id);
        sfx.win();
        day++;
        setupLevel(day);
        resetPlayer();
        state = "playing";
        showOnlyScreen(null);
        setHudVisible(true);
        updateHud();
        updateObjective();
        showToast("День " + day + "! Монстров больше, бананов больше. Не сдавайся!");
      });
      box.appendChild(btn);
    });
  }

  function levelComplete() {
    if (state !== "playing") return;
    var bonus = Math.round(250 * day * curDiff().scoreMul * mods.scoreDayMul);
    score += bonus;
    updateHud();
    if (day >= 3 && !endless) {
      locationComplete(bonus);
      return;
    }
    showUpgradeScreen();
  }

  function locationComplete(bonus) {
    state = "levelcomplete";
    setHudVisible(false);
    var stars = clamp(player.hearts, 1, 3);
    var isNewUnlock = false;
    if (stars > progress.stars[selLoc]) progress.stars[selLoc] = stars;
    if (selLoc < 3 && progress.unlocked < selLoc + 1) {
      progress.unlocked = selLoc + 1;
      isNewUnlock = true;
    }
    saveProgress();
    el["level-title"].textContent = curLoc().name + " пройдены!";
    el["level-stars"].textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    el["level-stats"].textContent =
      "Бананов собрано всего: " + totalBananas + " · Дней: " + day + " · Очки: " + Math.floor(score) + " (бонус дня +" + bonus + ")";
    el["level-unlock"].textContent = selLoc < 3
      ? (isNewUnlock ? "Открыта новая локация: «" + LOCATIONS[selLoc + 1].name + "»! Она ждёт в меню." : "Локации дальше — ещё интереснее. Загляни в меню!")
      : "Ты прошёл все локации! Теперь — бесконечный режим на рекорд.";
    showOnlyScreen("level-screen");
    sfx.win();
    updateHud();
  }

  function gameOver() {
    if (state === "gameover") return;
    state = "gameover";
    sfx.gameover();
    var finalScore = Math.floor(score);
    var isRecord = finalScore > bestScore;
    if (isRecord) {
      bestScore = finalScore;
      try { localStorage.setItem("monkey3dBest", String(bestScore)); } catch (e) {}
    }
    el["stat-days"].textContent = String(day);
    el["stat-bananas"].textContent = String(totalBananas);
    el["stat-score"].textContent = String(finalScore);
    el["stat-best"].textContent = String(bestScore);
    el["new-record"].classList.toggle("hidden", !isRecord);
    setHudVisible(false);
    setTimeout(function () {
      if (state === "gameover") showOnlyScreen("gameover-screen");
    }, 700);
  }

  function goToMenu() {
    state = "menu";
    endless = false;
    player.maxHearts = curDiff().hearts;
    player.hearts = player.maxHearts;
    player.ammo = 3;
    mods = defaultMods();
    setupLevel(1);
    resetPlayer();
    showOnlyScreen("menu-screen");
    setHudVisible(false);
    renderLocationCards();
    renderSettingsUI();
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

  // ---------------- Меню: локации / скин / настройки ----------------
  function starsText(i) {
    var s = progress.stars[i] || 0;
    return "★".repeat(s) + "☆".repeat(3 - s);
  }

  function renderLocationCards() {
    var box = el["location-cards"];
    box.innerHTML = "";
    LOCATIONS.forEach(function (loc, i) {
      var locked = i > progress.unlocked;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "loc-card loc-" + loc.id + (i === selLoc ? " selected" : "") + (locked ? " locked" : "");
      btn.innerHTML =
        '<div class="loc-thumb"></div>' +
        '<div class="loc-name">' + loc.name + (locked ? '<span class="loc-lock">Закрыто</span>' : "") + "</div>" +
        '<div class="loc-desc">' + loc.desc + "</div>" +
        '<div class="loc-meta">Бананов: ' + loc.bananas + " · Монстров: " + loc.monsters + "</div>" +
        '<div class="loc-stars">' + starsText(i) + "</div>";
      btn.addEventListener("click", function () {
        initAudio();
        selectLocation(i, btn);
      });
      box.appendChild(btn);
    });
  }

  function selectLocation(i, btnEl) {
    if (i > progress.unlocked) {
      if (btnEl) {
        btnEl.classList.add("shake");
        setTimeout(function () { btnEl.classList.remove("shake"); }, 400);
      }
      showToast("Сначала пройди предыдущую локацию (3 дня)!");
      sfx.click();
      return;
    }
    if (i === selLoc && state === "menu") {
      sfx.click();
      return;
    }
    selLoc = i;
    saveSettings();
    renderLocationCards();
    if (state === "menu") {
      setupLevel(1);
      resetPlayer();
    }
    sfx.click();
  }

  function renderSettingsUI() {
    for (var i = 0; i < 4; i++) {
      if (el["skin-" + i]) el["skin-" + i].classList.toggle("selected", settings.skin === i);
    }
    if (el["skin-name"]) el["skin-name"].textContent = SKINS[settings.skin].name;
    for (var d = 0; d < 3; d++) {
      if (el["diff-" + d]) el["diff-" + d].classList.toggle("selected", settings.diff === d);
    }
    if (el["quality-high"]) el["quality-high"].classList.toggle("selected", settings.quality === "high");
    if (el["quality-low"]) el["quality-low"].classList.toggle("selected", settings.quality === "low");
  }

  function applySkin(idx) {
    settings.skin = idx;
    saveSettings();
    if (MAT.fur) MAT.fur.color.setHex(SKINS[idx].color);
    renderSettingsUI();
  }

  function wireSettingsUI() {
    for (var i = 0; i < 4; i++) {
      (function (idx) {
        if (el["skin-" + idx]) el["skin-" + idx].addEventListener("click", function () {
          initAudio(); applySkin(idx); sfx.click();
        });
      })(i);
    }
    for (var d = 0; d < 3; d++) {
      (function (idx) {
        if (el["diff-" + idx]) el["diff-" + idx].addEventListener("click", function () {
          initAudio();
          settings.diff = idx;
          saveSettings();
          renderSettingsUI();
          sfx.click();
        });
      })(d);
    }
    if (el["quality-high"]) el["quality-high"].addEventListener("click", function () {
      initAudio(); applyQuality(true); sfx.click();
    });
    if (el["quality-low"]) el["quality-low"].addEventListener("click", function () {
      initAudio(); applyQuality(false); sfx.click();
    });
  }

  // ---------------- Кнопки ----------------
  el["start-btn"].addEventListener("click", startGame);
  el["again-btn"].addEventListener("click", startGame);
  el["loc-continue-btn"].addEventListener("click", function () {
    initAudio();
    endless = true;
    showUpgradeScreen();
  });
  el["loc-menu-btn"].addEventListener("click", function () { initAudio(); sfx.click(); goToMenu(); });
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
      camera.position.set(Math.sin(time * 0.07) * 15, 6.8 + Math.sin(time * 0.13) * 1.3, Math.cos(time * 0.07) * 15);
      camera.lookAt(0, 1.2, 0);
      monsters.forEach(function (m) { if (!m.dead) animateMonster(m, dt, 0.4, time); });
      updateAmbient(dt, time);
    } else if (state === "levelcomplete" || state === "gameover" || state === "upgrade") {
      monsters.forEach(function (m) { if (!m.dead) animateMonster(m, dt, 0.2, time); });
      updateAmbient(dt, time);
      updateDanger(dt, time);
    }
    updateSunFocus();
    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  // ---------------- Инициализация ----------------
  try {
    initThree();
    attachLook();
    wireSettingsUI();
    selLoc = clamp(selLoc, 0, progress.unlocked);
    if (selLoc !== settings.loc) saveSettings();
    applySkin(settings.skin);
    applyQuality(settings.quality === "high");
    renderLocationCards();
    renderSettingsUI();
    resetPlayer();
    player.maxHearts = curDiff().hearts;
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
    get coconuts() { return coconuts; },
    get monsters() { return monsters; },
    get exitActive() { return exitActive; },
    get hearts() { return player.hearts; },
    get locIndex() { return selLoc; },
    get unlocked() { return progress.unlocked; },
    get stars() { return progress.stars.slice(); },
    get quality() { return settings.quality; },
    throwCoconut: function () { tryThrow(); },
    selectLocation: function (i) { selectLocation(i, null); }
  };
})();
