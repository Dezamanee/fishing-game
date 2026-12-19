// ============================================================
//  ЛОГИКА ИГРЫ «РЫБАЛКА»
//  Здесь можно менять поведение: подсечку, вываживание,
//  появление рыбы и отрисовку. Настройки — в js/config.js
// ============================================================

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = CONFIG.width;
const H = CONFIG.height;
const C = CONFIG;

// ---------- ГРАФИКА РЫБАКА ----------
// Основной вариант — два слоя: тело без рук и руки с удочкой (вращаются вокруг плеча)
const bodyImg = new Image();
let bodyReady = false;
bodyImg.onload = () => { bodyReady = true; };
bodyImg.onerror = () => { bodyReady = false; };
bodyImg.src = C.fisherman.body.src;

const armsImg = new Image();
let armsReady = false;
armsImg.onload = () => { armsReady = true; };
armsImg.onerror = () => { armsReady = false; };
armsImg.src = C.fisherman.arms.src;

// Покадровая анимация взмаха из Aseprite (assets/fisherman-cast.png)
const castSheetImg = new Image();
let castSheetReady = false;
castSheetImg.onload = () => { castSheetReady = true; };
castSheetImg.onerror = () => { castSheetReady = false; };
castSheetImg.src = C.fisherman.castSheet.src;

// Покадровый рыбак целиком из Aseprite (assets/fisherman-cast-full.png)
const fullSheetImg = new Image();
let fullSheetReady = false;
fullSheetImg.onload = () => { fullSheetReady = true; };
fullSheetImg.onerror = () => { fullSheetReady = false; };
fullSheetImg.src = C.fisherman.fullSheet.src;

// Крючок на леске у поплавка (assets/hook.png)
const hookImg = new Image();
let hookReady = false;
hookImg.onload = () => { hookReady = true; };
hookImg.onerror = () => { hookReady = false; };
hookImg.src = C.fisherman.hook.src;

// Поплавок (assets/bobber.png)
const bobberImg = new Image();
let bobberReady = false;
bobberImg.onload = () => { bobberReady = true; };
bobberImg.onerror = () => { bobberReady = false; };
bobberImg.src = C.fisherman.bobber.src;

function layeredReady() { return bodyReady && armsReady; }

// Суммарная длительность кадров [from..to] покадрового рыбака, сек
function fullFramesDuration(from, to) {
  let ms = 0;
  const fr = C.fisherman.fullSheet.frames;
  for (let i = from; i <= to && i < fr.length; i++) ms += fr[i].d;
  return ms / 1000;
}

// Текущий кадр покадрового рыбака: { index, tipX, tipY }
function currentFullFrame() {
  const fs = C.fisherman.fullSheet;
  const fr = fs.frames;
  if (game.state === "casting") {
    let t = game.stateTime * 1000;
    for (let i = 0; i < fr.length; i++) {
      if (t < fr[i].d) {
        return { index: i, tipX: fr[i].tipX, tipY: fr[i].tipY };
      }
      t -= fr[i].d;
    }
    const last = fr.length - 1;
    return { index: last, tipX: fr[last].tipX, tipY: fr[last].tipY };
  }
  const i = fs.idleFrame || 0;
  return { index: i, tipX: fr[i].tipX, tipY: fr[i].tipY };
}

// Суммарная длительность кадров [from..to] покадровой анимации, сек
function castFramesDuration(from, to) {
  let ms = 0;
  const fr = C.fisherman.castSheet.frames;
  for (let i = from; i <= to && i < fr.length; i++) ms += fr[i].d;
  return ms / 1000;
}

// Когда заканчивается замах и пора выпускать леску с поплавком
function windupEndTime() {
  if (fullSheetReady) {
    const fs = C.fisherman.fullSheet;
    return fullFramesDuration(fs.windup[0], fs.windup[1]);
  }
  if (castSheetReady) {
    const cs = C.fisherman.castSheet;
    return castFramesDuration(cs.windup[0], cs.windup[1]);
  }
  return C.fishing.windupTime;
}

// Текущий кадр покадровой анимации: { index, tipX, tipY, behind }
function currentCastFrame() {
  const cs = C.fisherman.castSheet;
  const fr = cs.frames;
  if (game.state === "casting") {
    let t = game.stateTime * 1000;
    for (let i = 0; i < fr.length; i++) {
      if (t < fr[i].d) {
        return { index: i, tipX: fr[i].tipX, tipY: fr[i].tipY, behind: !!fr[i].behind };
      }
      t -= fr[i].d;
    }
    const last = fr.length - 1;
    return { index: last, tipX: fr[last].tipX, tipY: fr[last].tipY, behind: false };
  }
  const i = cs.idleFrame || 0;
  return { index: i, tipX: fr[i].tipX, tipY: fr[i].tipY, behind: false };
}

// Запасной вариант — одна картинка (assets/fisherman.png)
const fishermanImg = new Image();
let fishermanReady = false;
fishermanImg.onload = () => { fishermanReady = true; };
fishermanImg.onerror = () => { fishermanReady = false; };
fishermanImg.src = C.fisherman.src;

// ---------- СОСТОЯНИЕ ИГРЫ ----------
const game = {
  state: "idle",        // idle | casting | waiting | biting | missed | reel | result
  time: 0,              // общее время для анимаций
  stateTime: 0,         // время в текущем состоянии
  bobber: null,         // { x, y, startX, startY, targetX, targetY }
  waitFor: 2,
  biteLeft: 0,
  reel: { pointer: 0, dir: 1, zoneCenter: 0.5, left: 0 },
  caught: 0,
  lastCatch: null,
  message: null,        // { text, color, left }
  ripples: [],
  lineBend: { x: 0, y: 0 }  // изгиб лески (смещение контрольной точки)
};

const fishTotalChance = C.fish.reduce((s, f) => s + f.chance, 0);

// ---------- ВСПОМОГАТЕЛЬНОЕ ----------
function rand(min, max) { return min + Math.random() * (max - min); }

// Плавные кривые для анимации
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInQuad(t) { return t * t; }
function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Текущий угол поворота рук с удочкой в радианах (0 — стойка).
// Плавно меняется во времени: замах -> взмах вперёд -> возврат в стойку.
function currentArmAngle() {
  const P = C.fisherman.pose;
  const F = C.fishing;
  const rad = Math.PI / 180;

  // покадровая анимация из Aseprite задаёт позу сама — поворот в забросе не нужен
  if (castSheetReady && game.state === "casting") return 0;

  if (game.state === "casting") {
    const t = game.stateTime;
    // замах: 0 -> windupAngle
    if (t < F.windupTime) {
      return P.windupAngle * easeOutCubic(t / F.windupTime) * rad;
    }
    const t2 = t - F.windupTime;
    // взмах через верх вперёд: windupAngle -> castAngle
    if (t2 < F.swingTime) {
      const a = P.windupAngle + (P.castAngle - P.windupAngle) * easeInOutQuad(t2 / F.swingTime);
      return a * rad;
    }
    const t3 = t2 - F.swingTime;
    // возврат в стойку: castAngle -> 0
    if (t3 < F.followTime) {
      return P.castAngle * (1 - easeInOutQuad(t3 / F.followTime)) * rad;
    }
    return 0;
  }
  if (game.state === "biting") {
    // лёгкое подрагивание удочки при поклёвке
    return Math.sin(game.time * 28) * 2.5 * rad;
  }
  if (game.state === "reel") {
    // покачивание при вываживании
    return Math.sin(game.time * 9) * 4 * rad;
  }
  return 0;
}

// Когда рука с удочкой уходит за спину (угол <= behindAngle), слой рук
// рисуется ПОД телом — силуэт перекрывает руку, удочка выходит из-за спины через верх.
function armsBehind() {
  if (!layeredReady()) return false;
  if (castSheetReady) return currentCastFrame().behind;
  const behind = C.fisherman.pose.behindAngle * Math.PI / 180;
  return currentArmAngle() <= behind;
}

// Точка плеча (центр вращения рук) в экранных координатах
function shoulderPoint() {
  const f = C.fisherman;
  const s = f.scale;
  const bx = f.x - (f.body.frameW * s) / 2;
  const by = f.bottomY - f.body.frameH * s;
  return {
    x: bx + (f.shoulderX + 0.5) * s,
    y: by + (f.shoulderY + 0.5) * s
  };
}

// Экранные координаты кончика удочки с учётом текущего поворота рук
function rodTip() {
  const f = C.fisherman;
  if (fullSheetReady) {
    const fs = f.fullSheet;
    const fr = currentFullFrame();
    const s = f.scale;
    return {
      x: f.x - fs.anchorX * s + fr.tipX * s,
      y: f.bottomY - fs.anchorY * s + fr.tipY * s
    };
  }
  if (layeredReady()) {
    const sh = shoulderPoint();
    const a = currentArmAngle();
    let dx, dy;
    if (castSheetReady) {
      const fr = currentCastFrame();
      dx = (fr.tipX - f.arms.pivotX) * f.scale;
      dy = (fr.tipY - f.arms.pivotY) * f.scale;
    } else {
      dx = f.arms.tipDx * f.scale;
      dy = f.arms.tipDy * f.scale;
    }
    const cos = Math.cos(a), sin = Math.sin(a);
    return {
      x: sh.x + dx * cos - dy * sin,
      y: sh.y + dx * sin + dy * cos
    };
  }
  return {
    x: f.x + f.rodTipOffset.x,
    y: f.bottomY + f.rodTipOffset.y
  };
}

function setState(state) {
  game.state = state;
  game.stateTime = 0;
}

function showMessage(text, color, seconds) {
  game.message = { text, color: color || "#ffffff", left: seconds };
}

function pickFish() {
  let r = Math.random() * fishTotalChance;
  for (const f of C.fish) {
    r -= f.chance;
    if (r <= 0) return f;
  }
  return C.fish[0];
}

function addRipple(x, y, maxR, life) {
  game.ripples.push({ x, y, r: 4, maxR, life, maxLife: life });
}

// ---------- ДЕЙСТВИЯ ИГРОКА ----------
function cast() {
  // Поплавок ещё не запущен: сначала идёт замах, лески нет.
  // Точка падения, скорости и время полёта считаются в момент броска (баллистика).
  game.bobber = {
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    vx: 0,
    vy: 0,
    gravity: 0,
    flightTime: 0,
    targetX: 0,
    targetY: C.scene.bobberY,
    launched: false,
    launchTime: 0
  };
  setState("casting");
}

function startReel() {
  const zone = C.fishing.reelZoneSize;
  game.reel.pointer = 0;
  game.reel.dir = 1;
  game.reel.zoneCenter = rand(zone / 2 + 0.02, 1 - zone / 2 - 0.02);
  game.reel.left = C.fishing.reelTime;
  setState("reel");
}

function finishReel(success) {
  const tip = rodTip();
  const b = game.bobber;
  if (success) {
    const fish = pickFish();
    const weight = rand(fish.minWeight, fish.maxWeight);
    game.caught += 1;
    game.lastCatch = { name: fish.name, weight, color: fish.color };
    showMessage(`${fish.name} — ${weight.toFixed(2)} кг!`, "#b8f28b", 1.8);
    addRipple(b.targetX, b.targetY, 70, 0.7);
  } else {
    showMessage("Сорвалась…", "#ffb3a8", 1.4);
    addRipple(b.targetX, b.targetY, 50, 0.6);
  }
  game.bobber = null;
  setState("result");
}

function handleAction() {
  if (game.state === "idle" || game.state === "result" && game.stateTime > 0.35) {
    if (game.state === "result") game.message = null;
    cast();
  } else if (game.state === "biting") {
    startReel();
  } else if (game.state === "reel") {
    const r = game.reel;
    const dist = Math.abs(r.pointer - r.zoneCenter);
    if (dist <= C.fishing.reelZoneSize / 2) {
      finishReel(true);
    } else {
      finishReel(false);
    }
  }
}

// ---------- ОБНОВЛЕНИЕ ----------
function update(dt) {
  game.time += dt;
  game.stateTime += dt;
  const prevBob = game.bobber ? { x: game.bobber.x, y: game.bobber.y } : null;

  if (game.message) {
    game.message.left -= dt;
    if (game.message.left <= 0) game.message = null;
  }

  // круги на воде
  for (let i = game.ripples.length - 1; i >= 0; i--) {
    const rp = game.ripples[i];
    rp.life -= dt;
    rp.r += (rp.maxR - rp.r) * dt * 4;
    if (rp.life <= 0) game.ripples.splice(i, 1);
  }

  const b = game.bobber;

  if (game.state === "casting") {
    if (!b.launched) {
      // замах: ждём, пока рыбак взмахнёт удочкой
      if (game.stateTime >= windupEndTime()) {
        const tip = rodTip(); // в этот момент уже активен кадр «заброс»
        const g = C.fishing.gravity;
        const landY = C.scene.bobberY;
        const up = rand(C.fishing.castUpMin, C.fishing.castUpMax); // скорость вверх, px/с
        const dy = landY - tip.y;
        // Время полёта до воды из уравнения y = y0 + vy*t + g*t^2/2
        const flight = (up + Math.sqrt(up * up + 2 * g * dy)) / g;
        // Куда целимся (в пределах воды) и какая нужна горизонтальная скорость,
        // чтобы попасть туда по параболе
        const targetX = rand(C.scene.bobberMinX, C.scene.bobberMaxX);
        b.startX = tip.x;
        b.startY = tip.y;
        b.vx = (targetX - tip.x) / flight;
        b.vy = -up;
        b.gravity = g;
        b.flightTime = flight;
        b.targetX = targetX;
        b.targetY = landY;
        b.x = tip.x;
        b.y = tip.y;
        b.launched = true;
        b.launchTime = game.stateTime;
      }
    } else {
      // Реалистичный полёт по параболе: постоянная горизонтальная скорость,
      // вертикальная под гравитацией; место падения — пересечение с уровнем воды
      const ft = game.stateTime - b.launchTime;
      const t = Math.min(ft, b.flightTime);
      b.x = b.startX + b.vx * t;
      b.y = b.startY + b.vy * t + 0.5 * b.gravity * t * t;
      if (ft >= b.flightTime) {
        b.x = b.targetX;
        b.y = b.targetY;
        game.waitFor = rand(C.fishing.minWait, C.fishing.maxWait);
        addRipple(b.x, b.y, 45, 0.6);
        setState("waiting");
      }
    }
  } else if (game.state === "waiting") {
    if (game.stateTime >= game.waitFor) {
      game.biteLeft = C.fishing.biteWindow;
      addRipple(b.x, b.y, 55, 0.5);
      setState("biting");
    }
  } else if (game.state === "biting") {
    game.biteLeft -= dt;
    if (game.biteLeft <= 0) {
      showMessage("Ушла…", "#ffd08a", 1.2);
      game.bobber = null;
      setState("result");
    }
  } else if (game.state === "reel") {
    const r = game.reel;
    r.left -= dt;
    r.pointer += r.dir * C.fishing.reelSpeed * dt;
    if (r.pointer >= 1) { r.pointer = 1; r.dir = -1; }
    if (r.pointer <= 0) { r.pointer = 0; r.dir = 1; }
    if (r.left <= 0) finishReel(false);
  } else if (game.state === "result") {
    if (game.stateTime > 1.6) setState("idle");
  }

  updateLineBend(dt, prevBob);
}

// Изгиб лески: при броске леска отстаёт от летящего поплавка (хлыст),
// на воде — плавно провисает и слегка покачивается
function updateLineBend(dt, prevBob) {
  const b = game.bobber;
  let tx = 0, ty = 0;
  if (b && b.launched) {
    if (game.state === "casting") {
      const vx = (dt > 0 && prevBob) ? (b.x - prevBob.x) / dt : 0;
      const vy = (dt > 0 && prevBob) ? (b.y - prevBob.y) / dt : 0;
      tx = -vx * 0.055;
      ty = -vy * 0.055 + 10;
      const len = Math.hypot(tx, ty);
      if (len > 60) { tx = tx / len * 60; ty = ty / len * 60; }
    } else {
      tx = Math.sin(game.time * 1.7) * 7;
      ty = 52 + Math.sin(game.time * 2.3) * 4;
    }
  }
  const k = 1 - Math.exp(-dt * 10);
  game.lineBend.x += (tx - game.lineBend.x) * k;
  game.lineBend.y += (ty - game.lineBend.y) * k;
}

// ---------- ОТРИСОВКА ----------
function drawBackground() {
  // небо
  const sky = ctx.createLinearGradient(0, 0, 0, C.scene.waterY);
  sky.addColorStop(0, C.colors.skyTop);
  sky.addColorStop(1, C.colors.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, C.scene.waterY);

  // солнце
  ctx.fillStyle = "rgba(255, 244, 190, 0.9)";
  ctx.beginPath();
  ctx.arc(1040, 110, 48, 0, Math.PI * 2);
  ctx.fill();

  // облака (медленно плывут)
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  const cloudShift = (game.time * 12) % (W + 300);
  drawCloud(180 + cloudShift - 150, 90, 1);
  drawCloud(720 + cloudShift * 0.6 - 150, 140, 0.75);

  // дальний берег
  ctx.fillStyle = "rgba(70, 110, 80, 0.55)";
  ctx.beginPath();
  ctx.moveTo(0, C.scene.waterY);
  ctx.lineTo(0, C.scene.waterY - 42);
  ctx.quadraticCurveTo(220, C.scene.waterY - 78, 430, C.scene.waterY - 30);
  ctx.quadraticCurveTo(560, C.scene.waterY - 8, 700, C.scene.waterY - 40);
  ctx.quadraticCurveTo(920, C.scene.waterY - 84, 1280, C.scene.waterY - 28);
  ctx.lineTo(W, C.scene.waterY);
  ctx.closePath();
  ctx.fill();

  // вода
  const water = ctx.createLinearGradient(0, C.scene.waterY, 0, H);
  water.addColorStop(0, C.colors.waterTop);
  water.addColorStop(1, C.colors.waterBottom);
  ctx.fillStyle = water;
  ctx.fillRect(0, C.scene.waterY, W, H - C.scene.waterY);

  // волны
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    const y = C.scene.waterY + 26 + row * 28;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 20) {
      const yy = y + Math.sin(x * 0.02 + game.time * 1.4 + row) * 3;
      if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // блик солнца на воде
  ctx.fillStyle = "rgba(255, 250, 210, 0.12)";
  ctx.beginPath();
  ctx.ellipse(1040, C.scene.waterY + 70, 130, 26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloud(x, y, scale) {
  ctx.beginPath();
  ctx.ellipse(x, y, 70 * scale, 26 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 50 * scale, y - 14 * scale, 46 * scale, 24 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 50 * scale, y - 6 * scale, 40 * scale, 20 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPier() {
  ctx.save();
  const top = C.fisherman.bottomY;       // уровень ног рыбака
  const right = C.scene.pierRightX;      // правый край пирса
  const deckTop = top - 10;              // дальний край настила
  const deckBot = top + 2;               // передний край настила
  const waterLine = top + 24;            // кромка воды у пирса
  const plankStep = 46;
  const pal = {
    light: C.colors.pierLight || "#c08a55",
    mid: C.colors.pierMid || "#a97645",
    dark: C.colors.pierDark || "#7a5430",
    deep: C.colors.pierShadow || "#4b321c",
    rope: C.colors.rope || "#d6b077",
    ropeDark: C.colors.ropeDark || "#8f6a3c",
    metal: C.colors.lanternMetal || "#3d424b",
    glass: C.colors.lanternGlass || "#ffe9a8",
    buoy: C.colors.buoyRed || "#de4b3a"
  };

  // --- мягкая тень пирса на воде ---
  const shadowGrad = ctx.createLinearGradient(0, waterLine, 0, waterLine + 70);
  shadowGrad.addColorStop(0, "rgba(8, 28, 45, 0.35)");
  shadowGrad.addColorStop(1, "rgba(8, 28, 45, 0)");
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, waterLine, right + 14, 70);

  // --- сваи, уходящие в воду, и их отражения ---
  const piles = [
    { x: 28, w: 18 },
    { x: 168, w: 17 },
    { x: 308, w: 17 },
    { x: 430, w: 20 }
  ];
  for (const p of piles) {
    const pileTop = deckBot + 2;
    const refTop = pileTop + 44;
    // отражение в воде (волнистое, растворяется книзу)
    const refGrad = ctx.createLinearGradient(0, refTop, 0, refTop + 74);
    refGrad.addColorStop(0, "rgba(30, 24, 18, 0.38)");
    refGrad.addColorStop(1, "rgba(30, 24, 18, 0)");
    ctx.fillStyle = refGrad;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const yy = refTop + (i / 8) * 74;
      const wob = Math.sin(game.time * 2.1 + i * 0.9 + p.x * 0.05) * (2 + i * 0.5);
      const xx = p.x - p.w / 2 + wob;
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    for (let i = 8; i >= 0; i--) {
      const yy = refTop + (i / 8) * 74;
      const wob = Math.sin(game.time * 2.1 + i * 0.9 + p.x * 0.05 + 1.3) * (2 + i * 0.5);
      const xx = p.x + p.w / 2 + wob;
      ctx.lineTo(xx, yy);
    }
    ctx.closePath();
    ctx.fill();

    // сама свая
    const pg = ctx.createLinearGradient(p.x - p.w / 2, 0, p.x + p.w / 2, 0);
    pg.addColorStop(0, pal.dark);
    pg.addColorStop(0.45, pal.mid);
    pg.addColorStop(1, pal.deep);
    ctx.fillStyle = pg;
    ctx.fillRect(p.x - p.w / 2, pileTop, p.w, 44);
    // затемнение у воды
    const wg = ctx.createLinearGradient(0, pileTop + 22, 0, pileTop + 44);
    wg.addColorStop(0, "rgba(10, 35, 55, 0)");
    wg.addColorStop(1, "rgba(10, 35, 55, 0.55)");
    ctx.fillStyle = wg;
    ctx.fillRect(p.x - p.w / 2, pileTop + 22, p.w, 22);
    // блик по левому краю и трещинки
    ctx.fillStyle = "rgba(255, 225, 180, 0.22)";
    ctx.fillRect(p.x - p.w / 2 + 2, pileTop + 2, 2, 38);
    ctx.fillStyle = "rgba(40, 25, 12, 0.35)";
    ctx.fillRect(p.x - 2, pileTop + 8, 1.5, 16);
    ctx.fillRect(p.x + 3, pileTop + 20, 1.5, 18);
    // колечко на воде у сваи
    const bob = Math.sin(game.time * 2.6 + p.x * 0.07) * 1.5;
    ctx.strokeStyle = "rgba(225, 245, 255, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, refTop - 2 + bob, p.w / 2 + 7, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // --- диагональные подкосы между сваями ---
  ctx.lineCap = "round";
  ctx.strokeStyle = pal.deep;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(46, deckBot + 6); ctx.lineTo(168, deckBot + 38);
  ctx.moveTo(168, deckBot + 6); ctx.lineTo(308, deckBot + 38);
  ctx.moveTo(308, deckBot + 6); ctx.lineTo(430, deckBot + 38);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 220, 170, 0.14)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(46, deckBot + 4); ctx.lineTo(168, deckBot + 36);
  ctx.moveTo(168, deckBot + 4); ctx.lineTo(308, deckBot + 36);
  ctx.moveTo(308, deckBot + 4); ctx.lineTo(430, deckBot + 36);
  ctx.stroke();
  ctx.lineCap = "butt";

  // --- передняя балка (торец настила) ---
  const beam = ctx.createLinearGradient(0, deckBot, 0, deckBot + 14);
  beam.addColorStop(0, pal.dark);
  beam.addColorStop(0.5, pal.mid);
  beam.addColorStop(1, pal.deep);
  ctx.fillStyle = beam;
  ctx.fillRect(0, deckBot, right, 14);
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.fillRect(0, deckBot, right, 2);
  ctx.fillStyle = "rgba(255, 225, 180, 0.12)";
  ctx.fillRect(0, deckBot + 2, right, 1.5);
  for (let i = 0, x = 0; x < right; i++, x += plankStep) {
    const w = Math.min(plankStep, right - x);
    const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    ctx.fillStyle = seed > 0.5 ? "rgba(0,0,0,0.08)" : "rgba(255,235,200,0.05)";
    ctx.fillRect(x, deckBot, w, 14);
    ctx.fillStyle = "rgba(28, 16, 8, 0.55)";
    ctx.fillRect(Math.round(x) - 1, deckBot, 2, 14);
    ctx.fillStyle = "rgba(35, 22, 12, 0.65)";
    ctx.fillRect(Math.round(x) + 7, deckBot + 4, 2, 2);
    ctx.fillRect(Math.round(x) + w - 9, deckBot + 4, 2, 2);
  }

  // --- настил сверху: отдельные доски с текстурой ---
  for (let i = 0, x = 0; x < right; i++, x += plankStep) {
    const w = Math.min(plankStep, right - x);
    const seed = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
    const seed2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 12543.123) % 1;
    ctx.fillStyle = seed > 0.66 ? pal.light : (seed > 0.33 ? pal.mid : pal.dark);
    ctx.fillRect(x, deckTop, w, deckBot - deckTop);
    const dg = ctx.createLinearGradient(0, deckTop, 0, deckBot);
    dg.addColorStop(0, "rgba(255, 235, 200, 0.18)");
    dg.addColorStop(0.45, "rgba(255, 235, 200, 0)");
    dg.addColorStop(1, "rgba(30, 18, 8, 0.22)");
    ctx.fillStyle = dg;
    ctx.fillRect(x, deckTop, w, deckBot - deckTop);
    ctx.fillStyle = "rgba(30, 18, 9, 0.6)";
    ctx.fillRect(Math.round(x) - 1, deckTop, 2, deckBot - deckTop);
    if (i > 0) {
      ctx.fillStyle = "rgba(255, 232, 190, 0.35)";
      ctx.fillRect(Math.round(x) + 1, deckTop + 1, 1.5, deckBot - deckTop - 2);
    }
    ctx.fillStyle = "rgba(50, 30, 14, 0.22)";
    ctx.fillRect(x + 5, deckTop + 3 + Math.floor(seed2 * 4), w - 12, 1);
    if (seed > 0.4) ctx.fillRect(x + 10, deckTop + 7 + Math.floor(seed * 3), w - 22, 1);
    if (seed2 > 0.72) {
      ctx.fillStyle = "rgba(55, 33, 15, 0.5)";
      ctx.beginPath();
      ctx.ellipse(x + w * 0.55, deckTop + 6, 2.5, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(40, 25, 12, 0.5)";
    ctx.fillRect(Math.round(x) + 6, deckTop + 3, 2, 2);
    ctx.fillRect(Math.round(x) + w - 9, deckTop + 3, 2, 2);
  }
  ctx.fillStyle = "rgba(255, 240, 205, 0.35)";
  ctx.fillRect(0, deckTop, right, 1.5);
  ctx.fillStyle = "rgba(20, 12, 6, 0.55)";
  ctx.fillRect(0, deckBot - 1.5, right, 2);

  // --- низкий бортик у дальнего края настила ---
  ctx.fillStyle = pal.deep;
  ctx.fillRect(0, deckTop - 3, right, 4);
  ctx.fillStyle = "rgba(255, 225, 180, 0.2)";
  ctx.fillRect(0, deckTop - 3, right, 1.2);

  // --- кнехт с намотанным канатом ---
  const drawBollard = (bx) => {
    const bw = 14, bh = 30;
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.ellipse(bx + 3, deckTop + 2, bw / 2 + 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
    g.addColorStop(0, pal.dark);
    g.addColorStop(0.5, pal.mid);
    g.addColorStop(1, pal.deep);
    ctx.fillStyle = g;
    ctx.fillRect(bx - bw / 2, deckTop - bh, bw, bh + 2);
    ctx.fillStyle = pal.dark;
    roundRect(bx - bw / 2 - 2, deckTop - bh - 4, bw + 4, 6, 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 230, 190, 0.25)";
    ctx.fillRect(bx - bw / 2, deckTop - bh - 2, bw - 2, 1.5);
    ctx.strokeStyle = pal.rope;
    ctx.lineWidth = 2.4;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(bx, deckTop - bh + 10 + k * 4.5, bw / 2 + 1.5, 2.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(70, 45, 20, 0.5)";
    ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(bx, deckTop - bh + 11.5 + k * 4.5, bw / 2 + 1, 1, 0, 0, Math.PI);
      ctx.stroke();
    }
  };
  drawBollard(410);

  // --- фонарный столб у края пристани ---
  const lx = 448;
  const lampBase = deckTop;
  const lampTop = lampBase - 118;
  ctx.fillStyle = pal.metal;
  ctx.fillRect(lx - 3, lampTop + 8, 6, lampBase - lampTop - 8);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(lx - 3, lampTop + 8, 1.5, lampBase - lampTop - 8);
  ctx.fillStyle = pal.metal;
  ctx.fillRect(lx - 8, lampBase - 6, 16, 8);
  ctx.strokeStyle = pal.metal;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx, lampTop + 14);
  ctx.quadraticCurveTo(lx + 16, lampTop + 4, lx + 12, lampTop - 6);
  ctx.stroke();
  const fx = lx + 12, fy = lampTop + 4;
  const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 36);
  glow.addColorStop(0, "rgba(255, 232, 150, 0.30)");
  glow.addColorStop(1, "rgba(255, 232, 150, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(fx, fy, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.metal;
  ctx.fillRect(fx - 6, fy - 9, 12, 4);
  ctx.fillRect(fx - 5, fy + 6, 10, 3);
  ctx.fillStyle = pal.glass;
  ctx.fillRect(fx - 4.5, fy - 5, 9, 11);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillRect(fx - 3, fy - 4, 2, 7);
  ctx.strokeStyle = "rgba(60,50,40,0.6)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx, fy - 5);
  ctx.lineTo(fx, fy + 6);
  ctx.stroke();

  // --- спасательный круг на столбе ---
  const buoyX = lx, buoyY = lampBase - 64;
  ctx.lineWidth = 6;
  for (let s = 0; s < 4; s++) {
    ctx.strokeStyle = s % 2 === 0 ? pal.buoy : "#f4f0e6";
    ctx.beginPath();
    ctx.arc(buoyX, buoyY, 16, s * Math.PI / 2 + 0.15, (s + 1) * Math.PI / 2 - 0.15);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(40, 30, 20, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(buoyX, buoyY, 19.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(buoyX, buoyY, 12.5, 0, Math.PI * 2);
  ctx.stroke();

  // --- ведро на настиле ---
  const bucketX = 116, bucketTop = deckTop - 24, bucketBot = deckTop + 2;
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.ellipse(bucketX + 4, bucketBot, 14, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  const bucketGrad = ctx.createLinearGradient(bucketX - 14, 0, bucketX + 14, 0);
  bucketGrad.addColorStop(0, "#6d4a2a");
  bucketGrad.addColorStop(0.5, "#a97645");
  bucketGrad.addColorStop(1, "#5a3c21");
  ctx.fillStyle = bucketGrad;
  ctx.beginPath();
  ctx.moveTo(bucketX - 14, bucketTop);
  ctx.lineTo(bucketX + 14, bucketTop);
  ctx.lineTo(bucketX + 10, bucketBot);
  ctx.lineTo(bucketX - 10, bucketBot);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(45, 45, 50, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bucketX - 13, bucketTop + 5); ctx.lineTo(bucketX + 13, bucketTop + 5);
  ctx.moveTo(bucketX - 11, bucketTop + 18); ctx.lineTo(bucketX + 11, bucketTop + 18);
  ctx.stroke();
  ctx.strokeStyle = pal.metal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bucketX, bucketTop, 14, Math.PI, Math.PI * 2);
  ctx.stroke();

  // --- бухта каната на настиле ---
  const rx = 212, ry = deckTop + 4;
  ctx.strokeStyle = pal.ropeDark;
  ctx.lineWidth = 4;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.ellipse(rx + k * 1.2, ry - k * 2.2, 17 - k * 2, 5 - k * 0.6, -0.08, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = pal.rope;
  ctx.lineWidth = 1.6;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.ellipse(rx + k * 1.2, ry - k * 2.2 - 0.6, 16 - k * 2, 4.2 - k * 0.5, -0.08, 0, Math.PI * 1.6);
    ctx.stroke();
  }

  // --- канат от кнехта к фонарному столбу ---
  ctx.strokeStyle = pal.rope;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(410, deckTop - 38);
  ctx.quadraticCurveTo(430, deckTop - 14, lx, deckTop - 24);
  ctx.stroke();
  ctx.strokeStyle = "rgba(70, 45, 20, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(410, deckTop - 36.5);
  ctx.quadraticCurveTo(430, deckTop - 12.5, lx, deckTop - 22.5);
  ctx.stroke();

  ctx.restore();
}

// Слой тела без рук
function drawBodyLayer() {
  const f = C.fisherman;
  const s = f.scale;
  const bx = f.x - (f.body.frameW * s) / 2;
  const by = f.bottomY - f.body.frameH * s;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bodyImg, bx, by, f.body.frameW * s, f.body.frameH * s);
}

// Слой рук с удочкой: поворот вокруг точки плеча
function drawArmsLayer() {
  const f = C.fisherman;
  const s = f.scale;
  const sh = shoulderPoint();
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(sh.x, sh.y);
  ctx.rotate(currentArmAngle());
  if (castSheetReady) {
    const cs = f.castSheet;
    const fr = currentCastFrame();
    ctx.drawImage(
      castSheetImg,
      fr.index * cs.frameW, 0, cs.frameW, cs.frameH,
      -(f.arms.pivotX + 0.5) * s,
      -(f.arms.pivotY + 0.5) * s,
      cs.frameW * s, cs.frameH * s
    );
  } else {
    ctx.drawImage(
      armsImg,
      -(f.arms.pivotX + 0.5) * s,
      -(f.arms.pivotY + 0.5) * s,
      f.arms.frameW * s,
      f.arms.frameH * s
    );
  }
  ctx.restore();
}

// Покадровый рыбак целиком: тело и руки с удочкой рисуются одним кадром из листа
function drawFullFisherman() {
  const f = C.fisherman;
  const fs = f.fullSheet;
  const s = f.scale;
  const fr = currentFullFrame();
  const dx = f.x - fs.anchorX * s;
  const dy = f.bottomY - fs.anchorY * s;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    fullSheetImg,
    fr.index * fs.frameW, 0, fs.frameW, fs.frameH,
    dx, dy, fs.frameW * s, fs.frameH * s
  );
}

// Запасной вариант, если слоёв нет: одна картинка или нарисованный силуэт
function drawFishermanFallback() {
  const f = C.fisherman;
  const tip = rodTip();

  if (fishermanReady && fishermanImg.naturalWidth > 0) {
    const h = f.height;
    const w = h * (fishermanImg.naturalWidth / fishermanImg.naturalHeight);
    ctx.drawImage(fishermanImg, f.x - w / 2, f.bottomY - h, w, h);
    return;
  }

  // ЗАГЛУШКА, если картинка не найдена (рисуется силуэтом)
  const x = f.x;
  const base = f.bottomY;
  ctx.save();
  ctx.fillStyle = "#0b0b0b";
  ctx.strokeStyle = "#0b0b0b";
  ctx.lineCap = "round";

  // ноги
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(x - 8, base - 90);
  ctx.lineTo(x - 14, base);
  ctx.moveTo(x + 8, base - 90);
  ctx.lineTo(x + 18, base);
  ctx.stroke();

  // туловище
  ctx.beginPath();
  ctx.moveTo(x - 22, base - 90);
  ctx.lineTo(x - 18, base - 165);
  ctx.lineTo(x + 20, base - 165);
  ctx.lineTo(x + 24, base - 90);
  ctx.closePath();
  ctx.fill();

  // голова
  ctx.beginPath();
  ctx.arc(x + 2, base - 188, 20, 0, Math.PI * 2);
  ctx.fill();

  // рука к удочке
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(x + 12, base - 150);
  ctx.lineTo(x + 62, base - 140);
  ctx.stroke();

  // удочка до кончика
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 40, base - 120);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.restore();
}

function drawLineAndBobber() {
  const b = game.bobber;
  if (!b || !b.launched) return; // во время замаха лески ещё нет
  const tip = rodTip();

  // леска: изгибается при броске (отстаёт от поплавка) и плавно провисает на воде
  const bend = game.lineBend;
  const cx = (tip.x + b.x) / 2 + bend.x;
  const cy = (tip.y + b.y) / 2 + bend.y;
  ctx.strokeStyle = "rgba(240, 240, 240, 0.85)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(cx, cy, b.x, b.y);
  ctx.stroke();
}

function drawBonuses() {
  // круги на воде
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  for (const rp of game.ripples) {
    const a = Math.max(0, rp.life / rp.maxLife);
    ctx.globalAlpha = a;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawBobber() {
  const b = game.bobber;
  if (!b || !b.launched) return;

  let y = b.y;
  if (game.state === "waiting") {
    y += Math.sin(game.time * 3) * 2.5;
  } else if (game.state === "biting") {
    y += Math.sin(game.time * 28) * 3 + 2;
  }

  // поплавок (дорисованный спрайт assets/bobber.png)
  const inWater = game.state === "waiting" || game.state === "biting" || game.state === "reel";
  let bobberBottom = y + 10;
  if (bobberReady && bobberImg.naturalWidth > 0) {
    const bb = C.fisherman.bobber;
    const sc = bb.scale || 3;
    const bw = bb.width * sc;
    const bh = bb.height * sc;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bobberImg, Math.round(b.x - bw / 2), Math.round(y - bh / 2), bw, bh);
    ctx.restore();
    bobberBottom = y + bh / 2;
  } else {
    // запасной вариант, если картинки поплавка нет
    ctx.fillStyle = "#e33b2e";
    ctx.beginPath();
    ctx.arc(b.x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(b.x, y + 4, 6, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.x, y - 9);
    ctx.lineTo(b.x, y - 20);
    ctx.stroke();
    bobberBottom = y + 10;
  }

  // крючок на леске под поплавком (дорисованный спрайт assets/hook.png)
  if (hookReady && hookImg.naturalWidth > 0) {
    const hk = C.fisherman.hook;
    const sc = hk.scale || 3;
    const hw = hk.width * sc;
    const hh = hk.height * sc;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = inWater ? 0.55 : 1;
    ctx.drawImage(hookImg, Math.round(b.x - hw / 2), Math.round(bobberBottom - 2), hw, hh);
    ctx.restore();
  }

  // «!» при поклёвке
  if (game.state === "biting") {
    const bob = Math.sin(game.time * 18) * 3;
    ctx.fillStyle = "#ffea00";
    ctx.strokeStyle = "#3a2a00";
    ctx.lineWidth = 4;
    ctx.font = "bold 46px Segoe UI, Arial";
    ctx.textAlign = "center";
    ctx.strokeText("!", b.x, y - 40 + bob);
    ctx.fillText("!", b.x, y - 40 + bob);
  }
}

function drawReelBar() {
  if (game.state !== "reel") return;
  const r = game.reel;
  const barW = 560;
  const barH = 30;
  const x = (W - barW) / 2;
  const y = H - 96;

  // подложка
  ctx.fillStyle = "rgba(12, 20, 30, 0.72)";
  roundRect(x - 16, y - 46, barW + 32, barH + 70, 14);
  ctx.fill();

  // шкала
  ctx.fillStyle = "#22384d";
  roundRect(x, y, barW, barH, 8);
  ctx.fill();

  // зелёная зона
  const zone = C.fishing.reelZoneSize;
  const zx = x + (r.zoneCenter - zone / 2) * barW;
  ctx.fillStyle = "#5fd17a";
  roundRect(zx, y, zone * barW, barH, 8);
  ctx.fill();

  // бегунок
  const px = x + r.pointer * barW;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(px - 3, y - 8, 6, barH + 16);

  // таймер
  ctx.fillStyle = "#22384d";
  roundRect(x, y + barH + 8, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = "#ffcf5a";
  roundRect(x, y + barH + 8, barW * Math.max(0, r.left / C.fishing.reelTime), 6, 3);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.textAlign = "center";
  ctx.fillText("ПРОБЕЛ / КЛИК — когда бегунок в зелёной зоне", W / 2, y - 16);
}

function drawHud() {
  // счётчик
  ctx.fillStyle = "rgba(10, 20, 30, 0.55)";
  roundRect(24, 22, 250, 74, 14);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "bold 22px Segoe UI, Arial";
  ctx.fillText(`Поймано: ${game.caught}`, 44, 54);

  ctx.font = "18px Segoe UI, Arial";
  if (game.lastCatch) {
    ctx.fillStyle = game.lastCatch.color;
    ctx.fillText(
      `Последняя: ${game.lastCatch.name} (${game.lastCatch.weight.toFixed(2)} кг)`,
      44, 82
    );
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fillText("Пока пусто…", 44, 82);
  }

  // подсказка
  let hint = "";
  if (game.state === "idle") hint = "ПРОБЕЛ или КЛИК — забросить удочку";
  else if (game.state === "casting") hint = "Заброс…";
  else if (game.state === "waiting") hint = "Ждём поклёвку…";
  else if (game.state === "biting") hint = "КЛЮЁТ! ПРОБЕЛ или КЛИК — подсекай!";
  else if (game.state === "result") hint = "";
  if (hint && game.state !== "reel") {
    ctx.textAlign = "center";
    ctx.font = "20px Segoe UI, Arial";
    const tw = ctx.measureText(hint).width;
    ctx.fillStyle = "rgba(10, 20, 30, 0.5)";
    roundRect(W / 2 - tw / 2 - 18, H - 56, tw + 36, 38, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(hint, W / 2, H - 30);
  }

  // сообщение о результате
  if (game.message) {
    const a = Math.min(1, game.message.left / 0.3);
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.font = "bold 34px Segoe UI, Arial";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(10, 20, 30, 0.75)";
    ctx.strokeText(game.message.text, W / 2, 130);
    ctx.fillStyle = game.message.color;
    ctx.fillText(game.message.text, W / 2, 130);
    ctx.globalAlpha = 1;
  }

  // предупреждение, если графики рыбака нет
  if (!fullSheetReady && !layeredReady() && !fishermanReady) {
    ctx.textAlign = "right";
    ctx.font = "15px Segoe UI, Arial";
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.fillText("Нет fisherman-body.png / fisherman-arms.png — показан силуэт-заглушка", W - 24, 36);
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  drawBackground();
  drawBonuses();
  drawPier();

  if (fullSheetReady) {
    // при забросе леска рисуется ЗА рыбаком: появляется из-за него и идёт по дуге над ним в воду
    if (game.state === "casting") {
      drawLineAndBobber();
      drawFullFisherman();
    } else {
      drawFullFisherman();
      drawLineAndBobber();
    }
  } else if (layeredReady()) {
    // Когда рука с удочкой уходит за спину, слой рук и леска рисуются
    // ПОД телом: силуэт перекрывает руку, удочка выходит из-за спины через верх.
    const behind = armsBehind();
    if (behind) {
      drawArmsLayer();
      drawLineAndBobber();
    }
    drawBodyLayer();
    if (!behind) {
      drawArmsLayer();
      drawLineAndBobber();
    }
  } else {
    drawFishermanFallback();
    drawLineAndBobber();
  }

  drawBobber();
  drawReelBar();
  drawHud();
}

// ---------- ИГРОВОЙ ЦИКЛ ----------
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

// ---------- ВВОД ----------
window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) handleAction();
  }
});
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  handleAction();
});

requestAnimationFrame(loop);
