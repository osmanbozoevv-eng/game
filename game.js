"use strict";
/* Выживание обезьян — браузерная игра на Canvas.
   Механики: голод/энергия/здоровье, день-ночь, хищники трёх видов,
   метание кокосов, рывок, тень деревьев, улучшения на рассвете. */

(function () {
  // ---------------- Константы мира ----------------
  var WORLD_W = 2600;
  var WORLD_H = 1900;
  var DAY_LENGTH = 80; // секунд в одном игровом дне

  // ---------------- DOM ----------------
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var minimap = document.getElementById("minimap");
  var mmCtx = minimap.getContext("2d");
  var el = {};
  ["hud", "hp-fill", "hp-text", "hunger-fill", "hunger-text", "energy-fill", "energy-text",
   "shade-badge", "day-label", "day-progress", "day-marker", "phase-label",
   "banana-count", "coconut-count", "score-count", "sound-btn", "pause-btn",
   "toast", "low-hunger-warning", "joystick", "joystick-stick", "touch-buttons",
   "btn-throw", "btn-dash", "menu-screen", "start-btn", "menu-best", "pause-screen",
   "resume-btn", "upgrade-screen", "next-day-num", "upgrade-cards", "gameover-screen",
   "death-text", "stat-days", "stat-time", "stat-bananas", "stat-kills", "stat-score",
   "stat-best", "new-record", "again-btn", "menu-btn"].forEach(function (id) {
    el[id] = document.getElementById(id);
  });

  var viewW = 0, viewH = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = viewW + "px";
    canvas.style.height = viewH + "px";
  }
  window.addEventListener("resize", resize);
  resize();

  // ---------------- Утилиты ----------------
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); }
  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  // ---------------- Звук (WebAudio, синтезируется) ----------------
  var audioCtx = null, muted = false, noiseBuf = null;
  function initAudio() {
    if (audioCtx) { if (audioCtx.state === "suspended") audioCtx.resume(); return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      var len = audioCtx.sampleRate * 0.4;
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { audioCtx = null; }
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!audioCtx || muted) return;
    var t = audioCtx.currentTime + (delay || 0);
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noise(dur, vol, delay, filterFreq) {
    if (!audioCtx || muted || !noiseBuf) return;
    var t = audioCtx.currentTime + (delay || 0);
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    var filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = filterFreq || 900;
    var gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
    src.start(t); src.stop(t + dur + 0.02);
  }
  var sfx = {
    pickup: function () { tone(660, 0.09, "square", 0.08); tone(990, 0.14, "square", 0.08, 0.07); },
    golden: function () { tone(880, 0.1, "square", 0.1); tone(1174, 0.1, "square", 0.1, 0.08); tone(1568, 0.2, "square", 0.1, 0.16); },
    coconutPickup: function () { tone(320, 0.08, "sine", 0.16); tone(480, 0.12, "sine", 0.14, 0.06); },
    throw_: function () { noise(0.16, 0.14, 0, 1400); tone(400, 0.14, "sine", 0.05, 0, 900); },
    hit: function () { noise(0.12, 0.2, 0, 600); tone(180, 0.12, "square", 0.12, 0, 90); },
    hurt: function () { tone(160, 0.22, "sawtooth", 0.16, 0, 70); noise(0.15, 0.12, 0, 400); },
    dash: function () { noise(0.2, 0.16, 0, 2000); },
    kill: function () { tone(500, 0.1, "square", 0.12); tone(300, 0.16, "square", 0.12, 0.09, 120); noise(0.18, 0.14, 0.05, 500); },
    roar: function () { tone(90, 0.5, "sawtooth", 0.2, 0, 55); noise(0.45, 0.16, 0, 300); },
    dawn: function () {
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.22, "triangle", 0.14, i * 0.11); });
    },
    gameover: function () {
      [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.34, "triangle", 0.15, i * 0.2); });
    },
    click: function () { tone(700, 0.06, "square", 0.07); },
    emptyThrow: function () { tone(240, 0.1, "square", 0.07); }
  };

  // ---------------- Состояние игры ----------------
  var state = "menu"; // menu | playing | paused | upgrade | gameover
  var player, enemies, projectiles, foods, particles, floatTexts, trees, decors, patches;
  var cam = { x: WORLD_W / 2, y: WORLD_H / 2 };
  var shake = 0;
  var day = 1, dayTime = 0, elapsed = 0;
  var score = 0, kills = 0, bananasEaten = 0, coconutsThrown = 0;
  var enemySpawnT = 0, foodSpawnT = 0, ambientT = 0;
  var inShade = false;
  var bestScore = 0;
  try { bestScore = parseInt(localStorage.getItem("monkeySurvivalBest") || "0", 10) || 0; } catch (e) { bestScore = 0; }

  function newPlayer() {
    return {
      x: WORLD_W / 2, y: WORLD_H / 2, vx: 0, vy: 0, r: 22,
      dir: 1, walkPhase: 0, moving: false,
      hp: 100, maxHp: 100, hunger: 85, maxHunger: 100, stamina: 100, maxStamina: 100,
      ammo: 6, maxAmmo: 30,
      speed: 240, magnet: 80,
      throwDamage: 34, throwRate: 0.38, throwCd: 0,
      dashCd: 0, dashCdMax: 1.7, dashT: 0, dashDx: 0, dashDy: 0,
      invulnT: 0, armor: 0, hungerDrainMul: 1, staminaRegen: 17, goldenChance: 0.03
    };
  }

  // ---------------- Генерация мира ----------------
  function generateWorld() {
    trees = []; decors = []; patches = [];
    var tries = 0;
    while (trees.length < 46 && tries < 600) {
      tries++;
      var x = rand(90, WORLD_W - 90), y = rand(110, WORLD_H - 90);
      var ok = true;
      for (var i = 0; i < trees.length; i++) {
        if (dist(x, y, trees[i].x, trees[i].y) < 145) { ok = false; break; }
      }
      if (!ok) continue;
      var canopyOff = [];
      for (var c = 0; c < 5; c++) canopyOff.push({ dx: rand(-46, 46), dy: rand(-34, 22), r: rand(30, 52) });
      trees.push({
        x: x, y: y, canopyR: rand(82, 112), trunkH: rand(46, 66),
        seed: Math.random() * 1000, fruit: Math.random() < 0.45, canopyOff: canopyOff
      });
    }
    for (var d = 0; d < 260; d++) {
      decors.push({
        x: rand(30, WORLD_W - 30), y: rand(30, WORLD_H - 30),
        kind: randInt(0, 2), size: rand(0.7, 1.4), rot: rand(0, Math.PI * 2),
        color: ["#ff8fb2", "#ffd23f", "#ffffff", "#b388ff"][randInt(0, 3)]
      });
    }
    for (var p = 0; p < 110; p++) {
      patches.push({ x: rand(0, WORLD_W), y: rand(0, WORLD_H), rx: rand(40, 150), ry: rand(24, 80), a: rand(0.04, 0.12), light: Math.random() < 0.5 });
    }
  }

  // ---------------- Еда ----------------
  function spawnFood(nearPlayer) {
    var x, y, tries = 0;
    if (nearPlayer) {
      do {
        var ang = rand(0, Math.PI * 2), d = rand(180, 520);
        x = clamp(player.x + Math.cos(ang) * d, 50, WORLD_W - 50);
        y = clamp(player.y + Math.sin(ang) * d, 50, WORLD_H - 50);
        tries++;
      } while (tries < 20 && dist(x, y, player.x, player.y) < 120);
    } else {
      x = rand(60, WORLD_W - 60); y = rand(60, WORLD_H - 60);
    }
    var roll = Math.random();
    var type;
    if (roll < player.goldenChance) type = "golden";
    else if (roll < 0.16) type = "mango";
    else if (roll < 0.30) type = "coconut";
    else type = "banana";
    foods.push({
      type: type, x: x, y: y, vx: 0, vy: 0, r: 16,
      bob: rand(0, Math.PI * 2), life: 45
    });
  }

  function eatFood(f) {
    var p = player;
    if (f.type === "banana") {
      p.hunger = clamp(p.hunger + 24, 0, p.maxHunger);
      p.hp = clamp(p.hp + 3, 0, p.maxHp);
      bananasEaten++; score += 10;
      addFloatText(f.x, f.y - 26, "+24 сытости", "#ffd23f");
      sfx.pickup();
    } else if (f.type === "golden") {
      p.hunger = clamp(p.hunger + 45, 0, p.maxHunger);
      p.hp = clamp(p.hp + 22, 0, p.maxHp);
      p.stamina = clamp(p.stamina + 40, 0, p.maxStamina);
      bananasEaten++; score += 120;
      addFloatText(f.x, f.y - 30, "ЗОЛОТОЙ БАНАН! +120", "#ffe066");
      burst(f.x, f.y, 18, "#ffd23f", 170);
      sfx.golden();
    } else if (f.type === "mango") {
      p.hunger = clamp(p.hunger + 36, 0, p.maxHunger);
      p.hp = clamp(p.hp + 13, 0, p.maxHp);
      p.stamina = clamp(p.stamina + 30, 0, p.maxStamina);
      score += 25;
      addFloatText(f.x, f.y - 26, "+36 сытости, +здоровье", "#ffab63");
      sfx.pickup();
    } else if (f.type === "coconut") {
      p.ammo = clamp(p.ammo + 3, 0, p.maxAmmo);
      score += 5;
      addFloatText(f.x, f.y - 26, "+3 кокоса", "#d7a16b");
      sfx.coconutPickup();
    }
    burst(f.x, f.y, 10, "#ffffff", 110);
    checkLowHungerWarning();
  }

  // ---------------- Враги ----------------
  function enemyCap() { return Math.min(6 + day * 2, 24); }

  function spawnEnemy() {
    if (enemies.length >= enemyCap()) return;
    // точка появления: за пределами экрана, внутри мира
    var m = 320;
    var side = randInt(0, 3);
    var x, y;
    var minX = clamp(cam.x - viewW / 2 - m, 40, WORLD_W - 40);
    var maxX = clamp(cam.x + viewW / 2 + m, 40, WORLD_W - 40);
    var minY = clamp(cam.y - viewH / 2 - m, 40, WORLD_H - 40);
    var maxY = clamp(cam.y + viewH / 2 + m, 40, WORLD_H - 40);
    if (side === 0) { x = rand(minX, maxX); y = clamp(cam.y - viewH / 2 - rand(90, m), 40, WORLD_H - 40); }
    else if (side === 1) { x = rand(minX, maxX); y = clamp(cam.y + viewH / 2 + rand(90, m), 40, WORLD_H - 40); }
    else if (side === 2) { x = clamp(cam.x - viewW / 2 - rand(90, m), 40, WORLD_W - 40); y = rand(minY, maxY); }
    else { x = clamp(cam.x + viewW / 2 + rand(90, m), 40, WORLD_W - 40); y = rand(minY, maxY); }
    if (dist(x, y, player.x, player.y) < 280) return;

    var hpMul = 1 + (day - 1) * 0.2;
    var spMul = 1 + Math.min(0.45, (day - 1) * 0.05);
    var roll = Math.random();
    var type = "snake";
    if (day >= 3 && roll < 0.12 + Math.min(0.12, day * 0.01)) type = "tiger";
    else if (day >= 2 && roll < 0.45) type = "scorpion";

    var base = {
      snake:    { hp: 34, speed: 168, damage: 9,  r: 20, score: 30 },
      scorpion: { hp: 22, speed: 222, damage: 7,  r: 16, score: 20 },
      tiger:    { hp: 130, speed: 138, damage: 18, r: 34, score: 130 }
    }[type];

    enemies.push({
      type: type, x: x, y: y, vx: 0, vy: 0,
      hp: base.hp * hpMul, maxHp: base.hp * hpMul,
      speed: base.speed * spMul * rand(0.9, 1.1),
      damage: base.damage, r: base.r, scoreVal: base.score,
      phase: rand(0, Math.PI * 2), hitCd: 0, flash: 0,
      state: "seek", stateT: rand(1, 3), // для тигра: seek -> aim -> charge -> tired
      chargeDx: 0, chargeDy: 0, wanderA: rand(0, Math.PI * 2)
    });
    if (type === "tiger") sfx.roar();
  }

  function damageEnemy(e, dmg, kx, ky) {
    e.hp -= dmg;
    e.flash = 0.14;
    e.x += kx * 0.4; e.y += ky * 0.4;
    e.vx += kx * 6; e.vy += ky * 6;
    burst(e.x, e.y, 8, e.type === "tiger" ? "#ffb03a" : "#ffffff", 150);
    if (e.hp <= 0) {
      kills++;
      score += e.scoreVal;
      addFloatText(e.x, e.y - 30, "+" + e.scoreVal, "#baffc4");
      burst(e.x, e.y, 26, e.type === "tiger" ? "#ffb03a" : "#8ce99a", 240);
      spawnLeafBurst(e.x, e.y, 10);
      sfx.kill();
      // добыча с врага
      var dropType = Math.random() < 0.6 ? "banana" : "coconut";
      if (e.type === "tiger") {
        foods.push({ type: "mango", x: e.x - 20, y: e.y, vx: 0, vy: 0, r: 16, bob: 0, life: 45 });
        foods.push({ type: "golden", x: e.x + 24, y: e.y + 8, vx: 0, vy: 0, r: 16, bob: 1, life: 45 });
        addFloatText(e.x, e.y - 52, "Тигр побеждён!", "#ffd23f");
      } else {
        foods.push({ type: dropType, x: e.x, y: e.y, vx: 0, vy: 0, r: 16, bob: rand(0, 3), life: 45 });
      }
      e.dead = true;
    } else {
      sfx.hit();
    }
  }

  function damagePlayer(amount, sx, sy) {
    var p = player;
    if (p.dashT > 0 || p.invulnT > 0 || state !== "playing") return;
    var real = Math.max(1, Math.round(amount * (1 - p.armor)));
    p.hp -= real;
    p.invulnT = 0.6;
    shake = Math.min(16, shake + 9);
    if (sx !== undefined) {
      var a = Math.atan2(p.y - sy, p.x - sx);
      p.x += Math.cos(a) * 18; p.y += Math.sin(a) * 18;
    }
    addFloatText(p.x, p.y - 44, "-" + real, "#ff7a5e");
    burst(p.x, p.y, 10, "#ff8a7a", 160);
    sfx.hurt();
    if (p.hp <= 0) {
      p.hp = 0;
      gameOver(sx !== undefined ? "Хищник оказался сильнее…" : "Обезьяна умерла от голода.");
    }
  }

  // ---------------- Частицы и тексты ----------------
  function burst(x, y, n, color, speed) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
      particles.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0, maxLife: rand(0.3, 0.7), color: color, size: rand(2, 5), grav: 320, leaf: false
      });
    }
  }
  function spawnLeafBurst(x, y, n) {
    for (var i = 0; i < n; i++) {
      particles.push({
        x: x + rand(-14, 14), y: y + rand(-10, 10),
        vx: rand(-70, 70), vy: rand(-120, -30),
        life: 0, maxLife: rand(0.8, 1.6), color: Math.random() < 0.5 ? "#57cc4e" : "#2e9e44",
        size: rand(5, 10), grav: 140, leaf: true, rot: rand(0, 6), vr: rand(-4, 4)
      });
    }
  }
  function addFloatText(x, y, text, color) {
    floatTexts.push({ x: x, y: y, text: text, color: color, life: 0, maxLife: 1.15 });
  }

  // ---------------- Управление ----------------
  var keys = {};
  var joy = { x: 0, y: 0, active: false };
  var throwHeld = false;
  var mouse = { x: 0, y: 0, down: false };

  window.addEventListener("keydown", function (e) {
    var k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) !== -1) e.preventDefault();
    keys[k] = true; keys[e.key] = true;
    if (k === " ") tryDash();
    if (k === "j" || k === "f") throwHeld = true;
    if ((k === "p" || k === "escape")) togglePause();
    if (k === "m") toggleMute();
    if (k === "enter" && state === "menu") startGame();
  });
  window.addEventListener("keyup", function (e) {
    var k = e.key.toLowerCase();
    keys[k] = false; keys[e.key] = false;
    if (k === "j" || k === "f") throwHeld = false;
  });
  canvas.addEventListener("mousemove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener("mousedown", function (e) {
    initAudio();
    if (state === "playing") { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; }
  });
  window.addEventListener("mouseup", function () { mouse.down = false; });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // Джойстик
  var joyId = null;
  function showTouchControls() {
    el.joybarFix && el.joybarFix();
    el["joystick"].classList.remove("hidden-touch");
    el["touch-buttons"].classList.remove("hidden-touch");
  }
  el["joystick"].addEventListener("pointerdown", function (e) {
    joyId = e.pointerId;
    el["joystick"].setPointerCapture(joyId);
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
  window.addEventListener("touchstart", function () { showTouchControls(); }, { passive: true });
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) showTouchControls();

  function pressBtn(id, downFn, upFn) {
    var node = el[id];
    node.addEventListener("pointerdown", function (e) { e.preventDefault(); initAudio(); downFn(); });
    node.addEventListener("pointerup", function (e) { e.preventDefault(); if (upFn) upFn(); });
    node.addEventListener("pointerleave", function () { if (upFn) upFn(); });
    node.addEventListener("pointercancel", function () { if (upFn) upFn(); });
  }
  pressBtn("btn-throw", function () { throwHeld = true; }, function () { throwHeld = false; });
  pressBtn("btn-dash", function () { tryDash(); });

  // ---------------- Действия игрока ----------------
  function tryDash() {
    if (state !== "playing" || !player) return;
    var p = player;
    if (p.dashCd > 0 || p.stamina < 20) return;
    var mx = p.vx, my = p.vy;
    var len = Math.sqrt(mx * mx + my * my);
    if (len < 1) { mx = p.dir; my = 0; len = 1; }
    p.dashDx = mx / len; p.dashDy = my / len;
    p.dashT = 0.22;
    p.dashCd = p.dashCdMax;
    p.stamina = Math.max(0, p.stamina - 20);
    sfx.dash();
    burst(p.x, p.y + 10, 8, "#cfe8ff", 120);
  }

  function nearestEnemy(maxDist) {
    var best = null, bd = maxDist;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i]; if (e.dead) continue;
      var d = dist(player.x, player.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function tryThrow() {
    var p = player;
    if (p.throwCd > 0) return;
    if (p.ammo <= 0) {
      p.throwCd = 0.25;
      addFloatText(p.x, p.y - 46, "Нет кокосов! Ищи их на земле", "#ffb45e");
      sfx.emptyThrow();
      return;
    }
    var target = nearestEnemy(560);
    var ang;
    if (target) {
      ang = Math.atan2(target.y - p.y, target.x - p.x);
      p.dir = Math.cos(ang) >= 0 ? 1 : -1;
    } else if (mouse.down || mouse.x) {
      var wx = cam.x - viewW / 2 + mouse.x, wy = cam.y - viewH / 2 + mouse.y;
      if (dist(wx, wy, p.x, p.y) > 30) ang = Math.atan2(wy - p.y, wx - p.x);
      else ang = p.dir > 0 ? 0 : Math.PI;
    } else {
      ang = p.dir > 0 ? 0 : Math.PI;
    }
    p.ammo--;
    p.throwCd = p.throwRate;
    coconutsThrown++;
    projectiles.push({
      x: p.x + Math.cos(ang) * 24, y: p.y - 14 + Math.sin(ang) * 24,
      vx: Math.cos(ang) * 640, vy: Math.sin(ang) * 640,
      life: 1.1, damage: p.throwDamage, rot: 0, vr: rand(8, 14)
    });
    sfx.throw_();
  }

  // ---------------- Фаза дня ----------------
  function dayPhase(t) {
    var f = t / DAY_LENGTH;
    if (f < 0.62) return { name: "Солнце", dark: 0, sunset: 0 };
    if (f < 0.8) {
      var k = (f - 0.62) / 0.18;
      return { name: "Закат", dark: k * 0.35, sunset: k * 0.28 };
    }
    var n = (f - 0.8) / 0.2;
    return { name: "Ночь", dark: 0.35 + Math.min(1, n * 2.2) * 0.3, sunset: Math.max(0, 0.28 - n * 0.4) };
  }

  // ---------------- Улучшения ----------------
  var UPGRADES = [
    { id: "hp", badge: "HP", name: "Крепкое здоровье", desc: "+20 к максимуму здоровья и сразу лечение на 20." },
    { id: "speed", badge: "БЕГ", name: "Ловкие ноги", desc: "+15% к скорости передвижения обезьяны." },
    { id: "damage", badge: "УРОН", name: "Тяжёлые кокосы", desc: "+40% к урону от попаданий кокосов." },
    { id: "rapid", badge: "СКОР.", name: "Быстрые лапы", desc: "Кокосы метаются на 25% быстрее, +4 кокоса в запас." },
    { id: "magnet", badge: "МАГНИТ", name: "Удачный нюх", desc: "Еда притягивается с расстояния на 70% дальше." },
    { id: "dash", badge: "РЫВОК", name: "Лесной рывок", desc: "Рывок на 30% чаще и энергия восстанавливается быстрее." },
    { id: "belly", badge: "СЫТОСТЬ", name: "Крепкий желудок", desc: "Голод нарастает на 22% медленнее." },
    { id: "armor", badge: "БРОНЯ", name: "Густая шерсть", desc: "Весь входящий урон снижается на 15%." },
    { id: "luck", badge: "УДАЧА", name: "Благосклонность джунглей", desc: "Золотые бананы встречаются втрое чаще." }
  ];

  function applyUpgrade(id) {
    var p = player;
    if (id === "hp") { p.maxHp += 20; p.hp = clamp(p.hp + 25, 0, p.maxHp); }
    else if (id === "speed") p.speed *= 1.15;
    else if (id === "damage") p.throwDamage *= 1.4;
    else if (id === "rapid") { p.throwRate *= 0.75; p.ammo = clamp(p.ammo + 4, 0, p.maxAmmo); }
    else if (id === "magnet") p.magnet *= 1.7;
    else if (id === "dash") { p.dashCdMax *= 0.7; p.staminaRegen *= 1.45; }
    else if (id === "belly") p.hungerDrainMul *= 0.78;
    else if (id === "armor") p.armor = Math.min(0.6, p.armor + 0.15);
    else if (id === "luck") p.goldenChance = Math.min(0.2, p.goldenChance * 3 + 0.02);
  }

  function showUpgrades() {
    var pool = UPGRADES.slice();
    var chosen = [];
    for (var i = 0; i < 3; i++) {
      var idx = randInt(0, pool.length - 1);
      chosen.push(pool.splice(idx, 1)[0]);
    }
    el["next-day-num"].textContent = String(day + 1);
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
        sfx.dawn();
        el["upgrade-screen"].classList.add("hidden");
        day++;
        dayTime = 0;
        player.hunger = clamp(player.hunger + 18, 0, player.maxHunger);
        player.hp = clamp(player.hp + player.maxHp * 0.12, 0, player.maxHp);
        for (var j = 0; j < 4; j++) spawnFood(true);
        state = "playing";
        showToast("День " + day + ". Удачи!");
        updateHud();
      });
      box.appendChild(btn);
    });
    el["upgrade-screen"].classList.remove("hidden");
  }

  // ---------------- Игровой поток ----------------
  function resetGame() {
    generateWorld();
    player = newPlayer();
    enemies = []; projectiles = []; foods = []; particles = []; floatTexts = [];
    day = 1; dayTime = 0; elapsed = 0;
    score = 0; kills = 0; bananasEaten = 0; coconutsThrown = 0;
    enemySpawnT = 2.2; foodSpawnT = 0; ambientT = 0; shake = 0;
    inShade = false;
    warnedSunset = false; warnedNight = false;
    cam.x = player.x; cam.y = player.y;
    for (var i = 0; i < 15; i++) spawnFood(true);
    updateHud();
  }

  function startGame() {
    initAudio();
    resetGame();
    state = "playing";
    el["menu-screen"].classList.add("hidden");
    el["gameover-screen"].classList.add("hidden");
    el["pause-screen"].classList.add("hidden");
    el["upgrade-screen"].classList.add("hidden");
    el["hud"].classList.remove("hidden");
    showToast("День 1. Собирай бананы и держи хвост трубой!");
    sfx.click();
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

  function toggleMute() {
    muted = !muted;
    el["sound-btn"].textContent = muted ? "Звук: выкл" : "Звук: вкл";
    if (!muted) { initAudio(); sfx.click(); }
  }

  function completeDay() {
    var bonus = 120 * day;
    score += bonus;
    // враги разбегаются с рассветом
    enemies.forEach(function (e) { spawnLeafBurst(e.x, e.y, 4); });
    enemies = [];
    projectiles = [];
    sfx.dawn();
    state = "upgrade";
    showToast("Рассвет! День " + (day + 1) + " — бонус +" + bonus + " очков");
    showUpgrades();
  }

  function gameOver(reason) {
    if (state === "gameover") return;
    state = "gameover";
    sfx.gameover();
    burst(player.x, player.y, 30, "#ffb03a", 260);
    var isRecord = score > bestScore;
    if (isRecord) {
      bestScore = score;
      try { localStorage.setItem("monkeySurvivalBest", String(bestScore)); } catch (e) {}
    }
    el["death-text"].textContent = reason;
    el["stat-days"].textContent = String(day);
    el["stat-time"].textContent = fmtTime(elapsed);
    el["stat-bananas"].textContent = String(bananasEaten);
    el["stat-kills"].textContent = String(kills);
    el["stat-score"].textContent = String(score);
    el["stat-best"].textContent = String(bestScore);
    el["new-record"].classList.toggle("hidden", !isRecord);
    // небольшая задержка, чтобы игрок увидел финальные частицы
    setTimeout(function () {
      if (state === "gameover") el["gameover-screen"].classList.remove("hidden");
    }, 650);
  }

  function goToMenu() {
    state = "menu";
    el["gameover-screen"].classList.add("hidden");
    el["pause-screen"].classList.add("hidden");
    el["hud"].classList.add("hidden");
    el["menu-screen"].classList.remove("hidden");
    resetGame();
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

  var toastTimer = null;
  function showToast(text) {
    var t = el["toast"];
    t.textContent = text;
    t.classList.remove("hidden", "fade-out");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.add("fade-out");
      setTimeout(function () { t.classList.add("hidden"); }, 550);
    }, 2400);
  }

  var warnedSunset = false, warnedNight = false;
  function checkLowHungerWarning() {
    if (state === "playing" && player.hunger < 22) {
      el["low-hunger-warning"].classList.remove("hidden");
    } else {
      el["low-hunger-warning"].classList.add("hidden");
    }
  }

  // ---------------- Обновление ----------------
  function updatePlayer(dt) {
    var p = player;
    var mx = 0, my = 0;
    if (keys["a"] || keys["arrowleft"]) mx -= 1;
    if (keys["d"] || keys["arrowright"]) mx += 1;
    if (keys["w"] || keys["arrowup"]) my -= 1;
    if (keys["s"] || keys["arrowdown"]) my += 1;
    if (joy.x !== 0 || joy.y !== 0) { mx = joy.x; my = joy.y; }
    var len = Math.sqrt(mx * mx + my * my);
    if (len > 1) { mx /= len; my /= len; len = 1; }
    p.moving = len > 0.08;

    var joyMag = Math.sqrt(joy.x * joy.x + joy.y * joy.y);
    var sprint = (((keys["shift"] || keys["Shift"]) || joyMag > 0.92) && p.moving && p.stamina > 1 && p.dashT <= 0);
    var speed = p.speed * (sprint ? 1.42 : 1);

    if (p.dashT > 0) {
      p.dashT -= dt;
      p.vx = p.dashDx * p.speed * 2.9;
      p.vy = p.dashDy * p.speed * 2.9;
      particles.push({
        x: p.x + rand(-8, 8), y: p.y + rand(-6, 14), vx: -p.dashDx * 60, vy: -p.dashDy * 60,
        life: 0, maxLife: 0.3, color: "rgba(207,232,255,0.8)", size: rand(4, 9), grav: 0, leaf: false
      });
    } else {
      var accel = 2600;
      p.vx += (mx * speed - p.vx) * Math.min(1, accel * dt / Math.max(1, speed));
      p.vy += (my * speed - p.vy) * Math.min(1, accel * dt / Math.max(1, speed));
      if (!p.moving) { p.vx *= Math.pow(0.0001, dt); p.vy *= Math.pow(0.0001, dt); }
    }
    p.x = clamp(p.x + p.vx * dt, 44, WORLD_W - 44);
    p.y = clamp(p.y + p.vy * dt, 48, WORLD_H - 44);
    if (Math.abs(p.vx) > 12) p.dir = p.vx > 0 ? 1 : -1;
    var velLen = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    p.walkPhase += dt * (p.moving ? velLen * 0.055 : 1.4);

    // тень дерева
    inShade = false;
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i];
      if (dist(p.x, p.y, t.x, t.y - 30) < t.canopyR) { inShade = true; break; }
    }

    // голод и энергия
    var drain = 100 / 92 * p.hungerDrainMul;
    if (sprint) drain *= 1.5;
    p.hunger = clamp(p.hunger - drain * dt, 0, p.maxHunger);
    if (p.hunger <= 0) {
      p.hp -= 2.2 * dt;
      if (Math.random() < dt * 1.5) addFloatText(p.x, p.y - 42, "Голод истощает!", "#ff7a5e");
      if (p.hp <= 0) { p.hp = 0; gameOver("Обезьяна умерла от голода."); return; }
    } else if (p.hunger > 65 && p.hp < p.maxHp) {
      p.hp = clamp(p.hp + 0.7 * dt, 0, p.maxHp);
    }
    if (sprint) p.stamina = clamp(p.stamina - 17 * dt, 0, p.maxStamina);
    else {
      var regen = p.staminaRegen * (inShade ? 2.1 : 1);
      p.stamina = clamp(p.stamina + regen * dt, 0, p.maxStamina);
    }

    // таймеры
    if (p.throwCd > 0) p.throwCd -= dt;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.invulnT > 0) p.invulnT -= dt;

    if (throwHeld || mouse.down) tryThrow();
    checkLowHungerWarning();
  }

  function updateEnemies(dt) {
    var p = player;
    for (var i = enemies.length - 1; i >= 0; i--) {
      var e = enemies[i];
      if (e.dead) { enemies.splice(i, 1); continue; }
      e.phase += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.hitCd > 0) e.hitCd -= dt;
      var dx = p.x - e.x, dy = p.y - e.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / d, uy = dy / d;
      var tx = 0, ty = 0, spd = e.speed;

      if (e.type === "snake") {
        var wig = Math.sin(e.phase * 9) * 0.55;
        tx = ux + -uy * wig; ty = uy + ux * wig;
      } else if (e.type === "scorpion") {
        var zig = Math.sin(e.phase * 6.5) * 0.8;
        tx = ux + -uy * zig; ty = uy + ux * zig;
      } else if (e.type === "tiger") {
        handleTiger(e, dt, d, ux, uy);
        tx = e.vx; ty = e.vy; // скорость уже задана в handleTiger через поля ниже
        // handleTiger выставляет e.moveX/moveY
        tx = e.moveX || 0; ty = e.moveY || 0;
        spd = 1; // moveX уже в px/s
        e.x += tx * dt + (e.knockX || 0);
        e.y += ty * dt + (e.knockY || 0);
        e.knockX = (e.knockX || 0) * 0.82; e.knockY = (e.knockY || 0) * 0.82;
        e.x = clamp(e.x, 44, WORLD_W - 44);
        e.y = clamp(e.y, 48, WORLD_H - 44);
        // контактный урон тигра
        if (d < e.r + p.r - 2 && e.hitCd <= 0) {
          e.hitCd = 0.9;
          damagePlayer(e.damage, e.x, e.y);
        }
        continue;
      }

      var tl = Math.sqrt(tx * tx + ty * ty) || 1;
      // инерция + отбрасывание от кокосов (vx/vy хранят импульс)
      e.vx += (tx / tl * spd - e.vx) * Math.min(1, dt * 5);
      e.vy += (ty / tl * spd - e.vy) * Math.min(1, dt * 5);
      e.x = clamp(e.x + e.vx * dt, 44, WORLD_W - 44);
      e.y = clamp(e.y + e.vy * dt, 48, WORLD_H - 44);

      if (d < e.r + p.r - 2 && e.hitCd <= 0) {
        e.hitCd = 0.9;
        damagePlayer(e.damage, e.x, e.y);
      }
    }
  }

  function handleTiger(e, dt, d, ux, uy) {
    e.stateT -= dt;
    if (e.state === "seek") {
      e.moveX = ux * e.speed; e.moveY = uy * e.speed;
      if (d < 400 && d > 90 && e.stateT <= 0) {
        e.state = "aim"; e.stateT = 0.5;
        e.chargeDx = ux; e.chargeDy = uy;
        sfx.roar();
      } else if (e.stateT <= 0) {
        e.stateT = rand(0.6, 1.4);
      }
    } else if (e.state === "aim") {
      e.moveX = 0; e.moveY = 0;
      // следит за игроком лишь слегка на самой первой половине
      if (e.stateT > 0.28) { e.chargeDx = ux; e.chargeDy = uy; }
      if (e.stateT <= 0) { e.state = "charge"; e.stateT = 0.55; sfx.dash(); }
    } else if (e.state === "charge") {
      e.moveX = e.chargeDx * 540; e.moveY = e.chargeDy * 540;
      if (Math.random() < dt * 40) {
        particles.push({
          x: e.x + rand(-16, 16), y: e.y + rand(6, 20), vx: rand(-40, 40), vy: rand(-20, 30),
          life: 0, maxLife: 0.4, color: "#c9a227", size: rand(3, 6), grav: 200, leaf: false
        });
      }
      if (e.stateT <= 0) { e.state = "tired"; e.stateT = 1.7; }
    } else if (e.state === "tired") {
      e.moveX = ux * e.speed * 0.3; e.moveY = uy * e.speed * 0.3;
      if (e.stateT <= 0) { e.state = "seek"; e.stateT = rand(2.2, 3.6); }
    }
  }

  function updateProjectiles(dt) {
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var pr = projectiles[i];
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      pr.rot += pr.vr * dt;
      pr.life -= dt;
      var dead = pr.life <= 0 || pr.x < 20 || pr.x > WORLD_W - 20 || pr.y < 20 || pr.y > WORLD_H - 20;
      if (!dead) {
        for (var j = 0; j < enemies.length; j++) {
          var e = enemies[j];
          if (e.dead) continue;
          if (dist(pr.x, pr.y, e.x, e.y) < e.r + 12) {
            var vl = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy) || 1;
            var kx = pr.vx / vl * 26, ky = pr.vy / vl * 26;
            if (e.type === "tiger") { e.knockX = (e.knockX || 0) + pr.vx / vl * 60; e.knockY = (e.knockY || 0) + pr.vy / vl * 60; }
            else { e.vx += kx * 5; e.vy += ky * 5; }
            damageEnemy(e, pr.damage, kx, ky);
            dead = true;
            break;
          }
        }
      }
      if (dead) projectiles.splice(i, 1);
    }
  }

  function updateFoods(dt) {
    var p = player;
    for (var i = foods.length - 1; i >= 0; i--) {
      var f = foods[i];
      f.bob += dt * 3;
      f.life -= dt;
      if (f.life <= 0) { foods.splice(i, 1); continue; }
      var d = dist(f.x, f.y, p.x, p.y);
      if (d < p.magnet && d > 1) {
        var pull = (1 - d / p.magnet) * 900 + 160;
        f.vx += (p.x - f.x) / d * pull * dt * 4;
        f.vy += (p.y - f.y) / d * pull * dt * 4;
      } else {
        f.vx *= Math.pow(0.001, dt); f.vy *= Math.pow(0.001, dt);
      }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (d < p.r + f.r + 4) {
        eatFood(f);
        foods.splice(i, 1);
      }
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var pt = particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) { particles.splice(i, 1); continue; }
      pt.vy += pt.grav * dt;
      if (pt.leaf) { pt.vx += Math.sin(pt.life * 7 + pt.rot) * 30 * dt; pt.rot += pt.vr * dt; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    }
    for (var j = floatTexts.length - 1; j >= 0; j--) {
      var ft = floatTexts[j];
      ft.life += dt; ft.y -= 42 * dt;
      if (ft.life >= ft.maxLife) floatTexts.splice(j, 1);
    }
  }

  function update(dt) {
    elapsed += dt;
    dayTime += dt;
    var frac = dayTime / DAY_LENGTH;
    if (frac > 0.62 && !warnedSunset) { warnedSunset = true; showToast("Солнце садится… Ночь близко!"); }
    if (frac > 0.8 && !warnedNight) { warnedNight = true; showToast("Ночь! Хищники бродят повсюду…"); sfx.roar(); }
    if (dayTime >= DAY_LENGTH) { completeDay(); return; }

    updatePlayer(dt);
    if (state !== "playing") return;
    updateEnemies(dt);
    updateProjectiles(dt);
    updateFoods(dt);
    updateParticles(dt);

    // естественный прирост очков за выживание
    score += dt * 2 * day;

    // спавн врагов
    enemySpawnT -= dt;
    var phase = dayPhase(dayTime);
    var interval = Math.max(1.1, 4.2 - day * 0.32) * (phase.name === "Ночь" ? 0.6 : 1);
    if (enemySpawnT <= 0) { spawnEnemy(); enemySpawnT = interval * rand(0.8, 1.25); }

    // спавн еды
    foodSpawnT -= dt;
    if (foodSpawnT <= 0) {
      if (foods.length < 18) spawnFood(true);
      foodSpawnT = rand(2.5, 4.5);
    }

    // падающие листья для атмосферы
    ambientT -= dt;
    if (ambientT <= 0) {
      ambientT = rand(0.4, 1.1);
      particles.push({
        x: cam.x - viewW / 2 + rand(0, viewW), y: cam.y - viewH / 2 - 20,
        vx: rand(-24, 24), vy: rand(30, 70), life: 0, maxLife: rand(2.5, 4.5),
        color: Math.random() < 0.6 ? "#57cc4e" : "#a5d645", size: rand(5, 9),
        grav: 6, leaf: true, rot: rand(0, 6), vr: rand(-2, 2)
      });
    }

    updateCamera(dt);
    updateHud();
  }

  function updateCamera(dt) {
    var tx = clamp(player.x, viewW / 2, Math.max(viewW / 2, WORLD_W - viewW / 2));
    var ty = clamp(player.y, viewH / 2, Math.max(viewH / 2, WORLD_H - viewH / 2));
    // если мир меньше экрана — центрируем
    if (WORLD_W < viewW) tx = WORLD_W / 2;
    if (WORLD_H < viewH) ty = WORLD_H / 2;
    cam.x = lerp(cam.x, tx, Math.min(1, dt * 7));
    cam.y = lerp(cam.y, ty, Math.min(1, dt * 7));
    if (shake > 0) shake = Math.max(0, shake - dt * 34);
  }

  // ---------------- HUD ----------------
  function updateHud() {
    var p = player;
    if (!p) return;
    el["hp-fill"].style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + "%";
    el["hp-fill"].classList.toggle("low", p.hp / p.maxHp < 0.3);
    el["hp-text"].textContent = Math.ceil(p.hp) + " / " + Math.round(p.maxHp);
    el["hunger-fill"].style.width = clamp(p.hunger / p.maxHunger * 100, 0, 100) + "%";
    el["hunger-fill"].classList.toggle("low", p.hunger < 25);
    el["hunger-text"].textContent = Math.round(p.hunger) + "%";
    el["energy-fill"].style.width = clamp(p.stamina / p.maxStamina * 100, 0, 100) + "%";
    el["energy-text"].textContent = Math.round(p.stamina) + "% · кокосов: " + p.ammo;
    el["shade-badge"].classList.toggle("hidden", !inShade);
    el["day-label"].textContent = "День " + day;
    var frac = clamp(dayTime / DAY_LENGTH, 0, 1);
    el["day-progress"].style.width = (frac * 100) + "%";
    el["day-marker"].style.left = (frac * 100) + "%";
    el["day-marker"].classList.toggle("night", frac > 0.8);
    el["phase-label"].textContent = dayPhase(dayTime).name + " · " + fmtTime(Math.max(0, DAY_LENGTH - dayTime));
    el["banana-count"].textContent = String(bananasEaten);
    el["coconut-count"].textContent = String(p.ammo);
    el["score-count"].textContent = String(Math.floor(score));
  }

  // ---------------- Отрисовка ----------------
  function drawShadow(x, y, rx, ry, alpha) {
    ctx.fillStyle = "rgba(0,0,0," + alpha + ")";
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawMonkey(x, y, p, time) {
    ctx.save();
    ctx.translate(x, y);
    // хвост
    ctx.strokeStyle = "#7a4a21";
    ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath();
    var wag = Math.sin(time * 3.2 + p.walkPhase) * 7;
    ctx.moveTo(-p.dir * 16, 6);
    ctx.bezierCurveTo(-p.dir * 38, 10 + wag, -p.dir * 30, -18 + wag, -p.dir * 18, -26 + wag);
    ctx.stroke();
    ctx.fillStyle = "#8b5a2b";
    ctx.beginPath(); ctx.arc(-p.dir * 18, -26 + wag, 5, 0, Math.PI * 2); ctx.fill();

    ctx.scale(p.dir, 1);
    var moving = p.moving ? Math.sin(p.walkPhase) : 0;
    var bounce = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(time * 2) * 1.2;
    ctx.translate(0, -bounce);

    // ноги
    ctx.fillStyle = "#7a4a21";
    ctx.beginPath(); ctx.ellipse(-9 + moving * 7, 16, 7, 9, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10 - moving * 7, 16, 7, 9, -0.2, 0, Math.PI * 2); ctx.fill();
    // ступни
    ctx.fillStyle = "#e8b07d";
    ctx.beginPath(); ctx.ellipse(-9 + moving * 7 + 3, 23, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10 - moving * 7 + 3, 23, 6, 4, 0, 0, Math.PI * 2); ctx.fill();

    // задняя рука
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 8; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-12, -4);
    ctx.lineTo(-16 - moving * 6, 10); ctx.stroke();
    // тело
    ctx.fillStyle = "#8b5a2b";
    ctx.beginPath(); ctx.ellipse(0, 2, 20, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8b07d";
    ctx.beginPath(); ctx.ellipse(4, 6, 12, 12, 0, 0, Math.PI * 2); ctx.fill();
    // передняя рука
    ctx.strokeStyle = "#8b5a2b"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(12, -4);
    var handX = 18 + moving * 5, handY = 8 - (p.dashT > 0 ? 4 : 0);
    ctx.lineTo(handX, handY); ctx.stroke();
    ctx.fillStyle = "#e8b07d";
    ctx.beginPath(); ctx.arc(handX, handY, 5, 0, Math.PI * 2); ctx.fill();
    // кокос в руке
    if (p.ammo > 0) {
      ctx.fillStyle = "#6d4c2f";
      ctx.beginPath(); ctx.arc(handX + 3, handY - 4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4a3220";
      ctx.beginPath(); ctx.arc(handX + 1, handY - 6, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(handX + 5, handY - 6, 1.6, 0, Math.PI * 2); ctx.fill();
    }

    // голова
    ctx.fillStyle = "#8b5a2b";
    ctx.beginPath(); ctx.arc(-15, -20, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(17, -20, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8b07d";
    ctx.beginPath(); ctx.arc(-15, -20, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(17, -20, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8b5a2b";
    ctx.beginPath(); ctx.arc(1, -22, 16, 0, Math.PI * 2); ctx.fill();
    // хохолок
    ctx.strokeStyle = "#8b5a2b"; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-3, -36); ctx.lineTo(-6, -44);
    ctx.moveTo(1, -37); ctx.lineTo(1, -46);
    ctx.moveTo(5, -36); ctx.lineTo(8, -44);
    ctx.stroke();
    // мордочка
    ctx.fillStyle = "#f0c08a";
    ctx.beginPath(); ctx.ellipse(3, -17, 12, 10, 0, 0, Math.PI * 2); ctx.fill();
    // глаза
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(0, -24, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -24, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#241a10";
    var look = p.moving ? 1.2 : Math.sin(time * 0.7) * 1.2;
    ctx.beginPath(); ctx.arc(look, -24, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10 + look, -24, 2.2, 0, Math.PI * 2); ctx.fill();
    // нос и улыбка
    ctx.strokeStyle = "#8a5a30"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(3, -20, 3, 0.4, Math.PI - 0.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, -14, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();

    // кольцо тени дерева / индикация неуязвимости
    if (p.invulnT > 0) {
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y - 6, 30 + Math.sin(time * 18) * 3, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawSnake(e, time) {
    var ang = Math.atan2(e.vy, e.vx);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(ang);
    var flash = e.flash > 0;
    for (var i = 7; i >= 1; i--) {
      var segX = -i * 10;
      var segY = Math.sin(time * 9 - i * 0.9 + e.phase) * (i * 1.6);
      var r = 12 - i * 0.9;
      ctx.fillStyle = flash ? "#ff9d5c" : (i % 2 ? "#3fa34d" : "#2f8c3d");
      ctx.beginPath(); ctx.arc(segX, segY, Math.max(4, r), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,220,0.25)";
      ctx.beginPath(); ctx.arc(segX, segY + 2, Math.max(2, r * 0.45), 0, Math.PI * 2); ctx.fill();
    }
    // голова
    ctx.fillStyle = flash ? "#ff9d5c" : "#46b356";
    ctx.beginPath(); ctx.ellipse(6, 0, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath(); ctx.arc(9, -4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(9, 4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#201005";
    ctx.beginPath(); ctx.arc(10, -4, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, 4, 1.2, 0, Math.PI * 2); ctx.fill();
    // раздвоённый язык
    if (Math.sin(time * 5 + e.phase) > 0.3) {
      ctx.strokeStyle = "#e53935"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0); ctx.lineTo(27, -3);
      ctx.moveTo(27, -3); ctx.lineTo(31, -6);
      ctx.moveTo(18, 0); ctx.lineTo(27, 3);
      ctx.moveTo(27, 3); ctx.lineTo(31, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScorpion(e, time) {
    var ang = Math.atan2(e.vy, e.vx);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(ang);
    var flash = e.flash > 0;
    var legSwing = Math.sin(time * 16 + e.phase) * 4;
    ctx.strokeStyle = "#4a2a6b"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    for (var s = -1; s <= 1; s += 2) {
      for (var l = 0; l < 3; l++) {
        ctx.beginPath();
        ctx.moveTo(-6 + l * 7, s * 7);
        ctx.lineTo(-10 + l * 8 + legSwing * (l % 2 ? 1 : -1), s * 17);
        ctx.stroke();
      }
    }
    // хвост с жалом
    ctx.strokeStyle = flash ? "#c07aff" : "#6d3fa0"; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-26, -14, -18, -26);
    ctx.stroke();
    ctx.fillStyle = "#e53935";
    ctx.beginPath();
    ctx.moveTo(-18, -26); ctx.lineTo(-12, -34); ctx.lineTo(-22, -33);
    ctx.closePath(); ctx.fill();
    // тело
    ctx.fillStyle = flash ? "#c07aff" : "#7b4bb3";
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.ellipse(-2, -3, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
    // клешни
    ctx.fillStyle = flash ? "#c07aff" : "#8a5cc2";
    ctx.beginPath(); ctx.arc(17, -9, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -14, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(17, 9, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(19, 14, 4, 0, Math.PI * 2); ctx.fill();
    // глаза
    ctx.fillStyle = "#ff5252";
    ctx.beginPath(); ctx.arc(11, -4, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, 4, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawTiger(e, time) {
    var ang = Math.atan2(e.moveY || e.vy, e.moveX || e.vx);
    if (e.state === "aim" || e.state === "charge") ang = Math.atan2(e.chargeDy, e.chargeDx);
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.state === "aim") ctx.translate(rand(-2, 2), rand(-2, 2));
    ctx.rotate(ang);
    var tired = e.state === "tired";
    var flash = e.flash > 0;
    var legSwing = tired ? 0 : Math.sin(time * 10 + e.phase) * 6;
    ctx.fillStyle = flash ? "#ffd08a" : "#e8890c";
    // ноги
    ctx.beginPath(); ctx.ellipse(-20 + legSwing, 16, 9, 12, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(20 - legSwing, 16, 9, 12, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-20 - legSwing, -16, 9, 12, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(20 + legSwing, -16, 9, 12, 0.3, 0, Math.PI * 2); ctx.fill();
    // хвост
    ctx.strokeStyle = "#e8890c"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.quadraticCurveTo(-52, Math.sin(time * 4 + e.phase) * 12, -44, Math.sin(time * 3 + e.phase) * 18 - 6);
    ctx.stroke();
    // тело
    ctx.fillStyle = flash ? "#ffd08a" : "#f29a1f";
    ctx.beginPath(); ctx.ellipse(0, 0, 38, 24, 0, 0, Math.PI * 2); ctx.fill();
    // полосы
    ctx.strokeStyle = "#5a3410"; ctx.lineWidth = 4;
    [-20, -8, 4, 16].forEach(function (sx, idx) {
      ctx.beginPath();
      ctx.moveTo(sx, -18 + idx * 2);
      ctx.quadraticCurveTo(sx + 6, 0, sx, 18 - idx * 2);
      ctx.stroke();
    });
    // голова
    ctx.fillStyle = flash ? "#ffd08a" : "#f7a832";
    ctx.beginPath(); ctx.arc(36, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f7a832";
    ctx.beginPath(); ctx.arc(24, -15, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, 15, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5a3410";
    ctx.beginPath(); ctx.arc(24, -15, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, 15, 3, 0, Math.PI * 2); ctx.fill();
    // морда
    ctx.fillStyle = "#fff3e0";
    ctx.beginPath(); ctx.ellipse(46, 0, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c2185b";
    ctx.beginPath(); ctx.ellipse(53, 0, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
    // клыки при атаке
    if (e.state === "charge" || e.state === "aim") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(46, -6); ctx.lineTo(52, -6); ctx.lineTo(49, 1); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(46, 6); ctx.lineTo(52, 6); ctx.lineTo(49, -1); ctx.closePath(); ctx.fill();
    }
    // глаза
    ctx.fillStyle = "#201005";
    var eyeY = tired ? 3 : 0;
    ctx.beginPath(); ctx.arc(34, -7 + eyeY, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(34, 7 + eyeY, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // восклицание при прицеливании
    if (e.state === "aim") {
      ctx.save();
      ctx.translate(e.x, e.y - 62 - Math.sin(time * 16) * 3);
      ctx.fillStyle = "#ff3b30";
      ctx.font = "900 34px Arial";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.7)"; ctx.shadowBlur = 6;
      ctx.fillText("!", 0, 0);
      ctx.restore();
    }
    if (e.state === "tired" && Math.random() < 0.08) {
      particles.push({
        x: e.x + rand(-16, 16), y: e.y - 30, vx: rand(-16, 16), vy: -26,
        life: 0, maxLife: 0.8, color: "#ffe066", size: rand(3, 5), grav: 0, leaf: false
      });
    }
  }

  function drawEnemyHp(e) {
    if (e.hp >= e.maxHp || e.dead) return;
    var w = Math.max(34, e.r * 1.7);
    var y = e.y - e.r - 20;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(e.x - w / 2, y, w, 6);
    ctx.fillStyle = "#ff5252";
    ctx.fillRect(e.x - w / 2 + 1, y + 1, (w - 2) * clamp(e.hp / e.maxHp, 0, 1), 4);
  }

  function drawBanana(x, y, golden, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (golden) { ctx.shadowColor = "#ffd23f"; ctx.shadowBlur = 16; }
    var cols = golden ? ["#ffe066", "#ffd23f", "#fff2b0"] : ["#ffd23f", "#ffe066", "#f5c542"];
    for (var i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(i * 0.42);
      ctx.strokeStyle = "#b8860b"; ctx.lineWidth = 9; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(0, -8, 15, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.strokeStyle = cols[i + 1]; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, -8, 15, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#2e7d32"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(2, -28); ctx.stroke();
    ctx.restore();
  }

  function drawFoodItem(f, time) {
    var bobY = Math.sin(f.bob) * 4;
    var blink = f.life < 5 ? (Math.sin(time * 14) > 0 ? 1 : 0.35) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    drawShadow(f.x, f.y + 12, 15, 6, 0.3);
    // светящееся кольцо-подсказка
    ctx.strokeStyle = f.type === "golden" ? "rgba(255,210,63,0.8)" : "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 12, 18 + Math.sin(f.bob * 1.6) * 3, 7 + Math.sin(f.bob * 1.6) * 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (f.type === "banana") drawBanana(f.x, f.y - 4 + bobY, false, 1);
    else if (f.type === "golden") drawBanana(f.x, f.y - 4 + bobY, true, 1.2);
    else if (f.type === "mango") {
      ctx.translate(f.x, f.y - 4 + bobY);
      var grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 16);
      grad.addColorStop(0, "#ffc93f"); grad.addColorStop(0.6, "#ff8c42"); grad.addColorStop(1, "#e85d3d");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, 2, 13, 15, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#2e7d32"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(3, -11); ctx.quadraticCurveTo(8, -18, 14, -17); ctx.stroke();
      ctx.fillStyle = "#57cc4e";
      ctx.beginPath(); ctx.ellipse(14, -15, 7, 3.4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath(); ctx.ellipse(-5, -4, 4, 6, 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (f.type === "coconut") {
      ctx.translate(f.x, f.y - 2 + bobY);
      var g2 = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
      g2.addColorStop(0, "#9a6b43"); g2.addColorStop(1, "#5d3d22");
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#33200f";
      ctx.beginPath(); ctx.arc(-4, -4, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(2, -5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-1, 1, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
    }
    ctx.restore();
  }

  function drawTreeTrunk(t) {
    drawShadow(t.x + 14, t.y + 8, 42, 14, 0.28);
    ctx.fillStyle = "#6d4c2f";
    ctx.beginPath();
    ctx.moveTo(t.x - 13, t.y + 6);
    ctx.lineTo(t.x - 7, t.y - t.trunkH);
    ctx.lineTo(t.x + 7, t.y - t.trunkH);
    ctx.lineTo(t.x + 13, t.y + 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#5d3d22";
    ctx.beginPath(); ctx.ellipse(t.x - 16, t.y + 7, 12, 6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(t.x + 16, t.y + 7, 12, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(t.x - 4, t.y - 4); ctx.lineTo(t.x - 2, t.y - t.trunkH + 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(t.x + 5, t.y - 2); ctx.lineTo(t.x + 3, t.y - t.trunkH + 14); ctx.stroke();
  }

  function drawCanopy(t, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var topY = t.y - t.trunkH - 26;
    var cols = ["#2e7d32", "#388e3c", "#43a047", "#57cc4e"];
    for (var i = 0; i < t.canopyOff.length; i++) {
      var o = t.canopyOff[i];
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(t.x + o.dx, topY + o.dy, o.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    for (var j = 0; j < 3; j++) {
      var o2 = t.canopyOff[j * 2];
      ctx.beginPath();
      ctx.arc(t.x + o2.dx - 8, topY + o2.dy - 10, o2.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.fruit) {
      for (var k = 0; k < 4; k++) {
        var a = t.seed + k * 1.7;
        var fx = t.x + Math.cos(a) * 38, fy = topY + 22 + Math.sin(a * 2) * 14;
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f5b301";
        ctx.beginPath(); ctx.arc(fx + 5, fy + 3, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function render(time) {
    if (!player) return;
    var shX = shake ? rand(-shake, shake) : 0;
    var shY = shake ? rand(-shake, shake) : 0;
    var camX = cam.x - viewW / 2 + shX / dpr * 0; // тряска применяется в мировых координатах ниже
    var left = cam.x - viewW / 2, top = cam.y - viewH / 2;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // земля
    var grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, "#35753a");
    grad.addColorStop(1, "#2a6530");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-left + shX, -top + shY);

    // пятна земли
    for (var i = 0; i < patches.length; i++) {
      var pt = patches[i];
      if (pt.x < left - 180 || pt.x > left + viewW + 180 || pt.y < top - 120 || pt.y > top + viewH + 120) continue;
      ctx.fillStyle = pt.light ? "rgba(140,220,110," + pt.a + ")" : "rgba(10,50,16," + pt.a + ")";
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y, pt.rx, pt.ry, 0, 0, Math.PI * 2); ctx.fill();
    }

    // граница мира — плотные заросли
    ctx.fillStyle = "#17401e";
    ctx.fillRect(0, 0, WORLD_W, 26);
    ctx.fillRect(0, WORLD_H - 26, WORLD_W, 26);
    ctx.fillRect(0, 0, 26, WORLD_H);
    ctx.fillRect(WORLD_W - 26, 0, 26, WORLD_H);
    ctx.fillStyle = "#1f5a29";
    for (var bx = 20; bx < WORLD_W; bx += 34) {
      ctx.beginPath(); ctx.arc(bx + ((bx * 7) % 13), 26, 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(bx + ((bx * 3) % 11), WORLD_H - 26, 17, 0, Math.PI * 2); ctx.fill();
    }
    for (var by = 20; by < WORLD_H; by += 34) {
      ctx.beginPath(); ctx.arc(26, by + ((by * 5) % 13), 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(WORLD_W - 26, by + ((by * 11) % 11), 17, 0, Math.PI * 2); ctx.fill();
    }

    // декор: трава, цветы, камни
    for (var d2 = 0; d2 < decors.length; d2++) {
      var dc = decors[d2];
      if (dc.x < left - 40 || dc.x > left + viewW + 40 || dc.y < top - 40 || dc.y > top + viewH + 40) continue;
      if (dc.kind === 0) {
        ctx.strokeStyle = "rgba(120,220,110,0.55)"; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(dc.x, dc.y); ctx.lineTo(dc.x - 5 * dc.size, dc.y - 11 * dc.size);
        ctx.moveTo(dc.x, dc.y); ctx.lineTo(dc.x + 1, dc.y - 14 * dc.size);
        ctx.moveTo(dc.x, dc.y); ctx.lineTo(dc.x + 6 * dc.size, dc.y - 10 * dc.size);
        ctx.stroke();
      } else if (dc.kind === 1) {
        ctx.fillStyle = dc.color;
        for (var fl = 0; fl < 3; fl++) {
          ctx.beginPath();
          ctx.arc(dc.x + Math.cos(dc.rot + fl * 2.1) * 6 * dc.size, dc.y + Math.sin(dc.rot + fl * 2.1) * 4 * dc.size, 2.6 * dc.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath(); ctx.arc(dc.x, dc.y, 2 * dc.size, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#7d8b7a";
        ctx.beginPath(); ctx.ellipse(dc.x, dc.y, 10 * dc.size, 6 * dc.size, dc.rot, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath(); ctx.ellipse(dc.x - 3, dc.y - 2, 5 * dc.size, 3 * dc.size, dc.rot, 0, Math.PI * 2); ctx.fill();
      }
    }

    // еда
    for (var fi = 0; fi < foods.length; fi++) {
      var f = foods[fi];
      if (f.x < left - 60 || f.x > left + viewW + 60 || f.y < top - 60 || f.y > top + viewH + 60) continue;
      drawFoodItem(f, time);
    }

    // стволы деревьев
    var visibleTrees = [];
    for (var ti = 0; ti < trees.length; ti++) {
      var t = trees[ti];
      if (t.x < left - 160 || t.x > left + viewW + 160 || t.y < top - 180 || t.y > top + viewH + 80) continue;
      visibleTrees.push(t);
      drawTreeTrunk(t);
    }

    // цель выброса (подсветка ближайшего врага)
    var target = (state === "playing") ? nearestEnemy(560) : null;

    // сущности по глубине (сортировка по Y)
    var renderables = [];
    enemies.forEach(function (e) { renderables.push({ y: e.y, kind: "enemy", obj: e }); });
    renderables.push({ y: player.y, kind: "player", obj: player });
    renderables.sort(function (a, b) { return a.y - b.y; });

    renderables.forEach(function (r) {
      if (r.kind === "player") {
        drawShadow(player.x, player.y + 20, 22, 8, 0.32);
        var blink = player.invulnT > 0 && Math.floor(time * 14) % 2 === 0;
        ctx.save();
        if (blink) ctx.globalAlpha = 0.45;
        drawMonkey(player.x, player.y, player, time);
        ctx.restore();
      } else {
        var e = r.obj;
        if (e.x < left - 120 || e.x > left + viewW + 120 || e.y < top - 120 || e.y > top + viewH + 120) return;
        drawShadow(e.x, e.y + e.r * 0.7, e.r * 0.95, e.r * 0.36, 0.3);
        if (target === e) {
          ctx.strokeStyle = "rgba(255,210,63," + (0.55 + Math.sin(time * 6) * 0.3) + ")";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 12 + Math.sin(time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
        }
        if (e.type === "snake") drawSnake(e, time);
        else if (e.type === "scorpion") drawScorpion(e, time);
        else drawTiger(e, time);
        drawEnemyHp(e);
      }
    });

    // снаряды-кокосы
    projectiles.forEach(function (pr) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.rot);
      drawShadow(0, 14, 10, 4, 0.25);
      var g3 = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
      g3.addColorStop(0, "#9a6b43"); g3.addColorStop(1, "#5d3d22");
      ctx.fillStyle = g3;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#33200f";
      ctx.beginPath(); ctx.arc(-3, -3, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(2, -4, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 1, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // частицы
    particles.forEach(function (pt) {
      var a = 1 - pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      if (pt.leaf) {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * a + 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

    // кроны деревьев поверх — создаёт эффект тени
    visibleTrees.forEach(function (t) { drawCanopy(t, 0.92); });
    if (inShade && state === "playing") {
      ctx.fillStyle = "rgba(20,60,25,0.10)";
      ctx.beginPath(); ctx.arc(player.x, player.y - 10, 90, 0, Math.PI * 2); ctx.fill();
    }

    // всплывающие тексты
    floatTexts.forEach(function (ft) {
      var a = 1 - ft.life / ft.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = "800 15px 'Segoe UI', Arial";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 4;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });

    ctx.restore();

    // ---- ночное затемнение с «фонариком» вокруг игрока ----
    var phase = dayPhase(dayTime);
    if (phase.sunset > 0.01) {
      ctx.fillStyle = "rgba(255,120,40," + (phase.sunset * 0.5) + ")";
      ctx.fillRect(0, 0, viewW, viewH);
    }
    if (phase.dark > 0.01 && state !== "menu") {
      var px = player.x - left + shX, py = player.y - top + shY;
      var lightR = lerp(viewW, viewW * 0.52, phase.dark / 0.65);
      var nightGrad = ctx.createRadialGradient(px, py, lightR * 0.35, px, py, lightR);
      nightGrad.addColorStop(0, "rgba(6,10,38,0)");
      nightGrad.addColorStop(1, "rgba(6,10,38," + clamp(phase.dark, 0, 0.72) + ")");
      ctx.fillStyle = nightGrad;
      ctx.fillRect(0, 0, viewW, viewH);
      // светлячки ночью
      ctx.fillStyle = "rgba(255,240,150,0.9)";
      for (var w = 0; w < 14; w++) {
        var fx = (Math.sin(time * 0.7 + w * 2.4) * 0.5 + 0.5) * viewW;
        var fy = (Math.cos(time * 0.55 + w * 1.9) * 0.5 + 0.5) * viewH;
        var tw = 0.4 + Math.abs(Math.sin(time * 2 + w)) * 0.6;
        ctx.globalAlpha = tw * phase.dark * 1.8;
        ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // виньетка
    var vig = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.42, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.75);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.32)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);

    drawMinimap();
    void camX;
  }

  function drawMinimap() {
    if (state === "menu") return;
    var w = minimap.width, h = minimap.height;
    mmCtx.clearRect(0, 0, w, h);
    mmCtx.fillStyle = "#1d4d24";
    mmCtx.fillRect(0, 0, w, h);
    var sx = w / WORLD_W, sy = h / WORLD_H;
    // деревья
    mmCtx.fillStyle = "#2e7d32";
    trees.forEach(function (t) {
      mmCtx.beginPath(); mmCtx.arc(t.x * sx, t.y * sy, 3, 0, Math.PI * 2); mmCtx.fill();
    });
    // еда
    mmCtx.fillStyle = "#ffd23f";
    foods.forEach(function (f) {
      mmCtx.fillRect(f.x * sx - 1.5, f.y * sy - 1.5, 3, 3);
    });
    // враги
    enemies.forEach(function (e) {
      mmCtx.fillStyle = e.type === "tiger" ? "#ff7043" : "#ff5252";
      mmCtx.beginPath(); mmCtx.arc(e.x * sx, e.y * sy, e.type === "tiger" ? 3.4 : 2.4, 0, Math.PI * 2); mmCtx.fill();
    });
    // игрок
    mmCtx.fillStyle = "#ffffff";
    mmCtx.strokeStyle = "#ffd23f"; mmCtx.lineWidth = 1.6;
    mmCtx.beginPath(); mmCtx.arc(player.x * sx, player.y * sy, 3.6, 0, Math.PI * 2); mmCtx.fill(); mmCtx.stroke();
    // видимая область
    mmCtx.strokeStyle = "rgba(255,255,255,0.35)"; mmCtx.lineWidth = 1;
    mmCtx.strokeRect((cam.x - viewW / 2) * sx, (cam.y - viewH / 2) * sy, viewW * sx, viewH * sy);
  }

  // ---------------- Главный цикл ----------------
  var lastTs = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    var now = ts / 1000;
    var dt = Math.min(0.033, lastTs ? now - lastTs : 0.016);
    lastTs = now;
    var time = now;

    if (state === "playing") {
      update(dt);
      if (state === "playing") updateCamera(dt);
    } else if (state === "menu") {
      // спокойная сцена в меню: обезьяна сидит под деревом, камера медленно панорамирует
      if (player) {
        player.walkPhase += dt * 1.2;
        cam.x = player.x + Math.sin(time * 0.12) * 130;
        cam.y = player.y + Math.cos(time * 0.09) * 90;
        updateParticles(dt);
        ambientT -= dt;
        if (ambientT <= 0) {
          ambientT = rand(0.3, 0.9);
          particles.push({
            x: cam.x - viewW / 2 + rand(0, viewW), y: cam.y - viewH / 2 - 16,
            vx: rand(-20, 20), vy: rand(25, 60), life: 0, maxLife: rand(3, 5),
            color: "#57cc4e", size: rand(5, 9), grav: 6, leaf: true, rot: rand(0, 6), vr: rand(-2, 2)
          });
        }
      }
    } else if (state === "gameover" || state === "upgrade" || state === "paused") {
      if (state !== "paused") updateParticles(dt);
      if (player) updateCamera(dt);
    }

    if (state === "playing" || state === "paused" || state === "upgrade" || state === "gameover" || state === "menu") {
      render(time);
    }
  }

  // ---------------- Кнопки интерфейса ----------------
  el["start-btn"].addEventListener("click", startGame);
  el["again-btn"].addEventListener("click", startGame);
  el["menu-btn"].addEventListener("click", function () { initAudio(); sfx.click(); goToMenu(); });
  el["resume-btn"].addEventListener("click", togglePause);
  el["pause-btn"].addEventListener("click", function () { initAudio(); togglePause(); });
  el["sound-btn"].addEventListener("click", function () { toggleMute(); });
  document.querySelectorAll(".js-restart").forEach(function (b) {
    b.addEventListener("click", startGame);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && state === "playing") togglePause();
  });

  // ---------------- Инициализация ----------------
  resetGame();
  showMenuBest();
  el["hud"].classList.add("hidden");
  requestAnimationFrame(loop);

  // доступно для отладки в консоли (необязательно)
  window.__monkeyGame = {
    get state() { return state; },
    get player() { return player; },
    get day() { return day; },
    get score() { return Math.floor(score); }
  };
})();
