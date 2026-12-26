"use strict";
/* Побег обезьянки 3D v2 — богатая версия:
   4 локации (джунгли, руины, пещера с фонарём, вулкан), тени и солнце,
   3 вида монстров + босс с замахиванием, кокосы для оглушения,
   выбор обезьянки/сложности/улучшений, звёзды и разблокировка локаций. */

(function () {
  var el = {};
  ["hud", "hp-fill", "hp-text", "energy-fill", "energy-text", "objective",
   "day-label", "banana-label", "boss-bar", "boss-fill", "coconut-count", "score-count",
   "minimap", "sound-btn", "pause-btn", "danger-vignette", "damage-flash", "grain", "damage-dir",
   "hitmarker", "letterbox-top", "letterbox-bottom", "boss-intro", "crosshair", "toast",
   "joystick", "joystick-stick", "touch-buttons", "btn-sprint", "btn-jump", "btn-throw", "look-hint",
   "three-error", "menu-screen", "start-btn", "menu-best", "location-cards", "skin-name",
   "skin-0", "skin-1", "skin-2", "skin-3", "diff-0", "diff-1", "diff-2", "quality-high", "quality-low", "quality-ultra",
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
      id: "forest", indoor: true, name: "Страшный особняк", desc: "Комнаты, свечи, камин и туман", bananas: 6, monsters: 1,
      leafy: 0, bare: 0, stalag: 0, walls: 16, rocks: 12, columns: 20, tufts: 0, flowers: 0,
      ground: "concreteDark", wall: "hall", border: "hall", decor: "candles",
      skyTop: 0x07060a, skyBottom: 0x17111d, fog: 0x0e0b12, fogNear: 5, fogFar: 42,
      hemiSky: 0x776f8c, hemiGround: 0x120e0a, hemiInt: 0.34, sun: 0xaab4cc, sunInt: 0.16, sunTint: 0xcfd8ec,
      monsterSpeedMul: 1.0, lantern: true, butterflies: false,
      pMode: "float", pColor: 0xd8c8a8, pSize: 0.09, pOpacity: 0.55, pAdd: true
    },
    {
      id: "hall", indoor: true, name: "Бетонный зал", desc: "Лампы, туман и граффити MONKEYS", bananas: 7, monsters: 2,
      leafy: 0, bare: 0, stalag: 0, walls: 18, rocks: 12, columns: 26, tufts: 0, flowers: 0,
      ground: "concrete", wall: "hall", border: "hall", decor: "lights",
      skyTop: 0x0a0c0e, skyBottom: 0x14181c, fog: 0x11151a, fogNear: 7, fogFar: 50,
      hemiSky: 0x9fb4c4, hemiGround: 0x1a1c1e, hemiInt: 0.42, sun: 0xd6dee6, sunInt: 0.35, sunTint: 0xffffff,
      monsterSpeedMul: 1.05, lantern: false, butterflies: false,
      pMode: "float", pColor: 0xd8e4ee, pSize: 0.09, pOpacity: 0.5, pAdd: true
    },
    {
      id: "corridor", indoor: true, name: "Красный коридор", desc: "Темно и страшно. Включится фонарь", bananas: 8, monsters: 2,
      leafy: 0, bare: 0, stalag: 0, walls: 20, rocks: 16, columns: 14, tufts: 0, flowers: 0,
      ground: "concreteDark", wall: "corridor", border: "corridor", decor: "redlight",
      skyTop: 0x040405, skyBottom: 0x0b0a0c, fog: 0x070708, fogNear: 3.5, fogFar: 30,
      hemiSky: 0x6b4a52, hemiGround: 0x0a0a0c, hemiInt: 0.38, sun: 0x8a97ad, sunInt: 0.12, sunTint: 0xffffff,
      monsterSpeedMul: 0.95, lantern: true, butterflies: false,
      pMode: "fall", pColor: 0xd8b8b8, pSize: 0.07, pOpacity: 0.5, pAdd: false
    },
    {
      id: "lab", indoor: true, name: "Лаборатория", desc: "Клетки, зелёная химия и пар", bananas: 9, monsters: 3,
      leafy: 0, bare: 0, stalag: 0, walls: 14, rocks: 14, columns: 12, tufts: 0, flowers: 0,
      ground: "concrete", wall: "lab", border: "lab", decor: "lava",
      skyTop: 0x06100e, skyBottom: 0x10201c, fog: 0x0c1714, fogNear: 6, fogFar: 44,
      hemiSky: 0xa8d8c8, hemiGround: 0x14201c, hemiInt: 0.45, sun: 0xcfe8dd, sunInt: 0.4, sunTint: 0xd8ffe9,
      monsterSpeedMul: 1.1, lantern: false, butterflies: false,
      pMode: "fall", pColor: 0x9fe8c8, pSize: 0.1, pOpacity: 0.65, pAdd: false
    }
  ];

  var DIFFS = [
    { name: "Лёгко", speedMul: 0.85, detectMul: 0.8, hearts: 4, scoreMul: 1.0 },
    { name: "Норм", speedMul: 1.0, detectMul: 1.0, hearts: 3, scoreMul: 1.2 },
    { name: "Хард!", speedMul: 1.18, detectMul: 1.15, hearts: 3, scoreMul: 1.6 }
  ];

  var SKINS = [
    { name: "Фиолетовая", color: 0x8b3ff5 },
    { name: "Красная", color: 0xd92b2b },
    { name: "Синяя", color: 0x2b6fd9 },
    { name: "Чёрная", color: 0x3a3a42 }
  ];

  var UPGRADES = [
    { id: "boots", badge: "»", name: "Быстрые ноги", desc: "+12% к скорости бега и ходьбы." },
    { id: "heart", badge: "+1", name: "Большое сердце", desc: "+1 к максимуму сердец, и сразу лечение на 1." },
    { id: "stamina", badge: "БЕГ", name: "Ветер в лапах", desc: "+12% к скорости бега. Усталости нет — беги всегда!" },
    { id: "camo", badge: "ТЕНЬ", name: "Лесной камуфляж", desc: "Монстры замечают тебя на 20% дальше — то есть реже." },
    { id: "bag", badge: "×3", name: "Сумка кокосов", desc: "+3 кокоса сейчас, а оглушённые монстры лежат дольше." },
    { id: "nose", badge: "НЮХ", name: "Острый нюх", desc: "Бананы и кокосы подбираются с заметно большего расстояния." },
    { id: "jump", badge: "ПРЫЖОК", name: "Пружинные лапы", desc: "Прыжок на 35% выше — красиво удрать от лап!" },
    { id: "luck", badge: "+++", name: "Удача ночи", desc: "Золотой банан лечит полностью, а очки за день +50%." }
  ];

  function defaultMods() {
    return { speedMul: 1, sprintMul: 1, staminaRegenMul: 1, detectMul: 1, pickupR: 1.55, stunMul: 1, jumpMul: 1, scoreDayMul: 1 };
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
  if (settings.quality !== "low" && settings.quality !== "high" && settings.quality !== "ultra") settings.quality = "high";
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
    // рык с позицией: громкость и панорама зависят от того, где монстр
    roarAt: function (m) {
      if (!audioCtx || muted || !m) { sfx.roar(); return; }
      try {
        var dx = m.x - player.x, dz = m.z - player.z;
        var d = Math.sqrt(dx * dx + dz * dz) || 1;
        var ax = dx / d, az = dz / d;
        var sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
        var right = ax * cosY + az * -sinY;
        var pan = clamp(right, -1, 1) * 0.85;
        var vol = clamp(1 - d / 32, 0.15, 1) * 0.34;
        var t = audioCtx.currentTime;
        var g = audioCtx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
        var out = g;
        if (audioCtx.createStereoPanner) {
          var pn = audioCtx.createStereoPanner();
          pn.pan.value = pan;
          g.connect(pn);
          out = pn;
        }
        out.connect(audioCtx.destination);
        var o1 = audioCtx.createOscillator();
        o1.type = "sawtooth";
        o1.frequency.setValueAtTime(84, t);
        o1.frequency.exponentialRampToValueAtTime(38, t + 0.55);
        o1.connect(g); o1.start(t); o1.stop(t + 0.6);
        var o2 = audioCtx.createOscillator();
        o2.type = "square";
        o2.frequency.setValueAtTime(121, t + 0.04);
        o2.frequency.exponentialRampToValueAtTime(55, t + 0.5);
        var g2 = audioCtx.createGain();
        g2.gain.value = 0.45;
        o2.connect(g2); g2.connect(g);
        o2.start(t + 0.04); o2.stop(t + 0.55);
        if (noiseBuf) {
          var ns = audioCtx.createBufferSource();
          ns.buffer = noiseBuf;
          var nf = audioCtx.createBiquadFilter();
          nf.type = "bandpass"; nf.frequency.value = 240;
          ns.connect(nf); nf.connect(g);
          ns.start(t); ns.stop(t + 0.55);
        }
      } catch (e) { sfx.roar(); }
    },
    sting: function () { tone(920, 0.32, "sawtooth", 0.1, 0, 280); },
    slam: function () { tone(58, 0.3, "sine", 0.5, 0, 30); noiseS(0.25, 0.25, 0, 200); },
    hurt: function () { tone(150, 0.22, "sawtooth", 0.2, 0, 65); noiseS(0.16, 0.16, 0, 380); },
    win: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.24, "triangle", 0.15, i * 0.11); }); },
    gameover: function () { [392, 330, 262, 185].forEach(function (f, i) { tone(f, 0.36, "triangle", 0.16, i * 0.2); }); }
  };

  // ---------------- Фоновая атмосфера локаций ----------------
  var ambNodes = null, ambT = 0, ambId = "";
  function startAmbience(locId) {
    if (!audioCtx || !noiseBuf) return;
    ambId = locId;
    ambT = 0.5;
    if (ambNodes) {
      try { ambNodes.src.stop(); } catch (e) {}
      try { ambNodes.gain.disconnect(); } catch (e) {}
      ambNodes = null;
    }
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    var filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    var cfg = { forest: [750, 0.05], hall: [300, 0.035], corridor: [260, 0.03], lab: [170, 0.09] }[locId] || [500, 0.05];
    filter.frequency.value = cfg[0];
    var g = audioCtx.createGain();
    g.gain.value = muted ? 0 : cfg[1];
    src.connect(filter); filter.connect(g); g.connect(audioCtx.destination);
    src.start();
    ambNodes = { src: src, gain: g, filter: filter, baseVol: cfg[1] };
  }
  function updateAmbience(dt, time) {
    if (!ambNodes) return;
    ambNodes.gain.gain.value = muted ? 0 : ambNodes.baseVol;
    ambT -= dt;
    if (ambT > 0) return;
    if (ambId === "forest") {
      ambT = rand(1.6, 4.2);
      var f0 = rand(1800, 3400);
      for (var ci3 = 0; ci3 < 3; ci3++) tone(f0 * (1 + ci3 * 0.18), 0.07, "sine", 0.035, ci3 * 0.09, f0 * 1.25);
    } else if (ambId === "hall") {
      ambT = rand(2.2, 5.0);
      tone(rand(150, 230), 0.2, "square", 0.045, 0, 85);
      noiseS(0.09, 0.04, 0.02, 1800);
    } else if (ambId === "corridor") {
      ambT = rand(0.9, 2.4);
      tone(rand(700, 1100), 0.12, "sine", 0.05, 0, 240);
      tone(rand(1400, 2000), 0.2, "sine", 0.012, 0.28, 900);
    } else if (ambId === "lab") {
      ambT = rand(1.2, 2.6);
      noiseS(0.5, 0.05, 0, 120);
    } else {
      ambT = 1;
    }
  }

  // ---------------- Константы и состояние ----------------
  var WORLD_HALF = 59; // площадь мира ~3x больше прежней (118x118 м)
  var EYE = 1.62;
  var EXIT_POS = { x: -52, z: -52 };

  var state = "menu"; // menu | playing | paused | upgrade | levelcomplete | gameover
  var day = 1, score = 0, totalBananas = 0, levelTime = 0, elapsed = 0;
  var endless = false;
  var mods = defaultMods();
  var qualityMode = settings.quality;
  var qualityHigh = qualityMode !== "low";

  var player = {
    x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0,
    yaw: 0, pitch: 0, vy: 0, jumpY: 0, grounded: true,
    hearts: 3, maxHearts: 3, stamina: 100, exhausted: false, staminaDelay: 0,
    ammo: 3, maxAmmo: 15, throwCd: 0,
    invulnT: 0, bobPhase: 0, lastStep: 0, moving: false, sprinting: false,
    throwT: 0, landT: 0, landAmt: 0, tiltSm: 0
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
  var shake = 0, damageFlash = 0, dangerLevel = 0, damageDirT = 0;
  var hitStopT = 0;
  var bossIntroShown = false, bossIntroTimer = null;
  var windUniform = { value: 0 };
  var perfStep = 0, perfAccum = 0, perfFrames = 0, perfToastShown = false, perfStage = 0;
  var smokePuffs = [], mistSprites = [], birds = [], flyers = [], shafts = [], cagedHeads = [], fogSprites = [];
  var showGroup = null, showMonkey = null;
  var heartbeatT = 0, lastChaseToast = -10, lastBossToast = -10;
  var clouds = [];
  var bossAlive = null;

  var renderer, scene, camera, sunLight, hemiLight, lanternLight, sunSprite, skyMesh, skyGeo, moonSprite, starPoints;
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
    return makeCanvasTexture(2048, function (g, s) {
      var palettes = {
        grass: ["#1d3020", "#182a1b", "#223824", "#29422a", "#132216"],
        sand: ["#c2a15c", "#b08d4c", "#d1b06a", "#a98444", "#cbb276"],
        dark: ["#4a4d52", "#3a3d44", "#5a5e66", "#33363d", "#565b63"],
        lava: ["#2b2320", "#1e1917", "#3d2f28", "#241d1a", "#45352a"],
        concrete: ["#454a50", "#3c4147", "#50565d", "#363b41", "#535961"],
        concreteDark: ["#2a2d31", "#232527", "#32363b", "#1e2023", "#363a40"]
      };
      var pal = palettes[kind] || palettes.grass;
      g.fillStyle = pal[0]; g.fillRect(0, 0, s, s);
      for (var i = 0; i < 3400; i++) {
        g.fillStyle = pal[randInt(0, pal.length - 1)];
        g.beginPath();
        g.ellipse(rand(0, s), rand(0, s), rand(8, 44), rand(5, 22), rand(0, 3), 0, Math.PI * 2);
        g.fill();
      }
      // мелкие камешки и зерно земли
      for (var p = 0; p < 9500; p++) {
        g.fillStyle = "rgba(0,0,0," + rand(0.05, 0.16) + ")";
        g.fillRect(rand(0, s), rand(0, s), rand(1, 3.5), rand(1, 3.5));
      }
      for (var p2 = 0; p2 < 4500; p2++) {
        g.fillStyle = "rgba(255,255,255," + rand(0.03, 0.09) + ")";
        g.fillRect(rand(0, s), rand(0, s), rand(1, 2.5), rand(1, 2.5));
      }
      if (kind === "grass") {
        g.lineWidth = 2; g.lineCap = "round";
        for (var j = 0; j < 5200; j++) {
          var x = rand(0, s), y = rand(0, s);
          g.strokeStyle = ["#2f5527", "#3d6832", "#26471f", "#4a7539"][randInt(0, 3)];
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-7, 7), y - rand(7, 18)); g.stroke();
        }
        // мокрые лунные блики на земле
        for (var t2 = 0; t2 < 46; t2++) {
          g.fillStyle = "rgba(150,180,215," + rand(0.04, 0.13) + ")";
          g.beginPath();
          g.ellipse(rand(0, s), rand(0, s), rand(8, 30), rand(2, 6), rand(0, 3), 0, Math.PI * 2);
          g.fill();
        }
        for (var t = 0; t < 26; t++) {
          g.fillStyle = "rgba(70,52,30,0.55)";
          g.beginPath(); g.ellipse(rand(0, s), rand(0, s), rand(3, 9), rand(2, 5), rand(0, 3), 0, Math.PI * 2); g.fill();
        }
      } else if (kind === "sand") {
        for (var k = 0; k < 4200; k++) {
          g.fillStyle = "rgba(120,90,40," + rand(0.1, 0.35) + ")";
          g.fillRect(rand(0, s), rand(0, s), rand(1, 3), rand(1, 3));
        }
        g.strokeStyle = "rgba(140,110,60,0.5)"; g.lineWidth = 2;
        for (var w = 0; w < 22; w++) {
          var wy = rand(0, s);
          g.beginPath();
          for (var wx = 0; wx <= s; wx += 18) g.lineTo(wx, wy + Math.sin(wx * 0.05 + w) * 5);
          g.stroke();
        }
      } else if (kind === "dark") {
        g.strokeStyle = "rgba(16,18,22,0.65)"; g.lineWidth = 4;
        for (var y2 = 0; y2 <= s; y2 += 128) { g.beginPath(); g.moveTo(0, y2); g.lineTo(s, y2); g.stroke(); }
        for (var x2 = 0; x2 <= s; x2 += 156) { g.beginPath(); g.moveTo(x2, 0); g.lineTo(x2, s); g.stroke(); }
        for (var ck = 0; ck < 18; ck++) {
          g.strokeStyle = "rgba(10,12,16,0.7)"; g.lineWidth = rand(1, 2.5);
          var cx0 = rand(0, s), cy0 = rand(0, s);
          g.beginPath(); g.moveTo(cx0, cy0);
          for (var sg = 0; sg < 4; sg++) { cx0 += rand(-36, 36); cy0 += rand(-36, 36); g.lineTo(cx0, cy0); }
          g.stroke();
        }
      } else if (kind === "lava") {
        g.strokeStyle = "#ff6a00"; g.lineCap = "round";
        for (var c2 = 0; c2 < 22; c2++) {
          g.lineWidth = rand(2, 5);
          g.shadowColor = "#ff7700"; g.shadowBlur = 9;
          var cx = rand(0, s), cy = rand(0, s);
          g.beginPath(); g.moveTo(cx, cy);
          for (var seg = 0; seg < 6; seg++) {
            cx += rand(-100, 100); cy += rand(-100, 100);
            g.lineTo(cx, cy);
          }
          g.stroke();
        }
        g.shadowBlur = 0;
      } else if (kind === "concrete" || kind === "concreteDark") {
        // бетон: швы плит, пятна, трещины
        g.strokeStyle = "rgba(12,14,16,0.7)"; g.lineWidth = 5;
        for (var y3 = 0; y3 <= s; y3 += 256) { g.beginPath(); g.moveTo(0, y3); g.lineTo(s, y3); g.stroke(); }
        for (var x3 = 0; x3 <= s; x3 += 256) { g.beginPath(); g.moveTo(x3, 0); g.lineTo(x3, s); g.stroke(); }
        g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 3;
        for (var y4 = 9; y4 <= s; y4 += 256) { g.beginPath(); g.moveTo(0, y4); g.lineTo(s, y4); g.stroke(); }
        for (var st5 = 0; st5 < 26; st5++) {
          g.fillStyle = "rgba(10,12,14," + rand(0.10, 0.28) + ")";
          g.beginPath();
          g.ellipse(rand(0, s), rand(0, s), rand(30, 110), rand(18, 64), rand(0, 3), 0, Math.PI * 2);
          g.fill();
        }
        g.strokeStyle = "rgba(15,17,19,0.65)";
        for (var ck2 = 0; ck2 < 14; ck2++) {
          g.lineWidth = rand(1, 2.2);
          var cx9 = rand(0, s), cy9 = rand(0, s);
          g.beginPath(); g.moveTo(cx9, cy9);
          for (var sg2 = 0; sg2 < 4; sg2++) { cx9 += rand(-74, 74); cy9 += rand(-74, 74); g.lineTo(cx9, cy9); }
          g.stroke();
        }
      }
    }, 16);
  }

  function stoneTexture() {
    return makeCanvasTexture(1024, function (g, s) {
      g.fillStyle = "#8d8d84"; g.fillRect(0, 0, s, s);
      var rowH = 64, brickW = 128;
      for (var y = 0, row = 0; y < s; y += rowH, row++) {
        for (var x = -brickW; x < s + brickW; x += brickW) {
          var ox = x + (row % 2 ? brickW / 2 : 0);
          g.fillStyle = ["#9a9a91", "#84847b", "#a3a398", "#7c7c72", "#94948a"][randInt(0, 4)];
          g.fillRect(ox + 4, y + 4, brickW - 8, rowH - 8);
          // пятна и сколы на кирпиче
          for (var sp = 0; sp < 7; sp++) {
            g.fillStyle = "rgba(50,50,44," + rand(0.08, 0.22) + ")";
            g.beginPath();
            g.ellipse(ox + rand(10, brickW - 10), y + rand(8, rowH - 8), rand(3, 13), rand(2, 7), rand(0, 3), 0, Math.PI * 2);
            g.fill();
          }
          // мох в углах
          if (Math.random() < 0.3) {
            g.fillStyle = "rgba(70,110,55,0.5)";
            g.beginPath();
            g.ellipse(ox + rand(8, 30), y + rand(8, rowH - 8), rand(6, 18), rand(4, 10), rand(0, 3), 0, Math.PI * 2);
            g.fill();
          }
        }
      }
      g.strokeStyle = "rgba(40,40,36,0.65)"; g.lineWidth = 4;
      for (var y2 = 0; y2 <= s; y2 += rowH) { g.beginPath(); g.moveTo(0, y2); g.lineTo(s, y2); g.stroke(); }
      for (var i = 0; i < 1600; i++) {
        g.fillStyle = "rgba(60,60,52," + rand(0.08, 0.3) + ")";
        g.fillRect(rand(0, s), rand(0, s), rand(1, 4), rand(1, 4));
      }
      // трещины
      g.strokeStyle = "rgba(35,35,30,0.75)"; g.lineWidth = 2;
      for (var ck = 0; ck < 10; ck++) {
        var cx3 = rand(0, s), cy3 = rand(0, s);
        g.beginPath(); g.moveTo(cx3, cy3);
        for (var sg = 0; sg < 4; sg++) { cx3 += rand(-38, 38); cy3 += rand(-10, 42); g.lineTo(cx3, cy3); }
        g.stroke();
      }
    }, 1);
  }

  function barkTexture() {
    return makeCanvasTexture(1024, function (g, s) {
      g.fillStyle = "#6d4c2f"; g.fillRect(0, 0, s, s);
      for (var i = 0; i < 680; i++) {
        g.strokeStyle = ["#5d3d22", "#7d5a38", "#4c3018", "#86643f"][randInt(0, 3)];
        g.lineWidth = rand(3, 11);
        var x = rand(0, s);
        g.beginPath(); g.moveTo(x, 0);
        g.bezierCurveTo(x + rand(-16, 16), s * 0.33, x + rand(-16, 16), s * 0.66, x + rand(-10, 10), s);
        g.stroke();
      }
      // глубокие вертикальные трещины
      g.strokeStyle = "rgba(30,18,8,0.8)";
      for (var t = 0; t < 95; t++) {
        g.lineWidth = rand(3, 6);
        var tx = rand(0, s);
        g.beginPath(); g.moveTo(tx, rand(0, s * 0.4));
        g.lineTo(tx + rand(-14, 14), rand(s * 0.5, s));
        g.stroke();
      }
      // мох снизу
      for (var m = 0; m < 170; m++) {
        g.fillStyle = "rgba(70,110,55," + rand(0.15, 0.45) + ")";
        g.beginPath();
        g.ellipse(rand(0, s), rand(s * 0.55, s), rand(7, 26), rand(5, 15), rand(0, 3), 0, Math.PI * 2);
        g.fill();
      }
    }, 2);
  }

  // Плотная листва для крон деревьев
  function leafTexture() {
    return makeCanvasTexture(2048, function (g, s) {
      g.fillStyle = "#234d22"; g.fillRect(0, 0, s, s);
      var greens = ["#3f8f3a", "#57a34a", "#2e7031", "#6db355", "#478c3f", "#7fc267"];
      for (var i = 0; i < 3500; i++) {
        var x = rand(0, s), y = rand(0, s);
        var len = rand(34, 104), wid = len * rand(0.32, 0.5);
        var ang = rand(0, Math.PI * 2);
        g.save();
        g.translate(x, y); g.rotate(ang);
        g.fillStyle = greens[randInt(0, greens.length - 1)];
        g.beginPath();
        g.ellipse(0, 0, len / 2, wid / 2, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(20,50,18,0.55)"; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke();
        g.restore();
      }
      for (var hl = 0; hl < 450; hl++) {
        g.fillStyle = "rgba(190,240,170," + rand(0.12, 0.3) + ")";
        g.beginPath();
        g.ellipse(rand(0, s), rand(0, s), rand(5, 15), rand(3, 8), rand(0, 3), 0, Math.PI * 2);
        g.fill();
      }
    }, 1);
  }

  // Серая шерсть (окрашивается материалом монстра/рук)
  function furTexture() {
    return makeCanvasTexture(1024, function (g, s) {
      g.fillStyle = "#b9b9b9"; g.fillRect(0, 0, s, s);
      g.lineCap = "round";
      for (var i = 0; i < 8200; i++) {
        var x = rand(0, s), y = rand(0, s);
        var shade = randInt(0, 3);
        g.strokeStyle = ["#8f8f8f", "#d4d4d4", "#a5a5a5", "#e2e2e2"][shade];
        g.lineWidth = rand(2.4, 5.6);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + rand(-5, 5), y + rand(26, 60));
        g.stroke();
      }
      for (var p = 0; p < 75; p++) {
        g.fillStyle = "rgba(70,70,70," + rand(0.06, 0.16) + ")";
        g.beginPath();
        g.ellipse(rand(0, s), rand(0, s), rand(14, 44), rand(9, 20), rand(0, 3), 0, Math.PI * 2);
        g.fill();
      }
    }, 2);
  }

  function rippleTexture() {
    return makeCanvasTexture(256, function (g, s) {
      g.fillStyle = "#2f7fb8"; g.fillRect(0, 0, s, s);
      for (var i = 0; i < 90; i++) {
        g.strokeStyle = "rgba(220,245,255," + rand(0.15, 0.5) + ")";
        g.lineWidth = rand(1, 3);
        g.beginPath();
        g.arc(rand(0, s), rand(0, s), rand(4, 22), rand(0, 3), rand(3, 6));
        g.stroke();
      }
    }, 3);
  }

  function waterfallTexture() {
    var c = document.createElement("canvas");
    c.width = 128; c.height = 256;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 128, 256);
    for (var i = 0; i < 70; i++) {
      var x = rand(0, 128);
      g.strokeStyle = "rgba(190,230,255," + rand(0.25, 0.8) + ")";
      g.lineWidth = rand(1.5, 4.5);
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + rand(-4, 4), 256);
      g.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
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

  // Ветер в кронах: вершинный шейдер покачивает листву по мировой позиции
  function patchWind(mat, amp) {
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uWindTime = windUniform;
      shader.vertexShader = "uniform float uWindTime;\n" + shader.vertexShader.replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "vec4 wwp = modelMatrix * vec4(position, 1.0);",
        "#ifdef USE_INSTANCING",
        "wwp = modelMatrix * instanceMatrix * vec4(position, 1.0);",
        "#endif",
        "float leafBand = smoothstep(2.2, 6.5, wwp.y);",
        "float leafPh = wwp.x * 0.32 + wwp.z * 0.25;",
        "float leafSway = sin(uWindTime * 1.35 + leafPh) + 0.5 * sin(uWindTime * 2.6 + leafPh * 1.6);",
        "transformed.x += leafSway * " + amp.toFixed(3) + " * leafBand;",
        "transformed.z += leafSway * " + (amp * 0.6).toFixed(3) + " * leafBand;"
      ].join("\n"));
    };
    mat.customProgramCacheKey = function () { return "windleaf" + amp; };
  }

  // Граффити на стене: трафаретная надпись с потёками краски
  function graffitiTexture(text, color, withCrown) {
    var c = document.createElement("canvas");
    c.width = 1024; c.height = 320;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 1024, 320);
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "900 150px Arial, sans-serif";
    g.fillText(text, 512, 150);
    // потёки вниз от букв
    for (var d = 0; d < 26; d++) {
      var dx2 = rand(120, 900);
      var len = rand(18, 85);
      g.globalAlpha = rand(0.45, 0.9);
      g.fillRect(dx2, 215, rand(3, 7), len);
      g.beginPath();
      g.arc(dx2 + 2, 215 + len, rand(3, 6), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    if (withCrown) {
      // корона над надписью
      g.save();
      g.translate(512, 52);
      g.beginPath();
      g.moveTo(-58, 26); g.lineTo(-58, -18); g.lineTo(-30, 6); g.lineTo(0, -26);
      g.lineTo(30, 6); g.lineTo(58, -18); g.lineTo(58, 26);
      g.closePath();
      g.fill();
      g.restore();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // Сетка-решетка для клеток
  function cageTexture() {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(190,198,205,0.95)";
    g.lineWidth = 5;
    for (var x4 = 0; x4 <= 256; x4 += 32) {
      g.beginPath(); g.moveTo(x4, 0); g.lineTo(x4, 256); g.stroke();
      g.beginPath(); g.moveTo(0, x4); g.lineTo(256, x4); g.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  // Хвоя с прозрачным фоном: рваный силуэт еловых «юбок» вместо гладких конусов
  function pineNeedleTexture() {
    var c = document.createElement("canvas");
    c.width = 1024; c.height = 1024;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 512, 512);
    g.lineCap = "round";
    var darks = ["#14261a", "#1b3520", "#25452a", "#2f522f", "#1e3a22"];
    for (var i = 0; i < 2800; i++) {
      var x = rand(0, 1024), y = rand(-16, 1024);
      g.strokeStyle = darks[randInt(0, darks.length - 1)];
      g.lineWidth = rand(1.6, 3.4);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + rand(-5, 5), y + rand(13, 32), x + rand(-9, 9), y + rand(26, 66));
      g.stroke();
    }
    for (var b = 0; b < 150; b++) {
      var bx = rand(0, 1024), by = rand(0, 1024), ba = rand(0, Math.PI * 2), bl = rand(42, 105);
      g.strokeStyle = "rgba(38,28,18,0.85)";
      g.lineWidth = rand(2, 4);
      g.beginPath(); g.moveTo(bx, by);
      g.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
      g.stroke();
    }
    for (var hl = 0; hl < 450; hl++) {
      var hx = rand(0, 1024), hy = rand(0, 1024);
      g.strokeStyle = "rgba(110,160,90," + rand(0.25, 0.55) + ")";
      g.lineWidth = rand(1.1, 2);
      g.beginPath(); g.moveTo(hx, hy);
      g.lineTo(hx + rand(-4, 4), hy + rand(13, 32));
      g.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 2);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Листья с прозрачным фоном для «карточек» крон и кустов
  function leafCardTexture() {
    var c = document.createElement("canvas");
    c.width = 1024; c.height = 1024;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 512, 512);
    g.lineCap = "round";
    for (var tw = 0; tw < 46; tw++) {
      var tx = rand(0, 1024), ty = rand(0, 1024);
      g.strokeStyle = "rgba(52,38,24,0.8)";
      g.lineWidth = rand(1.5, 3);
      g.beginPath(); g.moveTo(tx, ty);
      g.lineTo(tx + rand(-95, 95), ty + rand(-95, 95));
      g.stroke();
    }
    var greens = ["#2a4f27", "#355f2f", "#40693a", "#4f7d40", "#243f21"];
    for (var i = 0; i < 440; i++) {
      var x = rand(0, 1024), y = rand(0, 1024);
      var len = rand(42, 108), wid = len * rand(0.34, 0.48), ang = rand(0, Math.PI * 2);
      g.save();
      g.translate(x, y); g.rotate(ang);
      g.fillStyle = greens[randInt(0, greens.length - 1)];
      g.beginPath(); g.ellipse(0, 0, len / 2, wid / 2, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(18,36,16,0.6)"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke();
      g.restore();
    }
    for (var hl2 = 0; hl2 < 100; hl2++) {
      g.fillStyle = "rgba(140,190,110," + rand(0.3, 0.6) + ")";
      g.beginPath();
      g.ellipse(rand(0, 1024), rand(0, 1024), rand(10, 24), rand(5, 12), rand(0, 3), 0, Math.PI * 2);
      g.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // Луна: диск с кратерами, тенью терминатора и мягким ореолом
  function moonTexture() {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 256, 256);
    var glow = g.createRadialGradient(128, 128, 70, 128, 128, 128);
    glow.addColorStop(0, "rgba(190,214,245,0.5)");
    glow.addColorStop(0.6, "rgba(160,190,230,0.16)");
    glow.addColorStop(1, "rgba(160,190,230,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 256);
    var disc = g.createRadialGradient(105, 100, 10, 128, 128, 76);
    disc.addColorStop(0, "#f6f9ff");
    disc.addColorStop(0.7, "#d3dfef");
    disc.addColorStop(1, "#a9bcd6");
    g.fillStyle = disc;
    g.beginPath(); g.arc(128, 128, 74, 0, Math.PI * 2); g.fill();
    g.save();
    g.beginPath(); g.arc(128, 128, 74, 0, Math.PI * 2); g.clip();
    for (var cr = 0; cr < 16; cr++) {
      var ca = rand(0, Math.PI * 2), cd = rand(0, 58);
      var cx5 = 128 + Math.cos(ca) * cd, cy5 = 128 + Math.sin(ca) * cd;
      g.fillStyle = "rgba(115,135,165," + rand(0.18, 0.38) + ")";
      g.beginPath(); g.arc(cx5, cy5, rand(3, 12), 0, Math.PI * 2); g.fill();
    }
    var term = g.createLinearGradient(40, 0, 190, 0);
    term.addColorStop(0, "rgba(35,50,75,0.34)");
    term.addColorStop(0.55, "rgba(35,50,75,0)");
    g.fillStyle = term;
    g.fillRect(40, 40, 170, 176);
    g.restore();
    g.strokeStyle = "rgba(240,248,255,0.75)";
    g.lineWidth = 2;
    g.beginPath(); g.arc(128, 128, 73, 0, Math.PI * 2); g.stroke();
    return new THREE.CanvasTexture(c);
  }

  // Слияние геометрий в один меш: тяжёлая детализация деревьев без тысячи вызовов отрисовки
  function hash3(x, y, z) {
    var s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return s - Math.floor(s);
  }
  function matAt(x, y, z, rx, ry, rz, sx, sy, sz) {
    var sc = sx === undefined ? 1 : sx;
    var m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
      new THREE.Vector3(sc, sy === undefined ? sc : sy, sz === undefined ? sc : sz)
    );
    return m;
  }
  function mergeTransformed(parts) {
    var pos = [], nor = [], uv = [];
    parts.forEach(function (p) {
      var g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      if (p.matrix) g.applyMatrix4(p.matrix);
      var pa = g.getAttribute("position"), na = g.getAttribute("normal"), ua = g.getAttribute("uv");
      for (var i = 0; i < pa.count; i++) {
        pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
        if (na) nor.push(na.getX(i), na.getY(i), na.getZ(i)); else nor.push(0, 1, 0);
        if (ua) uv.push(ua.getX(i), ua.getY(i)); else uv.push(0, 0);
      }
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return geo;
  }
  function jitterGeo(geo, amt, freq) {
    var p = geo.getAttribute("position");
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var lxz = Math.sqrt(x * x + z * z);
      if (lxz > 0.001) {
        var s = 1 + (hash3(x * freq, y * freq, z * freq) - 0.5) * amt;
        p.setX(i, x * s); p.setZ(i, z * s);
      }
      p.setY(i, y + (hash3(y * freq + 9.3, z * freq, x * freq) - 0.5) * amt * 0.4);
    }
    geo.computeVertexNormals();
    return geo;
  }
  function makeRockGeo(r) {
    var geo = new THREE.IcosahedronGeometry(r, 4);
    var p = geo.getAttribute("position");
    var v = new THREE.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // гладкий низкочастотный шум: камень бугристый, но без кристаллических граней
      var nse = Math.sin(v.x * 2.9 + 1.3) * Math.sin(v.y * 2.4 + 0.7)
        + 0.7 * Math.sin(v.z * 3.7 + v.x * 1.9 + 2.1)
        + 0.45 * Math.sin((v.x + v.y) * 5.3 + v.z * 1.7);
      v.multiplyScalar(1 + nse * 0.16);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    // склейка дублирующихся вершин граней -> настоящие гладкие нормали
    var src = geo.index ? geo.toNonIndexed() : geo;
    var sp = src.getAttribute("position"), su = src.getAttribute("uv");
    var keyMap = {}, posArr = [], uvArr = [], idxArr = [];
    for (var vi = 0; vi < sp.count; vi++) {
      var vx = sp.getX(vi), vy = sp.getY(vi), vz = sp.getZ(vi);
      var vu = su ? su.getX(vi) : 0, vv = su ? su.getY(vi) : 0;
      var key = Math.round(vx * 400) + "," + Math.round(vy * 400) + "," + Math.round(vz * 400) + "," + Math.round(vu * 200) + "," + Math.round(vv * 200);
      var id = keyMap[key];
      if (id === undefined) { id = posArr.length / 3; keyMap[key] = id; posArr.push(vx, vy, vz); uvArr.push(vu, vv); }
      idxArr.push(id);
    }
    var g2 = new THREE.BufferGeometry();
    g2.setAttribute("position", new THREE.Float32BufferAttribute(posArr, 3));
    if (su) g2.setAttribute("uv", new THREE.Float32BufferAttribute(uvArr, 2));
    g2.setIndex(idxArr);
    g2.computeVertexNormals();
    return g2;
  }

  // Витринная фиолетовая обезьяна в главном меню (сидит на постаменте в центре сцены)
  function buildShowGroup() {
    showGroup = new THREE.Group();
    showGroup.userData.showMonkey = true;
    var pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.95, 0.4, 20), MAT.wall.hall);
    pedestal.position.y = 0.2;
    showGroup.add(pedestal);
    var trim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.06, 12, 40), MAT.bananaGold);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.38;
    trim.userData.noCast = true;
    showGroup.add(trim);
    var keyLight = new THREE.PointLight(0xdfeaff, 1.15, 16, 1);
    keyLight.position.set(2.6, 3.6, 3.2);
    showGroup.add(keyLight);
    var rimLight = new THREE.PointLight(0x8b3ff5, 0.9, 14, 1);
    rimLight.position.set(-2.4, 2.2, -2.6);
    showGroup.add(rimLight);
    var warmLight = new THREE.PointLight(0xffc478, 0.5, 10, 1);
    warmLight.position.set(-2.8, 1.2, 2.4);
    showGroup.add(warmLight);
    var deco = makeMonsterMesh(0x8b3ff5, "gorilla");
    deco.root.scale.setScalar(1.12);
    deco.root.position.y = 0.4;
    deco.bodyG.position.y = 0.5;
    deco.legL.rotation.x = -1.5;
    deco.legR.rotation.x = -1.5;
    deco.armL.rotation.x = 0.5;
    deco.armR.rotation.x = 0.5;
    deco.headG.rotation.x = 0.22;
    if (deco.jaw) deco.jaw.rotation.x = 0.08;
    showGroup.add(deco.root);
    showMonkey = { head: deco.headG, jaw: deco.jaw, body: deco.bodyG };
    scene.add(showGroup);
  }

  // Градиент для лучей света: яркий сверху, сходит на нет вниз и по краям
  function shaftTexture() {
    var c = document.createElement("canvas");
    c.width = 64; c.height = 256;
    var g = c.getContext("2d");
    var grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = "destination-in";
    var grad2 = g.createLinearGradient(0, 0, 64, 0);
    grad2.addColorStop(0, "rgba(255,255,255,0)");
    grad2.addColorStop(0.5, "rgba(255,255,255,1)");
    grad2.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad2;
    g.fillRect(0, 0, 64, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function initMaterials() {
    function groundMat(kind) {
      var tex = groundTexture(kind);
      if (kind === "concrete" || kind === "concreteDark") {
        // мокрый бетон: блики ламп тянутся по полу
        return new THREE.MeshPhongMaterial({ map: tex, bumpMap: tex, bumpScale: 0.35, specular: 0x777777, shininess: 64 });
      }
      return new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: tex, bumpMap: tex, bumpScale: 0.5 });
    }
    MAT.ground = {
      grass: groundMat("grass"),
      sand: groundMat("sand"),
      dark: groundMat("dark"),
      lava: groundMat("lava"),
      concrete: groundMat("concrete"),
      concreteDark: groundMat("concreteDark")
    };
    var stoneTex = stoneTexture();
    stoneTex.repeat.set(3, 3);
    function wallMat(tint) {
      return new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.7, color: tint });
    }
    MAT.wall = {
      stone: wallMat(0x9aa48e),
      hall: wallMat(0xaeb6bc),
      corridor: wallMat(0x6e6e74),
      lab: wallMat(0x8fa8a0)
    };
    var leafTex = leafTexture();
    MAT.pineTex = pineNeedleTexture();
    MAT.leafCardTex = leafCardTexture();
    MAT.border = {
      forest: new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: leafTex, bumpMap: leafTex, bumpScale: 0.4, color: 0x4d6448 }),
      hall: new THREE.MeshLambertMaterial({ color: 0x3a4046 }),
      corridor: new THREE.MeshLambertMaterial({ color: 0x2c2c30 }),
      lab: new THREE.MeshLambertMaterial({ color: 0x24382f })
    };
    var barkTex = barkTexture();
    MAT.bark = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: barkTex, bumpMap: barkTex, bumpScale: 0.9 });
    MAT.leafA = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: leafTex, bumpMap: leafTex, bumpScale: 0.45, color: 0xffffff });
    MAT.leafB = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: leafTex, bumpMap: leafTex, bumpScale: 0.45, color: 0xcdf0c0 });
    MAT.leafC = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: leafTex, bumpMap: leafTex, bumpScale: 0.45, color: 0x6d8763 });
    MAT.pineNeedle = new THREE.MeshPhongMaterial({ specular: 0x0a0f0a, shininess: 6, map: MAT.pineTex, side: THREE.DoubleSide, alphaTest: 0.34, color: 0xc4cfbc });
    MAT.leafCard = new THREE.MeshPhongMaterial({ specular: 0x0a0f0a, shininess: 6, map: MAT.leafCardTex, side: THREE.DoubleSide, alphaTest: 0.34, color: 0xbcc9b2 });
    MAT.tuftDry = new THREE.MeshLambertMaterial({ color: 0xa8905a });
    MAT.rock = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.6, color: 0x9aa294 });
    MAT.rockDark = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.6, color: 0x4c545e });
    MAT.mountain = new THREE.MeshLambertMaterial({ color: 0x232f3c });
    var furTex = furTexture();
    MAT.furTex = furTex;
    MAT.fur = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: furTex, bumpMap: furTex, bumpScale: 0.55, color: SKINS[settings.skin].color });
    MAT.skin = new THREE.MeshLambertMaterial({ color: 0xa99a8c });
    MAT.banana = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x554400 });
    MAT.bananaGold = new THREE.MeshLambertMaterial({ color: 0xffc93f, emissive: 0xaa7300 });
    MAT.coconut = new THREE.MeshLambertMaterial({ color: 0x6d4c2f });
    MAT.stem = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
    MAT.tooth = new THREE.MeshLambertMaterial({ color: 0xf5efdd });
    MAT.mouth = new THREE.MeshBasicMaterial({ color: 0x14090a });
    MAT.belly = new THREE.MeshLambertMaterial({ color: 0xbdbdb4 });
    MAT.tongue = new THREE.MeshLambertMaterial({ color: 0xd66a7e });
    MAT.shadowBlob = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false });
    MAT.flameOuter = new THREE.MeshBasicMaterial({ color: 0xff8c2a, transparent: true, opacity: 0.9 });
    MAT.flameInner = new THREE.MeshBasicMaterial({ color: 0xffd23f });
    MAT.crystal = [
      new THREE.MeshBasicMaterial({ color: 0x53e9ff }),
      new THREE.MeshBasicMaterial({ color: 0xb388ff }),
      new THREE.MeshBasicMaterial({ color: 0xff8fb2 })
    ];
    MAT.lavaTex = groundTexture("lava");
    MAT.lavaTex.repeat.set(2, 2);
    MAT.lavaPool = new THREE.MeshBasicMaterial({ map: MAT.lavaTex, color: 0xff9a3d });
    MAT.toxicPool = new THREE.MeshBasicMaterial({ map: MAT.lavaTex, color: 0x2fae7d });
    MAT.toxicInner = new THREE.MeshBasicMaterial({ color: 0x35ffb0 });
    MAT.lavaInner = new THREE.MeshBasicMaterial({ color: 0xffb03a });
    MAT.pondTex = rippleTexture();
    MAT.pond = new THREE.MeshPhongMaterial({
      map: MAT.pondTex, color: 0xbfe8ff, specular: 0x99ddff, shininess: 130,
      transparent: true, opacity: 0.88
    });
    // лужи с лунными отражениями
    MAT.puddle = new THREE.MeshPhongMaterial({
      map: MAT.pondTex, color: 0x2a3d52, specular: 0xcfe2ff, shininess: 220,
      transparent: true, opacity: 0.92
    });
    MAT.fallTex = waterfallTexture();
    MAT.shaftTex = shaftTexture();
    MAT.crate = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0, map: barkTex, bumpMap: barkTex, bumpScale: 0.4, color: 0xb08a5a });
    MAT.barrel = new THREE.MeshPhongMaterial({ color: 0x55483a, specular: 0x2a2a2a, shininess: 22 });
    MAT.cageTex = cageTexture();
    MAT.graffitiMonkeys = graffitiTexture("MONKEYS", "#e8ecef", true);
    MAT.graffitiRun = graffitiTexture("RUN →", "#ff3524", false);
    MAT.redLamp = new THREE.MeshBasicMaterial({ color: 0xff2a18 });
    MAT.panelLight = new THREE.MeshBasicMaterial({ color: 0xf2f7ff });
    MAT.waterfall = new THREE.MeshBasicMaterial({
      map: MAT.fallTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false
    });
    MAT.cloud = new THREE.MeshLambertMaterial({ color: 0x54657a, emissive: 0x0b1018 });
    MAT.glowTex = glowTexture();
    MAT.butterfly = [
      new THREE.MeshBasicMaterial({ color: 0xff8fb2, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: 0x6db3ff, side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide })
    ];
    // HD-чёткость текстур под острым углом зрения (анизотропная фильтрация)
    try {
      var maxAniso = 4;
      if (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy) {
        maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      }
      [MAT.ground.grass, MAT.ground.sand, MAT.ground.dark, MAT.ground.lava,
       MAT.wall.stone, MAT.bark, MAT.leafA, MAT.rock, MAT.rockDark, MAT.fur, MAT.pineNeedle, MAT.leafCard].forEach(function (m) {
        if (m && m.map) { m.map.anisotropy = maxAniso; m.map.needsUpdate = true; }
      });
      if (MAT.pondTex) { MAT.pondTex.anisotropy = maxAniso; MAT.pondTex.needsUpdate = true; }
    } catch (e) {}
    // кроны и кусты дышат на ветру
    patchWind(MAT.leafA, 0.055);
    patchWind(MAT.leafB, 0.055);
    patchWind(MAT.leafC, 0.055);
    patchWind(MAT.border.forest, 0.04);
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
    if (renderer) {
      var exposures = { forest: 1.04, hall: 1.08, corridor: 1.25, lab: 1.05 };
      renderer.toneMappingExposure = exposures[loc.id] || 1.1;
    }
    startAmbience(loc.id);
    if (lanternLight) lanternLight.visible = !!loc.lantern;
    if (sunSprite) {
      sunSprite.material.color.setHex(loc.sunTint);
      sunSprite.visible = loc.id !== "corridor" && loc.id !== "forest";
    }
    if (moonSprite) moonSprite.visible = loc.ground === "grass";
    if (starPoints) starPoints.visible = loc.ground === "grass";
    updateSkyColors();
  }

  function initThree() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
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
    sunLight.shadow.mapSize.set(qualityHigh ? 2048 : 1024, qualityHigh ? 2048 : 1024);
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

    // луна с кратерами и звёздное небо (ночной лес)
    moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTexture(), color: 0xdfeaff, transparent: true, depthWrite: false, fog: false
    }));
    moonSprite.scale.set(17, 17, 1);
    moonSprite.renderOrder = -89;
    moonSprite.userData.noShadow = true;
    scene.add(moonSprite);
    (function () {
      var sn = 650, spos = new Float32Array(sn * 3);
      for (var si4 = 0; si4 < sn; si4++) {
        var sa4 = rand(0, Math.PI * 2), se4 = Math.acos(rand(0.06, 1));
        var sr4 = 98;
        spos[si4 * 3] = Math.cos(sa4) * Math.sin(se4) * sr4;
        spos[si4 * 3 + 1] = Math.cos(se4) * sr4;
        spos[si4 * 3 + 2] = Math.sin(sa4) * Math.sin(se4) * sr4;
      }
      var sgeo = new THREE.BufferGeometry();
      sgeo.setAttribute("position", new THREE.BufferAttribute(spos, 3));
      starPoints = new THREE.Points(sgeo, new THREE.PointsMaterial({
        color: 0xaac4e8, size: 1.15, sizeAttenuation: true,
        transparent: true, opacity: 0.85, depthWrite: false, fog: false
      }));
      starPoints.frustumCulled = false;
      starPoints.renderOrder = -95;
      scene.add(starPoints);
    })();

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
    if (qualityMode === "ultra" && renderer.setPixelRatio) renderer.setPixelRatio(computePixelRatio());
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

  // Пиксельное соотношение рендера. «Ультра» — суперсемплинг до длинной стороны 3840px (4K UHD):
  // картинка рендерится в 4K и уменьшается под экран — резко и без ступенек.
  function computePixelRatio() {
    var dpr = window.devicePixelRatio || 1;
    if (qualityMode === "low" || perfStage >= 2) return Math.min(dpr, 1.5);
    if (qualityMode === "ultra") {
      var longEdge = perfStage === 1 ? 2560 : 3840;
      var cssLong = Math.max(window.innerWidth || 960, window.innerHeight || 540);
      var pr4k = longEdge / Math.max(1, cssLong);
      // не ниже родного разрешения экрана, но не выше 6x — иначе перегрев и вылеты
      return clamp(Math.max(pr4k, Math.min(dpr, 3)), 1, 6);
    }
    if (perfStage === 1) return 2;
    return Math.min(dpr, 3);
  }

  function applyQualityMode(mode, resetPerf) {
    if (mode !== "ultra" && mode !== "high" && mode !== "low") mode = "high";
    qualityMode = mode;
    qualityHigh = mode !== "low";
    if (resetPerf) { perfStage = 0; perfToastShown = false; perfStep = 0; perfAccum = 0; perfFrames = 0; }
    settings.quality = mode;
    saveSettings();
    if (!renderer) return;
    renderer.setPixelRatio(computePixelRatio());
    var needsUpdate = renderer.shadowMap.enabled !== qualityHigh;
    renderer.shadowMap.enabled = qualityHigh;
    if (sunLight) {
      sunLight.castShadow = qualityHigh;
      var shSize = mode === "ultra" ? 4096 : (qualityHigh ? 2048 : 1024);
      if (sunLight.shadow.mapSize.x !== shSize) {
        sunLight.shadow.mapSize.set(shSize, shSize);
        if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      }
    }
    fxLights.forEach(function (l) { l.visible = qualityHigh; });
    applyShadowFlags(needsUpdate);
    renderSettingsUI();
  }

  function applyQuality(high) {
    applyQualityMode(high ? "high" : "low", !!high);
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
    smokePuffs = []; mistSprites = []; birds = []; shafts = []; cagedHeads = []; fogSprites = [];
    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    applyTheme(loc);

    var ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF * 2 + 80, WORLD_HALF * 2 + 80), MAT.ground[loc.ground]);
    ground.rotation.x = -Math.PI / 2;
    ground.userData.noCast = true;
    worldGroup.add(ground);

    // облака
    for (var ci = 0; ci < 7; ci++) {
      var cloud = new THREE.Group();
      for (var cj = 0; cj < 4; cj++) {
        var puff = new THREE.Mesh(new THREE.SphereGeometry(rand(2.2, 4.2), 16, 12), MAT.cloud);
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
        var x = rand(-WORLD_HALF + 1.5, WORLD_HALF - 1.5), z = rand(-WORLD_HALF + 1.5, WORLD_HALF - 1.5);
        if (farEnough(x, z, spacing)) return { x: x, z: z };
      }
      return null;
    }

    // --- Достопримечательности локаций (фиксированные точки) ---
    function landmarkSpot(x, z, r) {
      circleColliders.push({ x: x, z: z, r: r });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }
    // объёмный луч света (аддитивный конус с градиентом)
    function makeLightShaft(x, z, topY, height, radius, color, tilt, baseOpacity) {
      var geo = new THREE.CylinderGeometry(radius * 0.5, radius, height, 12, 1, true);
      var mat = new THREE.MeshBasicMaterial({
        map: MAT.shaftTex, color: color, transparent: true, opacity: baseOpacity,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
      });
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x, topY - height / 2, z);
      m.rotation.z = tilt;
      m.userData.noShadow = true;
      m.userData.noCast = true;
      m.userData.shaft = true;
      worldGroup.add(m);
      shafts.push({ mesh: m, mat: mat, base: baseOpacity, phase: rand(0, 9) });
    }
    // клетка с решёткой (иногда с сидящей обезьяной внутри)
    function makeCage(x, z, rotY, withMonkey, tint) {
      var g = new THREE.Group();
      var postGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6);
      [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(function (pc) {
        var post = new THREE.Mesh(postGeo, MAT.barrel);
        post.position.set(pc[0], 1.35, pc[1]);
        g.add(post);
      });
      var topFrame = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 2.9), MAT.barrel);
      topFrame.position.y = 2.72;
      g.add(topFrame);
      var botFrame = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 2.9), MAT.barrel);
      botFrame.position.y = 0.06;
      g.add(botFrame);
      var gridMat = new THREE.MeshBasicMaterial({ map: MAT.cageTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.08 });
      var side1 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.5), gridMat);
      side1.position.set(0, 1.35, 1.3);
      g.add(side1);
      var side2 = side1.clone();
      side2.position.z = -1.3;
      side2.rotation.y = Math.PI;
      g.add(side2);
      var side3 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.5), gridMat);
      side3.position.set(1.3, 1.35, 0);
      side3.rotation.y = Math.PI / 2;
      g.add(side3);
      var side4 = side3.clone();
      side4.position.x = -1.3;
      side4.rotation.y = -Math.PI / 2;
      g.add(side4);
      if (withMonkey) {
        var deco = makeMonsterMesh(tint, "gorilla");
        deco.root.scale.setScalar(0.92);
        deco.root.position.y = 0.05;
        deco.bodyG.position.y = 0.48;
        deco.legL.rotation.x = -1.5;
        deco.legR.rotation.x = -1.5;
        deco.armL.rotation.x = 0.55;
        deco.armR.rotation.x = 0.55;
        deco.headG.rotation.x = 0.38;
        if (deco.jaw) deco.jaw.rotation.x = 0.06;
        g.add(deco.root);
        cagedHeads.push({ head: deco.headG, jaw: deco.jaw, phase: rand(0, 9) });
      } else {
        var innerCrate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), MAT.crate);
        innerCrate.position.set(0.4, 0.45, 0.2);
        innerCrate.rotation.y = 0.4;
        g.add(innerCrate);
      }
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      g.userData.cage = true;
      worldGroup.add(g);
      landmarkSpot(x, z, 2.0);
    }
    // горы на горизонте (в пещере скрыты туманом)
    for (var mi2 = 0; mi2 < 9; mi2++) {
      var ma = (mi2 / 9) * Math.PI * 2 + rand(-0.15, 0.15);
      var md = rand(58, 86);
      var mh = rand(16, 31);
      var mountain = new THREE.Mesh(jitterGeo(new THREE.ConeGeometry(rand(13, 22), mh, 13, 4), 0.16, 0.35), MAT.mountain);
      mountain.position.set(Math.cos(ma) * md, mh / 2 - 3, Math.sin(ma) * md);
      mountain.rotation.y = rand(0, 3);
      mountain.userData.noCast = true;
      worldGroup.add(mountain);
    }
    if (loc.id === "lab") {
      // вольеры с обезьянами и паровыми вентилями
      makeCage(26, -22, Math.atan2(-26, 22), true, 0x7b2ff2);
      makeCage(37, -31, Math.atan2(-37, 31) + 0.3, false, 0x7b2ff2);
      makeCage(-28, 24, Math.atan2(28, -24), true, 0xd92b2b);
      var cageLight = new THREE.PointLight(0xbfe8ff, 0.9, 18, 1);
      cageLight.position.set(26, 4.2, -22);
      cageLight.visible = qualityHigh;
      worldGroup.add(cageLight);
      fxLights.push(cageLight);
      // бочки с химией
      [[30.5, -19], [31.4, -18.2], [-24, 27]].forEach(function (bp2) {
        var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12), MAT.barrel);
        barrel.position.set(bp2[0], 0.53, bp2[1]);
        worldGroup.add(barrel);
        circleColliders.push({ x: bp2[0], z: bp2[1], r: 0.55 });
        placedPts.push({ x: bp2[0], z: bp2[1] });
      });
      // паровые вентили
      [[20, -27], [-20, 17]].forEach(function (vp) {
        var vent = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.9, 10), MAT.barrel);
        vent.position.set(vp[0], 0.45, vp[1]);
        worldGroup.add(vent);
        circleColliders.push({ x: vp[0], z: vp[1], r: 0.7 });
        placedPts.push({ x: vp[0], z: vp[1] });
        for (var sm2 = 0; sm2 < 4; sm2++) {
          var puffMat2 = new THREE.SpriteMaterial({
            map: MAT.glowTex, color: 0x9fd8c8, transparent: true, opacity: 0.3, depthWrite: false
          });
          var puff2 = new THREE.Sprite(puffMat2);
          var pscale2 = rand(1.8, 3);
          puff2.scale.set(pscale2, pscale2, 1);
          puff2.position.set(vp[0], 1.2, vp[1]);
          worldGroup.add(puff2);
          smokePuffs.push({
            sprite: puff2, phase: rand(0, 9), baseScale: pscale2,
            bx: vp[0], bz: vp[1], by: 1.2, maxOp: 0.3
          });
        }
      });
    }
    if (loc.id === "hall") {
      // главная клетка зала: фиолетовая обезьяна за решёткой
      makeCage(26, 22, Math.atan2(-26, -22), true, 0x7b2ff2);
      var hallLight = new THREE.PointLight(0xdfeaf5, 1.0, 18, 1);
      hallLight.position.set(26, 4.4, 22);
      hallLight.visible = qualityHigh;
      worldGroup.add(hallLight);
      fxLights.push(hallLight);
      // штабель ящиков рядом
      [[22.4, 25.2], [23.4, 25.6], [22.9, 25.3]].forEach(function (cp, ci3) {
        var crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), MAT.crate);
        crate.position.set(cp[0], ci3 === 2 ? 1.65 : 0.55, cp[1]);
        crate.rotation.y = 0.3 + ci3 * 0.15;
        worldGroup.add(crate);
      });
      landmarkSpot(22.9, 25.4, 1.2);
    }
    if (loc.id === "forest" && loc.decor === "pond") {
      // сторожевая башня с тёплым светом в окне
      var tower = new THREE.Group();
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (lp) {
        var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.6, 10), MAT.bark);
        leg.position.set(lp[0] * 0.95, 2.7, lp[1] * 0.95);
        leg.rotation.z = -lp[0] * 0.1;
        leg.rotation.x = lp[1] * 0.1;
        tower.add(leg);
      });
      [1.8, 3.5].forEach(function (by3) {
        var ring1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.12), MAT.bark);
        ring1.position.set(0, by3, 1.02);
        tower.add(ring1);
        var ring2 = ring1.clone();
        ring2.position.z = -1.02;
        tower.add(ring2);
        var ring3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.1), MAT.bark);
        ring3.position.set(1.02, by3, 0);
        tower.add(ring3);
        var ring4 = ring3.clone();
        ring4.position.x = -1.02;
        tower.add(ring4);
      });
      var platform = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 2.6), MAT.crate);
      platform.position.y = 5.35;
      tower.add(platform);
      var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 1.9), MAT.bark);
      cabin.position.y = 6.3;
      tower.add(cabin);
      var winMat = new THREE.MeshBasicMaterial({ color: 0xffc478 });
      var winF = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65), winMat);
      winF.position.set(0, 6.35, 0.96);
      winF.userData.noCast = true;
      tower.add(winF);
      var winS = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55), winMat);
      winS.position.set(0.96, 6.35, 0);
      winS.rotation.y = Math.PI / 2;
      winS.userData.noCast = true;
      tower.add(winS);
      var roof = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.05, 4), MAT.rockDark);
      roof.position.y = 7.65;
      roof.rotation.y = Math.PI / 4;
      tower.add(roof);
      var towerGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: MAT.glowTex, color: 0xffb45e, transparent: true, opacity: 0.38,
        depthWrite: false, blending: THREE.AdditiveBlending
      }));
      towerGlow.scale.set(4.2, 4.2, 1);
      towerGlow.position.set(0, 6.3, 1.5);
      tower.add(towerGlow);
      var towerLight = new THREE.PointLight(0xffb45e, 1.0, 17, 1);
      towerLight.position.set(0, 6.2, 1.8);
      towerLight.visible = qualityHigh;
      tower.add(towerLight);
      fxLights.push(towerLight);
      tower.position.set(14, 0, -14);
      tower.rotation.y = Math.atan2(-14, 14);
      worldGroup.add(tower);
      landmarkSpot(14, -14, 2.1);

      // вход в пещеру: скальная арка с тёплым светом внутри
      var entrance = new THREE.Group();
      [-1.9, 1.9].forEach(function (rx) {
        var rockSide = new THREE.Mesh(makeRockGeo(rand(1.9, 2.3)), MAT.rockDark);
        rockSide.position.set(rx, 1.4, 0);
        rockSide.scale.y = 1.25;
        entrance.add(rockSide);
      });
      var archTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.3, 2.2), MAT.rockDark);
      archTop.position.set(0, 3.6, 0);
      archTop.rotation.z = 0.06;
      entrance.add(archTop);
      var holeDark = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.1),
        new THREE.MeshBasicMaterial({ color: 0x020304 }));
      holeDark.position.set(0, 1.55, -0.9);
      holeDark.userData.noCast = true;
      entrance.add(holeDark);
      var entGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: MAT.glowTex, color: 0xff9a4d, transparent: true, opacity: 0.34,
        depthWrite: false, blending: THREE.AdditiveBlending
      }));
      entGlow.scale.set(4.4, 3.2, 1);
      entGlow.position.set(0, 1.8, 0.4);
      entrance.add(entGlow);
      var entLight = new THREE.PointLight(0xff9a4d, 0.75, 11, 1);
      entLight.position.set(0, 1.8, 1.2);
      entLight.visible = qualityHigh;
      entrance.add(entLight);
      fxLights.push(entLight);
      entrance.position.set(-20, 0, -16);
      entrance.rotation.y = Math.atan2(20, 16);
      worldGroup.add(entrance);
      landmarkSpot(-20, -16, 2.8);

      // кольцо тёмных сосен за границей мира (слиты в 2 меша — тяжёлый силуэт без тысяч вызовов)
      var farBark = [], farNeedle = [];
      for (var pr2 = 0; pr2 < 26; pr2++) {
        var pa = (pr2 / 26) * Math.PI * 2 + rand(-0.08, 0.08);
        var pd2 = rand(42, 54);
        var ph3 = rand(10, 17);
        var pfx = Math.cos(pa) * pd2, pfz = Math.sin(pa) * pd2;
        farBark.push({ geo: new THREE.CylinderGeometry(0.22, 0.5, ph3 * 0.34, 10), matrix: matAt(pfx, ph3 * 0.17, pfz) });
        for (var fti = 0; fti < 3; fti++) {
          var ftr = (1 - fti / 3) * rand(2.2, 3.0) + 0.7;
          var fth = ph3 * 0.36;
          var fty = ph3 * (0.26 + fti * 0.2);
          farNeedle.push({
            geo: jitterGeo(new THREE.ConeGeometry(ftr, fth, 18, 3, true), 0.3, 1.1),
            matrix: matAt(pfx, fty + fth / 2, pfz, 0, rand(0, 3), 0)
          });
        }
      }
      var farBarkMesh = new THREE.Mesh(mergeTransformed(farBark), MAT.bark);
      farBarkMesh.userData.noShadow = true;
      farBarkMesh.userData.noCast = true;
      worldGroup.add(farBarkMesh);
      var farNeedleMesh = new THREE.Mesh(mergeTransformed(farNeedle), MAT.pineNeedle);
      farNeedleMesh.userData.noShadow = true;
      farNeedleMesh.userData.noCast = true;
      farNeedleMesh.userData.heavyPine = true;
      worldGroup.add(farNeedleMesh);
    }
    if (loc.id === "forest" && loc.decor === "candles") {
      // камин с тёплым огнём
      var fireplace = new THREE.Group();
      var fpBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 1.1), MAT.wall.hall);
      fpBody.position.y = 1.3;
      fireplace.add(fpBody);
      var fpHole = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.4), new THREE.MeshBasicMaterial({ color: 0x1a0d05 }));
      fpHole.position.set(0, 0.85, 0.56);
      fpHole.userData.noCast = true;
      fireplace.add(fpHole);
      var fpFlame = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAT.glowTex, color: 0xff8c3a, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
      fpFlame.scale.set(1.9, 1.5, 1);
      fpFlame.position.set(0, 0.9, 0.75);
      fpFlame.userData.noCast = true;
      fireplace.add(fpFlame);
      var fpLight = new THREE.PointLight(0xff9a4d, 1.1, 16, 1);
      fpLight.position.set(0, 1.6, 1.6);
      fpLight.visible = qualityHigh;
      fireplace.add(fpLight);
      fxLights.push(fpLight);
      fireplace.position.set(16, 0, -18);
      fireplace.rotation.y = Math.atan2(-16, 18);
      worldGroup.add(fireplace);
      landmarkSpot(16, -18, 2.2);
      // обеденный стол со свечами
      var table = new THREE.Group();
      var tableTop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 1.8), MAT.crate);
      tableTop.position.y = 1.0;
      table.add(tableTop);
      [[-1.8, -0.7], [1.8, -0.7], [-1.8, 0.7], [1.8, 0.7]].forEach(function (lp2) {
        var leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.0, 10), MAT.bark);
        leg2.position.set(lp2[0], 0.5, lp2[1]);
        table.add(leg2);
      });
      for (var cd2 = 0; cd2 < 5; cd2++) {
        var cand2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, rand(0.25, 0.5), 10), MAT.tooth);
        cand2.position.set(rand(-1.8, 1.8), 1.25, rand(-0.6, 0.6));
        cand2.userData.noCast = true;
        table.add(cand2);
        var cgl2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAT.glowTex, color: 0xffc478, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
        cgl2.scale.set(0.85, 0.85, 1);
        cgl2.position.copy(cand2.position);
        cgl2.position.y += 0.35;
        cgl2.userData.noCast = true;
        table.add(cgl2);
      }
      var tableLight = new THREE.PointLight(0xffb45e, 0.9, 13, 1);
      tableLight.position.set(0, 2.2, 0);
      tableLight.visible = qualityHigh;
      table.add(tableLight);
      fxLights.push(tableLight);
      table.position.set(-18, 0, 14);
      table.rotation.y = 0.5;
      worldGroup.add(table);
      landmarkSpot(-18, 14, 2.4);
      // люстра над залом
      var chand = new THREE.Group();
      var ringC = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 10, 28), MAT.bananaGold);
      chand.add(ringC);
      var chainC = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 8), MAT.barrel);
      chainC.position.y = 1.8;
      chainC.userData.noCast = true;
      chand.add(chainC);
      for (var ch2 = 0; ch2 < 8; ch2++) {
        var ca2 = (ch2 / 8) * Math.PI * 2;
        var cc2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 10), MAT.tooth);
        cc2.position.set(Math.cos(ca2) * 1.5, 0.22, Math.sin(ca2) * 1.5);
        cc2.userData.noCast = true;
        chand.add(cc2);
        var cg2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAT.glowTex, color: 0xffd9a0, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
        cg2.scale.set(1.1, 1.1, 1);
        cg2.position.set(Math.cos(ca2) * 1.5, 0.55, Math.sin(ca2) * 1.5);
        cg2.userData.noCast = true;
        chand.add(cg2);
      }
      var chandLight = new THREE.PointLight(0xffc98a, 1.0, 18, 1);
      chandLight.position.y = -0.3;
      chandLight.visible = qualityHigh;
      chand.add(chandLight);
      fxLights.push(chandLight);
      chand.position.set(7, 5.4, -9);
      chand.userData.chandelier = true;
      worldGroup.add(chand);
    }
    if (loc.id === "corridor") {
      // стена с неоновым граффити RUN и красной подсветкой
      var runWallG = new THREE.Group();
      var runPanel = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 0.7), MAT.wall.corridor);
      runPanel.position.y = 2.1;
      runWallG.add(runPanel);
      var runGraf = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.4),
        new THREE.MeshBasicMaterial({ map: MAT.graffitiRun, transparent: true }));
      runGraf.position.set(0, 2.2, 0.37);
      runGraf.userData.noCast = true;
      runWallG.add(runGraf);
      var runGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: MAT.glowTex, color: 0xff3524, transparent: true, opacity: 0.4,
        depthWrite: false, blending: THREE.AdditiveBlending
      }));
      runGlow.scale.set(9, 4.2, 1);
      runGlow.position.set(0, 2.1, 1.1);
      runWallG.add(runGlow);
      var runLight = new THREE.PointLight(0xff2a18, 1.15, 15, 1);
      runLight.position.set(0, 2.4, 1.6);
      runLight.visible = qualityHigh;
      runWallG.add(runLight);
      fxLights.push(runLight);
      runWallG.position.set(24, 0, -26);
      runWallG.rotation.y = Math.atan2(-15, 17);
      worldGroup.add(runWallG);
      landmarkSpot(24, -26, 2.6);
    }

    // лучи света по локациям
    if (loc.id === "corridor") {
      makeLightShaft(24, -26, 9.5, 9, 1.8, 0xff7a68, 0.16, 0.16);
      makeLightShaft(-2, 3, 10, 10, 2.2, 0xd8e4ee, -0.1, 0.10);
      makeLightShaft(-16, 12, 10, 10, 1.8, 0xff6a5e, 0.12, 0.13);
    } else if (loc.id === "hall") {
      makeLightShaft(22, 18, 11, 11, 2.0, 0xdfeaf5, 0.18, 0.12);
      makeLightShaft(-12, -10, 11, 11, 2.4, 0xd8e4ee, 0.14, 0.10);
    } else if (loc.id === "forest") {
      makeLightShaft(6, -6, 10, 10, 2.0, 0xcfe0ff, 0.3, 0.12);
      makeLightShaft(-14, 12, 10, 10, 1.7, 0xbcd4f5, 0.36, 0.10);
      makeLightShaft(-19, -14, 9, 9, 1.6, 0xffd9a8, 0.2, 0.14);
    } else if (loc.id === "lab") {
      makeLightShaft(26, -22, 10, 10, 2.4, 0x9fe8c8, 0.16, 0.12);
    }

    // Пучок листьев: несколько сплющенных сфер вокруг точки
    function makeCanopy(cx, cy, cz, spread, mat) {
      var g = new THREE.Group();
      var blobs = 4 + randInt(0, 2);
      for (var i = 0; i < blobs; i++) {
        var r = (0.9 + Math.random() * 0.7) * spread;
        var blob = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 7), mat);
        blob.position.set(
          cx + rand(-spread, spread) * 0.75,
          cy + rand(-0.35, 0.55) * spread,
          cz + rand(-spread, spread) * 0.75
        );
        blob.scale.y = rand(0.62, 0.85);
        blob.rotation.y = rand(0, 3);
        blob.userData.noShadow = true;
        g.add(blob);
      }
      return g;
    }

    function makeBranch(from, to, r) {
      var dir = new THREE.Vector3().subVectors(to, from);
      var len = dir.length();
      var b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r, len, 6), MAT.bark);
      b.position.copy(from).addScaledVector(dir, 0.5);
      b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      return b;
    }

    function makeLeafyTree(x, z) {
      var tree = new THREE.Group();
      var h = rand(4.2, 6.2);
      var lean = rand(-0.09, 0.09);
      var barkParts = [], leafParts = [];
      barkParts.push({ geo: new THREE.CylinderGeometry(0.24, 0.5, h, 14), matrix: matAt(lean * h * 0.4, h / 2, 0, 0, 0, lean) });
      barkParts.push({ geo: new THREE.CylinderGeometry(0.5, 0.95, 0.8, 14), matrix: matAt(0, 0.4, 0) });
      // корни-лапы
      for (var rd2 = 0; rd2 < 5; rd2++) {
        var ra2 = (rd2 / 5) * Math.PI * 2 + rand(-0.3, 0.3);
        var rm3 = new THREE.Matrix4().makeTranslation(Math.cos(ra2) * 0.55, 0.3, Math.sin(ra2) * 0.55);
        rm3.multiply(new THREE.Matrix4().makeRotationY(-ra2));
        rm3.multiply(new THREE.Matrix4().makeRotationZ(1.15));
        barkParts.push({ geo: new THREE.ConeGeometry(0.17, rand(0.9, 1.4), 10), matrix: rm3 });
      }
      var topX = lean * h;
      for (var br2 = 0; br2 < 4; br2++) {
        var ba4 = rand(0, Math.PI * 2);
        var bFrom = new THREE.Vector3(topX * 0.8, h * rand(0.72, 0.88), 0);
        var bTo2 = new THREE.Vector3(topX + Math.cos(ba4) * rand(0.9, 1.8), h + rand(0.7, 1.7), Math.sin(ba4) * rand(0.9, 1.8));
        var bDir2 = new THREE.Vector3().subVectors(bTo2, bFrom);
        var bMid2 = new THREE.Vector3().addVectors(bFrom, bTo2).multiplyScalar(0.5);
        var bQuat2 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bDir2.clone().normalize());
        barkParts.push({
          geo: new THREE.CylinderGeometry(0.06, 0.13, bDir2.length(), 10),
          matrix: new THREE.Matrix4().compose(bMid2, bQuat2, new THREE.Vector3(1, 1, 1))
        });
      }
      // крона из десятков перекрёстных карточек листьев — объём и рваный силуэт
      var canR = rand(1.7, 2.3);
      for (var lc = 0; lc < 38; lc++) {
        var th4 = rand(0, Math.PI * 2), ph4 = Math.acos(rand(-1, 1)), rr4 = Math.pow(Math.random(), 0.55);
        var px4 = topX + Math.cos(th4) * Math.sin(ph4) * rr4 * canR;
        var py4 = h + 1.55 + Math.cos(ph4) * rr4 * canR * 0.62;
        var pz4 = Math.sin(th4) * Math.sin(ph4) * rr4 * canR;
        var ls4 = rand(1.7, 2.9);
        leafParts.push({
          geo: new THREE.PlaneGeometry(1, 1),
          matrix: matAt(px4, py4, pz4, rand(0, 3.14), rand(0, 3.14), rand(0, 3.14), ls4, ls4 * rand(0.65, 0.9), ls4)
        });
      }
      var barkMesh2 = new THREE.Mesh(mergeTransformed(barkParts), MAT.bark);
      tree.add(barkMesh2);
      var leafMesh = new THREE.Mesh(mergeTransformed(leafParts), MAT.leafCard);
      leafMesh.userData.noShadow = true;
      leafMesh.userData.heavyCanopy = true;
      tree.add(leafMesh);
      tree.position.set(x, 0, z);
      tree.rotation.y = rand(0, Math.PI * 2);
      worldGroup.add(tree);
      addBlobShadow(worldGroup, x + 0.7, z + 0.5, 2.1);
      circleColliders.push({ x: x, z: z, r: 0.62 });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }

    function makePineTree(x, z) {
      var tree = new THREE.Group();
      var h = rand(5.2, 8.4);
      var lean = rand(-0.07, 0.07), leanA = rand(0, Math.PI * 2);
      var lx = Math.cos(leanA) * lean * h, lz = Math.sin(leanA) * lean * h;
      var barkParts = [], needleParts = [];
      // ствол с сужением и корневым наплывом
      barkParts.push({ geo: new THREE.CylinderGeometry(0.15, 0.38, h, 14), matrix: matAt(lx * 0.5, h / 2, lz * 0.5, lz * 0.1, 0, -lx * 0.1) });
      barkParts.push({ geo: new THREE.CylinderGeometry(0.34, 0.74, 0.9, 14), matrix: matAt(0, 0.42, 0) });
      // корни-лапы
      for (var rd = 0; rd < 5; rd++) {
        var ra = (rd / 5) * Math.PI * 2 + rand(-0.25, 0.25);
        var rm2 = new THREE.Matrix4().makeTranslation(Math.cos(ra) * 0.5, 0.34, Math.sin(ra) * 0.5);
        rm2.multiply(new THREE.Matrix4().makeRotationY(-ra));
        rm2.multiply(new THREE.Matrix4().makeRotationZ(1.18));
        barkParts.push({ geo: new THREE.ConeGeometry(0.15, rand(0.9, 1.35), 10), matrix: rm2 });
      }
      // ярусы хвои: рваные юбки + поникшие ветви с карточками хвои на концах
      var tiersP = 4;
      for (var ti3 = 0; ti3 < tiersP; ti3++) {
        var ty2 = h * (0.30 + ti3 * 0.185);
        var trr = (1 - ti3 / tiersP) * rand(1.7, 2.05) + 0.5;
        var th2 = h * 0.30;
        var cxp = lx * (ty2 / h), czp = lz * (ty2 / h);
        needleParts.push({
          geo: jitterGeo(new THREE.ConeGeometry(trr, th2, 22, 4, true), 0.3, 1.6),
          matrix: matAt(cxp, ty2 + th2 / 2, czp, 0, rand(0, 3), 0)
        });
        var nb = 5;
        for (var bb = 0; bb < nb; bb++) {
          var ba3 = (bb / nb) * Math.PI * 2 + rand(-0.3, 0.3);
          var bStart = new THREE.Vector3(cxp, ty2 + th2 * 0.15, czp);
          var bEnd = new THREE.Vector3(
            cxp + Math.cos(ba3) * trr * rand(0.78, 1.02),
            ty2 - rand(0.3, 0.75),
            czp + Math.sin(ba3) * trr * rand(0.78, 1.02)
          );
          var bDir = new THREE.Vector3().subVectors(bEnd, bStart);
          var bLen = bDir.length();
          var bMid = new THREE.Vector3().addVectors(bStart, bEnd).multiplyScalar(0.5);
          var bQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bDir.clone().normalize());
          var bm2 = new THREE.Matrix4().compose(bMid, bQuat, new THREE.Vector3(1, 1, 1));
          barkParts.push({ geo: new THREE.CylinderGeometry(0.02, 0.05, bLen, 8), matrix: bm2 });
          for (var cp3 = 0; cp3 < 2; cp3++) {
            var cs3 = rand(1.15, 1.75);
            needleParts.push({
              geo: new THREE.PlaneGeometry(cs3, cs3 * 0.72),
              matrix: matAt(
                bEnd.x + rand(-0.2, 0.2), bEnd.y - 0.18, bEnd.z + rand(-0.2, 0.2),
                rand(-0.7, 0.7), ba3 + cp3 * Math.PI / 2 + rand(-0.3, 0.3), rand(-0.5, 0.5))
            });
          }
        }
      }
      needleParts.push({ geo: jitterGeo(new THREE.ConeGeometry(0.55, 1.3, 16, 3, true), 0.3, 1.8), matrix: matAt(lx, h + 0.25, lz) });
      var barkMesh = new THREE.Mesh(mergeTransformed(barkParts), MAT.bark);
      tree.add(barkMesh);
      var needleMesh = new THREE.Mesh(mergeTransformed(needleParts), MAT.pineNeedle);
      needleMesh.userData.noShadow = true;
      needleMesh.userData.heavyPine = true;
      tree.add(needleMesh);
      tree.position.set(x, 0, z);
      tree.rotation.y = rand(0, Math.PI * 2);
      worldGroup.add(tree);
      addBlobShadow(worldGroup, x + 0.5, z + 0.4, 1.7);
      circleColliders.push({ x: x, z: z, r: 0.55 });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }

    function makeBareTree(x, z) {
      var tree = new THREE.Group();
      var h = rand(4.2, 6.0);
      var barkParts = [];
      function addSeg(ax, ay, az, bx, by, bz, r1, r2) {
        var a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
        var d = new THREE.Vector3().subVectors(b, a);
        var mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
        var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
        barkParts.push({
          geo: new THREE.CylinderGeometry(r2, r1, d.length(), 10),
          matrix: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1))
        });
      }
      // изогнутый ствол из двух колен
      var kneeX = rand(-0.35, 0.35);
      addSeg(0, 0, 0, kneeX * 0.5, h * 0.52, 0, 0.4, 0.24);
      addSeg(kneeX * 0.5, h * 0.52, 0, kneeX, h, 0, 0.24, 0.12);
      barkParts.push({ geo: new THREE.CylinderGeometry(0.4, 0.8, 0.7, 12), matrix: matAt(0, 0.32, 0) });
      // узловатые ветви с сучьями
      for (var b5 = 0; b5 < 5; b5++) {
        var ba5 = (b5 / 5) * Math.PI * 2 + rand(-0.4, 0.4);
        var sy5 = h * rand(0.55, 0.92);
        var sx5 = kneeX * (sy5 / h), sz5 = 0;
        var mx5 = sx5 + Math.cos(ba5) * rand(0.9, 1.5), my5 = sy5 + rand(0.6, 1.1), mz5 = sz5 + Math.sin(ba5) * rand(0.9, 1.5);
        var tx5 = mx5 + Math.cos(ba5) * rand(0.6, 1.1), ty5 = my5 + rand(0.0, 0.55), tz5 = mz5 + Math.sin(ba5) * rand(0.6, 1.1);
        addSeg(sx5, sy5, sz5, mx5, my5, mz5, 0.13, 0.08);
        addSeg(mx5, my5, mz5, tx5, ty5, tz5, 0.08, 0.03);
        addSeg(mx5, my5, mz5, mx5 + Math.cos(ba5 + 0.8) * rand(0.5, 0.9), my5 + rand(0.3, 0.7), mz5 + Math.sin(ba5 + 0.8) * rand(0.5, 0.9), 0.05, 0.02);
        addSeg(tx5, ty5, tz5, tx5 + Math.cos(ba5 - 0.7) * 0.45, ty5 + 0.4, tz5 + Math.sin(ba5 - 0.7) * 0.45, 0.03, 0.015);
      }
      // голые сучья у макушки
      for (var tw5 = 0; tw5 < 3; tw5++) {
        var ta5 = rand(0, Math.PI * 2);
        addSeg(kneeX, h * 0.97, 0, kneeX + Math.cos(ta5) * rand(0.5, 0.9), h + rand(0.4, 0.8), Math.sin(ta5) * rand(0.5, 0.9), 0.045, 0.015);
      }
      var bareMesh = new THREE.Mesh(mergeTransformed(barkParts), MAT.bark);
      bareMesh.userData.heavyBare = true;
      tree.add(bareMesh);
      tree.position.set(x, 0, z);
      tree.rotation.y = rand(0, Math.PI * 2);
      worldGroup.add(tree);
      circleColliders.push({ x: x, z: z, r: 0.5 });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }

    function makeStalagmite(x, z) {
      var r = rand(0.8, 1.6), h = rand(2.2, 5);
      var cone = new THREE.Mesh(jitterGeo(new THREE.ConeGeometry(r, h, 14, 4), 0.22, 1.2), MAT.rockDark);
      cone.position.set(x, h / 2, z);
      worldGroup.add(cone);
      circleColliders.push({ x: x, z: z, r: r * 0.72 });
      trees.push({ x: x, z: z });
      placedPts.push({ x: x, z: z });
    }

    var i, spot;
    for (i = 0; i < loc.leafy; i++) { spot = randomSpot(3.4); if (spot) { if (loc.id === "forest") makePineTree(spot.x, spot.z); else makeLeafyTree(spot.x, spot.z); } }
    for (i = 0; i < loc.bare; i++) { spot = randomSpot(3.2); if (spot) makeBareTree(spot.x, spot.z); }
    for (i = 0; i < loc.stalag; i++) { spot = randomSpot(3.6); if (spot) makeStalagmite(spot.x, spot.z); }

    // обломки свода в коридоре (декор сверху, без коллизий)
    if (loc.id === "corridor") {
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
      var s = rand(0.6, 1.35);
      var rock = new THREE.Mesh(makeRockGeo(s), loc.id === "corridor" ? MAT.rockDark : MAT.rock);
      rock.userData.heavyRock = true;
      rock.position.set(spot.x, s * 0.42, spot.z);
      rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      var rockSY = rand(0.5, 0.75);
      rock.scale.y = rockSY;
      worldGroup.add(rock);
      // на камень можно запрыгнуть: h — высота его вершины
      circleColliders.push({ x: spot.x, z: spot.z, r: s * 0.95, h: s * 0.42 + s * rockSY * 1.12 });
      placedPts.push(spot);
    }

    // упавшие брёвна (можно спрятаться за ними)
    if (loc.id === "forest" || loc.id === "hall") {
      var logCount = loc.id === "forest" ? 6 : 4;
      for (i = 0; i < logCount; i++) {
        var lgLen = rand(3, 5);
        var lgSpot = null;
        for (var lt = 0; lt < 60 && !lgSpot; lt++) {
          var lx = rand(-WORLD_HALF + 6, WORLD_HALF - 6), lz = rand(-WORLD_HALF + 6, WORLD_HALF - 6);
          if (farEnough(lx, lz, lgLen / 2 + 2.2)) lgSpot = { x: lx, z: lz };
        }
        if (!lgSpot) continue;
        var alongXLog = Math.random() < 0.5;
        var logG = new THREE.Group();
        var logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.38, lgLen, 10), MAT.bark);
        logMesh.rotation.z = Math.PI / 2;
        logMesh.position.y = 0.36;
        logMesh.userData.log = true;
        logG.add(logMesh);
        [-1, 1].forEach(function (endSide) {
          var capEnd = new THREE.Mesh(new THREE.CircleGeometry(0.34, 12), MAT.tuftDry);
          capEnd.position.set(endSide * lgLen / 2, 0.36, 0);
          capEnd.rotation.y = endSide > 0 ? Math.PI / 2 : -Math.PI / 2;
          capEnd.userData.noShadow = true;
          logG.add(capEnd);
        });
        for (var lm2 = 0; lm2 < 3; lm2++) {
          var logMoss = new THREE.Mesh(new THREE.SphereGeometry(rand(0.3, 0.55), 8, 6), MAT.leafC);
          logMoss.position.set(rand(-lgLen / 2 + 0.4, lgLen / 2 - 0.4), 0.68, rand(-0.15, 0.15));
          logMoss.scale.y = 0.4;
          logMoss.userData.noShadow = true;
          logG.add(logMoss);
        }
        if (!alongXLog) logG.rotation.y = Math.PI / 2;
        logG.position.set(lgSpot.x, 0, lgSpot.z);
        worldGroup.add(logG);
        var halfL = lgLen / 2, halfT = 0.45;
        wallColliders.push(alongXLog ? {
          minX: lgSpot.x - halfL, maxX: lgSpot.x + halfL, minZ: lgSpot.z - halfT, maxZ: lgSpot.z + halfT, h: 0.74
        } : {
          minX: lgSpot.x - halfT, maxX: lgSpot.x + halfT, minZ: lgSpot.z - halfL, maxZ: lgSpot.z + halfL, h: 0.74
        });
        placedPts.push(lgSpot);
      }
    }

    // стены руин/скал
    var wallMat = MAT.wall[loc.wall];
    for (i = 0; i < loc.walls; i++) {
      var wLen = rand(5, 9), wHeight = rand(2.2, 3.1), wThick = 0.8;
      var alongX = Math.random() < 0.5;
      var wSpot = null;
      for (var wt = 0; wt < 60 && !wSpot; wt++) {
        var cx = rand(-WORLD_HALF + 6, WORLD_HALF - 6), cz = rand(-WORLD_HALF + 6, WORLD_HALF - 6);
        if (farEnough(cx, cz, wLen / 2 + 2.5)) wSpot = { x: cx, z: cz };
      }
      if (!wSpot) continue;
      var wall = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? wLen : wThick, wHeight, alongX ? wThick : wLen), wallMat);
      wall.position.set(wSpot.x, wHeight / 2, wSpot.z);
      wall.userData.climbWall = true;
      worldGroup.add(wall);
      var cap = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? wLen + 0.3 : wThick + 0.3, 0.35, alongX ? wThick + 0.3 : wLen + 0.3), wallMat);
      cap.position.set(wSpot.x, wHeight + 0.17, wSpot.z);
      worldGroup.add(cap);
      wallColliders.push({
        minX: wSpot.x - (alongX ? wLen / 2 : wThick / 2), maxX: wSpot.x + (alongX ? wLen / 2 : wThick / 2),
        minZ: wSpot.z - (alongX ? wThick / 2 : wLen / 2), maxZ: wSpot.z + (alongX ? wThick / 2 : wLen / 2),
        h: wHeight + 0.35
      });
      placedPts.push(wSpot);
    }

    // колонны (в помещениях — массивные квадратные пилоны)
    var indoorCols = (loc.indoor);
    for (i = 0; i < loc.columns; i++) {
      spot = randomSpot(3);
      if (!spot) continue;
      if (indoorCols) {
        var ph2 = rand(4.6, 6.2);
        var pil = new THREE.Mesh(new THREE.BoxGeometry(1.15, ph2, 1.15), wallMat);
        pil.position.set(spot.x, ph2 / 2, spot.z);
        worldGroup.add(pil);
        var pilBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), wallMat);
        pilBase.position.set(spot.x, 0.25, spot.z);
        worldGroup.add(pilBase);
        circleColliders.push({ x: spot.x, z: spot.z, r: 0.85 });
      } else {
        var ph = rand(1.4, 3.4);
        var col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, ph, 10), wallMat);
        col.position.set(spot.x, ph / 2, spot.z);
        worldGroup.add(col);
        circleColliders.push({ x: spot.x, z: spot.z, r: 0.75 });
      }
      trees.push(spot);
      placedPts.push(spot);
    }

    // трава (качается в джунглях/руинах)
    var tuftGeo = new THREE.ConeGeometry(0.32, 0.75, 6);
    var tuftMat = loc.id === "hall" ? MAT.tuftDry : MAT.leafB;
    for (i = 0; i < loc.tufts; i++) {
      var tuft = new THREE.Mesh(tuftGeo, tuftMat);
      tuft.position.set(rand(-WORLD_HALF + 1, WORLD_HALF - 1), 0.34, rand(-WORLD_HALF + 1, WORLD_HALF - 1));
      tuft.rotation.y = rand(0, 3);
      tuft.scale.setScalar(rand(0.7, 1.5));
      worldGroup.add(tuft);
      tufts.push({ mesh: tuft, phase: rand(0, 6) });
    }

    // густая трава с ветром (instancing + шейдерный изгиб): перекрещённые пучки, видны со всех сторон
    if (loc.id === "forest" && loc.ground === "grass") {
      function makeBladeGeo(bw, bh) {
        var pg = new THREE.PlaneGeometry(bw, bh, 1, 3);
        pg.translate(0, bh / 2, 0);
        var pp = pg.attributes.position;
        for (var bvi2 = 0; bvi2 < pp.count; bvi2++) {
          var by2 = pp.getY(bvi2);
          var taper2 = Math.max(0.07, 1 - (by2 / bh) * 0.88);
          pp.setX(bvi2, pp.getX(bvi2) * taper2);
        }
        return pg;
      }
      var bladeParts = [];
      for (var bk2 = 0; bk2 < 3; bk2++) {
        bladeParts.push({ geo: makeBladeGeo(0.16, 0.82), matrix: matAt(0, 0, 0, 0, bk2 * Math.PI / 3, 0) });
      }
      var bladeGeo = mergeTransformed(bladeParts);
      var bladeMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff });
      bladeMat.onBeforeCompile = function (shader) {
        shader.uniforms.uWindTime = windUniform;
        shader.vertexShader = "uniform float uWindTime;\n" + shader.vertexShader.replace(
          "#include <begin_vertex>",
          [
            "#include <begin_vertex>",
            "#ifdef USE_INSTANCING",
            "  vec4 bwp = modelMatrix * instanceMatrix * vec4(position, 1.0);",
            "#else",
            "  vec4 bwp = modelMatrix * vec4(position, 1.0);",
            "#endif",
            "float bendW = smoothstep(0.0, 0.82, position.y);",
            "float swayPh = bwp.x * 0.35 + bwp.z * 0.27;",
            "float sway = sin(uWindTime * 1.7 + swayPh) + 0.5 * sin(uWindTime * 3.3 + swayPh * 1.7);",
            "transformed.x += sway * 0.17 * bendW;",
            "transformed.z += sway * 0.09 * bendW;"
          ].join("\n")
        );
      };
      var bladeCount = 5200;
      var blades = new THREE.InstancedMesh(bladeGeo, bladeMat, bladeCount);
      var dummy = new THREE.Object3D();
      var colTmp = new THREE.Color();
      var placedBlades = 0, guard = 0;
      while (placedBlades < bladeCount && guard < bladeCount * 4) {
        guard++;
        var gx = rand(-33.5, 33.5), gz = rand(-33.5, 33.5);
        var okG = true;
        for (var gi = 0; gi < placedPts.length; gi++) {
          var gp = placedPts[gi];
          var gdx = gx - gp.x, gdz = gz - gp.z;
          if (gdx * gdx + gdz * gdz < 0.5) { okG = false; break; }
        }
        if (!okG) continue;
        dummy.position.set(gx, 0, gz);
        dummy.rotation.set(rand(-0.1, 0.1), rand(0, Math.PI * 2), rand(-0.1, 0.1));
        var bsc = rand(0.8, 1.7);
        dummy.scale.set(bsc, bsc * rand(0.8, 1.35), bsc);
        dummy.updateMatrix();
        blades.setMatrixAt(placedBlades, dummy.matrix);
        colTmp.setHSL(rand(0.27, 0.35), rand(0.35, 0.55), rand(0.07, 0.19));
        blades.setColorAt(placedBlades, colTmp);
        placedBlades++;
      }
      blades.count = placedBlades;
      blades.userData.noCast = true;
      blades.userData.noShadow = true;
      blades.userData.heavyGrass = true;
      blades.frustumCulled = false;
      if (blades.instanceMatrix) blades.instanceMatrix.needsUpdate = true;
      if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
      worldGroup.add(blades);

      // наземные кустики-карточки (инстансинг, один вызов отрисовки)
      var coverParts = [];
      for (var ck3 = 0; ck3 < 2; ck3++) {
        var cg3 = new THREE.PlaneGeometry(1.25, 0.8);
        cg3.translate(0, 0.37, 0);
        if (ck3) cg3.rotateY(Math.PI / 2);
        coverParts.push({ geo: cg3 });
      }
      var coverGeo = mergeTransformed(coverParts);
      var coverCount = qualityHigh ? 300 : 140;
      var coverMesh = new THREE.InstancedMesh(coverGeo, MAT.leafCard, coverCount);
      var placedCover = 0, guard2 = 0;
      while (placedCover < coverCount && guard2 < coverCount * 5) {
        guard2++;
        var cvx = rand(-33, 33), cvz = rand(-33, 33);
        var okC = true;
        for (var ci9 = 0; ci9 < placedPts.length; ci9++) {
          var cp9 = placedPts[ci9];
          var cdx = cvx - cp9.x, cdz = cvz - cp9.z;
          if (cdx * cdx + cdz * cdz < 0.7) { okC = false; break; }
        }
        if (!okC) continue;
        dummy.position.set(cvx, 0, cvz);
        dummy.rotation.set(0, rand(0, Math.PI * 2), 0);
        var csc = rand(0.8, 1.7);
        dummy.scale.set(csc, csc * rand(0.8, 1.3), csc);
        dummy.updateMatrix();
        coverMesh.setMatrixAt(placedCover, dummy.matrix);
        placedCover++;
      }
      coverMesh.count = placedCover;
      coverMesh.userData.noCast = true;
      coverMesh.userData.noShadow = true;
      coverMesh.userData.heavyGroundCover = true;
      coverMesh.frustumCulled = false;
      if (coverMesh.instanceMatrix) coverMesh.instanceMatrix.needsUpdate = true;
      worldGroup.add(coverMesh);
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
    var indoorBorder = (loc.indoor);
    if (indoorBorder) {
      var segLen = WORLD_HALF * 2 + 6;
      var mkBorderWall = function (x, z, alongX) {
        var bw = new THREE.Mesh(
          new THREE.BoxGeometry(alongX ? segLen : 0.8, 5.2, alongX ? 0.8 : segLen), wallMat);
        bw.position.set(x, 2.6, z);
        worldGroup.add(bw);
      };
      mkBorderWall(0, -WORLD_HALF - 2.5, true);
      mkBorderWall(0, WORLD_HALF + 2.5, true);
      mkBorderWall(-WORLD_HALF - 2.5, 0, false);
      mkBorderWall(WORLD_HALF + 2.5, 0, false);
      if (loc.id === "hall") {
        var graf = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.2),
          new THREE.MeshBasicMaterial({ map: MAT.graffitiMonkeys, transparent: true }));
        graf.position.set(0, 2.7, -WORLD_HALF - 2.05);
        graf.userData.noShadow = true;
        graf.userData.noCast = true;
        worldGroup.add(graf);
      }
    }
    var borderMat = MAT.border[loc.border];
    function makeBorderBush(bx3, by3, bz3) {
      if (loc.id === "forest") {
        var bparts = [];
        for (var bp3 = 0; bp3 < 14; bp3++) {
          var bs3 = rand(1.8, 2.9);
          bparts.push({
            geo: new THREE.PlaneGeometry(1, 1),
            matrix: matAt(
              bx3 + rand(-1.15, 1.15), by3 + rand(-0.65, 0.95), bz3 + rand(-1.15, 1.15),
              rand(0, 3.14), rand(0, 3.14), rand(0, 3.14), bs3, bs3 * rand(0.6, 0.85), bs3)
          });
        }
        var bushMesh = new THREE.Mesh(mergeTransformed(bparts), MAT.leafCard);
        bushMesh.userData.noShadow = true;
        bushMesh.userData.heavyBush = true;
        worldGroup.add(bushMesh);
        return;
      }
      var bush = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), borderMat);
      bush.position.set(bx3, by3, bz3);
      bush.scale.y = 1.15;
      worldGroup.add(bush);
    }
    if (!indoorBorder) for (var bx = -WORLD_HALF - 2; bx <= WORLD_HALF + 2; bx += 4.4) {
      [-WORLD_HALF - 2.5, WORLD_HALF + 2.5].forEach(function (bz) {
        makeBorderBush(bx + rand(-0.6, 0.6), rand(1.4, 2.1), bz + rand(-0.5, 0.5));
      });
    }
    if (!indoorBorder) for (var bz2 = -WORLD_HALF - 2; bz2 <= WORLD_HALF + 2; bz2 += 4.4) {
      [-WORLD_HALF - 2.5, WORLD_HALF + 2.5].forEach(function (bx2) {
        makeBorderBush(bx2 + rand(-0.6, 0.6), rand(1.4, 2.1), bz2 + rand(-0.5, 0.5));
      });
    }

    buildDecor(loc);
    buildAmbientParticles(loc);
    if (loc.butterflies) buildButterflies();

    // дрейфующие клубы тумана в помещениях (объёмная атмосфера)
    if (loc.indoor) {
      var fogColorMap = { hall: 0x9fb2c4, corridor: 0x8a4a4a, lab: 0x7fc8ae, forest: 0xa89888 };
      for (var fgi = 0; fgi < 10; fgi++) {
        var fogMat = new THREE.SpriteMaterial({
          map: MAT.glowTex, color: fogColorMap[loc.id] || 0x9fb2c4,
          transparent: true, opacity: 0.07, depthWrite: false
        });
        var fogSpr = new THREE.Sprite(fogMat);
        var fsc = rand(9, 17);
        fogSpr.scale.set(fsc, fsc * 0.45, 1);
        fogSpr.position.set(rand(-WORLD_HALF + 1, WORLD_HALF - 1), rand(0.8, 3.2), rand(-WORLD_HALF + 1, WORLD_HALF - 1));
        worldGroup.add(fogSpr);
        fogSprites.push({
          sprite: fogSpr, speed: rand(0.35, 0.9) * (Math.random() < 0.5 ? 1 : -1),
          phase: rand(0, 9), baseOp: rand(0.05, 0.09)
        });
      }
    }

    // стелющийся туман над ночным лесом
    if (loc.id === "forest" && loc.decor === "pond") {
      for (var fgi2 = 0; fgi2 < 12; fgi2++) {
        var mistMatF = new THREE.SpriteMaterial({
          map: MAT.glowTex, color: 0x7d9cc0, transparent: true, opacity: 0.05, depthWrite: false
        });
        var mistSprF = new THREE.Sprite(mistMatF);
        var mscF = rand(10, 18);
        mistSprF.scale.set(mscF, mscF * 0.3, 1);
        mistSprF.position.set(rand(-34, 34), rand(0.5, 1.6), rand(-34, 34));
        worldGroup.add(mistSprF);
        fogSprites.push({
          sprite: mistSprF, speed: rand(0.3, 0.7) * (Math.random() < 0.5 ? 1 : -1),
          phase: rand(0, 9), baseOp: rand(0.04, 0.075)
        });
      }
    }

    // птицы кружат над локацией
    if (loc.id === "forest" && loc.decor === "pond") {
      var birdMat = new THREE.MeshBasicMaterial({ color: 0x24313d, side: THREE.DoubleSide });
      for (var bi3 = 0; bi3 < 5; bi3++) {
        var birdG = new THREE.Group();
        var wingGeoL = new THREE.PlaneGeometry(1.5, 0.42);
        wingGeoL.translate(0.78, 0, 0);
        var wingGeoR = new THREE.PlaneGeometry(1.5, 0.42);
        wingGeoR.translate(-0.78, 0, 0);
        var wlM = new THREE.Mesh(wingGeoL, birdMat);
        var wrM = new THREE.Mesh(wingGeoR, birdMat);
        wlM.rotation.x = -Math.PI / 2;
        wrM.rotation.x = -Math.PI / 2;
        wlM.userData.noCast = true; wrM.userData.noCast = true;
        var wingPivotL = new THREE.Group();
        var wingPivotR = new THREE.Group();
        wingPivotL.add(wlM); wingPivotR.add(wrM);
        birdG.add(wingPivotL); birdG.add(wingPivotR);
        var bBody = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 6), birdMat);
        bBody.rotation.x = Math.PI / 2;
        bBody.userData.noCast = true;
        birdG.add(bBody);
        worldGroup.add(birdG);
        birds.push({
          group: birdG, wingL: wingPivotL, wingR: wingPivotR,
          radius: rand(20, 38), height: rand(13, 21),
          speed: rand(0.05, 0.1) * (Math.random() < 0.5 ? 1 : -1),
          phase: rand(0, Math.PI * 2), flapSpeed: rand(6, 9)
        });
      }
    }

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
        var st = new THREE.Mesh(makeRockGeo(rand(0.3, 0.55)), MAT.rock);
        st.position.set(spot.x + Math.cos(a) * 3.3, 0.18, spot.z + Math.sin(a) * 3.3);
        worldGroup.add(st);
      }
      // лужи с лунными бликами по всему лесу
      var placedPuddles = [];
      for (i = 0; i < 14; i++) {
        var pSpot = findSpot(4, 6, placedPuddles);
        placedPuddles.push(pSpot);
        var pud = new THREE.Mesh(new THREE.CircleGeometry(1, 22), MAT.puddle);
        pud.rotation.x = -Math.PI / 2;
        pud.rotation.z = rand(0, 3);
        pud.scale.set(rand(1.1, 2.7), rand(0.7, 1.5), 1);
        pud.position.set(pSpot.x, 0.03, pSpot.z);
        pud.userData.noCast = true;
        pud.userData.puddle = true;
        worldGroup.add(pud);
      }
    } else if (loc.decor === "lights") {
      // потолочные панели света с отражениями на мокром бетоне
      var panelSpots = [];
      var gridVals = [-21, -7, 7, 21];
      for (var gx2 = 0; gx2 < 4; gx2++) for (var gz2 = 0; gz2 < 4; gz2++) {
        if (Math.random() < 0.62) panelSpots.push({ x: gridVals[gx2] + rand(-1.5, 1.5), z: gridVals[gz2] + rand(-1.5, 1.5) });
      }
      panelSpots.forEach(function (ps, pi2) {
        var housing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 1.3), MAT.rockDark);
        housing.position.set(ps.x, 7.7, ps.z);
        housing.userData.noCast = true;
        worldGroup.add(housing);
        var diffuser = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.08, 1.05), MAT.panelLight);
        diffuser.position.set(ps.x, 7.6, ps.z);
        diffuser.userData.noCast = true;
        diffuser.userData.noShadow = true;
        worldGroup.add(diffuser);
        var pGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: MAT.glowTex, color: 0xdfeaf5, transparent: true, opacity: 0.30,
          depthWrite: false, blending: THREE.AdditiveBlending
        }));
        pGlow.scale.set(5.2, 2.2, 1);
        pGlow.position.set(ps.x, 7.2, ps.z);
        worldGroup.add(pGlow);
        var streak = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9),
          new THREE.MeshBasicMaterial({
            map: MAT.glowTex, color: 0xbfd4e8, transparent: true, opacity: 0.13,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
        streak.rotation.x = -Math.PI / 2;
        streak.position.set(ps.x, 0.03, ps.z);
        streak.userData.noCast = true;
        streak.userData.noShadow = true;
        worldGroup.add(streak);
        if (pi2 % 3 === 0) {
          var pl2 = new THREE.PointLight(0xdfeaf5, 0.95, 19, 1);
          pl2.position.set(ps.x, 7.0, ps.z);
          pl2.visible = qualityHigh;
          worldGroup.add(pl2);
          fxLights.push(pl2);
        }
      });
      // ящики и бочки
      var placedCrates = [];
      for (i = 0; i < 4; i++) {
        spot = findSpot(4.5, 6, placedCrates);
        placedCrates.push(spot);
        var stackN = randInt(1, 3);
        for (var cs = 0; cs < stackN; cs++) {
          var crate2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), MAT.crate);
          crate2.position.set(spot.x + rand(-0.15, 0.15), 0.55 + cs * 1.1, spot.z + rand(-0.15, 0.15));
          crate2.rotation.y = rand(-0.2, 0.2);
          worldGroup.add(crate2);
        }
        circleColliders.push({ x: spot.x, z: spot.z, r: 1.0 });
      }
      for (i = 0; i < 3; i++) {
        spot = findSpot(3, 5, placedCrates);
        placedCrates.push(spot);
        var barrel2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12), MAT.barrel);
        barrel2.position.set(spot.x, 0.53, spot.z);
        worldGroup.add(barrel2);
        circleColliders.push({ x: spot.x, z: spot.z, r: 0.55 });
      }
    } else if (loc.decor === "candles") {
      // свечи на полу: маленькие группы восковых свечей с тёплым свечением
      var placedCandles = [];
      var candleLights = 0;
      for (i = 0; i < 12; i++) {
        spot = findSpot(4, 6.5, placedCandles);
        placedCandles.push(spot);
        var candleG = new THREE.Group();
        candleG.userData.candles = true;
        for (var cn2 = 0; cn2 < 3; cn2++) {
          var wax = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, rand(0.22, 0.55), 10), MAT.tooth);
          wax.position.set(rand(-0.22, 0.22), 0.22, rand(-0.22, 0.22));
          wax.userData.noCast = true;
          candleG.add(wax);
        }
        var candleGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAT.glowTex, color: 0xffc478, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
        candleGlow.scale.set(1.7, 1.7, 1);
        candleGlow.position.y = 0.55;
        candleGlow.userData.noCast = true;
        candleG.add(candleGlow);
        var candleStreak = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 5),
          new THREE.MeshBasicMaterial({ map: MAT.glowTex, color: 0xffb45e, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false }));
        candleStreak.rotation.x = -Math.PI / 2;
        candleStreak.position.y = 0.03;
        candleStreak.userData.noCast = true;
        candleStreak.userData.noShadow = true;
        candleG.add(candleStreak);
        candleG.position.set(spot.x, 0, spot.z);
        worldGroup.add(candleG);
        if (candleLights < 3) {
          var cl2 = new THREE.PointLight(0xffb45e, 0.8, 11, 1);
          cl2.position.set(spot.x, 1.1, spot.z);
          cl2.visible = qualityHigh;
          worldGroup.add(cl2);
          fxLights.push(cl2);
          candleLights++;
        }
      }
    } else if (loc.decor === "redlight") {
      // аварийные красные лампы с пятнами света на мокром полу
      var placedRed = [];
      var redLightCount = 0;
      for (i = 0; i < 9; i++) {
        spot = findSpot(4, 6.5, placedRed);
        placedRed.push(spot);
        var ry = rand(2.6, 3.4);
        var fyaw = rand(0, Math.PI * 2);
        var fixture = new THREE.Group();
        var fbox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.16), MAT.redLamp);
        fbox.userData.noCast = true;
        fixture.add(fbox);
        var fGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: MAT.glowTex, color: 0xff3524, transparent: true, opacity: 0.5,
          depthWrite: false, blending: THREE.AdditiveBlending
        }));
        fGlow.scale.set(2.6, 2.6, 1);
        fixture.add(fGlow);
        fixture.position.set(spot.x, ry, spot.z);
        fixture.rotation.y = fyaw;
        worldGroup.add(fixture);
        var rstreak = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6),
          new THREE.MeshBasicMaterial({
            map: MAT.glowTex, color: 0xff4030, transparent: true, opacity: 0.12,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
        rstreak.rotation.x = -Math.PI / 2;
        rstreak.rotation.z = -fyaw;
        rstreak.position.set(spot.x, 0.03, spot.z);
        rstreak.userData.noCast = true;
        rstreak.userData.noShadow = true;
        worldGroup.add(rstreak);
        if (redLightCount < 3) {
          var rl2 = new THREE.PointLight(0xff2a18, 0.9, 12, 1);
          rl2.position.set(spot.x, ry, spot.z);
          rl2.visible = qualityHigh;
          worldGroup.add(rl2);
          fxLights.push(rl2);
          redLightCount++;
        }
      }
    } else if (loc.decor === "lava") {
      var placedLv = [];
      var poolMatUse = loc.id === "lab" ? MAT.toxicPool : MAT.lavaPool;
      var poolInnerUse = loc.id === "lab" ? MAT.toxicInner : MAT.lavaInner;
      for (i = 0; i < 4; i++) {
        spot = findSpot(6, 9, placedLv);
        placedLv.push(spot);
        var r = rand(2.1, 3.2);
        var pool = new THREE.Mesh(new THREE.CircleGeometry(r, 22), poolMatUse);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(spot.x, 0.045, spot.z);
        pool.userData.noCast = true;
        worldGroup.add(pool);
        var poolIn = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 18), poolInnerUse);
        poolIn.rotation.x = -Math.PI / 2;
        poolIn.position.set(spot.x, 0.06, spot.z);
        poolIn.userData.noCast = true;
        worldGroup.add(poolIn);
        lavaPools.push({ outer: pool, inner: poolIn, phase: rand(0, 9) });
        for (var ri = 0; ri < 5; ri++) {
          var ra = rand(0, Math.PI * 2);
          var rk = new THREE.Mesh(makeRockGeo(rand(0.3, 0.6)), MAT.rockDark);
          rk.position.set(spot.x + Math.cos(ra) * (r + 0.4), 0.2, spot.z + Math.sin(ra) * (r + 0.4));
          worldGroup.add(rk);
        }
        if (i < 2) {
          var ll = new THREE.PointLight(loc.id === "lab" ? 0x2bff9d : 0xff5500, 0.95, 13, 1);
          ll.position.set(spot.x, 1.2, spot.z);
          ll.visible = qualityHigh;
          worldGroup.add(ll);
          fxLights.push(ll);
        }
      }
    }
  }

  // мягкие круглые частицы (с текстурой, без квадратных пиксельных точек)
  function buildAmbientParticles(loc) {
    var n = 130;
    var pos = new Float32Array(n * 3);
    ambientSpeeds = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      pos[i * 3] = rand(-WORLD_HALF + 1, WORLD_HALF - 1);
      pos[i * 3 + 1] = rand(0.5, 6.5);
      pos[i * 3 + 2] = rand(-WORLD_HALF + 1, WORLD_HALF - 1);
      ambientSpeeds[i] = rand(0.25, 0.9);
    }
    ambientGeo = new THREE.BufferGeometry();
    ambientGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      color: loc.pColor, size: loc.pSize, map: MAT.glowTex, transparent: true, opacity: loc.pOpacity,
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
        arr[i * 3 + 1] -= sp * dt * (curLoc().id === "lab" ? 2.2 : 0.55);
        arr[i * 3] += Math.sin(time * 0.9 + i) * dt * 0.5;
        if (arr[i * 3 + 1] < 0.1) {
          arr[i * 3] = rand(-WORLD_HALF + 1, WORLD_HALF - 1);
          arr[i * 3 + 1] = rand(5.5, 7.5);
          arr[i * 3 + 2] = rand(-WORLD_HALF + 1, WORLD_HALF - 1);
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
      var upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.58, 15), MAT.fur);
      upper.position.y = -0.29;
      upper.userData.noShadow = true;
      g.add(upper);
      var cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 15), MAT.skin);
      cuff.position.y = -0.52;
      cuff.userData.noShadow = true;
      g.add(cuff);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 16), MAT.skin);
      hand.position.set(0, -0.62, 0.02);
      hand.scale.set(1, 0.75, 1.25);
      hand.userData.noShadow = true;
      g.add(hand);
      for (var f = -1; f <= 1; f++) {
        var finger = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.17, 13), MAT.skin);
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
    var mini = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.028, 10, 20, 2.2), MAT.banana);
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
      var arc = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 14, 26, 2.2), mat);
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
      new THREE.TorusGeometry(0.9, 0.045, 14, 40),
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
    if (!coconutGeoShared) coconutGeoShared = new THREE.SphereGeometry(0.24, 20, 14);
    var g = new THREE.Group();
    [[0, 0.24, 0], [0.3, 0.24, 0.12], [-0.28, 0.24, 0.14]].forEach(function (p) {
      var c = new THREE.Mesh(coconutGeoShared, MAT.coconut);
      c.position.set(p[0], p[1], p[2]);
      g.add(c);
    });
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.04, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0xd7a16b, transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    ring.userData.noCast = true;
    g.add(ring);
    return { group: g, ring: ring };
  }

  var MONSTER_TYPES = {
    gorilla: { scale: [0.98, 1.14], speedMul: 1.05, detect: 17, tints: [0x7b2ff2, 0x8b3ff5], eye: 0xffb84d, armLen: 1.95, armR: [0.11, 0.16], earR: 0.15, horn: 0.3, spikes: 3 },
    runner: { scale: [0.66, 0.78], speedMul: 1.32, detect: 20, tints: [0xd92b2b, 0xb81f1f], eye: 0xffd23f, armLen: 2.05, armR: [0.09, 0.12], earR: 0.21, horn: 0.18, spikes: 0 },
    boss: { scale: [1.5, 1.6], speedMul: 0.98, detect: 19, tints: [0x23232b], eye: 0xffffff, armLen: 2.25, armR: [0.17, 0.23], earR: 0.17, horn: 0.52, spikes: 4 }
  };

  function makeMonsterMesh(tint, typeKey) {
    var cfg = MONSTER_TYPES[typeKey];
    var root = new THREE.Group();
    var bodyMat = new THREE.MeshPhongMaterial({ specular: 0x2a2a33, shininess: 10,
      map: MAT.furTex, bumpMap: MAT.furTex, bumpScale: 0.55, color: tint
    });
    var darkMat = new THREE.MeshPhongMaterial({ specular: 0x000000, shininess: 0,
      map: MAT.furTex, bumpMap: MAT.furTex, bumpScale: 0.55,
      color: new THREE.Color(tint).multiplyScalar(0.55)
    });
    var eyeMat = new THREE.MeshBasicMaterial({ color: cfg.eye });
    var bodyG = new THREE.Group();
    bodyG.position.y = 0.95;
    root.add(bodyG);
    // контактная тень под монстром (земля не «плывёт» под ногами)
    var contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 30), MAT.shadowBlob);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.03;
    contactShadow.userData.noShadow = true;
    contactShadow.userData.contactShadow = true;
    root.add(contactShadow);

    var torso = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 21), bodyMat);
    torso.position.y = 0.52;
    torso.scale.set(0.98, 1.38, 0.82);
    torso.rotation.x = 0.16; // сутулый силуэт
    bodyG.add(torso);
    // плечевой горб — силуэт гориллы
    var hump = new THREE.Mesh(new THREE.SphereGeometry(0.52, 26, 19), bodyMat);
    hump.position.set(0, 1.04, 0.02);
    hump.scale.set(1.45, 0.82, 1.12);
    bodyG.add(hump);
    // грудные мышцы
    [-1, 1].forEach(function (side) {
      var pec = new THREE.Mesh(new THREE.SphereGeometry(0.3, 22, 16), darkMat);
      pec.position.set(side * 0.27, 0.82, 0.44);
      pec.scale.set(1, 0.85, 0.62);
      bodyG.add(pec);
    });
    var belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), MAT.belly);
    belly.position.set(0, 0.42, 0.32);
    belly.scale.set(0.9, 1.15, 0.62);
    bodyG.add(belly);

    for (var si = 0; si < cfg.spikes; si++) {
      var spike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 9), MAT.tooth);
      spike.position.set(0, 1.12 - si * 0.34, -0.46 - si * 0.05);
      spike.rotation.x = -0.45;
      bodyG.add(spike);
    }

    // клочья шерсти: слитый частокол конусов по спине и плечам — рваный живой силуэт
    (function () {
      var furParts = [];
      var furCone = new THREE.ConeGeometry(0.09, 0.34, 8);
      for (var fc2 = 0; fc2 < 46; fc2++) {
        var fangA = rand(0, Math.PI * 2);
        var fdir2 = new THREE.Vector3(Math.cos(fangA) * rand(0.3, 1), rand(-0.35, 1), -Math.abs(Math.sin(fangA)) - rand(0.2, 0.9)).normalize();
        var fpx = fdir2.x * 0.62, fpy = 0.55 + fdir2.y * 0.72, fpz = fdir2.z * 0.52;
        if (fc2 % 3 === 0) { fpx *= 1.15; fpy = 1.02 + fdir2.y * 0.35; }
        var fq2 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), fdir2.clone());
        var fs2 = rand(0.85, 1.9) * (typeKey === "boss" ? 1.4 : 1);
        furParts.push({
          geo: furCone,
          matrix: new THREE.Matrix4().compose(new THREE.Vector3(fpx, fpy, fpz), fq2, new THREE.Vector3(fs2, fs2 * rand(0.9, 1.5), fs2))
        });
      }
      var furClumpMesh = new THREE.Mesh(mergeTransformed(furParts), darkMat);
      furClumpMesh.userData.furClumps = true;
      bodyG.add(furClumpMesh);
    })();

    var headG = new THREE.Group();
    headG.position.set(0, 1.34, 0.12);
    bodyG.add(headG);
    var skull = new THREE.Mesh(new THREE.SphereGeometry(0.47, 28, 21), bodyMat);
    skull.scale.set(1.02, 0.97, 0.98);
    headG.add(skull);
    // клочья шерсти на макушке
    (function () {
      var headTuftParts = [];
      var tuftGeoH = new THREE.ConeGeometry(0.09, 0.36, 8);
      for (var hc2 = 0; hc2 < 9; hc2++) {
        var ha2 = rand(0, Math.PI * 2);
        var hd2 = new THREE.Vector3(Math.cos(ha2) * 0.55, 1, Math.sin(ha2) * 0.55 - 0.2).normalize();
        var hp2 = new THREE.Vector3(hd2.x * 0.4, 0.34 + hd2.y * 0.18, hd2.z * 0.4);
        var hq2 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), hd2.clone());
        var hs2 = rand(0.8, 1.4);
        headTuftParts.push({
          geo: tuftGeoH,
          matrix: new THREE.Matrix4().compose(hp2, hq2, new THREE.Vector3(hs2, hs2, hs2))
        });
      }
      var headTuftMesh = new THREE.Mesh(mergeTransformed(headTuftParts), darkMat);
      headTuftMesh.userData.furClumps = true;
      headG.add(headTuftMesh);
    })();
    // надбровная дуга — тяжёлый взгляд
    var browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.17, 0.22), darkMat);
    browRidge.position.set(0, 0.2, 0.36);
    browRidge.rotation.x = 0.18;
    headG.add(browRidge);
    [-1, 1].forEach(function (side) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(cfg.earR, 21, 15), MAT.belly);
      ear.position.set(side * 0.46, 0.12, -0.02);
      ear.scale.set(0.45, 1, 1);
      headG.add(ear);
      var horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, cfg.horn, 9), MAT.tooth);
      horn.position.set(side * 0.3, 0.44, -0.06);
      horn.rotation.z = side * -0.42;
      headG.add(horn);
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 21, 15), eyeMat);
      eye.position.set(side * 0.17, 0.04, 0.42);
      eye.userData.noCast = true;
      headG.add(eye);
      // светящиеся в темноте глаза (хоррор-эффект)
      var eyeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAT.glowTex, color: cfg.eye, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      eyeGlow.scale.set(0.46, 0.46, 1);
      eyeGlow.position.set(side * 0.17, 0.04, 0.46);
      eyeGlow.userData.noCast = true;
      headG.add(eyeGlow);
      // скулы
      var cheek = new THREE.Mesh(new THREE.SphereGeometry(0.2, 21, 15), bodyMat);
      cheek.position.set(side * 0.3, -0.14, 0.27);
      cheek.scale.set(0.8, 1, 0.9);
      headG.add(cheek);
    });
    var muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.3, 25, 18), MAT.belly);
    muzzle.position.set(0, -0.16, 0.31);
    muzzle.scale.set(1.22, 0.78, 0.85);
    headG.add(muzzle);
    // нос
    var nose = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.17, 0.15), MAT.mouth);
    nose.position.set(0, -0.07, 0.52);
    headG.add(nose);
    // пасть
    var mouth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.1), MAT.mouth);
    mouth.position.set(0, -0.24, 0.47);
    mouth.userData.noCast = true;
    headG.add(mouth);
    // верхние зубы: клыки по краям + мелкие внутри
    [-1, 1].forEach(function (side) {
      var fang = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 9), MAT.tooth);
      fang.position.set(side * 0.17, -0.17, 0.5);
      fang.rotation.x = Math.PI;
      headG.add(fang);
    });
    for (var ti = -2; ti <= 2; ti++) {
      var toothTop = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.13, 8), MAT.tooth);
      toothTop.position.set(ti * 0.085, -0.15, 0.53);
      toothTop.rotation.x = Math.PI;
      headG.add(toothTop);
    }
    // нижняя челюсть на шарнире (открывается)
    var jawG = new THREE.Group();
    jawG.position.set(0, -0.22, 0.1);
    headG.add(jawG);
    var jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 17), MAT.belly);
    jawMesh.position.set(0, -0.07, 0.2);
    jawMesh.scale.set(1.08, 0.52, 1.05);
    jawG.add(jawMesh);
    var tongue = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.36), MAT.tongue);
    tongue.position.set(0, -0.02, 0.24);
    tongue.rotation.x = 0.12;
    jawG.add(tongue);
    for (var tj = -2; tj <= 2; tj++) {
      var toothBot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), MAT.tooth);
      toothBot.position.set(tj * 0.09, 0.03, 0.42);
      jawG.add(toothBot);
    }
    // звёздочки оглушения над головой
    var starsG = new THREE.Group();
    starsG.position.y = 0.72;
    for (var sti = 0; sti < 3; sti++) {
      var starBall = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14),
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
      sh.position.set(side * 0.62, 0.98, 0);
      // плечевой сустав
      var shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(cfg.armR[1] * 1.25, 22, 16), bodyMat);
      shoulderBall.position.y = -0.04;
      sh.add(shoulderBall);
      // плечо
      var upper = new THREE.Mesh(new THREE.CylinderGeometry(cfg.armR[0], cfg.armR[1], cfg.armLen * 0.52, 16), bodyMat);
      upper.position.y = -cfg.armLen * 0.26;
      upper.rotation.x = 0.1;
      sh.add(upper);
      // предплечье — толще к запястью
      var fore = new THREE.Group();
      fore.position.y = -cfg.armLen * 0.52;
      fore.rotation.x = -0.16;
      sh.add(fore);
      var forearm = new THREE.Mesh(new THREE.CylinderGeometry(cfg.armR[1] * 1.05, cfg.armR[0] * 0.9, cfg.armLen * 0.46, 16), darkMat);
      forearm.position.y = -cfg.armLen * 0.23;
      fore.add(forearm);
      // кулак с костяшками
      var fist = new THREE.Mesh(new THREE.SphereGeometry(0.21, 23, 17), darkMat);
      fist.position.set(0, -cfg.armLen * 0.48, 0.03);
      fist.scale.set(1.05, 0.78, 1.35);
      fore.add(fist);
      for (var fi = -1; fi <= 1; fi++) {
        var finger = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.2, 13), darkMat);
        finger.position.set(fi * 0.1, -cfg.armLen * 0.5, 0.2);
        finger.rotation.x = 1.15;
        fore.add(finger);
        var claw = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), MAT.tooth);
        claw.position.set(fi * 0.1, -cfg.armLen * 0.52, 0.3);
        claw.rotation.x = Math.PI * 0.62;
        fore.add(claw);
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
      var thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.52, 16), bodyMat);
      thigh.position.y = -0.26;
      hip.add(thigh);
      var shin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.42, 16), darkMat);
      shin.position.y = -0.7;
      hip.add(shin);
      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.46), darkMat);
      foot.position.set(0, -0.92, 0.1);
      hip.add(foot);
      for (var toi = -1; toi <= 1; toi++) {
        var toe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), darkMat);
        toe.position.set(toi * 0.1, -0.93, 0.34);
        hip.add(toe);
      }
      root.add(hip);
      return hip;
    }
    var legLm = makeLeg(-1);
    var legRm = makeLeg(1);

    // хвост (бегун и босс)
    var tailG = null;
    if (typeKey !== "gorilla") {
      tailG = new THREE.Group();
      tailG.position.set(0, 0.42, -0.48);
      tailG.rotation.x = -0.85;
      var tailSeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.035, 0.95, 15), darkMat);
      tailSeg.position.y = -0.47;
      tailG.add(tailSeg);
      var tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 9), MAT.tooth);
      tailTip.position.y = -1.0;
      tailTip.rotation.x = Math.PI;
      tailG.add(tailTip);
      bodyG.add(tailG);
    }

    return { root: root, bodyG: bodyG, headG: headG, armL: armLm, armR: armRm, legL: legLm, legR: legRm, stars: starsG, jaw: jawG, tail: tailG };
  }

  function makeExitMesh() {
    var g = new THREE.Group();
    var ringMat = new THREE.MeshPhongMaterial({ color: 0x9a8f78, emissive: 0x000000, specular: 0xffe9a8, shininess: 55 });
    [-1.9, 1.9].forEach(function (px) {
      var pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.4, 0.85), MAT.wall.stone);
      pillar.position.set(px, 2.2, 0);
      g.add(pillar);
    });
    var lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.75, 1.0), MAT.wall.stone);
    lintel.position.y = 4.65;
    g.add(lintel);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.17, 14, 48), ringMat);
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

  // Высота поверхности камня (купол) на расстоянии d от центра, h — высота вершины
  function rockSupport(c, d) {
    var t = clamp(d / (c.r * 1.15), 0, 1);
    return c.h * (0.45 + 0.55 * Math.sqrt(Math.max(0, 1 - t * t)));
  }
  function supportHeight(x, z) {
    var hgt = 0;
    for (var i = 0; i < circleColliders.length; i++) {
      var c = circleColliders[i];
      if (!c.h) continue;
      var d = dist2d(x, z, c.x, c.z);
      if (d < c.r * 1.05) hgt = Math.max(hgt, rockSupport(c, d));
    }
    for (var wi2 = 0; wi2 < wallColliders.length; wi2++) {
      var w2 = wallColliders[wi2];
      if (w2.h && x >= w2.minX && x <= w2.maxX && z >= w2.minZ && z <= w2.maxZ) hgt = Math.max(hgt, w2.h);
    }
    return hgt;
  }

  function resolveCollisions(pos, radius, feetY) {
    feetY = feetY || 0;
    var i, c, dx, dz, d, minD;
    for (i = 0; i < circleColliders.length; i++) {
      c = circleColliders[i];
      dx = pos.x - c.x; dz = pos.z - c.z;
      minD = c.r + radius;
      d = Math.sqrt(dx * dx + dz * dz);
      // в прыжке или стоя на камне не выталкиваем: ноги выше поверхности камня
      if (c.h && feetY > 0.01 && feetY >= rockSupport(c, d) - 0.45) continue;
      if (d > 0.001 && d < minD) {
        pos.x = c.x + dx / d * minD;
        pos.z = c.z + dz / d * minD;
      } else if (d <= 0.001) {
        pos.x = c.x + minD;
      }
    }
    for (i = 0; i < wallColliders.length; i++) {
      var w = wallColliders[i];
      if (w.h && feetY > 0.01 && feetY >= w.h - 1.35) continue;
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
    flyers = [];
    exitActive = false;
    levelBananaGot = 0;
    bossAlive = null;
    bossIntroShown = false;
    hitStopT = 0;
    damageDirT = 0;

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
    var baseSpeed = (6.2 + Math.min(d, 6) * 0.45) * loc.monsterSpeedMul * diff.speedMul;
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
      player.vy = 6.2 * mods.jumpMul;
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
    p.throwT = 0.3;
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
      el["objective"].textContent = "Бананы собраны! Беги к золотому кольцу (оно на миникарте)!";
    } else {
      el["objective"].textContent = "Собери бананы и беги к кольцу. Кокосами (F) оглушай монстров!";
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
    g.fillStyle = loc.id === "corridor" ? "#141114" : loc.id === "lab" ? "#0e2a22" : "#232028";
    g.fillRect(0, 0, size, size);
    var i;
    for (i = 0; i < 160; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.14)";
      g.beginPath();
      g.arc(rand(0, size), rand(0, size), rand(4, 14), 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = loc.id === "corridor" ? "#7a4a52" : loc.id === "hall" ? "#5a646e" : loc.id === "lab" ? "#3d7a63" : "#2d5a3a";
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
    // красная дуга показывает, с какой стороны ударили
    try {
      var adx = fromX - player.x, adz = fromZ - player.z;
      var adist = Math.sqrt(adx * adx + adz * adz) || 1;
      var aax = adx / adist, aaz = adz / adist;
      var sy2 = Math.sin(player.yaw), cy2 = Math.cos(player.yaw);
      var rgt = aax * cy2 + aaz * -sy2;
      var fwd2 = aax * -sy2 + aaz * -cy2;
      var relDeg = Math.atan2(rgt, fwd2) * 180 / Math.PI;
      var ddEl = el["damage-dir"];
      if (ddEl) {
        ddEl.style.transform = "rotate(" + relDeg.toFixed(1) + "deg)";
        ddEl.style.opacity = "1";
      }
      damageDirT = 0.9;
    } catch (e) {}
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
    // хитмаркер + микро-стоп времени + лёгкий удар камеры
    var hmEl = el["hitmarker"];
    if (hmEl) {
      hmEl.classList.remove("show");
      void hmEl.offsetWidth;
      hmEl.classList.add("show");
    }
    hitStopT = 0.055;
    shake = Math.max(shake, 0.1);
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
    if (mesh.tail) mesh.tail.rotation.y = Math.sin(time * 3.1 + m.phase) * 0.32;
    if (m.state === "stunned") {
      mesh.stars.rotation.y += dt * 6;
      mesh.armL.rotation.x = 0.25 + Math.sin(time * 3 + m.phase) * 0.08;
      mesh.armR.rotation.x = 0.25 + Math.cos(time * 3 + m.phase) * 0.08;
      mesh.bodyG.rotation.x = 0.32;
      mesh.headG.rotation.x = 0.45;
      mesh.headG.rotation.z = Math.sin(time * 4 + m.phase) * 0.16;
      if (mesh.jaw) mesh.jaw.rotation.x = 0.05;
      mesh.legL.rotation.x = 0; mesh.legR.rotation.x = 0;
      return;
    }
    m.phase += dt * (2.2 + moveSpeed * 1.7);
    var s = Math.sin(m.phase);
    var swing = clamp(moveSpeed / 4, 0.25, 1.35);
    if (m.state === "bossAim") {
      mesh.armL.rotation.x = -2.5;
      mesh.armR.rotation.x = -2.5;
      mesh.bodyG.rotation.x = -0.22;
      mesh.headG.rotation.x = -0.3;
      mesh.headG.rotation.z = 0;
      if (mesh.jaw) mesh.jaw.rotation.x = 0.58; // пасть нараспашку перед ударом
      mesh.legL.rotation.x = 0; mesh.legR.rotation.x = 0;
      return;
    }
    if (m.state === "bossSlam") {
      mesh.armL.rotation.x = 0.95;
      mesh.armR.rotation.x = 0.95;
      mesh.bodyG.rotation.x = 0.5;
      mesh.headG.rotation.x = 0.2;
      mesh.headG.rotation.z = 0;
      if (mesh.jaw) mesh.jaw.rotation.x = 0.08; // челюсть захлопнулась
      mesh.legL.rotation.x = 0; mesh.legR.rotation.x = 0;
      return;
    }
    // ходьба на костяшках в погоне: тело наклонено, руки опираются о землю
    var kb = m.state === "chase" ? 1 : (moveSpeed > 0.8 ? 0.55 : 0);
    var armNormL = s * 0.75 * swing;
    var armNormR = -s * 0.75 * swing;
    var armKnuckL = -0.58 + s * 0.45 * swing;
    var armKnuckR = -0.58 - s * 0.45 * swing;
    mesh.armL.rotation.x = armNormL * (1 - kb) + armKnuckL * kb;
    mesh.armR.rotation.x = armNormR * (1 - kb) + armKnuckR * kb;
    mesh.legL.rotation.x = -s * 0.65 * swing;
    mesh.legR.rotation.x = s * 0.65 * swing;
    mesh.bodyG.rotation.x = (m.state === "chase" ? 0.22 : 0.06) + kb * 0.16 + Math.sin(m.phase * 0.5) * 0.03;
    mesh.bodyG.position.y = 0.95 + Math.abs(Math.sin(m.phase)) * 0.07 * swing - kb * 0.09;
    mesh.headG.rotation.x = Math.sin(m.phase * 0.7) * 0.08 + (m.state === "chase" ? 0.16 - kb * 0.1 : 0);
    mesh.headG.rotation.y = Math.sin(m.phase * 0.33) * (m.state === "chase" ? 0.06 : 0.3);
    mesh.headG.rotation.z = Math.sin(m.phase) * 0.05 * kb;
    // челюсть: в погоне приоткрыта и щёлкает, в блуждании иногда рычит
    if (mesh.jaw) {
      var chomp = Math.sin(time * 2.3 + m.phase) > 0.55 ? 0.16 : 0;
      var jawTarget = m.state === "chase" ? 0.3 + chomp : (moveSpeed > 0.2 ? 0.1 : 0.04);
      mesh.jaw.rotation.x += (jawTarget - mesh.jaw.rotation.x) * Math.min(1, dt * 10);
    }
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
            if (m.roarCd <= 0) { sfx.roarAt(m); m.roarCd = 6; }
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
          sfx.roarAt(m);
          if (elapsed - lastBossToast > 3) {
            lastBossToast = elapsed;
            showToast("БОСС ЗАМАХИВАЕТСЯ! Беги в сторону!");
          }
          animateMonster(m, dt, 0, time);
          return;
        }
        m.loseT += dt;
        if (m.seen) m.loseT = 0;
        if (m.seen && m.roarCd <= 0) { sfx.roarAt(m); m.roarCd = 7; }
        if (m.loseT > 3.2) {
          m.state = "search";
          m.searchT = 2.2;
        }
        targetX = m.lastSeenX; targetZ = m.lastSeenZ;
        speed = m.speed;
        turnRate = 3.4;
      } else if (m.state === "search") {
        targetX = m.lastSeenX; targetZ = m.lastSeenZ;
        speed = m.speed * 0.92;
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
          speed = m.speed * 0.62;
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

      // пыль из-под лап при беге
      if (moving > 0 && qualityHigh) {
        m.dustT = (m.dustT === undefined ? 0 : m.dustT) - dt;
        if (m.dustT <= 0) {
          m.dustT = 0.16;
          spawnBurst(m.x + rand(-0.3, 0.3), 0.14, m.z + rand(-0.3, 0.3), 0x9a8a72, 3);
        }
      }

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
    // усталости нет: спринт всегда доступен на полной скорости
    var sprinting = wantSprint && p.grounded;
    p.stamina = 100;
    p.exhausted = false;
    p.staminaDelay = 0;
    p.sprinting = sprinting;
    p.moving = moving;
    if (p.throwCd > 0) p.throwCd -= dt;
    if (throwTouch) tryThrow();

    var speed = (sprinting ? 10.4 * mods.sprintMul : 6.6) * mods.speedMul;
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
    resolveCollisions(posObj, 0.55, p.jumpY);
    p.x = posObj.x; p.z = posObj.z;

    if (!p.grounded) {
      p.vy -= 14 * dt;
      p.jumpY += p.vy * dt;
      var supLand = supportHeight(p.x, p.z);
      if (p.vy <= 0 && p.jumpY <= supLand) {
        if (p.vy < -3.5) { p.landT = 0.22; p.landAmt = Math.min(0.17, -p.vy * 0.014); }
        p.jumpY = supLand; p.vy = 0; p.grounded = true;
      }
    } else {
      // стоим на камне: следуем за поверхностью вниз по склону, с края — падаем
      var supGround = supportHeight(p.x, p.z);
      if (p.jumpY > supGround + 0.55) { p.grounded = false; p.vy = 0; }
      else p.jumpY = supGround;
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
    // проседание камеры при приземлении
    var landDip = 0;
    if (p.landT > 0) {
      p.landT -= dt;
      landDip = Math.sin((1 - Math.max(0, p.landT) / 0.22) * Math.PI) * (p.landAmt || 0.1);
    }
    camera.position.set(
      p.x + rand(-1, 1) * shake * 0.14,
      EYE + p.jumpY + bobY - landDip + rand(-1, 1) * shake * 0.08,
      p.z + rand(-1, 1) * shake * 0.14
    );
    camera.rotation.y = p.yaw;
    camera.rotation.x = p.pitch;
    // наклон при стрейфе + покачивание при беге
    var strafeLean = clamp(ix, -1, 1) * 0.028;
    p.tiltSm = (p.tiltSm || 0) + (strafeLean - (p.tiltSm || 0)) * Math.min(1, dt * 8);
    camera.rotation.z = ((moving && p.grounded) ? Math.sin(p.bobPhase) * 0.008 : 0) - p.tiltSm + (p.throwT > 0 ? 0.012 : 0);
    // расширение поля зрения на спринте
    var targetFov = sprinting ? 79 : 72;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 7);
      camera.updateProjectionMatrix();
    }

    if (armsGroup) {
      var pump = moving ? Math.sin(p.bobPhase) : Math.sin(elapsed * 1.7) * 0.25;
      var amp = sprinting ? 0.5 : 0.32;
      armL.rotation.x = 1.12 + pump * amp;
      armR.rotation.x = 1.12 - pump * amp;
      // анимация броска кокоса: правая рука уходит вперёд-вверх
      if (p.throwT > 0) {
        p.throwT -= dt;
        var tk = 1 - Math.max(0, p.throwT) / 0.3;
        var tcurve = Math.sin(tk * Math.PI);
        armR.rotation.x += tcurve * 1.35;
        armsGroup.position.z = -0.78 - tcurve * 0.14;
      } else {
        armsGroup.position.z = -0.78;
      }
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
    // банан красиво улетает в лапу
    try {
      var flyMesh = makeBananaMesh(b.golden).group;
      flyMesh.position.set(b.x, b.baseY, b.z);
      flyMesh.scale.setScalar(0.7);
      dynamicGroup.add(flyMesh);
      flyers.push({ mesh: flyMesh, t: 0 });
    } catch (e) {}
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
    windUniform.value = time;
    if (MAT.pondTex) MAT.pondTex.offset.set(time * 0.012, time * 0.028);
    if (MAT.fallTex) MAT.fallTex.offset.y = -time * 0.8;
    updateAmbience(dt, time);
    // дым вулкана поднимается и рассеивается
    smokePuffs.forEach(function (sp) {
      var cyc = (time * 0.13 + sp.phase * 0.17) % 1;
      sp.sprite.position.set(sp.bx + cyc * 2.2, sp.by + cyc * 6.5, sp.bz + cyc * 0.8);
      var ss = sp.baseScale * (0.6 + cyc * 1.15);
      sp.sprite.scale.set(ss, ss, 1);
      sp.sprite.material.opacity = (sp.maxOp || 0.34) * (1 - cyc);
    });
    // клеточные обезьяны иногда оглядываются
    cagedHeads.forEach(function (ch) {
      ch.head.rotation.y = Math.sin(time * 0.45 + ch.phase) * 0.32;
      if (ch.jaw) ch.jaw.rotation.x = 0.06 + (Math.sin(time * 0.8 + ch.phase * 2) > 0.75 ? 0.22 : 0);
    });
    // дрейфующий объёмный туман в помещениях
    fogSprites.forEach(function (fs2) {
      fs2.sprite.position.x += dt * fs2.speed;
      if (fs2.sprite.position.x > WORLD_HALF + 2) fs2.sprite.position.x = -WORLD_HALF - 2;
      fs2.sprite.material.opacity = fs2.baseOp * (0.75 + 0.25 * Math.sin(time * 0.4 + fs2.phase));
    });
    // лучи света мягко «дышат»
    shafts.forEach(function (sh) {
      sh.mat.opacity = sh.base * (0.78 + 0.22 * Math.sin(time * 0.6 + sh.phase));
    });
    // туман у водопада дышит
    mistSprites.forEach(function (ms) {
      ms.sprite.material.opacity = 0.24 + Math.sin(time * 0.9 + ms.phase) * 0.1;
      var msc = 1 + Math.sin(time * 0.6 + ms.phase) * 0.15;
      ms.sprite.scale.set(3.4 * msc, 2.2 * msc, 1);
    });
    // птицы
    birds.forEach(function (bd) {
      var ba = time * bd.speed + bd.phase;
      var bx = Math.cos(ba) * bd.radius, bz = Math.sin(ba) * bd.radius;
      var by2 = bd.height + Math.sin(time * 0.7 + bd.phase) * 1.2;
      var bvx = bx - bd.group.position.x, bvz = bz - bd.group.position.z;
      if (bvx * bvx + bvz * bvz > 1e-6) bd.group.rotation.y = Math.atan2(bvx, bvz);
      bd.group.position.set(bx, by2, bz);
      var flap2 = Math.sin(time * bd.flapSpeed + bd.phase * 3) * 0.6;
      bd.wingL.rotation.z = flap2;
      bd.wingR.rotation.z = -flap2;
    });
    // летящие в лапу бананы
    for (var fli = flyers.length - 1; fli >= 0; fli--) {
      var flObj = flyers[fli];
      flObj.t += dt / 0.38;
      if (camera) {
        var fv = new THREE.Vector3();
        camera.getWorldDirection(fv);
        var ftx = camera.position.x + fv.x * 0.55;
        var fty = camera.position.y + fv.y * 0.55 - 0.3;
        var ftz = camera.position.z + fv.z * 0.55;
        var fmp = flObj.mesh.position;
        var flerp = Math.min(1, dt * 9);
        fmp.x += (ftx - fmp.x) * flerp;
        fmp.y += (fty - fmp.y) * flerp + dt * 1.1;
        fmp.z += (ftz - fmp.z) * flerp;
      }
      flObj.mesh.rotation.y += dt * 14;
      flObj.mesh.rotation.x += dt * 6;
      if (flObj.t >= 1) {
        if (dynamicGroup) dynamicGroup.remove(flObj.mesh);
        flyers.splice(fli, 1);
      }
    }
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
    if (moonSprite) moonSprite.position.set(fx + 54, 41, fz + 36);
    if (starPoints) starPoints.position.set(fx, 0, fz);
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
    // красная дуга направления урона медленно гаснет
    if (damageDirT > 0) {
      damageDirT -= dt;
      var ddEl3 = el["damage-dir"];
      if (ddEl3) ddEl3.style.opacity = String(clamp(damageDirT / 0.45, 0, 1));
    }
    // появление босса: интро и полосы при его замахе
    var bossM = null, bossAiming = false;
    for (var bmi = 0; bmi < monsters.length; bmi++) {
      if (monsters[bmi].type === "boss" && !monsters[bmi].dead) {
        bossM = monsters[bmi];
        if (bossM.state === "bossAim") bossAiming = true;
        break;
      }
    }
    if (bossM && !bossIntroShown && dist2d(bossM.x, bossM.z, player.x, player.z) < 24) {
      bossIntroShown = true;
      var biEl = el["boss-intro"];
      if (biEl) {
        biEl.classList.remove("hidden");
        biEl.classList.remove("show");
        void biEl.offsetWidth;
        biEl.classList.add("show");
        if (bossIntroTimer) clearTimeout(bossIntroTimer);
        bossIntroTimer = setTimeout(function () {
          biEl.classList.add("hidden");
          biEl.classList.remove("show");
        }, 2400);
      }
      sfx.roarAt(bossM);
    }
    var lbTop = el["letterbox-top"], lbBot = el["letterbox-bottom"];
    if (lbTop && lbBot) {
      var wantLb = bossAiming && state === "playing";
      lbTop.classList.toggle("show", wantLb);
      lbBot.classList.toggle("show", wantLb);
    }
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
    else if (id === "stamina") mods.sprintMul *= 1.12;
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
    if (el["quality-ultra"]) el["quality-ultra"].classList.toggle("selected", settings.quality === "ultra");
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
    if (el["quality-ultra"]) el["quality-ultra"].addEventListener("click", function () {
      initAudio(); applyQualityMode("ultra", true); sfx.click();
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
    var rawDt = lastTs ? now - lastTs : 0.016;
    var dt = Math.min(0.05, rawDt);
    lastTs = now;
    var time = now;
    // микро-стоп времени в момент попадания кокосом
    if (hitStopT > 0) { hitStopT -= rawDt; dt *= 0.22; }
    // автокачество: если телефон не тянет — сами понижаем графику
    if (state === "playing" && qualityHigh && !perfToastShown && rawDt > 0) {
      perfAccum += rawDt;
      perfFrames++;
      perfStep += rawDt;
      if (perfStep >= 2.5) {
        var avgFps = perfFrames / Math.max(0.001, perfAccum);
        perfStep = 0; perfAccum = 0; perfFrames = 0;
        if (avgFps < 42) {
          if (perfStage === 0) {
            // этап 1: мягкое снижение разрешения, тени остаются
            perfStage = 1;
            if (renderer) renderer.setPixelRatio(computePixelRatio());
            showToast("Разрешение снижено, чтобы не лагало");
          } else {
            // этап 2: полная быстрая графика
            perfToastShown = true;
            applyQuality(false);
            showToast("Графика снижена автоматически, чтобы игра не лагала");
          }
        }
      }
    }

    if (showGroup) showGroup.visible = (state === "menu");
    if (showMonkey && state === "menu") {
      showMonkey.head.rotation.y = Math.sin(time * 0.5) * 0.28;
      showMonkey.head.rotation.x = 0.22 + Math.sin(time * 0.8) * 0.05;
      if (showMonkey.jaw) showMonkey.jaw.rotation.x = 0.08 + (Math.sin(time * 0.9) > 0.8 ? 0.25 : 0);
      showMonkey.body.position.y = 0.5 + Math.sin(time * 1.6) * 0.015;
    }
    if (state === "playing") {
      updateGame(dt, time);
    } else if (state === "menu") {
      camera.position.set(Math.sin(time * 0.11) * 6.4, 2.0 + Math.sin(time * 0.17) * 0.45, Math.cos(time * 0.11) * 6.4);
      camera.lookAt(0, 1.15, 0);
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
    buildShowGroup();
    attachLook();
    wireSettingsUI();
    selLoc = clamp(selLoc, 0, progress.unlocked);
    if (selLoc !== settings.loc) saveSettings();
    applySkin(settings.skin);
    applyQualityMode(settings.quality, true);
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
    scene: function () { return scene; },
    pixelRatio: function () { return renderer ? renderer.getPixelRatio() : 0; },
    lantern: function () { return !!(lanternLight && lanternLight.visible); },
    moonVisible: function () { return !!(moonSprite && moonSprite.visible); },
    get perfStage() { return perfStage; },
    selectLocation: function (i) { selectLocation(i, null); }
  };
})();
