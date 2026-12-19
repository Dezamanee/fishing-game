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

// Части сочленённого рыбака для вываживания (assets/rig/*.png)
const rigImgs = {};
let rigLoaded = 0;
const rigKeys = Object.keys(C.fisherman.rigParts);
for (const key of rigKeys) {
  const img = new Image();
  img.onload = () => { rigLoaded += 1; };
  img.src = C.fisherman.rigParts[key].src;
  rigImgs[key] = img;
}
function rigReady() { return rigLoaded === rigKeys.length; }

// Иконка рыбки для мини-игры и подвешенной на удочке рыбы (assets/fish.png)
const fishImg = new Image();
let fishSpriteReady = false;
fishImg.onload = () => { fishSpriteReady = true; };
fishImg.onerror = () => { fishSpriteReady = false; };
fishImg.src = C.fishing.fishIcon;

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
  state: "intro",       // intro | idle | casting | waiting | biting | missed | reel | result
  time: 0,              // общее время для анимаций
  stateTime: 0,         // время в текущем состоянии
  bobber: null,         // { x, y, startX, startY, targetX, targetY }
  waitFor: 2,
  biteLeft: 0,
  reel: null,           // активная мини-игра вываживания (создаётся в startReel)
  zoneHold: false,      // зажата ли кнопка (ЛКМ/ПРОБЕЛ) — белая зона едет вправо
  intro: { offsetX: C.fishing.introStartX, phase: 0 }, // выход рыбака на пирс при старте
  rigPose: null,        // текущая поза сочленённого рыбака
  rigMatrices: null,    // матрицы частей рига текущего кадра
  rigTip: null,         // экранные координаты кончика удочки рига
  standX: 0,            // смещение рыбака вдоль пирса после вываживания, px
  hangingFish: null,    // пойманная рыбка, висящая на удочке { name, color, t }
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
  if (game.state === "reel" && game.rigTip) {
    return { x: game.rigTip.x, y: game.rigTip.y };
  }
  if (fullSheetReady) {
    const fs = f.fullSheet;
    const fr = currentFullFrame();
    const s = f.scale;
    return {
      x: f.x - fs.anchorX * s + fr.tipX * s + (game.standX || 0),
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
  game.hangingFish = null;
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
  const f = C.fishing;
  game.zoneHold = false;
  game.reel = {
    fish: pickFish(),
    progress: f.progressStart,
    zoneX: 0,
    zoneVel: 0,     // скорость белой зоны по дорожке, px/с
    calmLeft: 2.0,  // стартовые 2 секунды: рыбка стоит, прогресс и сход заморожены
    fishX: rand(0.35, 0.65),
    fishVX: 0,
    fishFace: 1,
    turnIn: 0,
    inside: false,
    effort: 0,
    pull: 0,
    offsetX: 0,
    phase: 0,
    stepAmp: 0,
    bobPhase: 0,    // непрерывная фаза покачивания поплавка на леске
    landedX: game.bobber ? game.bobber.x : (C.scene.pierRightX + 360),
    matrices: null
  };
  game.rigPose = null;
  game.rigTip = null;
  setState("reel");
  updateReelGame(0);
}

function finishReel(success, reason) {
  const b = game.bobber;
  const bx = b ? b.x : C.scene.pierRightX + 300;
  const by = b ? b.y : C.scene.bobberY;
  const r = game.reel;
  if (success) {
    const fish = (r && r.fish) || pickFish();
    const weight = rand(fish.minWeight, fish.maxWeight);
    game.caught += 1;
    game.lastCatch = { name: fish.name, weight, color: fish.color };
    showMessage(`${fish.name} — ${weight.toFixed(2)} кг!`, "#b8f28b", 1.8);
    addRipple(bx, by, 70, 0.7);
    game.hangingFish = { name: fish.name, color: fish.color, weight, t: 0 };
  } else {
    showMessage("Рыба сорвалась…", "#ffb3a8", 1.4);
    addRipple(bx, by, 50, 0.6);
    game.hangingFish = null;
  }
  if (r && typeof r.offsetX === "number") {
    game.standX = r.offsetX * C.fisherman.scale;
  }
  game.bobber = null;
  game.zoneHold = false;
  game.rigPose = null;
  game.rigTip = null;
  setState("result");
}

function handleAction() {
  if (game.state === "idle" || game.state === "result" && game.stateTime > 0.35) {
    if (game.state === "result") game.message = null;
    cast();
  } else if (game.state === "biting") {
    startReel();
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

  // после вываживания рыбак плавно возвращается на исходное место
  if (game.state === "idle" || game.state === "result") {
    game.standX *= Math.exp(-dt * 4);
    if (Math.abs(game.standX) < 0.5) game.standX = 0;
  }
  if (game.hangingFish) game.hangingFish.t += dt;

  // круги на воде
  for (let i = game.ripples.length - 1; i >= 0; i--) {
    const rp = game.ripples[i];
    rp.life -= dt;
    rp.r += (rp.maxR - rp.r) * dt * 4;
    if (rp.life <= 0) game.ripples.splice(i, 1);
  }

  const b = game.bobber;

  if (game.state === "intro") {
    updateIntro(dt);
  } else if (game.state === "casting") {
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
    updateReelGame(dt);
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
    } else if (game.state === "reel" && game.reel) {
      const r = game.reel;
      tx = Math.sin(game.time * 6) * (4 + 10 * r.pull);
      ty = 52 - 22 * r.effort + 8 * r.pull;
    } else {
      tx = Math.sin(game.time * 1.7) * 7;
      ty = 52 + Math.sin(game.time * 2.3) * 4;
    }
  }
  const k = 1 - Math.exp(-dt * 10);
  game.lineBend.x += (tx - game.lineBend.x) * k;
  game.lineBend.y += (ty - game.lineBend.y) * k;
}

// ---------- ВЫВАЖИВАНИЕ: БОРЬБА С РЫБОЙ ПО НАТЯЖЕНИЮ ЛЕСКИ ----------
// Суставы в полных координатах исходного спрайта (нейтральная поза)
const RIG = {
  hip: { x: 23, y: 106 },
  spine1: { x: 22, y: 96 },
  spine2: { x: 22, y: 76 },
  neck: { x: 23, y: 58 },
  shoulderR: { x: 20, y: 63 },
  elbowR: { x: 20, y: 77 },
  shoulderL: { x: 17, y: 63 },
  elbowL: { x: 17, y: 73 },
  grip: { x: 40, y: 97 },
  tip: { x: 115, y: 21 },
  knee: { x: 23, y: 129 },
  thighLen: 23,
  shinLen: 24,
  bootX: 13,
  bootY: 153
};

function mIdent() { return [1, 0, 0, 1, 0, 0]; }
function mTrans(x, y) { return [1, 0, 0, 1, x, y]; }
function mRot(deg) {
  const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [c, s, -s, c, 0, 0];
}
function mMul(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5]
  ];
}
function mAround(mParent, pivot, deg) {
  return mMul(mMul(mMul(mParent, mTrans(pivot.x, pivot.y)), mRot(deg)), mTrans(-pivot.x, -pivot.y));
}
function mApply(m, x, y) {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

// Двухзвенная ИК ноги: бедро + голень, колено смотрит вперёд (вправо)
function solveLegIK(hipX, hipY, ankleX, ankleY) {
  const L1 = RIG.thighLen, L2 = RIG.shinLen;
  let dx = ankleX - hipX, dy = ankleY - hipY;
  let d = Math.hypot(dx, dy);
  const maxD = L1 + L2 - 0.05;
  if (d > maxD) { const k = maxD / d; dx *= k; dy *= k; d = maxD; }
  const base = Math.atan2(dy, dx);
  const cosA = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
  const angA = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const thighAng = base - angA;
  const kneeX = hipX + Math.cos(thighAng) * L1;
  const kneeY = hipY + Math.sin(thighAng) * L1;
  const shinAng = Math.atan2(ankleY - kneeY, ankleX - kneeX);
  return {
    thighDeg: (thighAng - Math.PI / 2) * 180 / Math.PI,
    shinDeg: (shinAng - Math.PI / 2) * 180 / Math.PI
  };
}

function fullToScreen(p) {
  const f = C.fisherman, fs = f.fullSheet, s = f.scale;
  const dx = f.x - fs.anchorX * s;
  const dy = f.bottomY - fs.anchorY * s;
  return { x: dx + (p.x + 96) * s, y: dy + (p.y + 56) * s };
}

// Сборка матриц частей по позе: { matrices, tipFull, tipScreen }
function buildRig(pose) {
  const root = mTrans(pose.offsetX, pose.hipDrop);
  const backLow = mAround(root, RIG.hip, pose.lean0);
  const backMid = mAround(backLow, RIG.spine1, pose.bend1);
  const backTop = mAround(backMid, RIG.spine2, pose.bend2);
  const head = mAround(backTop, RIG.neck, pose.headTilt);
  const rUpper = mAround(backTop, RIG.shoulderR, pose.armR);
  const rLower = mAround(rUpper, RIG.elbowR, pose.elbowR);
  const lUpper = mAround(backTop, RIG.shoulderL, pose.armL);
  const lLower = mAround(lUpper, RIG.elbowL, pose.elbowL);

  const grip = mApply(rLower, RIG.grip.x, RIG.grip.y);
  const rod = mMul(mMul(mTrans(grip.x, grip.y), mRot(pose.rod)), mTrans(-RIG.grip.x, -RIG.grip.y));
  const tipFull = mApply(rod, RIG.tip.x, RIG.tip.y);

  const hipX = RIG.hip.x + pose.offsetX;
  const hipY = RIG.hip.y + pose.hipDrop;
  const stride = Math.sin(pose.phase) * 8 * pose.stepAmp;
  const liftR = Math.max(0, Math.cos(pose.phase)) * 4.5 * pose.stepAmp;
  const liftL = Math.max(0, -Math.cos(pose.phase)) * 4.5 * pose.stepAmp;

  const makeLeg = (bootX, lift, tilt) => {
    const bootY = RIG.bootY - lift;
    const ik = solveLegIK(hipX, hipY, bootX + 10, bootY);
    const thigh = mAround(root, RIG.hip, ik.thighDeg);
    const shin = mAround(thigh, RIG.knee, ik.shinDeg - ik.thighDeg);
    const boot = mMul(mMul(mTrans(bootX, bootY), mRot(tilt)), mTrans(-RIG.bootX, -RIG.bootY));
    return { thigh, shin, boot };
  };
  const legR = makeLeg(RIG.bootX + pose.offsetX + stride, liftR, -8 * (liftR / 4.5));
  const legL = makeLeg(RIG.bootX + pose.offsetX - stride, liftL, -8 * (liftL / 4.5));

  return {
    matrices: {
      backLow, backMid, backTop, head,
      rUpper, rLower, lUpper, lLower, rod,
      thighR: legR.thigh, shinR: legR.shin, bootR: legR.boot,
      thighL: legL.thigh, shinL: legL.shin, bootL: legL.boot
    },
    tipFull,
    tipScreen: fullToScreen(tipFull)
  };
}

// Старт игры: рыбак шагает по пирсу из-за левого края экрана на своё место
function updateIntro(dt) {
  if (!game.intro) game.intro = { offsetX: C.fishing.introStartX, phase: 0 };
  const it = game.intro;
  if (dt > 0) {
    if (!rigReady()) return; // ждём загрузки частей рига
    it.offsetX += C.fishing.introSpeed * dt;
    it.phase += dt * 9.5;
    if (it.offsetX >= 0) {
      it.offsetX = 0;
      game.intro = null;
      game.rigPose = null;
      game.rigMatrices = null;
      game.rigTip = null;
      setState("idle");
      return;
    }
  }
  const remaining = Math.max(0, -it.offsetX);
  const settle = Math.min(1, remaining / 26); // у места шаг плавно затихает
  const amp = 0.15 + 0.85 * settle;
  const swing = Math.sin(it.phase);
  const pose = {
    offsetX: it.offsetX,
    hipDrop: 0.9 * Math.abs(Math.cos(it.phase)) * amp,
    lean0: 3 * settle,
    bend1: 1 * settle,
    bend2: 0.5 * settle,
    headTilt: 0,
    armR: 0,
    elbowR: 0,
    armL: 0,
    elbowL: 0,
    rod: -3 * settle + swing * 1.5 * amp,
    phase: it.phase,
    stepAmp: amp
  };
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
}

// Геометрия мини-игры «рыбка в белой зоне» (панель в нижней части экрана)
const FISHZONE = {
  panelW: 640,
  panelH: 160,
  bottomMargin: 14,
  zoneW: 104,
  zoneH: 32,
  fishW: 52,
  fishH: 30,
  laneH: 40
};

function fishField() {
  const x = (W - FISHZONE.panelW) / 2;
  const y = H - FISHZONE.panelH - FISHZONE.bottomMargin;
  const bx = x + 24, bw = FISHZONE.panelW - 48;
  const laneX = bx, laneW = bw;
  const laneY = y + 48, laneH = FISHZONE.laneH;
  return {
    x, y, w: FISHZONE.panelW, h: FISHZONE.panelH,
    bx, bw,
    laneX, laneW, laneY, laneH,
    laneCY: laneY + laneH / 2,
    zoneRange: Math.max(1, laneW - FISHZONE.zoneW),
    fishRange: Math.max(1, laneW - FISHZONE.fishW)
  };
}

function updateReelGame(dt) {
  const r = game.reel;
  const b = game.bobber;
  const f = C.fishing;
  if (!r) return;

  const field = fishField();

  if (dt > 0) {
    // белая зона с инерцией: нажал — плавно и небыстро разгоняется вправо,
    // отпустил — скользит с тормозным путём и едет влево
    const rightSpeed = 300, leftSpeed = 240; // px/с по дорожке
    if (game.zoneHold) {
      r.zoneVel = Math.min(rightSpeed, r.zoneVel + 1150 * dt); // плавный разгон
    } else {
      r.zoneVel = Math.max(-leftSpeed, r.zoneVel - 760 * dt);  // торможение и скольжение влево
    }
    r.zoneX += (r.zoneVel / field.zoneRange) * dt;
    if (r.zoneX <= 0) { r.zoneX = 0; if (r.zoneVel < 0) r.zoneVel = 0; }
    if (r.zoneX >= 1) { r.zoneX = 1; if (r.zoneVel > 0) r.zoneVel = 0; }

    // позиция центра зоны и рыбки для проверки «в зоне ли»
    const zoneC = field.laneX + FISHZONE.zoneW / 2 + r.zoneX * field.zoneRange;
    const fishC = field.laneX + FISHZONE.fishW / 2 + r.fishX * field.fishRange;
    r.inside = Math.abs(fishC - zoneC) <= FISHZONE.zoneW / 2 - 4;

    const calm = r.calmLeft > 0;
    if (calm) {
      // стартовые 2 секунды: рыбка стоит на месте, прогресс не меняется, схода нет
      r.calmLeft = Math.max(0, r.calmLeft - dt);
      r.fishVX = 0;
      r.turnIn = 0;
    } else {
      // рыбка случайно плавает влево и вправо
      r.turnIn -= dt;
      if (r.turnIn <= 0) {
        r.turnIn = rand(0.22, 0.7);
        const dir = Math.random() < 0.5 ? -1 : 1;
        const pause = Math.random() < 0.18;
        r.fishVX = pause ? 0 : dir * rand(f.fishSpeedMin, f.fishSpeedMax);
      }
      r.fishX += (r.fishVX / field.fishRange) * dt;
      if (r.fishX <= 0) {
        r.fishX = 0;
        r.fishVX = Math.abs(r.fishVX) || rand(f.fishSpeedMin, f.fishSpeedMax) * 0.7;
        r.turnIn = Math.max(r.turnIn, 0.15);
      }
      if (r.fishX >= 1) {
        r.fishX = 1;
        r.fishVX = -Math.abs(r.fishVX) || -rand(f.fishSpeedMin, f.fishSpeedMax) * 0.7;
        r.turnIn = Math.max(r.turnIn, 0.15);
      }
      if (Math.abs(r.fishVX) > 1) r.fishFace = r.fishVX > 0 ? 1 : -1;

      // прогресс: рыбка в белой зоне — растёт, вне её — падает
      if (r.inside) r.progress += f.catchRate * dt;
      else r.progress -= f.loseRate * dt;
      r.progress = Math.max(0, Math.min(1, r.progress));

      if (r.progress <= 0) { finishReel(false, "escape"); return; }
      if (r.progress >= 1) { finishReel(true); return; }
    }

    const smooth = (cur, target, rate) => cur + (target - cur) * (1 - Math.exp(-dt * rate));
    r.effort = smooth(r.effort, (calm || !r.inside) ? 0 : 1, 8);
    r.pull = smooth(r.pull, (calm || r.inside) ? 0 : 0.85, 6);

    // рыбка в зоне — тянет удочку на себя; вышла из зоны — тянет рыбака к воде
    const prevOffset = r.offsetX;
    if (r.effort > 0.25) r.offsetX -= dt * 4 * r.effort;
    if (r.pull > 0.25) r.offsetX += dt * 16 * r.pull;
    r.offsetX = Math.max(-60, Math.min(46, r.offsetX));
    const speed = Math.abs(r.offsetX - prevOffset) / Math.max(dt, 1e-4);
    const walking = speed > 7;
    r.stepAmp = smooth(r.stepAmp, walking ? 1 : (r.effort > 0.25 ? 0.4 : 0.15), 7);
    r.phase += dt * (3.5 + 0.16 * speed) * (r.stepAmp > 0.2 ? 1 : 0.15);
    // фаза покачивания копится по dt — частота может меняться, но без скачков
    r.bobPhase += dt * (4 + 6 * (1 - r.effort));
  }

  // Потягивание удочки на себя вверх, когда рыбка удерживается в зоне
  const tug = r.effort * (0.5 + 0.5 * Math.sin(r.phase * 2));
  const pose = {
    offsetX: r.offsetX,
    hipDrop: 1.8 * r.effort + 1.0 * r.pull + 2.2 * tug + 0.9 * Math.abs(Math.sin(r.phase)) * r.stepAmp,
    lean0: -7.5 * r.effort + 4.5 * r.pull - 2.0 * tug,
    bend1: -2.2 * r.effort + 2.0 * r.pull - 1.5 * tug,
    bend2: -1.4 * r.effort + 1.5 * r.pull - 1.0 * tug,
    headTilt: 2.2 * r.effort - 1.8 * r.pull + 1.5 * tug,
    armR: -8 * r.effort + 5 * r.pull - 6 * tug,
    elbowR: -14 * r.effort + 10 * r.pull - 12 * tug,
    armL: -6 * r.effort + 4 * r.pull - 5 * tug,
    elbowL: -12 * r.effort + 8 * r.pull - 10 * tug,
    rod: 6 + 10 * r.effort + 6 * r.pull - 16 * tug,
    phase: r.phase,
    stepAmp: r.stepAmp
  };
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  r.matrices = built.matrices;

  // поплавок приближается к пирсу по мере вываживания
  if (b) {
    const nearX = C.scene.pierRightX + 72;
    const wig = Math.sin(r.bobPhase || 0) * (6 + 18 * r.pull);
    b.x = r.landedX + (nearX - r.landedX) * r.progress + wig;
    b.y = C.scene.bobberY + Math.sin(game.time * 3) * 2.5 + r.pull * 3;
  }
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

  // ---------- ВОДА ----------
  const wy = C.scene.waterY;
  const waterH = H - wy;

  // базовый градиент: светло у горизонта, глубже к низу
  const water = ctx.createLinearGradient(0, wy, 0, H);
  water.addColorStop(0, "#66b7dc");
  water.addColorStop(0.1, C.colors.waterTop || "#3f8fc4");
  water.addColorStop(0.5, "#296b9a");
  water.addColorStop(1, "#0f3354");
  ctx.fillStyle = water;
  ctx.fillRect(0, wy, W, waterH);

  // отражение дальнего берега — размытая волнистая полоса у горизонта
  const shoreRef = ctx.createLinearGradient(0, wy, 0, wy + 44);
  shoreRef.addColorStop(0, "rgba(46, 82, 64, 0.45)");
  shoreRef.addColorStop(0.45, "rgba(46, 82, 64, 0.18)");
  shoreRef.addColorStop(1, "rgba(46, 82, 64, 0)");
  ctx.fillStyle = shoreRef;
  ctx.beginPath();
  ctx.moveTo(0, wy);
  ctx.lineTo(W, wy);
  for (let x = W; x >= 0; x -= 24) {
    const yy = wy + 26 + Math.sin(x * 0.017 + game.time * 0.9) * 5 + Math.sin(x * 0.041 - game.time * 1.3) * 2.5;
    ctx.lineTo(x, yy);
  }
  ctx.closePath();
  ctx.fill();

  // слои волн: дальние — мелкие, ближние — крупнее
  const bands = [
    { y: wy + 22, amp: 2.2, len: 56, speed: 14, fill: "rgba(150, 215, 245, 0.16)", line: "rgba(230, 248, 255, 0.22)" },
    { y: wy + 48, amp: 3.0, len: 74, speed: 24, fill: "rgba(110, 190, 230, 0.16)", line: "rgba(230, 248, 255, 0.18)" },
    { y: wy + 78, amp: 3.8, len: 96, speed: 34, fill: "rgba(72, 152, 202, 0.18)", line: "rgba(220, 244, 255, 0.16)" },
    { y: wy + 112, amp: 4.8, len: 124, speed: 46, fill: "rgba(36, 108, 156, 0.22)", line: "rgba(215, 240, 255, 0.14)" },
    { y: wy + 148, amp: 5.8, len: 152, speed: 58, fill: "rgba(16, 72, 112, 0.28)", line: "rgba(205, 235, 255, 0.12)" }
  ];
  for (const band of bands) {
    const omega = Math.PI * 2 / band.len;
    const waveY = (x) =>
      band.y + Math.sin((x + game.time * band.speed) * omega) * band.amp
      + Math.sin((x * 1.7 - game.time * band.speed * 0.8) * omega + 1.3) * band.amp * 0.35;
    // полупрозрачная заливка гребня вниз до переднего плана
    ctx.fillStyle = band.fill;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 16; x += 16) ctx.lineTo(x, waveY(x));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // светлая линия гребня
    ctx.strokeStyle = band.line;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x <= W + 16; x += 16) {
      const yy = waveY(x);
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // барашки и мелкие блики на волнах
  for (let i = 0; i < 64; i++) {
    const s1 = Math.abs(Math.sin(i * 12.9898 + 2.7) * 43758.5453) % 1;
    const s2 = Math.abs(Math.sin(i * 78.233 + 5.1) * 12543.123) % 1;
    const depth = s1; // 0 — у горизонта, 1 — на переднем плане
    const baseY = wy + 16 + depth * depth * (waterH - 26);
    const drift = (i % 2 ? 1 : -1) * (8 + depth * 30);
    const span = W + 140;
    const x = ((s2 * span + game.time * drift) % span + span) % span - 70;
    const scale = 0.45 + depth * 1.1;
    const len = 16 + 22 * scale;
    const yy = baseY + Math.sin(x * 0.021 + game.time * 1.5 + i * 1.7) * (2 + depth * 3);
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(game.time * 1.25 + i * 2.3));
    ctx.strokeStyle = `rgba(232, 248, 255, ${(0.10 + depth * 0.22) * pulse})`;
    ctx.lineWidth = 1 + depth * 1.3;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.quadraticCurveTo(x + len * 0.5, yy - 2 - depth * 1.5, x + len, yy);
    ctx.stroke();
    if (s2 > 0.72) {
      ctx.fillStyle = `rgba(240, 252, 255, ${(0.12 + depth * 0.18) * pulse})`;
      ctx.beginPath();
      ctx.ellipse(x + len * 0.45, yy - 3 - depth * 1.5, 4 + depth * 3, 1.2 + depth * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // солнечная дорожка на воде
  const sunX = 1040;
  const pathGrad = ctx.createLinearGradient(0, wy, 0, H);
  pathGrad.addColorStop(0, "rgba(255, 247, 205, 0.32)");
  pathGrad.addColorStop(0.45, "rgba(255, 241, 190, 0.15)");
  pathGrad.addColorStop(1, "rgba(255, 241, 190, 0)");
  ctx.fillStyle = pathGrad;
  ctx.beginPath();
  ctx.moveTo(sunX - 28, wy);
  ctx.lineTo(sunX + 28, wy);
  ctx.lineTo(sunX + 115, H);
  ctx.lineTo(sunX - 115, H);
  ctx.closePath();
  ctx.fill();
  // дрожащие солнечные блики
  for (let i = 0; i < 52; i++) {
    const t = i / 52;
    const yy = wy + 8 + t * t * (waterH - 12);
    const spread = 16 + t * 92;
    const off = Math.sin(i * 2.37 + game.time * (1.1 + (i % 5) * 0.22)) * spread;
    const w = (10 + t * 72) * (0.5 + 0.5 * Math.abs(Math.sin(game.time * 2.1 + i * 1.7)));
    const a = (0.42 - t * 0.3) * (0.35 + 0.65 * Math.abs(Math.sin(game.time * 1.7 + i * 2.4)));
    ctx.fillStyle = `rgba(255, 247, 214, ${Math.max(0, a).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(sunX + off, yy, w * 0.5, 1.4 + t * 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }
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
  const top = C.fisherman.bottomY;       // линия ног рыбака
  const right = C.scene.pierRightX;      // передний правый край настила
  const yBack = top - 18;                // дальний край поверхности (в перспективе)
  const yFront = top + 14;               // ближний край поверхности
  const rimH = 16;                       // толщина бортика (передняя грань)
  const yBottom = yFront + rimH;         // низ бортика
  const backRight = right - 20;          // правый край сзади (сужение к горизонту)
  const deckTop = top - 2;               // уровень, на котором стоят предметы на настиле
  const plankStep = 46;
  // Точка на поверхности настила: u — вдоль пирса (0..1), v — глубина (0 зад, 1 перед)
  const topPoint = (u, v) => ({
    x: u * (backRight + (right - backRight) * v),
    y: yBack + (yFront - yBack) * v
  });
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
  const shadowGrad = ctx.createLinearGradient(0, yBottom, 0, yBottom + 66);
  shadowGrad.addColorStop(0, "rgba(8, 28, 45, 0.35)");
  shadowGrad.addColorStop(1, "rgba(8, 28, 45, 0)");
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, yBottom, right + 16, 66);

  // --- волнистое отражение настила на воде ---
  for (let row = 0; row < 5; row++) {
    const yy = yBottom + 4 + row * 6;
    const alpha = 0.22 * (1 - row / 5);
    ctx.strokeStyle = `rgba(50, 34, 20, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 4.2 - row * 0.5;
    ctx.beginPath();
    for (let x = 0; x <= right; x += 16) {
      const wob = Math.sin(x * 0.035 + game.time * 2.4 + row * 1.1) * (1.5 + row * 1.2);
      if (x === 0) ctx.moveTo(x, yy + wob); else ctx.lineTo(x, yy + wob);
    }
    ctx.stroke();
  }
  // отражение света фонаря на воде
  for (let k = 0; k < 6; k++) {
    const yy = yBottom + 8 + k * 10;
    const wob = Math.sin(game.time * 2.6 + k * 1.3) * (4 + k * 1.4);
    const w = 15 - k * 1.5;
    const a = 0.25 * (1 - k / 7);
    ctx.fillStyle = `rgba(255, 226, 140, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(456 + wob, yy, w, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // отражение рыбака на воде (волнистое, растворяется книзу)
  const fcx = fishermanScreenX();
  if (fcx !== null) {
    for (let i = 0; i < 10; i++) {
      const t = i / 10;
      const yy = yBottom + 8 + i * 9;
      const wob = Math.sin(game.time * 2.2 + i * 1.1) * (3 + i * 1.1);
      const width = (60 - i * 3.8) * (0.6 + 0.4 * (1 - t));
      if (width <= 2) break;
      const alpha = 0.28 * (1 - t);
      ctx.fillStyle = `rgba(8, 20, 30, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(fcx + wob, yy, width, 5.2 - i * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- сваи, уходящие в воду, и их отражения ---
  const piles = [
    { x: 28, w: 18 },
    { x: 168, w: 17 },
    { x: 308, w: 17 },
    { x: 430, w: 20 }
  ];
  for (const p of piles) {
    const pileTop = yBottom - 2;
    const pileH = 30;
    const refTop = pileTop + pileH + 4;
    const refH = 48;
    const refGrad = ctx.createLinearGradient(0, refTop, 0, refTop + refH);
    refGrad.addColorStop(0, "rgba(30, 24, 18, 0.38)");
    refGrad.addColorStop(1, "rgba(30, 24, 18, 0)");
    ctx.fillStyle = refGrad;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const yy = refTop + (i / 8) * refH;
      const wob = Math.sin(game.time * 2.1 + i * 0.9 + p.x * 0.05) * (2 + i * 0.5);
      const xx = p.x - p.w / 2 + wob;
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    for (let i = 8; i >= 0; i--) {
      const yy = refTop + (i / 8) * refH;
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
    ctx.fillRect(p.x - p.w / 2, pileTop, p.w, pileH);
    // тень под настилом и затемнение у воды
    const wg = ctx.createLinearGradient(0, pileTop, 0, pileTop + pileH);
    wg.addColorStop(0, "rgba(8, 18, 24, 0.6)");
    wg.addColorStop(0.4, "rgba(10, 35, 55, 0)");
    wg.addColorStop(1, "rgba(10, 35, 55, 0.55)");
    ctx.fillStyle = wg;
    ctx.fillRect(p.x - p.w / 2, pileTop, p.w, pileH);
    // блик по левому краю и трещинки
    ctx.fillStyle = "rgba(255, 225, 180, 0.22)";
    ctx.fillRect(p.x - p.w / 2 + 2, pileTop + 2, 2, pileH - 4);
    ctx.fillStyle = "rgba(40, 25, 12, 0.35)";
    ctx.fillRect(p.x - 2, pileTop + 7, 1.5, 11);
    ctx.fillRect(p.x + 3, pileTop + 16, 1.5, 10);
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
  ctx.moveTo(46, yBottom + 2); ctx.lineTo(168, yBottom + 22);
  ctx.moveTo(168, yBottom + 2); ctx.lineTo(308, yBottom + 22);
  ctx.moveTo(308, yBottom + 2); ctx.lineTo(430, yBottom + 22);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 220, 170, 0.14)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(46, yBottom); ctx.lineTo(168, yBottom + 20);
  ctx.moveTo(168, yBottom); ctx.lineTo(308, yBottom + 20);
  ctx.moveTo(308, yBottom); ctx.lineTo(430, yBottom + 20);
  ctx.stroke();
  ctx.lineCap = "butt";

  // --- бортик (передняя грань настила): вертикальные доски-торцы ---
  const rim = ctx.createLinearGradient(0, yFront, 0, yBottom);
  rim.addColorStop(0, pal.mid);
  rim.addColorStop(0.35, pal.dark);
  rim.addColorStop(1, pal.deep);
  ctx.fillStyle = rim;
  ctx.fillRect(0, yFront, right, rimH);
  // верхняя светлая грань бортика
  ctx.fillStyle = "rgba(255, 228, 185, 0.3)";
  ctx.fillRect(0, yFront, right, 2);
  // нижняя тень
  ctx.fillStyle = "rgba(8, 12, 14, 0.55)";
  ctx.fillRect(0, yBottom - 3, right, 3);
  for (let i = 0, x = 0; x < right; i++, x += plankStep) {
    const w = Math.min(plankStep, right - x);
    const seed = Math.abs(Math.sin(i * 12.9898 + 9.3) * 43758.5453) % 1;
    ctx.fillStyle = seed > 0.5 ? "rgba(0,0,0,0.10)" : "rgba(255,235,200,0.06)";
    ctx.fillRect(x, yFront + 2, w, rimH - 2);
    ctx.fillStyle = "rgba(24, 14, 8, 0.7)";
    ctx.fillRect(Math.round(x) - 1, yFront, 2, rimH);
    ctx.fillStyle = "rgba(255, 230, 190, 0.16)";
    ctx.fillRect(Math.round(x) + 2, yFront + 4, 1.2, rimH - 7);
    // текстура и гвозди
    ctx.fillStyle = "rgba(35, 22, 12, 0.35)";
    ctx.fillRect(x + 6, yFront + 5 + Math.floor(seed * 4), w - 14, 1);
    ctx.fillStyle = "rgba(30, 18, 9, 0.65)";
    ctx.fillRect(Math.round(x) + 7, yFront + 8, 2, 2);
    ctx.fillRect(Math.round(x) + w - 10, yFront + 8, 2, 2);
  }

  // --- правый торец пирса (виден в перспективе) ---
  const e0 = topPoint(1, 0);
  const e1 = topPoint(1, 1);
  const capGrad = ctx.createLinearGradient(e0.x, 0, e1.x, 0);
  capGrad.addColorStop(0, pal.deep);
  capGrad.addColorStop(0.55, pal.dark);
  capGrad.addColorStop(1, pal.mid);
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.moveTo(e0.x, e0.y);
  ctx.lineTo(e1.x, e1.y);
  ctx.lineTo(e1.x, e1.y + rimH);
  ctx.lineTo(e0.x, e0.y + rimH);
  ctx.closePath();
  ctx.fill();
  // рёбра торца
  ctx.strokeStyle = "rgba(24, 14, 8, 0.6)";
  ctx.lineWidth = 1.5;
  for (const k of [0.34, 0.68]) {
    const tx = e0.x + (e1.x - e0.x) * k;
    const ty = e0.y + (e1.y - e0.y) * k;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 1);
    ctx.lineTo(tx, ty + rimH - 1);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255, 228, 185, 0.24)";
  ctx.beginPath();
  ctx.moveTo(e0.x, e0.y + 1);
  ctx.lineTo(e1.x, e1.y + 1);
  ctx.lineTo(e1.x, e1.y + 2.5);
  ctx.lineTo(e0.x, e0.y + 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(8, 12, 14, 0.5)";
  ctx.beginPath();
  ctx.moveTo(e0.x, e0.y + rimH - 3);
  ctx.lineTo(e1.x, e1.y + rimH - 3);
  ctx.lineTo(e1.x, e1.y + rimH);
  ctx.lineTo(e0.x, e0.y + rimH);
  ctx.closePath();
  ctx.fill();

  // --- поверхность настила: доски в лёгкой перспективе ---
  for (let i = 0, x = 0; x < right; i++, x += plankStep) {
    const x1 = Math.min(x + plankStep, right);
    const u0 = x / right, u1 = x1 / right;
    const c00 = topPoint(u0, 0), c10 = topPoint(u1, 0);
    const c11 = topPoint(u1, 1), c01 = topPoint(u0, 1);
    const seed = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
    const seed2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 12543.123) % 1;
    ctx.fillStyle = seed > 0.66 ? pal.light : (seed > 0.33 ? pal.mid : pal.dark);
    ctx.beginPath();
    ctx.moveTo(c00.x, c00.y);
    ctx.lineTo(c10.x, c10.y);
    ctx.lineTo(c11.x, c11.y);
    ctx.lineTo(c01.x, c01.y);
    ctx.closePath();
    ctx.fill();
    // свет сверху-сзади, тень к переднему краю
    const dg = ctx.createLinearGradient(0, yBack, 0, yFront);
    dg.addColorStop(0, "rgba(255, 238, 205, 0.24)");
    dg.addColorStop(0.45, "rgba(255, 235, 200, 0)");
    dg.addColorStop(1, "rgba(22, 12, 6, 0.22)");
    ctx.fillStyle = dg;
    ctx.fill();
    // шов между досками
    ctx.strokeStyle = "rgba(30, 18, 9, 0.62)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c00.x, c00.y);
    ctx.lineTo(c01.x, c01.y);
    ctx.stroke();
    if (i > 0) {
      ctx.strokeStyle = "rgba(255, 232, 190, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(c00.x + 2, c00.y + 1);
      ctx.lineTo(c01.x + 2, c01.y - 1);
      ctx.stroke();
    }
    // продольные волокна и сучок
    ctx.strokeStyle = "rgba(50, 30, 14, 0.25)";
    ctx.lineWidth = 1;
    const gA0 = topPoint(u0 + (u1 - u0) * 0.16, 0.3 + seed2 * 0.2);
    const gA1 = topPoint(u1 - (u1 - u0) * 0.14, 0.3 + seed * 0.2);
    ctx.beginPath(); ctx.moveTo(gA0.x, gA0.y); ctx.lineTo(gA1.x, gA1.y); ctx.stroke();
    if (seed > 0.4) {
      const gB0 = topPoint(u0 + (u1 - u0) * 0.22, 0.62 + seed * 0.12);
      const gB1 = topPoint(u1 - (u1 - u0) * 0.24, 0.62 + seed2 * 0.12);
      ctx.beginPath(); ctx.moveTo(gB0.x, gB0.y); ctx.lineTo(gB1.x, gB1.y); ctx.stroke();
    }
    if (seed2 > 0.72) {
      const kn = topPoint(u0 + (u1 - u0) * 0.55, 0.48);
      ctx.fillStyle = "rgba(55, 33, 15, 0.5)";
      ctx.beginPath();
      ctx.ellipse(kn.x, kn.y, 2.6, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // гвозди
    ctx.fillStyle = "rgba(40, 25, 12, 0.55)";
    const n1 = topPoint(u0 + (u1 - u0) * 0.14, 0.28);
    const n2 = topPoint(u1 - (u1 - u0) * 0.14, 0.28);
    const n3 = topPoint(u0 + (u1 - u0) * 0.14, 0.82);
    const n4 = topPoint(u1 - (u1 - u0) * 0.14, 0.82);
    ctx.fillRect(n1.x - 1, n1.y - 1, 2, 2);
    ctx.fillRect(n2.x - 1, n2.y - 1, 2, 2);
    ctx.fillRect(n3.x - 1, n3.y - 1, 2, 2);
    ctx.fillRect(n4.x - 1, n4.y - 1, 2, 2);
  }
  // светлая кромка дальней стороны и тень у переднего края
  ctx.fillStyle = "rgba(255, 242, 210, 0.38)";
  ctx.fillRect(0, yBack, backRight, 1.5);
  ctx.fillStyle = "rgba(20, 12, 6, 0.55)";
  ctx.beginPath();
  ctx.moveTo(0, yFront - 2);
  ctx.lineTo(right, yFront - 2);
  ctx.lineTo(right, yFront);
  ctx.lineTo(0, yFront);
  ctx.closePath();
  ctx.fill();

  // --- невысокий бортик вдоль дальней стороны ---
  ctx.fillStyle = pal.deep;
  ctx.fillRect(0, yBack - 4, backRight, 4);
  ctx.fillStyle = "rgba(255, 225, 180, 0.22)";
  ctx.fillRect(0, yBack - 4, backRight, 1.2);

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

// Экранный X рыбака в текущем состоянии (для тени и отражения)
function fishermanScreenX() {
  const f = C.fisherman;
  if ((game.state === "reel" || game.state === "intro") && game.rigPose) {
    return f.x + game.rigPose.offsetX * f.scale;
  }
  if (game.state === "intro" && !game.rigPose) return null;
  return f.x + (game.standX || 0);
}

// Тень рыбака на настиле: солнце справа, поэтому тень тянется влево
function drawFishermanShadow() {
  const cx = fishermanScreenX();
  if (cx === null) return;
  const f = C.fisherman;
  const len = 185;
  const grad = ctx.createLinearGradient(cx + 10, 0, cx - len, 0);
  grad.addColorStop(0, "rgba(8, 16, 24, 0.42)");
  grad.addColorStop(0.55, "rgba(8, 16, 24, 0.24)");
  grad.addColorStop(1, "rgba(8, 16, 24, 0)");
  ctx.save();
  ctx.fillStyle = grad;
  // вытянутая тень туловища
  ctx.beginPath();
  ctx.moveTo(cx + 18, f.bottomY + 2);
  ctx.quadraticCurveTo(cx + 2, f.bottomY - 10, cx - 40, f.bottomY - 7);
  ctx.quadraticCurveTo(cx - 105, f.bottomY - 4, cx - len, f.bottomY - 1);
  ctx.quadraticCurveTo(cx - 110, f.bottomY + 8, cx - 46, f.bottomY + 10);
  ctx.quadraticCurveTo(cx - 10, f.bottomY + 12, cx + 20, f.bottomY + 7);
  ctx.closePath();
  ctx.fill();
  // голова/кепка в конце тени
  ctx.beginPath();
  ctx.ellipse(cx - len + 6, f.bottomY, 26, 6.5, -0.02, 0, Math.PI * 2);
  ctx.fill();
  // тонкая тень удочки по настилу
  ctx.strokeStyle = "rgba(8, 16, 24, 0.16)";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 12, f.bottomY + 1);
  ctx.quadraticCurveTo(cx - 70, f.bottomY - 9, cx - 235, f.bottomY - 12);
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
    dx + (game.standX || 0), dy, fs.frameW * s, fs.frameH * s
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

function drawRigPart(matrix, key) {
  const img = rigImgs[key], part = C.fisherman.rigParts[key];
  if (!img || !img.naturalWidth || !part) return;
  const f = C.fisherman, s = f.scale;
  const dx = f.x - f.fullSheet.anchorX * s;
  const dy = f.bottomY - f.fullSheet.anchorY * s;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(dx + 96 * s, dy + 56 * s);
  ctx.scale(s, s);
  ctx.transform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, part.x, part.y, part.w, part.h);
  ctx.restore();
}

function drawRigJoint(matrix, x, y, radius) {
  const f = C.fisherman, s = f.scale;
  const dx = f.x - f.fullSheet.anchorX * s;
  const dy = f.bottomY - f.fullSheet.anchorY * s;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(dx + 96 * s, dy + 56 * s);
  ctx.scale(s, s);
  ctx.transform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRigFisherman() {
  if (!game.rigPose || !game.rigMatrices) return false;
  const M = game.rigMatrices;
  drawRigPart(M.bootL, "boot"); drawRigPart(M.shinL, "shin"); drawRigPart(M.thighL, "thigh");
  drawRigPart(M.bootR, "boot"); drawRigPart(M.shinR, "shin"); drawRigPart(M.thighR, "thigh");
  drawRigPart(M.backLow, "backLow");
  drawRigPart(M.backMid, "backMid");
  drawRigPart(M.backTop, "backTop");
  drawRigPart(M.head, "head");
  drawRigPart(M.lUpper, "lUpper"); drawRigPart(M.lLower, "lLower");
  drawRigPart(M.rUpper, "rUpper"); drawRigPart(M.rLower, "rLower");
  // чёрные «суставы» перекрывают щели между частями при поворотах
  drawRigJoint(M.bootL, RIG.knee.x, RIG.bootY, 5.5);
  drawRigJoint(M.bootR, RIG.knee.x, RIG.bootY, 5.5);
  drawRigJoint(M.thighL, RIG.knee.x, RIG.knee.y, 5.5);
  drawRigJoint(M.thighR, RIG.knee.x, RIG.knee.y, 5.5);
  drawRigJoint(M.backLow, RIG.hip.x, RIG.hip.y, 8.5);
  drawRigJoint(M.backLow, RIG.spine1.x, RIG.spine1.y, 9.5);
  drawRigJoint(M.backMid, RIG.spine2.x, RIG.spine2.y, 9);
  drawRigJoint(M.backTop, RIG.neck.x, RIG.neck.y, 6);
  drawRigJoint(M.backTop, RIG.shoulderL.x, RIG.shoulderL.y, 4);
  drawRigJoint(M.backTop, RIG.shoulderR.x, RIG.shoulderR.y, 4.5);
  drawRigJoint(M.lUpper, RIG.elbowL.x, RIG.elbowL.y, 4);
  drawRigJoint(M.rUpper, RIG.elbowR.x, RIG.elbowR.y, 4.5);
  drawRigPart(M.rod, "rod");
  return true;
}

// Иконка рыбки: assets/fish.png, а если файла ещё нет — нарисованная заглушка
function drawFishIcon(cx, cy, w, h, color, flip, rot, bob) {
  ctx.save();
  ctx.translate(cx, cy + (bob || 0));
  ctx.rotate(rot || 0);
  ctx.scale(flip < 0 ? -1 : 1, 1);
  if (fishSpriteReady) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fishImg, -w / 2, -h / 2, w, h);
  } else {
    ctx.fillStyle = color || "#7fa33a";
    ctx.beginPath();
    ctx.ellipse(-w * 0.06, 0, w * 0.34, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 0.36, 0);
    ctx.lineTo(-w * 0.5, -h * 0.32);
    ctx.lineTo(-w * 0.5, h * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(w * 0.14, -h * 0.08, Math.max(2, h * 0.1), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10202c";
    ctx.beginPath();
    ctx.arc(w * 0.16, -h * 0.08, Math.max(1, h * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFishMinigame() {
  if (game.state !== "reel" || !game.reel) return;
  const r = game.reel;
  const field = fishField();
  const x = field.x, y = field.y, w = field.w, h = field.h;
  const bx = field.bx, bw = field.bw;

  // подложка внизу экрана — как у прежней шкалы вываживания
  ctx.fillStyle = "#0d1b27";
  roundRect(x, y, w, h, 6);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Держи рыбку в белой зоне", bx, y + 30);

  ctx.textAlign = "right";
  ctx.font = "bold 16px Segoe UI, Arial";
  if (r.calmLeft > 0) {
    ctx.fillStyle = "#9fd8ff";
    ctx.fillText(`ПРИГОТОВЬСЯ… ${Math.ceil(r.calmLeft)}`, bx + bw, y + 29);
  } else {
    ctx.fillStyle = r.inside ? "#b8f28b" : "#ffd08a";
    ctx.fillText(r.inside ? "В ЗОНЕ" : "ВНЕ ЗОНЫ", bx + bw, y + 29);
  }

  // длинный прямоугольник-дорожка (плотный, с острыми углами)
  ctx.fillStyle = "#0b2233";
  roundRect(field.laneX, field.laneY, field.laneW, field.laneH, 2);
  ctx.fill();
  ctx.strokeStyle = "#2e536b";
  ctx.lineWidth = 2;
  roundRect(field.laneX, field.laneY, field.laneW, field.laneH, 2);
  ctx.stroke();

  // белая зона (непрозрачная, с острыми углами)
  const zx = field.laneX + FISHZONE.zoneW / 2 + r.zoneX * field.zoneRange;
  ctx.fillStyle = "#ffffff";
  roundRect(zx - FISHZONE.zoneW / 2, field.laneCY - FISHZONE.zoneH / 2, FISHZONE.zoneW, FISHZONE.zoneH, 2);
  ctx.fill();
  ctx.strokeStyle = r.inside ? "#5fd17a" : "#9fb6c6";
  ctx.lineWidth = 2;
  roundRect(zx - FISHZONE.zoneW / 2, field.laneCY - FISHZONE.zoneH / 2, FISHZONE.zoneW, FISHZONE.zoneH, 2);
  ctx.stroke();

  // рыбка
  const fx = field.laneX + FISHZONE.fishW / 2 + r.fishX * field.fishRange;
  drawFishIcon(
    fx, field.laneCY, FISHZONE.fishW, FISHZONE.fishH,
    r.fish ? r.fish.color : "#7fa33a",
    r.fishFace, 0, Math.sin(game.time * 4) * 2
  );

  // подсказка и прогресс поимки
  ctx.textAlign = "left";
  ctx.font = "13px Segoe UI, Arial";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("Зажми ЛКМ — зона едет вправо · отпусти — сама влево", bx, y + 117);
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(`Прогресс: ${Math.round(r.progress * 100)}%`, bx + bw, y + 117);

  const pbY = y + 124, pbH = 12;
  ctx.fillStyle = "#1c3348";
  roundRect(bx, pbY, bw, pbH, 6);
  ctx.fill();
  ctx.fillStyle = r.inside ? "#5fd17a" : "#57c7ff";
  roundRect(bx, pbY, Math.max(6, bw * r.progress), pbH, 6);
  ctx.fill();
}

// Пойманная рыбка висит на удочке после вытягивания
function drawHangingFish() {
  const hf = game.hangingFish;
  if (!hf || (game.state !== "result" && game.state !== "idle")) return;
  const tip = rodTip();
  const lift = Math.min(1, hf.t / 0.45);
  const ease = 1 - Math.pow(1 - lift, 3);
  const hangLen = 150 - 86 * ease + Math.sin(game.time * 3) * 2;
  const swayDeg = Math.sin(hf.t * 9) * 16 * Math.exp(-hf.t * 2.2) + Math.sin(game.time * 2.2) * 5;
  const rad = swayDeg * Math.PI / 180;
  // точка рта рыбки — на конце лески
  const mx = tip.x + Math.sin(rad) * hangLen;
  const my = tip.y + Math.cos(rad) * hangLen;

  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(mx, my);
  ctx.stroke();
  // крючок в рту
  ctx.strokeStyle = "rgba(235, 240, 245, 0.95)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(mx, my + 2, 4.5, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
  ctx.restore();

  // рыбка висит вертикально, ртом вверх, и покачивается на леске
  const w = 78, h = 44;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(-Math.PI / 2 - rad);
  if (fishSpriteReady) {
    ctx.imageSmoothingEnabled = false;
    const mouthX = w * 0.44;
    ctx.drawImage(fishImg, -mouthX, -h / 2, w, h);
  } else {
    // заглушка: сдвигаем так, чтобы рот был в (0,0)
    ctx.translate(-w * 0.3, 0);
    drawFishIcon(0, 0, w, h, hf.color, 1, 0, 0);
  }
  ctx.restore();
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
  drawFishermanShadow();

  if ((game.state === "reel" || game.state === "intro") && rigReady() && game.rigPose && game.rigMatrices) {
    drawRigFisherman();
    drawLineAndBobber();
  } else if (game.state === "intro") {
    // ждём загрузки частей рига — рыбака ещё нет на экране
  } else if (fullSheetReady) {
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

  drawHangingFish();
  drawBobber();
  drawFishMinigame();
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
    if (e.repeat) return;
    if (game.state === "reel") game.zoneHold = true;
    else handleAction();
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") game.zoneHold = false;
});
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (game.state === "reel") game.zoneHold = true;
  else handleAction();
});
window.addEventListener("pointerup", () => { game.zoneHold = false; });
window.addEventListener("pointercancel", () => { game.zoneHold = false; });
window.addEventListener("blur", () => { game.zoneHold = false; });

requestAnimationFrame(loop);
