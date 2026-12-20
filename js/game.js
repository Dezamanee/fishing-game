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
  state: "intro",       // intro | idle | casting | waiting | biting | missed | reel | result | bucket | leaving | away | village | shop | bait
  scene: "fishing",     // fishing | village | shop
  time: 0,              // общее время для анимаций
  stateTime: 0,         // время в текущем состоянии
  bobber: null,         // { x, y, startX, startY, targetX, targetY }
  waitFor: 2,
  biteLeft: 0,
  reel: null,           // активная мини-игра вываживания (создаётся в startReel)
  zoneHold: false,      // зажата ли кнопка (ЛКМ/ПРОБЕЛ) — белая зона едет вправо
  intro: { offsetX: C.fishing.introStartX, phase: 0 }, // выход рыбака на пирс при старте
  returnWalk: null,     // возврат на исходное место после поимки { offsetX, phase }
  stow: null,           // анимация «снять рыбку с удочки → донести до ведра → положить»
  bucketSplash: 0,      // таймер всплеска в ведре после броска рыбки
  bucketFish: [],       // улов в ведре (не больше 5 рыб)
  cabinetOpen: 0,       // 0..1 — шкафчик с уловом плавно выезжает у ведра
  hoverBucket: false,   // курсор наведён на ведро (кликабельно)
  bucketTaken: false,   // ведро взято/унесено с пирса
  cityHover: false,     // курсор наведён на значок города
  citySlide: 0,         // 0..1 — выдвижение вкладки города из левого края
  leave: null,          // анимация ухода в город { phase, t, offsetX, ... }
  arrive: null,         // анимация возвращения на озеро из деревни { phase, t, offsetX, ... }
  village: null,        // сцена деревни: { phase: enter|idle|leave|after, offsetX, phaseW, handPoint, bucketSwing }
  signHover: false,     // курсор на табличке «РЫБОЛОВ»
  lakeSignHover: false, // курсор на табличке «ОЗЕРО»
  shopDoorHover: false, // курсор на двери лавки
  shop: null,           // сцена рыболовной лавки: { phase, offsetX, items, carried, ... }
  storeHover: false,    // курсор на входе в обычный магазин в деревне
  storeSellerHover: false, // курсор на продавце обычного магазина
  storeShelfHover: false,  // курсор на полках обычного магазина
  storeItemHover: -1,   // товар под курсором в окне обычного магазина
  store: null,          // сцена обычного магазина: { phase, offsetX, sellerOpen, ... }
  pantry: {},           // купленные продукты из обычного магазина: { id: количество }
  groceriesBag: false,  // пакет с продуктами взят из обычного магазина
  hoverItem: -1,        // индекс товара на полке под курсором в магазине
  shopkeeperHover: false, // курсор на продавце за прилавком
  sellerHover: -1,      // товар под курсором в окне покупки у продавца
  hoverBait: false,     // курсор на кнопке прикормки (старая кнопка)
  pocket: [null, null], // мини-инвентарь в кармане: 2 ячейки для мелочей
  pocketOpen: false,
  hoverPocket: false,
  pocketSlotHover: -1,
  bait: null,           // анимация прикормки: { phase, variant, t, offsetX, rodDown, tubInHand, ... }
  baitFx: null,         // эффект прикормки на воде (крошки и частицы, 60 секунд)
  rigPose: null,        // текущая поза сочленённого рыбака
  rigMatrices: null,    // матрицы частей рига текущего кадра
  rigTip: null,         // экранные координаты кончика удочки рига
  standX: 0,            // смещение рыбака вдоль пирса после вываживания, px
  hangingFish: null,    // пойманная рыбка, висящая на удочке { name, color, t }
  caught: 0,
  money: 0,             // выручка за проданную рыбу
  shopExitHover: false,
  lastCatch: null,
  message: null,        // { text, color, left }
  face: { blinkLeft: 0, nextBlink: 2.0, surpriseT: 0, happyT: 0 }, // мимика: моргание, удивление, радость
  lostFx: null,         // анимация промаха/схода рыбы { kind, x, y, color, t, dur, drops }
  reaction: null,       // реакция рыбака на промах/сход { kind, t, dur }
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

// ---------- ИЗГИБ УДОЧКИ ПОД НАГРУЗКОЙ ----------
// Насколько сгибается удочка (в полных пикселях рига) в зависимости от нагрузки
function getRodBend() {
  if (game.state === "reel" && game.reel) {
    const r = game.reel;
    const tug = (r.effort || 0) * (0.5 + 0.5 * Math.sin((r.phase || 0) * 2));
    const wobble = Math.sin(game.time * 10) * 0.3 * ((r.effort || 0) + (r.pull || 0));
    return Math.max(0, 1.4 + 4.0 * (r.effort || 0) + 7.0 * (r.pull || 0) + 3.5 * tug + wobble);
  }
  if (game.state === "result" && game.hangingFish && !(game.stow && game.stow.taken)) {
    const hf = game.hangingFish;
    const lift = Math.min(1, (hf.t || 0) / 0.45);
    const weight = hf.weight || 0.5;
    const wobble = Math.sin(game.time * 3.2) * 0.3;
    return Math.max(0, (1.0 + Math.min(6.0, weight * 0.95)) * (0.35 + 0.65 * lift) + wobble);
  }
  return 0;
}

// Точка изогнутого кончика удочки в экранных координатах
function rodBentTipScreen(pose, matrices, bend) {
  const L = Math.hypot(RIG.tip.x - RIG.grip.x, RIG.tip.y - RIG.grip.y);
  const ax = (RIG.tip.x - RIG.grip.x) / L;
  const ay = (RIG.tip.y - RIG.grip.y) / L;
  // Перпендикуляр к удилищу вниз-вправо (в сторону воды/лески)
  const px = -ay, py = ax;
  const tipX = RIG.tip.x + px * bend;
  const tipY = RIG.tip.y + py * bend;
  const p = mApply(matrices.rod, tipX, tipY);
  const sp = fullToScreen(p);
  const fxs = poseFaceScaleX(pose);
  if (fxs !== 1) {
    const centerX = C.fisherman.x + pose.offsetX * C.fisherman.scale;
    sp.x = centerX + (sp.x - centerX) * fxs;
  }
  return sp;
}

// Рисуем изогнутое удилище в локальных координатах рига (до матрицы руки)
function drawRigRodBent(rodMatrix, bend) {
  const L = Math.hypot(RIG.tip.x - RIG.grip.x, RIG.tip.y - RIG.grip.y);
  const ax = (RIG.tip.x - RIG.grip.x) / L;
  const ay = (RIG.tip.y - RIG.grip.y) / L;
  const px = -ay, py = ax;
  const p0 = { x: RIG.grip.x, y: RIG.grip.y };
  const p2 = { x: RIG.tip.x + px * bend, y: RIG.tip.y + py * bend };
  const p1 = { x: p0.x + ax * L * 0.55, y: p0.y + ay * L * 0.55 };

  ctx.save();
  applyRigScreenBase(ctx);
  ctx.transform(rodMatrix[0], rodMatrix[1], rodMatrix[2], rodMatrix[3], rodMatrix[4], rodMatrix[5]);
  ctx.imageSmoothingEnabled = false;
  ctx.lineCap = "round";
  const curve = () => {
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  };
  // тёмный контур
  curve();
  ctx.strokeStyle = "#3a2513";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // дерево удилища
  curve();
  ctx.strokeStyle = "#a97642";
  ctx.lineWidth = 2.0;
  ctx.stroke();
  // светлый блик по верхней стороне
  curve();
  ctx.strokeStyle = "#d7a76c";
  ctx.lineWidth = 0.85;
  ctx.stroke();
  // колечки-секции у основания и ближе к концу
  ctx.fillStyle = "rgba(58, 37, 19, 0.55)";
  for (const t of [0.25, 0.5, 0.72]) {
    const q = 1 - t;
    const bx = q * q * p0.x + 2 * q * t * p1.x + t * t * p2.x;
    const by = q * q * p0.y + 2 * q * t * p1.y + t * t * p2.y;
    ctx.beginPath();
    ctx.arc(bx, by, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  // кончик с маленькой светлой точкой
  ctx.fillStyle = "#f4e3bd";
  ctx.beginPath();
  ctx.arc(p2.x, p2.y, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6b4524";
  ctx.beginPath();
  ctx.arc(p2.x, p2.y, 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Экранные координаты кончика удочки с учётом текущего поворота рук
function rodTip() {
  const f = C.fisherman;
  if ((game.state === "reel" || game.state === "intro" || game.state === "result") && game.rigTip) {
    const bend = getRodBend();
    if (bend > 0.05 && game.rigPose && game.rigMatrices) {
      return rodBentTipScreen(game.rigPose, game.rigMatrices, bend);
    }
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

// ---------- МИМИКА ПЕРСОНАЖА ----------
function updateFace(dt) {
  const fc = game.face;
  if (!fc || dt <= 0) return;
  fc.nextBlink -= dt;
  if (fc.nextBlink <= 0) {
    fc.blinkLeft = 0.14;
    // иногда моргает дважды подряд
    fc.nextBlink = Math.random() < 0.2 ? rand(0.24, 0.34) : rand(2.0, 5.0);
  }
  if (fc.blinkLeft > 0) fc.blinkLeft = Math.max(0, fc.blinkLeft - dt);
  if (fc.surpriseT > 0) {
    fc.surpriseT = Math.max(0, fc.surpriseT - dt);
    if (fc.surpriseT === 0 && (game.state === "result" || game.state === "bucket")) {
      fc.happyT = Math.max(fc.happyT, 1.6);
    }
  }
  if (fc.happyT > 0) fc.happyT = Math.max(0, fc.happyT - dt);
}

function getFaceExpression() {
  const fc = game.face || { blinkLeft: 0, surpriseT: 0, happyT: 0 };
  if (fc.surpriseT > 0) return "surprise";
  if (fc.happyT > 0) return "happy";
  if (game.reaction && (game.reaction.kind === "missed" || game.reaction.kind === "escape")) return "sad";
  if (game.state === "reel") return "focus";
  if (game.state === "biting") return "alert";
  if (game.state === "shop" && game.shop &&
      (game.shop.phase === "toCounter" || game.shop.phase === "sell")) {
    return "focus";
  }
  if (game.state === "bait" && game.bait &&
      (game.bait.phase === "throwStand" || game.bait.phase === "sprinkle")) {
    return "focus";
  }
  return "neutral";
}

// Пиксельная мимика поверх головы. offX/offY — смещение кадра (0 для рига, 96/56 для полного спрайта).
function drawFacePixels(offX, offY, expr, blink) {
  const BX = 14 + offX, BY = 33 + offY;
  const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(BX + x, BY + y, w, h); };
  const SKIN = "#EFBB8B", SHADE = "#D69A6B", BROW = "#3A2A20", WHITE = "#FCFAF0";
  const PUPIL = "#201A15", LINE = "#795339", DARK = "#393330", BEARD = "#A49A86";

  // Стираем исходные бровь и глаз, восстанавливая цвет кожи
  const clearEye = () => {
    R(10, 14, 2, 4, SHADE);
    R(12, 14, 4, 4, SHADE);
    R(16, 14, 3, 4, SKIN);
  };
  const brow = (style) => {
    if (style === "neutral") R(10, 14, 8, 1, BROW);
    else if (style === "up") R(10, 12, 8, 1, BROW);
    else if (style === "happy") R(10, 13, 8, 1, BROW);
    else if (style === "focus") { R(10, 13, 4, 1, BROW); R(14, 14, 4, 1, BROW); }
    else if (style === "sad") { R(10, 15, 3, 1, BROW); R(13, 13, 5, 1, BROW); }
  };

  if (expr === "neutral") {
    if (!blink) return;
    clearEye();
    brow("neutral");
    R(11, 16, 6, 1, BROW);
    return;
  }

  if (expr === "alert") {
    clearEye();
    brow("up");
    R(11, 13, 6, 1, LINE);
    R(11, 14, 6, 3, WHITE);
    R(14, 15, 3, 2, PUPIL);
    R(15, 15, 1, 1, "#FFFFFF");
    R(14, 20, 3, 2, PUPIL);
    R(15, 21, 1, 1, "#7A2E2A");
    return;
  }

  if (expr === "surprise") {
    clearEye();
    brow("up");
    R(11, 13, 6, 1, LINE);
    R(11, 14, 6, 4, WHITE);
    R(14, 15, 2, 2, PUPIL);
    R(15, 15, 1, 1, "#FFFFFF");
    // широко открытый рот «О»
    R(14, 19, 3, 3, PUPIL);
    R(15, 20, 1, 1, "#8C3B35");
    // поднятые от удивления брови-морщинки на лбу
    R(12, 10, 5, 1, "rgba(58,42,32,0.55)");
    return;
  }

  if (expr === "happy") {
    clearEye();
    brow("happy");
    // прищуренный довольный глаз
    R(11, 16, 1, 1, BROW);
    R(12, 15, 4, 1, BROW);
    R(16, 16, 1, 1, BROW);
    // улыбка
    R(13, 20, 1, 1, DARK);
    R(14, 21, 3, 1, DARK);
    R(17, 20, 1, 1, DARK);
    return;
  }

  if (expr === "focus") {
    if (blink) {
      clearEye();
      brow("focus");
      R(11, 16, 6, 1, BROW);
    } else {
      clearEye();
      brow("focus");
      R(11, 15, 1, 2, LINE);
      R(12, 16, 4, 1, WHITE);
      R(15, 16, 2, 1, PUPIL);
    }
    // напряжённо сжатые губы
    R(13, 21, 4, 1, DARK);
    return;
  }

  if (expr === "sad") {
    clearEye();
    brow("sad");
    if (blink) {
      R(11, 16, 6, 1, BROW);
    } else {
      R(11, 15, 1, 2, LINE);
      R(12, 15, 5, 2, WHITE);
      R(14, 16, 2, 2, PUPIL);
    }
    // опечаленный рот: уголки вниз
    R(14, 21, 3, 1, BEARD);
    R(14, 20, 3, 1, DARK);
    R(13, 21, 1, 1, DARK);
    R(17, 21, 1, 1, DARK);
  }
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
  game.returnWalk = null;
  game.stow = null;
  game.face.happyT = 0;
  game.face.surpriseT = 0;
  game.bucketSplash = 0;
  game.standX = 0;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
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
    launchTime: 0,
    angle: 0,      // угол вращения поплавка в полёте (полный оборот 360°)
    waterT: 0,     // время после приводнения (для погружения и всплытия)
    inWater: false
  };
  setState("casting");
}

function startReel() {
  const f = C.fishing;
  game.zoneHold = false;
  game.face.happyT = 0;
  game.face.surpriseT = 0;
  game.reel = {
    fish: pickFish(),
    progress: f.progressStart,
    zoneX: 0,
    zoneVel: 0,     // скорость белой зоны по дорожке, px/с
    calmLeft: 2.0,  // стартовые 2 секунды: рыбка стоит, прогресс и сход заморожены
    fishX: rand(0.35, 0.65),
    fishVX: 0,       // текущая скорость рыбки, px/с
    fishTargetVX: 0, // желаемая скорость по замыслу рыбки, px/с
    fishFace: 1,
    fishTurn: -1,    // >=0 — идёт анимация разворота (прогресс 0..1)
    fishTurnFrom: 1,
    fishTurnTo: 1,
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
    const isBig = weight >= 1.5;
    game.caught += 1;
    game.lastCatch = { name: fish.name, weight, color: fish.color, big: isBig };
    showMessage(`${fish.name} — ${weight.toFixed(2)} кг!`, isBig ? "#ffe28a" : "#b8f28b", 1.8);
    if (isBig) {
      game.face.surpriseT = 2.8;
      game.face.happyT = 0;
    } else {
      game.face.surpriseT = 0;
      game.face.happyT = 1.8;
    }
    addRipple(bx, by, 70, 0.7);
    game.hangingFish = { name: fish.name, color: fish.color, weight, t: 0 };
  } else {
    showMessage("Рыба сорвалась…", "#ffb3a8", 1.4);
    addRipple(bx, by, 55, 0.7);
    addRipple(bx + 14, by + 4, 35, 0.55);
    game.hangingFish = null;
    startLostFx("escape", bx, by, r && r.fish ? r.fish.color : "#4f7a4a");
    game.reaction = { kind: "escape", t: 0, dur: 1.0, offsetX: r && r.offsetX ? r.offsetX : 0 };
  }
  // после поимки/схода рыбак на риге шагает обратно к исходной точке
  game.standX = 0;
  game.stow = null;
  game.bucketSplash = 0;
  const retDist = r && typeof r.offsetX === "number" ? Math.abs(r.offsetX) : 0;
  const retSpeed = (C.fishing.returnSpeed || 36);
  const retDur = Math.max(C.fishing.returnMinTime || 1.3, retDist / retSpeed);
  game.returnWalk = retDist > 0.01
    ? { offsetX: r.offsetX, startOffset: r.offsetX, phase: 0, elapsed: 0, dur: retDur }
    : null;
  game.bobber = null;
  game.zoneHold = false;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
  setState("result");
  if (game.returnWalk && !game.reaction) updateReturnWalk(0);
}

// Запуск анимации потерянной рыбы (промах на поклёвке или сход при вываживании)
function startLostFx(kind, x, y, color) {
  const fx = {
    kind, x, y,
    color: color || "#7fa33a",
    t: 0,
    dur: kind === "missed" ? 1.5 : 1.4,
    drops: []
  };
  const n = kind === "missed" ? 5 : 10;
  for (let i = 0; i < n; i++) {
    fx.drops.push({ vx: rand(-78, 78), vy: rand(-175, -68), r: rand(1.2, 2.6) });
  }
  game.lostFx = fx;
}

// Промежуточная реакция рыбака на промах или сорвавшуюся рыбу
function updateReaction(dt) {
  const rx = game.reaction;
  if (!rx) return false;
  rx.t += dt;
  const t = rx.t;
  let pose;
  if (rx.kind === "missed") {
    const dur = rx.dur || 1.5;
    const jerk = t < 0.28 ? Math.sin((t / 0.28) * Math.PI) : 0;
    const slump = t > 0.55 ? Math.sin(Math.min(1, (t - 0.55) / 0.95) * Math.PI) : 0;
    pose = {
      offsetX: 0, facingLeft: false, phase: 0, stepAmp: 0.06,
      hipDrop: 1.5 * jerk + 1.5 * slump,
      lean0: -7 * jerk + 3 * slump,
      bend1: -2.5 * jerk + 2 * slump,
      bend2: -1.5 * jerk + 1 * slump,
      headTilt: 2.5 * jerk + 4 * slump,
      armR: -24 * jerk - 5 * slump,
      elbowR: -24 * jerk - 8 * slump,
      armL: -14 * jerk - 4 * slump,
      elbowL: -16 * jerk - 6 * slump,
      rod: 3 - 22 * jerk + 4 * slump
    };
    if (t >= dur) game.reaction = null;
  } else {
    const hitIn = Math.min(1, t / 0.22);
    const hit = t < 0.22 ? easeOutCubic(hitIn) : Math.max(0, 1 - (t - 0.22) / 0.55);
    pose = {
      offsetX: rx.offsetX || 0, facingLeft: false, phase: 0, stepAmp: 0.08,
      hipDrop: 1.2 * hit,
      lean0: -12 * hit,
      bend1: -4 * hit,
      bend2: -2 * hit,
      headTilt: -3 * hit,
      armR: -22 * hit,
      elbowR: -18 * hit,
      armL: -16 * hit,
      elbowL: -14 * hit,
      rod: 3 - 30 * hit
    };
    if (t >= (rx.dur || 1.0)) game.reaction = null;
  }
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  return true;
}

function handleAction() {
  if (game.state === "idle" || (game.state === "result" && game.stateTime > 0.35 && !game.returnWalk && !game.stow && !game.reaction)) {
    if (game.state === "result") game.message = null;
    cast();
  } else if (game.state === "biting") {
    startReel();
  }
}

// ---------- ВЕДРО И ИНВЕНТАРЬ УЛОВА ----------
function bucketGeometry() {
  const deckTop = C.fisherman.bottomY - 2;
  const baseY = deckTop + 3;
  return { x: 116, baseY, topY: baseY - 36 };
}

function bucketHitRect() {
  const g = bucketGeometry();
  return { x1: g.x - 36, x2: g.x + 38, y1: g.topY - 38, y2: g.baseY + 14 };
}

function pointInBucket(pt) {
  const r = bucketHitRect();
  return pt.x >= r.x1 && pt.x <= r.x2 && pt.y >= r.y1 && pt.y <= r.y2;
}

function pointInCabinet(pt) {
  const open = game.cabinetOpen || 0;
  return open > 0.05 && pt.x >= 14 && pt.x <= 390 && pt.y >= 98 && pt.y <= 244;
}

function bucketSeated() {
  const st = game.stow;
  return game.state === "bucket" && !!st && st.mode === "bucket" && st.phase === "seated";
}

function bucketFull() {
  return game.bucketFish.length >= 5;
}

function startBucketVisit() {
  if (game.state !== "idle" || !rigReady()) return;
  game.message = null;
  game.hangingFish = null;
  game.returnWalk = null;
  game.cityHover = false;
  game.bucketSplash = 0;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
  setState("bucket");
  game.stow = {
    mode: "bucket",
    phase: "layRod",
    t: 0,
    offsetX: 0,
    phaseW: 0,
    stepAmp: 0,
    taken: false,
    rodDown: false,
    fishAlpha: 0,
    invOpen: true
  };
  updateStow(0);
}

function closeBucketVisit() {
  const st = game.stow;
  if (!bucketSeated()) return;
  if (bucketFull()) {
    st.invOpen = false;
    return;
  }
  st.phase = "standUp";
  st.t = 0;
}

function drawBucketHover() {
  if (!game.hoverBucket || game.bucketTaken) return;
  if (!(game.state === "idle" || bucketSeated())) return;
  const g = bucketGeometry();
  const pulse = 0.65 + 0.25 * Math.sin(game.time * 6);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 226, 140, ${pulse.toFixed(3)})`;
  ctx.lineWidth = 2.5;
  roundRect(g.x - 34, g.topY - 36, 68, g.baseY - g.topY + 50, 12);
  ctx.stroke();
  ctx.restore();
}

// ---------- ВКЛАДКА ГОРОДА У ЛЕВОГО КРАЯ ----------
const CITY_TAB = { w: 132, h: 104, y: 238, collapsedX: -94, openX: 4 };

function cityTabX() {
  const s = Math.max(0, Math.min(1, game.citySlide || 0));
  const e = easeOutCubic(s);
  return CITY_TAB.collapsedX + (CITY_TAB.openX - CITY_TAB.collapsedX) * e;
}

function cityHitRect() {
  const x = cityTabX();
  return { x1: Math.max(0, x), x2: x + CITY_TAB.w, y1: CITY_TAB.y, y2: CITY_TAB.y + CITY_TAB.h };
}

function pointInCityTab(pt) {
  const r = cityHitRect();
  return pt.x >= r.x1 && pt.x <= r.x2 && pt.y >= r.y1 && pt.y <= r.y2;
}

function drawCityIcon(cx, cy) {
  ctx.save();
  ctx.fillStyle = "#10232b";
  roundRect(cx - 17, cy - 21, 34, 42, 6);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2;
  roundRect(cx - 17, cy - 21, 34, 42, 6);
  ctx.stroke();
  ctx.fillStyle = "#2c4a3a";
  ctx.fillRect(cx - 14, cy + 13, 28, 4);
  // домики по бокам
  ctx.fillStyle = "#d8c08e";
  ctx.fillRect(cx - 13, cy + 5, 8, 9);
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 5);
  ctx.lineTo(cx - 9, cy + 0);
  ctx.lineTo(cx - 3, cy + 5);
  ctx.closePath();
  ctx.fillStyle = "#b5563e";
  ctx.fill();
  ctx.fillStyle = "#d8c08e";
  ctx.fillRect(cx + 5, cy + 6, 9, 8);
  ctx.beginPath();
  ctx.moveTo(cx + 3, cy + 6);
  ctx.lineTo(cx + 9.5, cy + 2);
  ctx.lineTo(cx + 16, cy + 6);
  ctx.closePath();
  ctx.fillStyle = "#b5563e";
  ctx.fill();
  // церковь с золотым куполом
  ctx.fillStyle = "#efe6cf";
  ctx.fillRect(cx - 4, cy - 2, 8, 16);
  ctx.fillStyle = "#e0b24a";
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx, cy - 14);
  ctx.moveTo(cx - 2.5, cy - 12);
  ctx.lineTo(cx + 2.5, cy - 12);
  ctx.stroke();
  ctx.fillStyle = "#ffd86b";
  ctx.fillRect(cx - 1.5, cy + 3, 3, 5);
  ctx.fillStyle = "#1c2f3a";
  ctx.fillRect(cx - 11, cy + 9, 2, 3);
  ctx.fillRect(cx + 8, cy + 9, 2, 3);
  ctx.restore();
}

function drawCityTab() {
  const x = cityTabX(), y = CITY_TAB.y, w = CITY_TAB.w, h = CITY_TAB.h;
  const hover = game.cityHover && game.state === "idle";
  ctx.save();
  ctx.fillStyle = "rgba(5, 14, 20, 0.35)";
  roundRect(x + 5, y + 6, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#2f1d10";
  roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(x + 3, y + 3, w - 6, h - 6, 10);
  ctx.fill();
  ctx.fillStyle = "#3a2614";
  roundRect(x + 7, y + 7, w - 14, h - 14, 8);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hover ? "rgba(255, 226, 140, 0.95)" : "rgba(200, 149, 87, 0.55)";
  roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 11);
  ctx.stroke();

  const labelA = Math.max(0, Math.min(1, ((game.citySlide || 0) - 0.35) / 0.45));
  if (labelA > 0.02) {
    ctx.globalAlpha = labelA;
    ctx.textAlign = "center";
    ctx.fillStyle = "#f0dcb0";
    ctx.font = "bold 15px Segoe UI, Arial";
    ctx.fillText("ГОРОД", x + 48, y + 49);
    ctx.fillStyle = "#c9e2d2";
    ctx.font = "11px Segoe UI, Arial";
    ctx.fillText("клик — уйти", x + 47, y + 70);
    ctx.globalAlpha = 1;
  }
  const cx = x + w - 24, cy = y + h / 2;
  drawCityIcon(cx, cy);
  ctx.restore();
}

// ---------- ОТРИСОВКА ДЕРЕВНИ: ГЛАВНАЯ УЛИЦА ----------
function drawVillageFence(x1, x2, y) {
  ctx.save();
  const top = y - 24;
  ctx.strokeStyle = "#8a6a45";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y - 15);
  ctx.lineTo(x2, y - 15);
  ctx.moveTo(x1, y - 6);
  ctx.lineTo(x2, y - 6);
  ctx.stroke();
  for (let x = x1 + 4; x <= x2; x += 15) {
    const pg = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
    pg.addColorStop(0, "#9a7a52");
    pg.addColorStop(0.55, "#d6be97");
    pg.addColorStop(1, "#8f6c45");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x - 4, top + 3);
    ctx.lineTo(x, top);
    ctx.lineTo(x + 4, top + 3);
    ctx.lineTo(x + 4, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Указатель уменьшен и перенесён на задний план — на лужайку за дорогой
const VILLAGE_SIGN_XFORM = { x: 930, y: 580, scale: 0.68, poleX: 910, baseY: 616 };
const SHOP_SIGN_RAW = { x: 798, y: 372, w: 204, h: 66, tip: 32 };
const LAKE_SIGN_RAW = { x: 798, y: 448, w: 204, h: 66, tip: 32 };

function drawVillageSignBoard(raw, label, dir, hover) {
  // dir: +1 — стрелка вправо (лавка), -1 — стрелка влево (озеро)
  const x = raw.x, y = raw.y, w = raw.w, h = raw.h, tip = raw.tip;
  ctx.save();
  if (hover) {
    ctx.shadowColor = "rgba(255, 222, 130, 0.95)";
    ctx.shadowBlur = 20;
  }
  ctx.beginPath();
  if (dir > 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w + tip, y + h / 2);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x - tip, y + h / 2);
  }
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, hover ? "#fff0c2" : "#f3d9a4");
  bg.addColorStop(0.5, hover ? "#eccf8c" : "#e1bf80");
  bg.addColorStop(1, hover ? "#cfa566" : "#bd935a");
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = hover ? 5 : 4;
  ctx.strokeStyle = hover ? "#ffe08a" : "#5a381d";
  ctx.stroke();
  // прожилки и гвозди
  ctx.strokeStyle = "rgba(90, 56, 29, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 10); ctx.lineTo(x + w - 8, y + 10);
  ctx.moveTo(x + 8, y + h - 10); ctx.lineTo(x + w - 8, y + h - 10);
  ctx.stroke();
  for (const nx of [x + 15, x + w - 15]) {
    ctx.fillStyle = "#52341b";
    ctx.beginPath();
    ctx.arc(nx, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // надпись (можно в две строки через \n), всегда вписываем в прямоугольную часть доски
  const lines = label.split("\n");
  let fontSize = lines.length > 1 ? 24 : 32;
  const maxTextW = w - 28;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const setFont = (size) => { ctx.font = `bold ${size}px Segoe UI, Arial`; };
  setFont(fontSize);
  while (fontSize > 12 && lines.some((ln) => ctx.measureText(ln).width > maxTextW)) {
    fontSize -= 1;
    setFont(fontSize);
  }
  const lineH = lines.length > 1 ? fontSize + 2 : 0;
  const firstY = y + h / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((ln, i) => {
    const ty = firstY + i * lineH;
    if (hover) {
      ctx.fillStyle = "rgba(255, 245, 205, 0.7)";
      ctx.fillText(ln, x + w / 2 + 2, ty + 2);
    }
    ctx.fillStyle = "#3a2212";
    ctx.fillText(ln, x + w / 2, ty);
  });
  // засечки-стрелка
  ctx.strokeStyle = "rgba(90, 56, 29, 0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (dir > 0) {
    ctx.moveTo(x + w + 8, y + h / 2);
    ctx.lineTo(x + w + tip - 8, y + h / 2);
  } else {
    ctx.moveTo(x - tip + 8, y + h / 2);
    ctx.lineTo(x - 8, y + h / 2);
  }
  ctx.stroke();
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

function drawVillageSign() {
  const tr = VILLAGE_SIGN_XFORM;
  const poleX = tr.poleX, baseY = tr.baseY, topY = 342;
  ctx.save();
  ctx.translate(tr.x, tr.y);
  ctx.scale(tr.scale, tr.scale);
  ctx.translate(-tr.poleX, -tr.baseY);
  ctx.globalAlpha = 0.94;
  // тень от столба
  ctx.fillStyle = "rgba(20, 30, 18, 0.28)";
  ctx.beginPath();
  ctx.ellipse(poleX - 16, baseY + 2, 40, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // столб
  const pg = ctx.createLinearGradient(poleX - 7, 0, poleX + 7, 0);
  pg.addColorStop(0, "#4f341d");
  pg.addColorStop(0.4, "#8f6035");
  pg.addColorStop(0.72, "#c18a4f");
  pg.addColorStop(1, "#60401f");
  ctx.fillStyle = pg;
  roundRect(poleX - 6, topY, 12, baseY - topY, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(60, 38, 18, 0.4)";
  ctx.lineWidth = 1;
  for (const gx of [-2, 2]) {
    ctx.beginPath();
    ctx.moveTo(poleX + gx, topY + 8);
    ctx.lineTo(poleX + gx, baseY - 6);
    ctx.stroke();
  }
  // травка и камешек у основания
  ctx.fillStyle = "rgba(70, 100, 55, 0.8)";
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(poleX + i * 5, baseY + 1);
    ctx.quadraticCurveTo(poleX + i * 5 - 2, baseY - 7, poleX + i * 5 + 1, baseY - 13 - Math.abs(i));
    ctx.lineTo(poleX + i * 5 + 3, baseY + 1);
    ctx.closePath();
    ctx.fill();
  }
  // навершие столба
  ctx.fillStyle = "#4a2f18";
  ctx.beginPath();
  ctx.arc(poleX, topY - 4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c89557";
  ctx.beginPath();
  ctx.arc(poleX - 2, topY - 6, 4, 0, Math.PI * 2);
  ctx.fill();

  // две доски-стрелки: «РЫБОЛОВ» направо и «ОЗЕРО» налево
  const idle = game.village && game.village.phase === "idle";
  drawVillageSignBoard(SHOP_SIGN_RAW, "РЫБОЛОВНЫЙ\nМАГАЗИН", 1, idle && game.signHover);
  drawVillageSignBoard(LAKE_SIGN_RAW, "ОЗЕРО", -1, idle && game.lakeSignHover);
  ctx.restore();
}

// Вход в обычный (не рыболовный) магазин — вывеска «ПРОДУКТЫ» и дверь на доме справа
function drawVillageStorefront() {
  const hov = game.storeHover && game.village && game.village.phase === "idle";
  ctx.save();
  // вывеска
  const sx = 1074, sy = 496, sw = 108, sh = 26;
  ctx.fillStyle = "rgba(20, 12, 6, 0.3)";
  roundRect(sx + 3, sy + 4, sw, sh, 4);
  ctx.fill();
  ctx.fillStyle = hov ? "#3f6845" : "#2f5238";
  roundRect(sx, sy, sw, sh, 4);
  ctx.fill();
  ctx.strokeStyle = hov ? "#ffe08a" : "#c9a36a";
  ctx.lineWidth = hov ? 2.4 : 1.6;
  roundRect(sx, sy, sw, sh, 4);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 15px Segoe UI, Arial";
  ctx.fillStyle = "#fff3cf";
  ctx.fillText("ПРОДУКТЫ", sx + sw / 2, sy + sh / 2 + 1);
  ctx.textBaseline = "alphabetic";
  // полосатый навес
  const ay = 525, ah = 16, ax = 1072, aw = 114;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? "#f0e4c8" : "#4f7d51";
    ctx.beginPath();
    ctx.moveTo(ax + i * aw / 8, ay);
    ctx.lineTo(ax + (i + 1) * aw / 8, ay);
    ctx.lineTo(ax + (i + 1) * aw / 8 - 3, ay + ah);
    ctx.lineTo(ax + i * aw / 8 - 3, ay + ah);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(20, 12, 6, 0.28)";
  ctx.fillRect(ax - 4, ay + ah, aw + 2, 3);
  // витрина и дверь
  ctx.fillStyle = "#6b4a2c";
  roundRect(1078, 546, 24, 24, 2);
  ctx.fill();
  ctx.fillStyle = "#9ec5cf";
  roundRect(1080, 548, 20, 17, 1);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.fillRect(1083, 550, 4, 12);
  ctx.fillStyle = "#5a3a1e";
  roundRect(1108, 543, 42, 34, 2);
  ctx.fill();
  ctx.fillStyle = hov ? "#f0d27d" : "#c9a561";
  roundRect(1112, 547, 34, 26, 1);
  ctx.fill();
  ctx.fillStyle = "#6f4b28";
  ctx.fillRect(1113, 561, 32, 2);
  ctx.fillStyle = "#e6c06b";
  ctx.beginPath();
  ctx.arc(1138, 563, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (hov) {
    ctx.strokeStyle = "#ffe08a";
    ctx.shadowColor = "rgba(255, 224, 138, 0.85)";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.5;
    roundRect(VILLAGE_STORE_RECT.x, VILLAGE_STORE_RECT.y, VILLAGE_STORE_RECT.w, VILLAGE_STORE_RECT.h, 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVillageScene() {
  // небо
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, "#78b9e6");
  sky.addColorStop(0.62, "#bfe1f4");
  sky.addColorStop(1, "#eef5e6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // солнце
  ctx.fillStyle = "rgba(255, 244, 190, 0.22)";
  ctx.beginPath();
  ctx.arc(1082, 98, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 244, 190, 0.92)";
  ctx.beginPath();
  ctx.arc(1082, 98, 44, 0, Math.PI * 2);
  ctx.fill();
  drawClouds();

  // дальние холмы
  const far = ctx.createLinearGradient(0, 340, 0, 560);
  far.addColorStop(0, "rgba(178, 206, 218, 0.86)");
  far.addColorStop(0.6, "rgba(142, 176, 164, 0.9)");
  far.addColorStop(1, "rgba(120, 154, 120, 0.92)");
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, 565);
  ctx.lineTo(0, 440);
  ctx.quadraticCurveTo(160, 352, 350, 410);
  ctx.quadraticCurveTo(540, 466, 720, 392);
  ctx.quadraticCurveTo(900, 332, 1080, 420);
  ctx.quadraticCurveTo(1190, 466, 1280, 410);
  ctx.lineTo(W, 565);
  ctx.closePath();
  ctx.fill();
  // средние холмы
  ctx.fillStyle = "#709468";
  ctx.beginPath();
  ctx.moveTo(0, 575);
  ctx.lineTo(0, 480);
  ctx.quadraticCurveTo(220, 424, 450, 486);
  ctx.quadraticCurveTo(650, 530, 860, 466);
  ctx.quadraticCurveTo(1040, 416, 1280, 482);
  ctx.lineTo(W, 575);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(206, 226, 160, 0.22)";
  ctx.beginPath();
  ctx.ellipse(1020, 500, 210, 24, -0.06, 0, Math.PI * 2);
  ctx.fill();
  // дальние деревья на гребне
  for (let i = 0; i < 34; i++) {
    const x = 10 + i * (W - 20) / 33 + (bgHash(i + 4) - 0.5) * 14;
    const h = 18 + bgHash(i * 2.3 + 7) * 22;
    const base = 506 + bgHash(i + 13) * 10;
    if (bgHash(i * 1.7) > 0.4) drawFarPine(ctx, x, base, h, "#3b5c4c", "#547a60");
    else {
      ctx.fillStyle = "#4a6e55";
      ctx.beginPath();
      ctx.ellipse(x, base - h * 0.55, h * 0.36, h * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // трава / лужайка вдоль улицы
  const lawn = ctx.createLinearGradient(0, 512, 0, 650);
  lawn.addColorStop(0, "#85a66d");
  lawn.addColorStop(0.55, "#71955d");
  lawn.addColorStop(1, "#5f8550");
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 512, W, H - 512);
  // светлые пятна травы
  ctx.fillStyle = "rgba(196, 220, 146, 0.2)";
  for (const [ex, ey, rx, ry] of [[170, 545, 140, 16], [520, 552, 190, 18], [930, 540, 170, 16], [1210, 555, 130, 14]]) {
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // деревья только по краям и в промежутках между домами — не за крышами
  drawSpruce(ctx, 14, 580, 150);
  drawOak(ctx, 234, 579, 106, 0.35, false);
  drawBirch(ctx, 434, 579, 94, 0.55);
  drawBirch(ctx, 1034, 579, 92, 0.72);

  // большая церковь на заднем плане, за домами
  ctx.save();
  ctx.translate(704, 566);
  ctx.scale(2.8, 2.8);
  drawChurch(ctx, 0, 0, false);
  ctx.restore();

  // разные бревенчатые избы вдоль главной улицы
  const houses = [
    { x: 30, y: 577, w: 126, h: 82, variant: 0, wall: "#b88652", roof: "#7a4b33", roofPitch: 0.58, seed: 0.12 },
    { x: 262, y: 575, w: 108, h: 70, variant: 1, wall: "#a57a52", roof: "#62694f", roofPitch: 0.63, seed: 0.34 },
    { x: 462, y: 578, w: 126, h: 90, variant: 2, wall: "#c49a63", roof: "#8a5138", roofPitch: 0.56, seed: 0.56 },
    { x: 800, y: 576, w: 112, h: 76, variant: 3, wall: "#9c7550", roof: "#6f5a45", roofPitch: 0.64, seed: 0.78 },
    { x: 1060, y: 577, w: 138, h: 88, variant: 4, wall: "#b88a5c", roof: "#7b4e36", roofPitch: 0.55, seed: 0.91 }
  ];
  for (const hs of houses) drawHouse(ctx, hs);
  drawVillageStorefront();

  // заборчики вдоль дворов
  drawVillageFence(22, 202, 585);
  drawVillageFence(254, 412, 584);
  drawVillageFence(454, 638, 585);
  drawVillageFence(644, 790, 584);
  drawVillageFence(792, 962, 585);
  drawVillageFence(1052, 1254, 585);

  // главная улица (дорога)
  const roadTopL = 590, roadTopR = 584;
  const road = ctx.createLinearGradient(0, 584, 0, H);
  road.addColorStop(0, "#d7bc8b");
  road.addColorStop(0.45, "#c4a374");
  road.addColorStop(1, "#a9885a");
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(0, roadTopL);
  ctx.lineTo(W, roadTopR);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  // кромка дороги
  ctx.strokeStyle = "rgba(88, 66, 38, 0.35)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, roadTopL);
  ctx.lineTo(W, roadTopR);
  ctx.stroke();
  // колеи и полосы дороги
  ctx.strokeStyle = "rgba(105, 78, 46, 0.18)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 642);
  ctx.quadraticCurveTo(640, 630, 1280, 646);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 690);
  ctx.quadraticCurveTo(640, 678, 1280, 694);
  ctx.stroke();
  // камешки и пятна на дороге
  for (let i = 0; i < 92; i++) {
    const px = bgHash(i * 3.1 + 1) * W;
    const py = 596 + bgHash(i * 5.7 + 2) * (H - 604);
    const rx = 1.6 + bgHash(i * 2.3 + 3) * 3.6;
    const ry = rx * (0.35 + bgHash(i + 8) * 0.25);
    ctx.fillStyle = bgHash(i * 1.9 + 5) > 0.5
      ? "rgba(108, 84, 52, 0.22)"
      : "rgba(248, 232, 196, 0.28)";
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // травинки на обочине
  for (let i = 0; i < 70; i++) {
    const px = 6 + i * (W - 12) / 69 + (bgHash(i + 31) - 0.5) * 8;
    const edgeY = roadTopL + (roadTopR - roadTopL) * (px / W);
    const hh = 4 + bgHash(i * 2.7 + 4) * 7;
    ctx.strokeStyle = bgHash(i + 7) > 0.5 ? "rgba(48, 82, 42, 0.75)" : "rgba(82, 120, 60, 0.75)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, edgeY + 1);
    ctx.quadraticCurveTo(px + (bgHash(i * 3.3) - 0.5) * 4, edgeY - hh * 0.5, px + (bgHash(i * 4.1) - 0.5) * 6, edgeY - hh);
    ctx.stroke();
  }

  // указатель «МАГАЗИН»
  drawVillageSign();
}

function drawVillageHud() {
  ctx.save();
  ctx.fillStyle = "rgba(10, 20, 30, 0.52)";
  roundRect(24, 22, 292, 52, 14);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillText("Деревня — главная улица", 44, 55);

  let hint = "";
  if (game.village && game.village.phase === "idle") {
    if (game.signHover) hint = "РЫБОЛОВНЫЙ МАГАЗИН — продать улов и купить снасти";
    else if (game.lakeSignHover) hint = "ОЗЕРО — вернуться на причал";
    else if (game.storeHover) hint = "ОБЫЧНЫЙ МАГАЗИН «ПРОДУКТЫ» — зайти";
    else hint = "Указатель: «РЫБОЛОВНЫЙ МАГАЗИН» — лавка · «ОЗЕРО» — причал · дом справа — «ПРОДУКТЫ»";
  }
  else if (game.village && game.village.phase === "leave") hint = "Идёт в рыболовную лавку…";
  else if (game.village && game.village.phase === "toPier") hint = "Возвращается к озеру, на причал…";
  else if (game.village && game.village.phase === "toStore") hint = "Идёт в обычный магазин «Продукты»…";
  else if (game.village && game.village.phase === "fromStore") hint = "Выходит из магазина на улицу…";
  else if (game.village && game.village.phase === "after") hint = "Он ушёл в магазин";
  if (hint) {
    ctx.textAlign = "center";
    ctx.font = "20px Segoe UI, Arial";
    const tw = ctx.measureText(hint).width;
    ctx.fillStyle = "rgba(10, 20, 30, 0.5)";
    roundRect(W / 2 - tw / 2 - 18, H - 56, tw + 36, 38, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(hint, W / 2, H - 30);
  }
  ctx.restore();
}

// ---------- ОТРИСОВКА МАГАЗИНА ----------
function drawShopItemIcon(item, cx, cy, scale, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  const sc = scale == null ? 1 : scale;
  ctx.scale(sc, sc);
  const outline = "#3a2a1c";
  ctx.lineJoin = "round";

  if (item.kind === "bait") {
    ctx.fillStyle = "#d9b87d";
    ctx.strokeStyle = "#6b4a29";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(12, -14);
    ctx.lineTo(17, 15);
    ctx.quadraticCurveTo(0, 20, -17, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8a6338";
    roundRect(-10, -19, 20, 6, 2);
    ctx.fill();
    ctx.strokeStyle="#4d321b"; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(-7,-13); ctx.lineTo(-2,-8); ctx.moveTo(7,-13); ctx.lineTo(2,-8); ctx.stroke();
    ctx.fillStyle="#b88748";
    for (const [gx, gy] of [[-8,6],[4,-2],[8,10],[-3,12],[0,1]]) {
      ctx.beginPath(); ctx.arc(gx, gy, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle="#f2ddb0";
    ctx.beginPath(); ctx.ellipse(0, 3, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle="#8a5a2a";
    ctx.beginPath(); ctx.moveTo(7,3); ctx.lineTo(12,0); ctx.lineTo(12,6); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#5a3a20";
    ctx.beginPath(); ctx.arc(-4, 2.5, 1, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === "hook") {
    // Маленький металлический крючок без огромной картонной упаковки
    ctx.strokeStyle = "#56606a";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(2, 5);
    ctx.arc(-2.5, 5, 4.5, 0, Math.PI, false);
    ctx.lineTo(-7, 1.5);
    ctx.stroke();
    ctx.strokeStyle = "#d8e2e8";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(1.1, -5.5);
    ctx.lineTo(1.1, 4);
    ctx.arc(-2.5, 5, 3.3, 0.15, 2.4, false);
    ctx.stroke();
    ctx.strokeStyle = "#56606a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 1.5);
    ctx.lineTo(-4.2, -0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(2, -9, 2.2, 0, Math.PI * 2);
    ctx.stroke();
    if (item.n) {
      ctx.fillStyle = "#b2432e";
      ctx.beginPath();
      ctx.arc(8, -8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 5px Segoe UI, Arial";
      ctx.fillText(String(item.n), 8, -7.5);
      ctx.textBaseline = "alphabetic";
    }
  } else if (item.kind === "rod") {
    ctx.lineCap = "round";
    ctx.strokeStyle = item.color || "#b98a4e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-17, 17);
    ctx.lineTo(17, -17);
    ctx.stroke();
    ctx.strokeStyle = "#5f3f22";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-18, 18);
    ctx.lineTo(-9, 9);
    ctx.stroke();
    ctx.fillStyle = "#c9b27a";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-8, 10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(17, -17);
    ctx.lineTo(20, 6);
    ctx.stroke();
    ctx.fillStyle = "#d94a32";
    ctx.beginPath();
    ctx.arc(20, 8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(20, 9, 1.5, 0, Math.PI);
    ctx.fill();
  } else if (item.kind === "cap") {
    ctx.fillStyle = item.color || "#647c3d";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 5);
    ctx.quadraticCurveTo(-14, -14, 2, -14);
    ctx.quadraticCurveTo(14, -14, 16, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.quadraticCurveTo(23, 2, 21, 10);
    ctx.quadraticCurveTo(13, 12, 2, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d9b04a";
    ctx.beginPath();
    ctx.arc(1, -14, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,22,12,0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1, -12);
    ctx.lineTo(1, 4);
    ctx.stroke();
  } else if (item.kind === "hat") {
    ctx.fillStyle = item.color || "#e2c277";
    ctx.strokeStyle = "#5a4325";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 8, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, 7);
    ctx.quadraticCurveTo(-12, -12, 0, -15);
    ctx.quadraticCurveTo(12, -12, 11, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8a3b2a";
    ctx.fillRect(-11, 2, 22, 4);
    ctx.strokeStyle = "rgba(90,60,25,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-16, 8); ctx.quadraticCurveTo(0, 11, 16, 8);
    ctx.moveTo(-8, -2); ctx.quadraticCurveTo(0, 1, 8, -2);
    ctx.stroke();
  } else if (item.kind === "shirt") {
    ctx.fillStyle = item.color || "#b2432e";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -15); ctx.lineTo(-21, -9); ctx.lineTo(-17, 2); ctx.lineTo(-10, 0);
    ctx.lineTo(-10, 17); ctx.lineTo(10, 17); ctx.lineTo(10, 0);
    ctx.lineTo(17, 2); ctx.lineTo(21, -9); ctx.lineTo(10, -15);
    ctx.quadraticCurveTo(0, -7, -10, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(35,18,10,0.35)";
    ctx.lineWidth = 1.2;
    for (const lx of [-4, 3]) { ctx.beginPath(); ctx.moveTo(lx, -8); ctx.lineTo(lx, 16); ctx.stroke(); }
    for (const ly of [-2, 5, 12]) { ctx.beginPath(); ctx.moveTo(-9, ly); ctx.lineTo(9, ly); ctx.stroke(); }
    ctx.fillStyle = "#efe4ce";
    ctx.beginPath(); ctx.moveTo(-5, -15); ctx.lineTo(0, -8); ctx.lineTo(5, -15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f0dca8";
    for (const by of [-3, 4, 11]) { ctx.beginPath(); ctx.arc(0, by, 1.2, 0, Math.PI * 2); ctx.fill(); }
  } else if (item.kind === "tshirt") {
    ctx.fillStyle = item.color || "#efeae0";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -15); ctx.lineTo(-21, -7); ctx.lineTo(-17, 0); ctx.lineTo(-10, -3);
    ctx.lineTo(-10, 17); ctx.lineTo(10, 17); ctx.lineTo(10, -3);
    ctx.lineTo(17, 0); ctx.lineTo(21, -7); ctx.lineTo(9, -15);
    ctx.quadraticCurveTo(0, -8, -9, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#6b5f50";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -14);
    ctx.quadraticCurveTo(0, -7, 5, -14);
    ctx.stroke();
    ctx.fillStyle = "#4f7a8c";
    ctx.beginPath();
    ctx.ellipse(0, 4, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath(); ctx.moveTo(4,4); ctx.lineTo(7,1); ctx.lineTo(7,7); ctx.closePath(); ctx.fill();
  } else if (item.kind === "raincoat") {
    ctx.fillStyle = item.color || "#e2c03a";
    ctx.strokeStyle = "#5a4a1c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -13);
    ctx.quadraticCurveTo(-12, -22, 0, -22);
    ctx.quadraticCurveTo(12, -22, 8, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -13); ctx.lineTo(-19, -6); ctx.lineTo(-16, 2); ctx.lineTo(-12, 0);
    ctx.lineTo(-16, 18); ctx.lineTo(16, 18); ctx.lineTo(12, 0);
    ctx.lineTo(16, 2); ctx.lineTo(19, -6); ctx.lineTo(8, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(40,35,15,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, -14, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5a4a1c";
    for (const by of [-5, 2, 9]) {
      ctx.beginPath(); ctx.arc(0, by, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "rgba(60,50,15,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, 16); ctx.lineTo(8, 16); ctx.stroke();
  } else if (item.kind === "pants") {
    ctx.fillStyle = item.color || "#3f5877";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -15);
    ctx.lineTo(12, -15);
    ctx.lineTo(13, 2);
    ctx.lineTo(10, 18);
    ctx.lineTo(2, 18);
    ctx.lineTo(0, 2);
    ctx.lineTo(-2, 18);
    ctx.lineTo(-10, 18);
    ctx.lineTo(-13, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6b4a2c";
    ctx.fillRect(-12, -15, 24, 4);
    ctx.fillStyle = "#d9b04a";
    ctx.fillRect(-2, -15, 4, 4);
    ctx.strokeStyle = "rgba(20,30,40,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, -10); ctx.lineTo(-7, 16);
    ctx.moveTo(7, -10); ctx.lineTo(7, 16);
    ctx.stroke();
  } else if (item.kind === "chair") {
    if (item.style === "folding") {
      ctx.strokeStyle = "#6d747c";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-12, 18); ctx.lineTo(10, -2);
      ctx.moveTo(12, 18); ctx.lineTo(-10, -2);
      ctx.stroke();
      ctx.fillStyle = "#b5563e";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      roundRect(-15, -2, 30, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, -2);
      ctx.quadraticCurveTo(-9, -19, 2, -19);
      ctx.quadraticCurveTo(12, -19, 12, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.lineCap = "round";
      ctx.strokeStyle = "#3f2612";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-11, -19); ctx.lineTo(-11, 18);
      ctx.moveTo(11, -19); ctx.lineTo(11, 18);
      ctx.moveTo(-13, 8); ctx.lineTo(-13, 18);
      ctx.moveTo(13, 8); ctx.lineTo(13, 18);
      ctx.stroke();
      ctx.strokeStyle = "#c99055";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-11, -19); ctx.lineTo(-11, 18);
      ctx.moveTo(11, -19); ctx.lineTo(11, 18);
      ctx.moveTo(-13, 8); ctx.lineTo(-13, 18);
      ctx.moveTo(13, 8); ctx.lineTo(13, 18);
      ctx.stroke();
      ctx.fillStyle = "#cf9a5f";
      ctx.strokeStyle = "#3f2612";
      ctx.lineWidth = 2;
      roundRect(-15, 1, 30, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#3f2612";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-9, -16); ctx.lineTo(9, -16);
      ctx.moveTo(-9, -10); ctx.lineTo(9, -10);
      ctx.stroke();
      ctx.strokeStyle = "#e0af72";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-9, -16); ctx.lineTo(9, -16);
      ctx.moveTo(-9, -10); ctx.lineTo(9, -10);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShopkeeper() {
  const t = game.time || 0;
  const sp = game.shop;
  const bob = Math.sin(t * 1.6) * 1.2;
  const selling = sp && sp.phase === "sell";
  const nod = selling ? Math.sin(Math.min(1, sp.t / 1.6) * Math.PI * 2) * 3 : 0;
  const cx = 1200, cy = 352 + bob, hy = cy + nod;
  ctx.save();
  // туловище за прилавком
  ctx.fillStyle = "#4d6b5b";
  roundRect(cx - 46, cy + 26, 92, 150, 24);
  ctx.fill();
  // фартук
  ctx.fillStyle = "#d8c59c";
  roundRect(cx - 31, cy + 58, 62, 120, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,70,45,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#c3ad7e";
  roundRect(cx - 14, cy + 92, 28, 22, 4);
  ctx.fill();
  // шея
  ctx.fillStyle = "#d99a6c";
  ctx.fillRect(cx - 8, cy + 16, 16, 16);
  // голова
  ctx.fillStyle = "#efbb8b";
  ctx.beginPath();
  ctx.ellipse(cx, hy, 23, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a2a20";
  ctx.lineWidth = 2;
  ctx.stroke();
  // ухо
  ctx.fillStyle = "#efbb8b";
  ctx.beginPath();
  ctx.arc(cx - 23, hy + 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // волосы у виска
  ctx.fillStyle = "#5a3c25";
  ctx.beginPath();
  ctx.arc(cx + 17, hy - 2, 7, Math.PI * 0.5, Math.PI * 1.5);
  ctx.fill();
  // кепка: купол и козырёк
  const capGrad = ctx.createLinearGradient(cx - 24, hy - 30, cx + 20, hy - 8);
  capGrad.addColorStop(0, "#6c8a55");
  capGrad.addColorStop(0.55, "#4f6b3f");
  capGrad.addColorStop(1, "#3d5431");
  ctx.fillStyle = capGrad;
  ctx.strokeStyle = "#28341f";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 25, hy - 14);
  ctx.quadraticCurveTo(cx - 20, hy - 37, cx + 2, hy - 37);
  ctx.quadraticCurveTo(cx + 22, hy - 36, cx + 24, hy - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#405832";
  ctx.beginPath();
  ctx.ellipse(cx - 20, hy - 12, 17, 5.5, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#d8c59c";
  ctx.fillRect(cx - 24, hy - 17, 48, 4);
  ctx.fillStyle = "#6f8d57";
  ctx.beginPath();
  ctx.arc(cx + 1, hy - 37, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // глаза (смотрят влево, иногда моргает)
  const blink = (t % 3.7) < 0.12;
  if (blink) {
    ctx.strokeStyle = "#3a2a20";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 13, hy - 1); ctx.lineTo(cx - 5, hy - 1);
    ctx.moveTo(cx, hy - 1); ctx.lineTo(cx + 7, hy - 1);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.ellipse(cx - 9, hy - 2, 4, 3, 0, 0, Math.PI * 2); ctx.ellipse(cx + 3, hy - 2, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2a2018";
    ctx.beginPath(); ctx.arc(cx - 10.5, hy - 2, 1.7, 0, Math.PI * 2); ctx.arc(cx + 1.5, hy - 2, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  // брови
  ctx.strokeStyle = "#4a3424";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 15, hy - 8); ctx.lineTo(cx - 5, hy - 9);
  ctx.moveTo(cx - 1, hy - 9); ctx.lineTo(cx + 8, hy - 8);
  ctx.stroke();
  // нос
  ctx.fillStyle = "#d99a6c";
  ctx.beginPath();
  ctx.ellipse(cx - 10, hy + 4, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // густая борода
  const beardGrad = ctx.createLinearGradient(0, hy + 4, 0, hy + 52);
  beardGrad.addColorStop(0, "#6b4d35");
  beardGrad.addColorStop(0.6, "#573d2a");
  beardGrad.addColorStop(1, "#3e2b1d");
  ctx.fillStyle = beardGrad;
  ctx.strokeStyle = "#2f2116";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 22, hy + 6);
  ctx.quadraticCurveTo(cx - 27, hy + 28, cx - 12, hy + 43);
  ctx.quadraticCurveTo(cx - 1, hy + 54, cx + 13, hy + 41);
  ctx.quadraticCurveTo(cx + 25, hy + 27, cx + 21, hy + 6);
  ctx.quadraticCurveTo(cx + 11, hy + 20, cx, hy + 18);
  ctx.quadraticCurveTo(cx - 11, hy + 20, cx - 22, hy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // проседь в бороде
  ctx.strokeStyle = "rgba(190, 175, 150, 0.45)";
  ctx.lineWidth = 1.3;
  for (const [bx, by, ex, ey] of [[-14, 18, -13, 34], [-4, 24, -3, 42], [6, 22, 5, 39], [14, 15, 12, 30]]) {
    ctx.beginPath();
    ctx.moveTo(cx + bx, hy + by);
    ctx.quadraticCurveTo(cx + (bx + ex) / 2 - 2, hy + (by + ey) / 2, cx + ex, hy + ey);
    ctx.stroke();
  }
  // усы и улыбка поверх бороды
  ctx.strokeStyle = "#c9bfa9";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 16, hy + 9);
  ctx.quadraticCurveTo(cx - 6, hy + 14, cx + 6, hy + 8);
  ctx.stroke();
  ctx.strokeStyle = "#2f2116";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 8, hy + 16);
  ctx.quadraticCurveTo(cx - 1, hy + 20, cx + 5, hy + 15);
  ctx.stroke();
  ctx.restore();
}

// Прайс-лист на стене: базовая цена за килограмм и множители по размеру
function drawShopPriceBoard() {
  const x = 270, y = 234, w = 594, h = 302;
  ctx.save();
  ctx.fillStyle = "rgba(20, 12, 6, 0.25)";
  roundRect(x + 6, y + 8, w, h, 10);
  ctx.fill();
  ctx.fillStyle = "#3a2614";
  roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(x + 5, y + 5, w - 10, h - 10, 7);
  ctx.fill();
  const paper = ctx.createLinearGradient(0, y + 12, 0, y + h - 12);
  paper.addColorStop(0, "#f3e4c2");
  paper.addColorStop(0.55, "#e5cfa4");
  paper.addColorStop(1, "#d3b787");
  ctx.fillStyle = paper;
  roundRect(x + 12, y + 12, w - 24, h - 24, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 58, 29, 0.45)";
  ctx.lineWidth = 1.5;
  roundRect(x + 12, y + 12, w - 24, h - 24, 4);
  ctx.stroke();
  // шапка доски
  ctx.fillStyle = "#5a3a20";
  roundRect(x + 12, y + 12, w - 24, 36, 4);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 17px Segoe UI, Arial";
  ctx.fillStyle = "#f3dfb2";
  ctx.fillText("СКУПКА РЫБЫ · ЦЕНЫ ЗА КГ", x + w / 2, y + 31);
  ctx.textBaseline = "alphabetic";
  // строки с видами рыб
  const startY = y + 58, rowH = 38;
  C.fish.forEach((f, i) => {
    const ry = startY + i * rowH;
    if (i > 0) {
      ctx.strokeStyle = "rgba(105, 72, 38, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 28, ry);
      ctx.lineTo(x + w - 28, ry);
      ctx.stroke();
    }
    drawFishIcon(x + 48, ry + 15, 54, 30, f.color, 1, 0, 0);
    ctx.textAlign = "left";
    ctx.font = "bold 17px Segoe UI, Arial";
    ctx.fillStyle = "#382415";
    ctx.fillText(f.name, x + 88, ry + 16);
    ctx.font = "11px Segoe UI, Arial";
    ctx.fillStyle = "#7a5a3a";
    ctx.fillText(`${f.minWeight.toFixed(2)}–${f.maxWeight.toFixed(2)} кг`, x + 88, ry + 31);
    ctx.textAlign = "right";
    ctx.font = "bold 17px Segoe UI, Arial";
    ctx.fillStyle = "#6b2d1c";
    ctx.fillText(`${f.price} ₽/кг`, x + w - 26, ry + 21);
  });
  // примечание о размере
  ctx.strokeStyle = "rgba(105, 72, 38, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 254);
  ctx.lineTo(x + w - 28, y + 254);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "bold 11.5px Segoe UI, Arial";
  ctx.fillStyle = "#5c4026";
  ctx.fillText("Размер: мелкая ×0.8 · средняя ×1.0 · крупная ×1.25 · трофейная ×1.6", x + w / 2, y + 276);
  ctx.restore();
}

function drawShopShelves(sp) {
  const categoryNames = ["СНАСТИ", "УДОЧКИ · КЕПКИ", "ШЛЯПЫ · ОДЕЖДА", "ОДЕЖДА · СТУЛЬЯ"];
  for (let u = 0; u < 4; u++) {
    const ur = shopUnitRect(u);
    ctx.fillStyle = "rgba(20, 12, 8, 0.28)";
    roundRect(ur.x + 5, ur.y + 8, ur.w, ur.h, 8);
    ctx.fill();
    ctx.fillStyle = "#3a2614";
    roundRect(ur.x, ur.y, ur.w, ur.h, 8);
    ctx.fill();
    ctx.fillStyle = "#1f140b";
    ctx.fillRect(ur.x + 5, ur.y + 22, ur.w - 10, ur.h - 28);
    ctx.fillStyle = "#7a4d28";
    ctx.fillRect(ur.x + 2, ur.y + 2, ur.w - 4, 18);
    ctx.fillStyle = "#c89557";
    ctx.fillRect(ur.x + 2, ur.y + 2, ur.w - 4, 2);
    ctx.textAlign = "center";
    ctx.font = "bold 9px Segoe UI, Arial";
    ctx.fillStyle = "#f0dcb0";
    ctx.fillText(categoryNames[u], ur.x + ur.w / 2, ur.y + 15);
    for (const shelfY of [ur.y + 134, ur.y + 254]) {
      ctx.fillStyle = "#8f6039";
      ctx.fillRect(ur.x + 4, shelfY, ur.w - 8, 7);
      ctx.fillStyle = "rgba(255, 225, 175, 0.3)";
      ctx.fillRect(ur.x + 4, shelfY, ur.w - 8, 2);
    }
  }
  if (!sp) return;
  for (const it of sp.items) {
    const r = shopSlotRect(it.slot);
    ctx.fillStyle = "#120d08";
    roundRect(r.x, r.y, r.w, r.h, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 225, 175, 0.06)";
    roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 3);
    ctx.fill();
    if (it.taken) {
      ctx.strokeStyle = "rgba(140, 180, 140, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.cx, r.y + 46, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(150, 220, 150, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(r.cx - 7, r.y + 46);
      ctx.lineTo(r.cx - 1, r.y + 52);
      ctx.lineTo(r.cx + 8, r.y + 40);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = "9px Segoe UI, Arial";
      ctx.fillStyle = "rgba(200, 220, 200, 0.45)";
      ctx.fillText("куплено", r.cx, r.y + 86);
    } else {
      const hover = game.hoverItem === it.slot && sp.phase === "idle";
      if (hover) {
        ctx.fillStyle = "rgba(255, 220, 130, 0.12)";
        roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 3);
        ctx.fill();
      }
      drawShopItemIcon(it, r.cx, r.y + 43, shopItemScale(it, "shelf"), 0);
      ctx.textAlign = "center";
      ctx.font = "bold 9.5px Segoe UI, Arial";
      ctx.fillStyle = "#efe4ce";
      ctx.fillText(it.short, r.cx, r.y + 84);
      ctx.font = "9px Segoe UI, Arial";
      ctx.fillStyle = "#c9b078";
      ctx.fillText(`${it.price} ₽`, r.cx, r.y + 99);
      if (hover) {
        ctx.strokeStyle = "rgba(255, 226, 140, 0.95)";
        ctx.lineWidth = 2.5;
        roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4);
        ctx.stroke();
      }
    }
  }
}

function drawShopPlacedItems(sp) {
  if (!sp || !sp.placed) return;
  for (const p of sp.placed) {
    const it = p.item;
    const sc = p.scale;
    if (shopItemIsChair(it)) {
      ctx.save();
      ctx.fillStyle = "rgba(20,14,8,0.28)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 18 * sc, 13 * sc, 3.2 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawShopItemIcon(it, p.x, p.y, sc, p.rot || 0);
  }
}

// Общая дверь магазинов: открывается при выходе, за ней видна улица
const DOOR_OPEN_START_X = -55;
const DOOR_CENTER_X = (108 - C.fisherman.x) / C.fisherman.scale;
function interiorDoorOpenK(offsetX) {
  const raw = (DOOR_OPEN_START_X - offsetX) / (DOOR_OPEN_START_X - DOOR_CENTER_X);
  return easeInOutQuad(Math.max(0, Math.min(1, raw)));
}
function drawInteriorDoor(openK, hover) {
  const k = Math.max(0, Math.min(1, openK || 0));
  ctx.save();
  // проём и коробка
  ctx.fillStyle = "#3b2513";
  roundRect(34, 226, 148, 328, 8);
  ctx.fill();
  // внутренность проёма / улица за дверью
  ctx.save();
  ctx.beginPath();
  roundRect(42, 234, 132, 320, 6);
  ctx.clip();
  if (k > 0.01) {
    const sky = ctx.createLinearGradient(0, 234, 0, 554);
    sky.addColorStop(0, "#c7e6f5");
    sky.addColorStop(0.55, "#e9f3da");
    sky.addColorStop(0.56, "#9bb87d");
    sky.addColorStop(1, "#7b9863");
    ctx.fillStyle = sky;
    ctx.fillRect(42, 234, 132, 320);
    ctx.fillStyle = "rgba(116, 146, 108, 0.65)";
    ctx.beginPath();
    ctx.moveTo(42, 392);
    ctx.quadraticCurveTo(108, 350, 174, 390);
    ctx.lineTo(174, 434);
    ctx.lineTo(42, 434);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d7bf92";
    ctx.beginPath();
    ctx.moveTo(82, 554);
    ctx.lineTo(98, 414);
    ctx.lineTo(122, 414);
    ctx.lineTo(150, 554);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = "#5b3d23";
    ctx.fillRect(42, 234, 132, 320);
  }
  ctx.restore();
  // дверное полотно на петле слева: при открытии поворачивается ребром
  if (k < 0.995) {
    const leafScale = 1 - 0.84 * k;
    ctx.save();
    ctx.translate(42, 0);
    ctx.scale(leafScale, 1);
    ctx.translate(-42, 0);
    ctx.fillStyle = "#7a4d28";
    roundRect(42, 234, 132, 320, 6);
    ctx.fill();
    ctx.fillStyle = "#8f5f36";
    roundRect(54, 248, 108, 132, 4);
    ctx.fill();
    ctx.fillStyle = "#6d4828";
    roundRect(54, 394, 108, 146, 4);
    ctx.fill();
    const doorGlass = ctx.createLinearGradient(0, 256, 0, 372);
    doorGlass.addColorStop(0, "#bfe0f3");
    doorGlass.addColorStop(1, "#7ca6be");
    ctx.fillStyle = doorGlass;
    roundRect(64, 258, 88, 112, 3);
    ctx.fill();
    ctx.strokeStyle = "#3a2614";
    ctx.lineWidth = 3;
    ctx.strokeRect(64, 258, 88, 112);
    ctx.beginPath();
    ctx.moveTo(108, 258);
    ctx.lineTo(108, 370);
    ctx.stroke();
    ctx.fillStyle = "#e0b24a";
    ctx.beginPath();
    ctx.arc(154, 404, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5a371c";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  // наличник поверх полотна
  ctx.fillStyle = "#6b4424";
  ctx.fillRect(34, 226, 10, 328);
  ctx.fillRect(174, 226, 8, 328);
  ctx.fillRect(34, 226, 148, 10);
  ctx.fillStyle = "rgba(255, 232, 190, 0.25)";
  ctx.fillRect(38, 230, 3, 320);
  ctx.strokeStyle = "#28170c";
  ctx.lineWidth = 2;
  roundRect(34, 226, 148, 328, 4);
  ctx.stroke();
  // табличка «ВЫХОД» над дверью
  ctx.save();
  if (hover) {
    ctx.shadowColor = "rgba(255, 222, 130, 0.9)";
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = hover ? "#476b4a" : "#2f4a34";
  roundRect(62, 194, 92, 26, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hover ? "#ffe08a" : "#c89557";
  ctx.lineWidth = 2;
  roundRect(62, 194, 92, 26, 4);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 13px Segoe UI, Arial";
  ctx.fillStyle = "#f3e3bd";
  ctx.fillText("ВЫХОД", 108, 208);
  ctx.textBaseline = "alphabetic";
  if (hover) {
    ctx.shadowColor = "rgba(255, 222, 130, 0.9)";
    ctx.shadowBlur = 18;
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 4;
    roundRect(34, 226, 148, 328, 8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawShopScene() {
  const sp = game.shop;
  // стены
  const wall = ctx.createLinearGradient(0, 0, 0, 545);
  wall.addColorStop(0, "#cfb083");
  wall.addColorStop(0.55, "#dac39d");
  wall.addColorStop(1, "#b99a6f");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, 545);
  ctx.strokeStyle = "rgba(95, 65, 38, 0.14)";
  ctx.lineWidth = 2;
  for (let x = 24; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 44);
    ctx.lineTo(x, 534);
    ctx.stroke();
  }
  // потолочная балка
  ctx.fillStyle = "#5b3d23";
  ctx.fillRect(0, 0, W, 36);
  ctx.fillStyle = "#7a5330";
  ctx.fillRect(0, 36, W, 10);
  ctx.fillStyle = "rgba(20, 12, 6, 0.35)";
  ctx.fillRect(0, 46, W, 5);

  // вывеска над полками
  ctx.fillStyle = "#2f1d10";
  roundRect(424, 82, 372, 64, 10);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(427, 85, 366, 58, 8);
  ctx.fill();
  ctx.fillStyle = "#3a2614";
  roundRect(433, 91, 354, 46, 6);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2;
  roundRect(427, 85, 366, 58, 8);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "bold 24px Segoe UI, Arial";
  ctx.fillStyle = "#f0dcb0";
  ctx.fillText("РЫБОЛОВ · СКУПКА РЫБЫ", 610, 122);

  // дверь слева (открывается при выходе)
  drawInteriorDoor(sp ? sp.doorOpen || 0 : 0, shopCanExit() && game.shopDoorHover);
  // придверный коврик
  ctx.fillStyle = "#6d3b2c";
  ctx.beginPath();
  ctx.ellipse(150, 624, 96, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(230,200,150,0.35)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // пол
  const floor = ctx.createLinearGradient(0, 536, 0, H);
  floor.addColorStop(0, "#80603c");
  floor.addColorStop(0.5, "#6f4f2f");
  floor.addColorStop(1, "#573b22");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 536, W, H - 536);
  ctx.fillStyle = "#3f2a17";
  ctx.fillRect(0, 530, W, 8);
  ctx.strokeStyle = "rgba(45, 28, 14, 0.35)";
  ctx.lineWidth = 2;
  for (const py of [570, 612, 656, 700]) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(W, py);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(40, 25, 12, 0.22)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const px = 30 + i * 98;
    ctx.beginPath();
    ctx.moveTo(px, 570);
    ctx.lineTo(px - 16, 612);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 42, 612);
    ctx.lineTo(px + 24, 656);
    ctx.stroke();
  }
  // ковёр в центре зала
  ctx.fillStyle = "#7d342a";
  ctx.beginPath();
  ctx.ellipse(555, 652, 220, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(235, 205, 150, 0.35)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(555, 652, 192, 27, 0, 0, Math.PI * 2);
  ctx.stroke();

  // стеллажи с товарами
  drawShopShelves(sp);

  // у двери стоит только удочка; ведро рыбак несёт с собой к прилавку
  if (sp && sp.gearPlaced) {
    const img = rigImgs.rod, part = C.fisherman.rigParts.rod;
    if (img && img.naturalWidth && part) {
      ctx.save();
      ctx.translate(SHOP_GEAR.rodX, SHOP_GEAR.rodY);
      ctx.rotate(SHOP_GEAR.rodRot);
      ctx.scale(C.fisherman.scale, C.fisherman.scale);
      ctx.translate(-RIG.grip.x, -RIG.grip.y);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, part.x, part.y, part.w, part.h);
      ctx.restore();
    }
    if (sp.bucketPlaced) drawBucketAt(SHOP_GEAR.bucketX, SHOP_GEAR.bucketBaseY, true);
  }

  // продавец за прилавком
  drawShopkeeper();

  // прилавок
  ctx.fillStyle = "rgba(20, 14, 8, 0.3)";
  ctx.beginPath();
  ctx.ellipse(1110, 650, 180, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const counterWood = ctx.createLinearGradient(0, 486, 0, 650);
  counterWood.addColorStop(0, "#8c5c34");
  counterWood.addColorStop(0.6, "#704726");
  counterWood.addColorStop(1, "#4f3119");
  ctx.fillStyle = counterWood;
  roundRect(942, 486, 338, 164, 4);
  ctx.fill();
  ctx.strokeStyle = "#3b2513";
  ctx.lineWidth = 3;
  roundRect(942, 486, 338, 164, 4);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const px = 952 + i * 110;
    ctx.fillStyle = "rgba(35, 20, 10, 0.35)";
    ctx.fillRect(px, 500, 98, 132);
    ctx.strokeStyle = "rgba(205, 155, 95, 0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(px, 500, 98, 132);
  }
  // столешница
  const topWood = ctx.createLinearGradient(0, 466, 0, 488);
  topWood.addColorStop(0, "#d4a36a");
  topWood.addColorStop(0.45, "#b5804c");
  topWood.addColorStop(1, "#855830");
  ctx.fillStyle = topWood;
  roundRect(934, 466, 346, 22, 4);
  ctx.fill();
  ctx.strokeStyle = "#3b2513";
  ctx.lineWidth = 2;
  roundRect(934, 466, 346, 22, 4);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 232, 190, 0.35)";
  ctx.fillRect(940, 469, 334, 3);

  // Объёмная 3D-касса на столешнице (стоит справа, товары кладутся левее неё)
  const regX = 1076, regY = 442, regW = 112, regH = 30;
  const regSum = sp ? (shopPlacedTotal(sp) || sp.saleTotal || 0) : 0;
  ctx.save();
  // тень на столешнице
  ctx.fillStyle = "rgba(16, 10, 6, 0.35)";
  ctx.beginPath();
  ctx.ellipse(regX + regW / 2 + 7, regY + regH + 2, regW * 0.58, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // правая боковая грань корпуса
  ctx.fillStyle = "#1f262d";
  ctx.strokeStyle = "#11161b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(regX + regW, regY + 4);
  ctx.lineTo(regX + regW + 14, regY - 5);
  ctx.lineTo(regX + regW + 14, regY + regH - 11);
  ctx.lineTo(regX + regW, regY + regH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // верхняя грань корпуса
  ctx.fillStyle = "#4d5863";
  ctx.beginPath();
  ctx.moveTo(regX, regY);
  ctx.lineTo(regX + 14, regY - 9);
  ctx.lineTo(regX + regW + 14, regY - 9);
  ctx.lineTo(regX + regW, regY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // передняя панель с денежным ящиком
  const regGrad = ctx.createLinearGradient(0, regY, 0, regY + regH);
  regGrad.addColorStop(0, "#46525e");
  regGrad.addColorStop(0.45, "#333e48");
  regGrad.addColorStop(1, "#242c33");
  ctx.fillStyle = regGrad;
  roundRect(regX, regY, regW, regH, 4);
  ctx.fill();
  ctx.strokeStyle = "#11161b";
  ctx.lineWidth = 2.2;
  roundRect(regX, regY, regW, regH, 4);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.fillRect(regX + 5, regY + 3, regW - 10, 2);
  // линия денежного ящика
  ctx.strokeStyle = "rgba(10, 14, 18, 0.75)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(regX + 5, regY + 15);
  ctx.lineTo(regX + regW - 5, regY + 15);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(regX + 5, regY + 17, regW - 10, 1);
  // утопленная ручка-выемка ящика
  ctx.fillStyle = "#151b21";
  roundRect(regX + 36, regY + 8, 40, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = "#6c7b88";
  roundRect(regX + 39, regY + 9, 34, 2, 1);
  ctx.fill();
  // замочная скважина
  ctx.fillStyle = "#c7a45a";
  ctx.beginPath();
  ctx.arc(regX + 97, regY + 9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a2014";
  ctx.fillRect(regX + 96, regY + 9, 2, 5);
  // клавиатура на наклонной верхней грани (в перспективе)
  ctx.fillStyle = "#1b2228";
  ctx.beginPath();
  ctx.moveTo(regX + 20, regY - 6);
  ctx.lineTo(regX + 74, regY - 6);
  ctx.lineTo(regX + 82, regY - 1);
  ctx.lineTo(regX + 12, regY - 1);
  ctx.closePath();
  ctx.fill();
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      const kx = regX + 17 + c * 11 + r * 1.5;
      const ky = regY - 5.5 + r * 1.7;
      ctx.fillStyle = (c === 4 && r === 0) ? "#c77b4a" : "#8d9aa6";
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.lineTo(kx + 7, ky);
      ctx.lineTo(kx + 9, ky + 1.2);
      ctx.lineTo(kx + 2, ky + 1.2);
      ctx.closePath();
      ctx.fill();
    }
  }
  // поднятый дисплей с суммой (наклонный экран в объёме)
  ctx.fillStyle = "#1a2026";
  ctx.strokeStyle = "#0d1115";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(regX + 6, 412);
  ctx.lineTo(regX + 58, 405);
  ctx.lineTo(regX + 65, 399);
  ctx.lineTo(regX + 13, 406);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2c353e";
  ctx.beginPath();
  ctx.moveTo(regX + 58, 405);
  ctx.lineTo(regX + 65, 399);
  ctx.lineTo(regX + 63, 426);
  ctx.lineTo(regX + 56, 432);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const dispGrad = ctx.createLinearGradient(regX + 8, 411, regX + 58, 431);
  dispGrad.addColorStop(0, "#314145");
  dispGrad.addColorStop(1, "#19242a");
  ctx.fillStyle = dispGrad;
  ctx.beginPath();
  ctx.moveTo(regX + 7, 412);
  ctx.lineTo(regX + 57, 406);
  ctx.lineTo(regX + 56, 431);
  ctx.lineTo(regX + 8, 438);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#9fe08a";
  ctx.beginPath();
  ctx.moveTo(regX + 11, 414.5);
  ctx.lineTo(regX + 53, 409.5);
  ctx.lineTo(regX + 52.5, 427.5);
  ctx.lineTo(regX + 11.5, 433.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.beginPath();
  ctx.moveTo(regX + 12, 415);
  ctx.lineTo(regX + 26, 413.5);
  ctx.lineTo(regX + 16, 432);
  ctx.lineTo(regX + 12, 432.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#1d3a22";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 10px Consolas, monospace";
  ctx.save();
  ctx.translate(regX + 33, 421);
  ctx.rotate(-0.12);
  ctx.fillText(`${regSum} ₽`, 0, 0);
  ctx.restore();
  ctx.font = "bold 5px Segoe UI, Arial";
  ctx.fillText("ИТОГ", regX + 34, 431);
  ctx.textBaseline = "alphabetic";
  // чековый отсек справа сверху
  ctx.fillStyle = "#2a323a";
  roundRect(regX + 76, 427, 28, 15, 2);
  ctx.fill();
  ctx.strokeStyle = "#12171c";
  ctx.lineWidth = 1.5;
  roundRect(regX + 76, 427, 28, 15, 2);
  ctx.stroke();
  ctx.fillStyle = "#e8e2cf";
  ctx.fillRect(regX + 80, 418, 18, 10);
  ctx.fillStyle = "#9b9585";
  ctx.fillRect(regX + 83, 421, 11, 1);
  ctx.fillRect(regX + 83, 424, 8, 1);
  ctx.restore();

  // купленные предметы, поставленные у кассы
  drawShopPlacedItems(sp);
}

function drawShopCarriedItem() {
  const sp = game.shop;
  if (!sp || !sp.carried) return;
  drawShopItemIcon(sp.carried, sp.carryX, sp.carryY, sp.carryScale, sp.carryRot || 0);
}

function drawShopSalePanel(sp) {
  if (!sp || (sp.phase !== "counter" && sp.phase !== "sell" && sp.phase !== "sold")) return;
  const x = 250, y = 164, w = 620, h = 364;
  const sold = sp.phase === "sold";
  const items = sp.saleItems || bucketSaleInfo().items;
  const total = sp.saleItems ? sp.saleTotal : items.reduce((s, it) => s + it.price, 0);
  ctx.save();
  ctx.fillStyle = "rgba(16, 11, 7, 0.35)";
  roundRect(x + 6, y + 8, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#2f1d10";
  roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(x + 4, y + 4, w - 8, h - 8, 9);
  ctx.fill();
  const paper = ctx.createLinearGradient(0, y + 12, 0, y + h - 12);
  paper.addColorStop(0, "#f4e6c8");
  paper.addColorStop(1, "#dcc298");
  ctx.fillStyle = paper;
  roundRect(x + 10, y + 10, w - 20, h - 20, 6);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillStyle = "#382415";
  const title = sold ? "УЛОВ ПРОДАН" : (sp.phase === "sell" ? "РЫБОЛОВ ОЦЕНИВАЕТ УЛОВ" : "ВЕДРО С УЛОВОМ");
  ctx.fillText(title, x + 26, y + 38);
  if (sold) {
    ctx.textAlign = "right";
    ctx.font = "bold 16px Segoe UI, Arial";
    ctx.fillStyle = "#2f6b37";
    ctx.fillText(`+${total} ₽`, x + w - 26, y + 37);
  }
  ctx.strokeStyle = "rgba(105, 72, 38, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 22, y + 50);
  ctx.lineTo(x + w - 22, y + 50);
  ctx.stroke();

  const rowStart = y + 60, rowH = 43;
  if (!items.length) {
    ctx.textAlign = "center";
    ctx.font = "bold 20px Segoe UI, Arial";
    ctx.fillStyle = "#6b4c30";
    ctx.fillText("В ведре пока нет рыбы", x + w / 2, y + 168);
    ctx.font = "16px Segoe UI, Arial";
    ctx.fillStyle = "#7a5a3a";
    ctx.fillText("Налови улов на пирсе и возвращайся к рыболову", x + w / 2, y + 198);
  } else {
    items.slice(0, 5).forEach((it, i) => {
      const ry = rowStart + i * rowH;
      if (i > 0) {
        ctx.strokeStyle = "rgba(105, 72, 38, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 26, ry);
        ctx.lineTo(x + w - 26, ry);
        ctx.stroke();
      }
      drawFishIcon(x + 54, ry + 19, 54, 30, it.color, 1, 0, 0);
      ctx.textAlign = "left";
      ctx.font = "bold 16px Segoe UI, Arial";
      ctx.fillStyle = "#382415";
      ctx.fillText(it.name, x + 92, ry + 18);
      ctx.font = "12px Segoe UI, Arial";
      ctx.fillStyle = "#7a5a3a";
      ctx.fillText(`${it.weight.toFixed(2)} кг · ${it.sizeName} · ×${it.mult}`, x + 92, ry + 34);
      ctx.textAlign = "right";
      ctx.font = "bold 17px Segoe UI, Arial";
      ctx.fillStyle = "#6b2d1c";
      ctx.fillText(`${it.price} ₽`, x + w - 28, ry + 24);
    });
  }
  // итог
  ctx.strokeStyle = "rgba(105, 72, 38, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 22, y + 286);
  ctx.lineTo(x + w - 22, y + 286);
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.font = "16px Segoe UI, Arial";
  ctx.fillStyle = "#5c4026";
  const status = sold ? "Рыба продана, ведро пустое" : (sp.phase === "sell" ? "Считает вес и размер…" : "Клик по рыболову — продать улов");
  ctx.fillText(status, x + 26, y + 316);
  ctx.textAlign = "right";
  ctx.font = "bold 22px Segoe UI, Arial";
  ctx.fillStyle = "#382415";
  ctx.fillText(`Итого: ${total} ₽`, x + w - 26, y + 318);
  ctx.textAlign = "center";
  ctx.font = "14px Segoe UI, Arial";
  ctx.fillStyle = "#5c4026";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽`, x + w / 2, y + 346);
  ctx.restore();
}

function drawShopkeeperPrompt() {
  const sp = game.shop;
  if (!sp || sp.sellerOpen || !game.shopkeeperHover) return;
  if (!(sp.phase === "idle" || sp.phase === "counter" || sp.phase === "sold")) return;
  const total = bucketSaleInfo().total;
  const text = game.bucketFish.length > 0 ? `Продать улов — ${total} ₽` : "Товары продавца";
  ctx.save();
  ctx.font = "bold 16px Segoe UI, Arial";
  const tw = ctx.measureText(text).width;
  const bw = tw + 32, bh = 38;
  const x = Math.min(W - bw - 22, SHOPKEEPER_RECT.x + SHOPKEEPER_RECT.w / 2 - bw / 2);
  const y = 246;
  ctx.fillStyle = "rgba(28, 18, 10, 0.94)";
  roundRect(x, y, bw, bh, 9);
  ctx.fill();
  ctx.strokeStyle = "#ffd98a";
  ctx.lineWidth = 2;
  roundRect(x, y, bw, bh, 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + bw / 2 - 7, y + bh - 1);
  ctx.lineTo(x + bw / 2, y + bh + 9);
  ctx.lineTo(x + bw / 2 + 7, y + bh - 1);
  ctx.closePath();
  ctx.fillStyle = "rgba(28, 18, 10, 0.94)";
  ctx.fill();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffe6ad";
  ctx.fillText(text, x + bw / 2, y + bh / 2 + 1);
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

function drawShopSellerPanel(sp) {
  const p = SELLER_PANEL;
  ctx.save();
  ctx.fillStyle = "rgba(10, 8, 6, 0.42)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(12, 8, 5, 0.4)";
  roundRect(p.x + 6, p.y + 8, p.w, p.h, 14);
  ctx.fill();
  ctx.fillStyle = "#2f1d10";
  roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8, 11);
  ctx.fill();
  const paper = ctx.createLinearGradient(0, p.y + 10, 0, p.y + p.h - 10);
  paper.addColorStop(0, "#f4e6c8");
  paper.addColorStop(1, "#dfc69c");
  ctx.fillStyle = paper;
  roundRect(p.x + 10, p.y + 10, p.w - 20, p.h - 20, 7);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "bold 22px Segoe UI, Arial";
  ctx.fillStyle = "#382415";
  ctx.fillText("ТОВАРЫ ПРОДАВЦА", p.x + 26, p.y + 39);
  ctx.textAlign = "right";
  ctx.font = "bold 15px Segoe UI, Arial";
  ctx.fillStyle = "#6b2d1c";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽`, p.x + p.w - 64, p.y + 38);
  ctx.textAlign = "left";
  ctx.font = "13px Segoe UI, Arial";
  ctx.fillStyle = "#6b4c30";
  ctx.fillText("Клик по товару — продавец отдаст его, а рыбак положит у кассы", p.x + 26, p.y + 59);
  ctx.strokeStyle = "rgba(105, 72, 38, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x + 22, p.y + 68);
  ctx.lineTo(p.x + p.w - 22, p.y + 68);
  ctx.stroke();
  const cb = sellerCloseRect();
  ctx.fillStyle = "rgba(90, 56, 29, 0.16)";
  roundRect(cb.x, cb.y, cb.w, cb.h, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 56, 29, 0.55)";
  ctx.lineWidth = 1.5;
  roundRect(cb.x, cb.y, cb.w, cb.h, 6);
  ctx.stroke();
  ctx.strokeStyle = "#4a2d16";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cb.x + 10, cb.y + 10); ctx.lineTo(cb.x + cb.w - 10, cb.y + cb.h - 10);
  ctx.moveTo(cb.x + cb.w - 10, cb.y + 10); ctx.lineTo(cb.x + 10, cb.y + cb.h - 10);
  ctx.stroke();

  for (let i = 0; i < sp.items.length; i++) {
    const it = sp.items[i];
    const r = sellerItemRect(i);
    const hover = game.sellerHover === i && !it.taken;
    ctx.fillStyle = it.taken ? "rgba(110, 95, 75, 0.12)" : (hover ? "rgba(255, 220, 130, 0.45)" : "rgba(120, 80, 40, 0.09)");
    roundRect(r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    ctx.strokeStyle = hover ? "#b47d2c" : "rgba(120, 85, 45, 0.35)";
    ctx.lineWidth = hover ? 2.2 : 1.3;
    roundRect(r.x, r.y, r.w, r.h, 6);
    ctx.stroke();
    ctx.save();
    ctx.globalAlpha = it.taken ? 0.35 : 1;
    const panelIconScale = it.kind === "hook" ? 0.95 : (it.kind === "bait" ? 0.72 : shopItemScale(it, "shelf") * 0.55);
    drawShopItemIcon(it, r.x + 34, r.y + r.h / 2, panelIconScale, 0);
    ctx.restore();
    ctx.textAlign = "left";
    ctx.font = "bold 14px Segoe UI, Arial";
    ctx.fillStyle = it.taken ? "rgba(60, 45, 30, 0.55)" : "#382415";
    ctx.fillText(it.short, r.x + 64, r.y + 31, r.w - 72);
    ctx.font = "bold 14px Segoe UI, Arial";
    ctx.fillStyle = it.taken ? "rgba(60, 45, 30, 0.55)" : "#7a3d1d";
    ctx.fillText(it.taken ? "куплено" : `${it.price} ₽`, r.x + 64, r.y + 53);
    if (!it.taken && (game.money || 0) < it.price) {
      ctx.font = "11px Segoe UI, Arial";
      ctx.fillStyle = "#9a3d2c";
      ctx.fillText("не хватает денег", r.x + 64, r.y + 69, r.w - 72);
    }
  }
  ctx.restore();
}

function drawShopHud() {
  const sp = game.shop;
  ctx.save();
  drawShopSalePanel(sp);
  if (sp && sp.sellerOpen) drawShopSellerPanel(sp);
  else drawShopkeeperPrompt();
  if (game.message && !(sp && sp.sellerOpen)) {
    const a = Math.min(1, game.message.left / 0.3);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.font = "bold 34px Segoe UI, Arial";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(10, 20, 30, 0.75)";
    ctx.strokeText(game.message.text, W / 2, 130);
    ctx.fillStyle = game.message.color;
    ctx.fillText(game.message.text, W / 2, 130);
    ctx.restore();
  }
  ctx.fillStyle = "rgba(10, 20, 30, 0.56)";
  roundRect(24, 22, 372, 52, 14);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillText("Рыболовная лавка «Рыболов»", 44, 55);

  ctx.fillStyle = "rgba(10, 20, 30, 0.56)";
  roundRect(W - 354, 22, 330, 52, 14);
  ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.textAlign = "right";
  ctx.font = "bold 18px Segoe UI, Arial";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽ · В ведре: ${game.bucketFish.length}/5`, W - 42, 55);

  let hint = "";
  if (sp) {
    if (sp.phase === "enter") hint = "Входит в рыболовную лавку…";
    else if (sp.phase === "turnLeft" || sp.phase === "placeGear" || sp.phase === "turnRight") hint = game.bucketFish.length ? "Оставляет удочку у двери, ведро с уловом берёт с собой…" : "Оставляет удочку и ведро у двери…";
    else if (sp.phase === "toCounter") hint = "Несёт ведро с уловом к рыболову…";
    else if (sp.phase === "counter") hint = game.bucketFish.length ? "Клик по рыболову — продать улов" : "В ведре пусто — клик по рыболову откроет товары";
    else if (sp.phase === "sell") hint = "Рыболов оценивает улов: вес и размер…";
    else if (sp.phase === "sold") hint = "Улов продан! Нажми «Выйти в деревню» или на дверь";
    else if (sp.phase === "idle") {
      if (sp.sellerOpen) {
        if (game.sellerHover >= 0 && sp.items[game.sellerHover]) {
          const it = sp.items[game.sellerHover];
          hint = it.taken ? "Этот товар уже куплен" : `Купить у продавца: ${it.name} — ${it.price} ₽`;
        } else {
          hint = "Выбери товар у продавца · крестик или клик по продавцу — закрыть";
        }
      } else if (game.hoverItem >= 0 && sp.items[game.hoverItem]) {
        const it = sp.items[game.hoverItem];
        hint = `Купить: ${it.name} — ${it.price} ₽`;
      } else if (game.shopkeeperHover) {
        hint = game.bucketFish.length
          ? `Клик по продавцу — продать улов (${bucketSaleInfo().total} ₽)`
          : "Клик по продавцу — открыть товары";
      } else {
        hint = "Клик по товару на полке или по продавцу — купить · с уловом клик по продавцу — продать";
      }
    }
    else if (sp.phase === "walkToItem") hint = "Идёт к полке…";
    else if (sp.phase === "pickItem") hint = "Берёт предмет с полки…";
    else if (sp.phase === "toPocket") hint = "Кладёт покупку в карман…";
    else if (sp.phase === "carryToCounter") hint = sp.carried && shopItemIsChair(sp.carried) ? "Несёт стул двумя руками к кассе…" : "Несёт покупку к кассе…";
    else if (sp.phase === "placeItem") hint = sp.carried && shopItemIsChair(sp.carried) ? "Ставит стул возле кассы…" : "Кладёт предмет у кассы…";
    else if (sp.phase === "stepBack") hint = "Отходит от прилавка…";
    else if (sp.phase === "leave") hint = "Выходит из лавки в деревню…";
    if (game.shopDoorHover && shopCanExit()) hint = "Клик по двери — выйти в деревню";
  }
  const canExit = shopCanExit();
  if (hint) {
    ctx.textAlign = "center";
    ctx.font = "20px Segoe UI, Arial";
    const tw = ctx.measureText(hint).width;
    const hy = canExit ? H - 116 : H - 56;
    ctx.fillStyle = "rgba(10, 20, 30, 0.52)";
    roundRect(W / 2 - tw / 2 - 18, hy, tw + 36, 36, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(hint, W / 2, hy + 25);
  }
  if (canExit) {
    const b = SHOP_EXIT_BTN;
    ctx.fillStyle = game.shopExitHover ? "#8a5a30" : "#5a3a20";
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = game.shopExitHover ? "#ffe08a" : "#c89557";
    ctx.lineWidth = 2.5;
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.font = "bold 18px Segoe UI, Arial";
    ctx.fillStyle = "#f6e3bb";
    ctx.fillText("Выйти в деревню", W / 2, b.y + 29);
  }
  ctx.restore();
}

// ---------- ОБНОВЛЕНИЕ ----------
function update(dt) {
  game.time += dt;
  game.stateTime += dt;
  const prevBob = game.bobber ? { x: game.bobber.x, y: game.bobber.y } : null;

  updateFace(dt);
  if (game.pocketOpen && !(game.scene === "fishing" && game.state === "idle")) closePocket();

  if (game.message) {
    game.message.left -= dt;
    if (game.message.left <= 0) game.message = null;
  }

  // анимация потерянной рыбы (промах/сход)
  if (game.lostFx) {
    game.lostFx.t += dt;
    if (game.lostFx.t > game.lostFx.dur) game.lostFx = null;
  }

  // эффект прикормки на воде (60 секунд)
  if (game.baitFx) {
    game.baitFx.t += dt;
    if (game.baitFx.t >= game.baitFx.dur) game.baitFx = null;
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
  if (b && b.inWater) b.waterT = (b.waterT || 0) + dt;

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
        b.angle = 0;
        b.waterT = 0;
        b.inWater = false;
      }
    } else {
      // Реалистичный полёт по параболе: постоянная горизонтальная скорость,
      // вертикальная под гравитацией; место падения — пересечение с уровнем воды.
      // Поплавок за время полёта делает полный оборот 360° и к воде подходит вертикально.
      const ft = game.stateTime - b.launchTime;
      const t = Math.min(ft, b.flightTime);
      b.x = b.startX + b.vx * t;
      b.y = b.startY + b.vy * t + 0.5 * b.gravity * t * t;
      const flyP = Math.min(1, ft / b.flightTime);
      const spinP = Math.min(1, flyP / 0.82);
      b.angle = Math.PI * 2 * easeInOutQuad(spinP);
      if (ft >= b.flightTime) {
        b.x = b.targetX;
        b.y = b.targetY;
        b.angle = 0;
        b.inWater = true;
        b.waterT = 0;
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
      showMessage("Ушла…", "#ffd08a", 1.4);
      const bx = b ? b.x : C.scene.pierRightX + 300;
      const by = b ? b.y : C.scene.bobberY;
      addRipple(bx, by, 58, 0.65);
      addRipple(bx - 10, by + 3, 36, 0.5);
      startLostFx("missed", bx, by, pickFish().color);
      game.reaction = { kind: "missed", t: 0, dur: 1.5 };
      game.bobber = null;
      setState("result");
    }
  } else if (game.state === "reel") {
    updateReelGame(dt);
  } else if (game.state === "result") {
    const reacting = updateReaction(dt);
    const walkingBack = reacting ? false : updateReturnWalk(dt);
    // после возврата на место — снять рыбку с удочки и убрать её в ведро
    if (!walkingBack && !game.stow && game.hangingFish && game.state === "result") {
      if (rigReady()) {
        game.stow = {
          phase: "take",
          t: 0,
          taken: false,
          offsetX: 0,
          phaseW: 0,
          stepAmp: 0,
          fishX: 0,
          fishY: 0,
          fishRot: -Math.PI / 2,
          fishScale: 1,
          fishAlpha: 1,
          dropStart: false,
          splashDone: false,
          fishStored: false,
          rodDown: false
        };
      } else {
        game.hangingFish = null;
      }
    }
    if (game.stow) updateStow(dt);
    if (game.state === "result" && game.stateTime > 1.6 && !game.returnWalk && !game.stow && !game.reaction) {
      game.rigPose = null;
      game.rigMatrices = null;
      game.rigTip = null;
      setState("idle");
    }
  } else if (game.state === "bucket") {
    if (game.stow) updateStow(dt);
  } else if (game.state === "leaving") {
    updateLeave(dt);
  } else if (game.state === "arriving") {
    updateArrive(dt);
  } else if (game.state === "village") {
    updateVillage(dt);
  } else if (game.state === "shop") {
    updateShop(dt);
  } else if (game.state === "store") {
    updateStore(dt);
  } else if (game.state === "bait") {
    updateBait(dt);
  }

  if (game.bucketSplash > 0) {
    game.bucketSplash = Math.max(0, game.bucketSplash - dt);
  }
  // Шкафчик с уловом выезжает, когда рыбак подходит к ведру, и закрывается при уходе
  const stCur = game.stow;
  let nearBucket = false;
  if (stCur) {
    if (stCur.mode === "bucket") nearBucket = stCur.phase === "seated" && stCur.invOpen !== false;
    else if (stCur.phase === "drop") nearBucket = true;
    else if ((stCur.phase === "walk" || stCur.phase === "back") && stCur.offsetX < -28) nearBucket = true;
  }
  const cabTarget = nearBucket ? 1 : 0;
  game.cabinetOpen += (cabTarget - game.cabinetOpen) * (1 - Math.exp(-dt * 7.5));
  if (Math.abs(game.cabinetOpen - cabTarget) < 0.004) game.cabinetOpen = cabTarget;

  // Вкладка города выдвигается при наведении
  const cityTarget = (game.scene === "fishing" && game.cityHover && game.state === "idle") ? 1 : 0;
  game.citySlide += (cityTarget - game.citySlide) * (1 - Math.exp(-dt * 10));
  if (Math.abs(game.citySlide - cityTarget) < 0.004) game.citySlide = cityTarget;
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
  elbowL: { x: 17, y: 77 },
  grip: { x: 40, y: 97 },
  tip: { x: 115, y: 21 },
  knee: { x: 23, y: 129 },
  thighLen: 23,
  shinLen: 24,
  bootX: 13,
  bootY: 153
};
// Удочка за спиной: идёт вдоль спины от пояса вверх за плечо, прилегая к силуэту
const ROD_BACK_DEG = -48;
const ROD_BACK_ANCHOR = { x: 16, y: 96 };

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

// Масштаб отражения рига по X: -1 — смотрит влево, +1 — вправо,
// промежуточные значения — плавный разворот персонажа.
function poseFaceScaleX(pose) {
  if (!pose) return 1;
  let fxs = pose.faceScaleX != null ? pose.faceScaleX : (pose.facingLeft ? -1 : 1);
  if (fxs !== 1 && Math.abs(fxs) < 0.03) fxs = fxs < 0 ? -0.03 : 0.03;
  return fxs;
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
  const backK = Math.max(0, Math.min(1, pose.rodOnBack || 0));
  let rod;
  if (backK > 0) {
    const backPoint = mApply(backMid, ROD_BACK_ANCHOR.x, ROD_BACK_ANCHOR.y);
    const ax = grip.x + (backPoint.x - grip.x) * backK;
    const ay = grip.y + (backPoint.y - grip.y) * backK;
    const backAngle = pose.rodBackAngle != null ? pose.rodBackAngle : ROD_BACK_DEG;
    // Наклон корпуса (lean0 + bend1): удочка за спиной поворачивается вместе со спиной,
    // поэтому при наклоне прилегает к ней, а не остаётся вертикальной.
    const torsoDeg = Math.atan2(backMid[1], backMid[0]) * 180 / Math.PI;
    const backAngleFollowing = backAngle + (torsoDeg - 3);
    const ang = pose.rod + (backAngleFollowing - pose.rod) * backK;
    rod = mMul(mMul(mTrans(ax, ay), mRot(ang)), mTrans(-RIG.grip.x, -RIG.grip.y));
  } else {
    rod = mMul(mMul(mTrans(grip.x, grip.y), mRot(pose.rod)), mTrans(-RIG.grip.x, -RIG.grip.y));
  }
  const tipFull = mApply(rod, RIG.tip.x, RIG.tip.y);

  const hipX = RIG.hip.x + pose.offsetX;
  const hipY = RIG.hip.y + pose.hipDrop;
  const stride = Math.sin(pose.phase || 0) * 8 * (pose.stepAmp || 0);
  const liftR = Math.max(0, Math.cos(pose.phase || 0)) * 4.5 * (pose.stepAmp || 0);
  const liftL = Math.max(0, -Math.cos(pose.phase || 0)) * 4.5 * (pose.stepAmp || 0);

  const vecRotDeg = (vx, vy) => Math.atan2(-vx, vy) * 180 / Math.PI;
  const makeLeg = (bootX, lift, tilt) => {
    const bootY = RIG.bootY - lift;
    const ik = solveLegIK(hipX, hipY, bootX + 10, bootY);
    const thigh = mAround(root, RIG.hip, ik.thighDeg);
    const shin = mAround(thigh, RIG.knee, ik.shinDeg - ik.thighDeg);
    const boot = mMul(mMul(mTrans(bootX, bootY), mRot(tilt)), mTrans(-RIG.bootX, -RIG.bootY));
    return { thigh, shin, boot };
  };
  const footL = RIG.bootX + pose.offsetX - stride + (pose.footOffsetL || 0);
  const legL = makeLeg(footL, liftL, -8 * (liftL / 4.5));
  let legR;
  const kneelK = Math.max(0, Math.min(1, pose.kneel || 0));
  if (kneelK > 0.0001) {
    // Обычная нога (ИК) и поза «колено на настиле»: плавно смешиваем по kneelK
    const baseBootX = RIG.bootX + pose.offsetX + stride;
    const baseBootY = RIG.bootY - liftR;
    const ikN = solveLegIK(hipX, hipY, baseBootX + 10, baseBootY);
    const thN = ikN.thighDeg * Math.PI / 180;
    const shN = ikN.shinDeg * Math.PI / 180;
    const kneeN = { x: hipX - Math.sin(thN) * RIG.thighLen, y: hipY + Math.cos(thN) * RIG.thighLen };
    const ankleN = { x: kneeN.x - Math.sin(shN) * RIG.shinLen, y: kneeN.y + Math.cos(shN) * RIG.shinLen };
    // Колено вперёд на настил, голень назад, носок подвёрнут
    const kneeT = { x: hipX + 16, y: Math.min(167, hipY + 19) };
    const ankleT = { x: kneeT.x - 22, y: kneeT.y + 1 };
    const knee = { x: kneeN.x + (kneeT.x - kneeN.x) * kneelK, y: kneeN.y + (kneeT.y - kneeN.y) * kneelK };
    const ankle = { x: ankleN.x + (ankleT.x - ankleN.x) * kneelK, y: ankleN.y + (ankleT.y - ankleN.y) * kneelK };
    const thighDeg = vecRotDeg(knee.x - hipX, knee.y - hipY);
    const shinDeg = vecRotDeg(ankle.x - knee.x, ankle.y - knee.y);
    const thigh = mAround(root, RIG.hip, thighDeg);
    const shin = mAround(thigh, RIG.knee, shinDeg - thighDeg);
    const bootTilt = -8 * (liftR / 4.5) * (1 - kneelK) + 180 * kneelK;
    const bootPivotX = baseBootX + (ankleT.x + 2 - baseBootX) * kneelK;
    const bootPivotY = baseBootY + (171 - baseBootY) * kneelK;
    const boot = mMul(mMul(mTrans(bootPivotX, bootPivotY), mRot(bootTilt)), mTrans(-RIG.bootX, -RIG.bootY));
    legR = { thigh, shin, boot };
  } else {
    legR = makeLeg(RIG.bootX + pose.offsetX + stride, liftR, -8 * (liftR / 4.5));
  }

  let tipScreen = fullToScreen(tipFull);
  const fxs = poseFaceScaleX(pose);
  if (fxs !== 1) {
    const centerX = C.fisherman.x + pose.offsetX * C.fisherman.scale;
    tipScreen = { x: centerX + (tipScreen.x - centerX) * fxs, y: tipScreen.y };
  }

  return {
    matrices: {
      backLow, backMid, backTop, head,
      rUpper, rLower, lUpper, lLower, rod,
      thighR: legR.thigh, shinR: legR.shin, bootR: legR.boot,
      thighL: legL.thigh, shinL: legL.shin, bootL: legL.boot
    },
    tipFull,
    tipScreen
  };
}

// Поза шагающего рига (ходьба по пирсу): у места шаг плавно затихает
function computeWalkPose(offsetX, phase, facingLeft) {
  const remaining = Math.abs(offsetX);
  const settle = Math.min(1, remaining / 26);
  const amp = 0.15 + 0.85 * settle;
  const swing = Math.sin(phase);
  const pose = {
    offsetX,
    facingLeft: !!facingLeft,
    hipDrop: 0.9 * Math.abs(Math.cos(phase)) * amp,
    lean0: 3 * settle,
    bend1: 1 * settle,
    bend2: 0.5 * settle,
    headTilt: 0,
    armR: 0,
    elbowR: 0,
    armL: 0,
    elbowL: 0,
    rod: -3 * settle + swing * 1.5 * amp,
    phase,
    stepAmp: amp
  };
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
}

// Возвращение из деревни на озеро: входит слева с ведром в руке и удочкой за спиной,
// ставит ведро на место у пирса, снимает удочку со спины и доходит до места ловли.
const ARRIVE_START_X = C.fishing.introStartX;
const ARRIVE_BUCKET_X = -84.5; // там же, где рыбак берёт ведро при уходе (STOW_TO_BUCKET_X)
const ARRIVE_WALK_SPEED = 105;

function updateArrive(dt) {
  const ar = game.arrive;
  if (!ar) return;
  const setPose = (pose) => {
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    return built;
  };

  if (ar.phase === "walkIn") {
    if (dt > 0) {
      if (!rigReady()) return;
      ar.offsetX = Math.min(ARRIVE_BUCKET_X, ar.offsetX + ARRIVE_WALK_SPEED * dt);
      ar.phaseW += dt * 9.4;
      ar.t += dt;
      if (ar.offsetX >= ARRIVE_BUCKET_X - 0.001) {
        ar.offsetX = ARRIVE_BUCKET_X;
        ar.phase = "turnToBucket";
        ar.t = 0;
      }
    }
    if (ar.phase === "walkIn") {
      const swing = Math.sin(ar.phaseW);
      const settle = Math.min(1, Math.abs(ar.offsetX - ARRIVE_BUCKET_X) / 22);
      const amp = 0.3 + 0.7 * settle;
      const pose = {
        offsetX: ar.offsetX,
        facingLeft: false,
        hipDrop: 0.9 * Math.abs(Math.cos(ar.phaseW)) * amp + 0.6,
        lean0: 2.4,
        bend1: 0.8,
        bend2: 0.4,
        headTilt: 0,
        armR: swing * 9 * amp,
        elbowR: -8,
        armL: -4 + swing * 4,
        elbowL: -10,
        rod: ROD_BACK_DEG,
        rodBackAngle: ROD_BACK_DEG,
        rodOnBack: 1,
        phase: ar.phaseW,
        stepAmp: amp
      };
      const built = setPose(pose);
      ar.handPoint = rigLeftHandPoint(pose, built.matrices);
      ar.bucketSwing = swing * 0.06;
    }
    return;
  }

  if (ar.phase === "turnToBucket") {
    const dur = 0.24;
    const p = Math.min(1, ar.t / dur);
    ar.t += dt;
    const e = easeInOutQuad(p);
    const pose = {
      offsetX: ARRIVE_BUCKET_X,
      facingLeft: true,
      faceScaleX: 1 - 2 * e,
      hipDrop: 0.6,
      lean0: 2.4,
      bend1: 0.8,
      bend2: 0.4,
      headTilt: 0,
      armR: 4,
      elbowR: -10,
      armL: -10,
      elbowL: -14,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setPose(pose);
    ar.handPoint = rigLeftHandPoint(pose, built.matrices);
    ar.bucketSwing = 0;
    if (p >= 1) {
      ar.phase = "putBucket";
      ar.t = 0;
    }
    return;
  }

  if (ar.phase === "putBucket") {
    // Наклоняется и ставит ведро на настил в ту же точку, откуда брал его при уходе
    const dur = 1.15;
    const p = Math.min(1, ar.t / dur);
    ar.t += dt;
    const T1 = 0.45, T2 = 0.62;
    let bend;
    if (p < T1) bend = easeInOutQuad(p / T1);
    else if (p < T2) bend = 1;
    else bend = 1 - easeInOutQuad((p - T2) / (1 - T2));
    bend = Math.max(0, Math.min(1, bend));
    const pose = {
      offsetX: ARRIVE_BUCKET_X,
      facingLeft: true,
      hipDrop: 0.8 + 37.2 * bend,
      lean0: 2 + 57 * bend,
      bend1: 1 + 11 * bend,
      bend2: 0.5 + 5.5 * bend,
      headTilt: 4 * bend,
      armR: 12 + 10 * bend,
      elbowR: -10,
      armL: -4 - 14 * bend,
      elbowL: -10 - 20 * bend,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.05
    };
    const built = setPose(pose);
    if (game.bucketTaken) {
      const hand = rigLeftHandPoint(pose, built.matrices);
      // в глубоком наклоне ведро в руке совпадает с местом на настиле — без скачка при постановке
      ar.handPoint = { x: hand.x - 5 * bend, y: hand.y - 26 * bend };
      ar.bucketSwing = 0;
    }
    if (p >= T1 && !ar.bucketPlaced) {
      ar.bucketPlaced = true;
      game.bucketTaken = false;
      ar.handPoint = null;
    }
    if (p >= 1) {
      ar.phase = "takeRod";
      ar.t = 0;
    }
    return;
  }

  if (ar.phase === "takeRod") {
    // Разворачивается вправо и снимает удочку со спины в правую руку
    const dur = 0.5;
    const pRev = 1 - Math.min(1, ar.t / dur);
    ar.t += dt;
    const e = easeInOutQuad(pRev);
    const sling = easeInOutQuad(Math.max(0, Math.min(1, (pRev - 0.4) / 0.6)));
    const lift = Math.sin(Math.PI * pRev) * e;
    const pose = {
      offsetX: ARRIVE_BUCKET_X,
      facingLeft: true,
      faceScaleX: Math.cos(Math.PI * pRev),
      hipDrop: 0.8 * e,
      lean0: 2 * e,
      bend1: 1 * e,
      bend2: 0.5 * e,
      headTilt: 0,
      armR: 12 * e - 34 * lift,
      elbowR: -10 * e - 26 * lift,
      armL: -4 * e,
      elbowL: -10 * e,
      rod: 3 + (ROD_BACK_DEG - 3) * e,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: sling,
      phase: 0,
      stepAmp: 0.05
    };
    setPose(pose);
    if (pRev <= 0) {
      ar.phase = "walkToStand";
      ar.t = 0;
      ar.phaseW = 0;
      ar.offsetX = ARRIVE_BUCKET_X;
    }
    return;
  }

  if (ar.phase === "walkToStand") {
    // Доходит с удочкой в руке до обычного места ловли
    if (dt > 0) {
      ar.phaseW += dt * 9.4;
      ar.offsetX = Math.min(0, ar.offsetX + ARRIVE_WALK_SPEED * dt);
    }
    computeWalkPose(ar.offsetX, ar.phaseW, false);
    if (ar.offsetX >= -0.001) {
      game.arrive = null;
      game.rigPose = null;
      game.rigMatrices = null;
      game.rigTip = null;
      setState("idle");
    }
  }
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
  computeWalkPose(it.offsetX, it.phase, false);
}

// Возврат на исходное место после поимки/схода: тот же шаг, только назад к нулю
function updateReturnWalk(dt) {
  const rw = game.returnWalk;
  if (!rw) return false;
  if (dt > 0) {
    if (!rigReady()) {
      game.returnWalk = null;
      game.rigPose = null;
      game.rigMatrices = null;
      game.rigTip = null;
      return false;
    }
    rw.elapsed = (rw.elapsed || 0) + dt;
    const dur = Math.max(0.01, rw.dur || 1.3);
    const u = Math.min(1, rw.elapsed / dur);
    rw.offsetX = rw.startOffset * (1 - u);
    rw.phase += dt * 6.2;
    if (u >= 1) {
      rw.offsetX = 0;
      game.returnWalk = null;
      game.rigPose = null;
      game.rigMatrices = null;
      game.rigTip = null;
      return false;
    }
  }
  computeWalkPose(rw.offsetX, rw.phase, rw.offsetX > 0);
  return true;
}

// ---------- АНИМАЦИЯ: СНЯТЬ РЫБКУ С УДОЧКИ И УБРАТЬ В ВЕДРО ----------
const STOW_TO_BUCKET_X = -84.5; // смещение рыбака в полных px (встаёт рядом с ведром)
const BUCKET_SIT_X = -70;       // смещение, когда рыбак садится на колено у ведра

function bucketMouthPoint() {
  const deckTop = C.fisherman.bottomY - 2;
  return { x: 116, y: deckTop + 3 - 36 + 2 };
}

function rigHandPoint(pose, matrices) {
  const p = mApply(matrices.rLower, RIG.grip.x, RIG.grip.y);
  const sp = fullToScreen(p);
  const fxs = poseFaceScaleX(pose);
  if (fxs !== 1) {
    const centerX = C.fisherman.x + pose.offsetX * C.fisherman.scale;
    sp.x = centerX + (sp.x - centerX) * fxs;
  }
  return sp;
}

// Точка левой кисти (ею рыбак держит ведро)
const RIG_LEFT_HAND = { x: 40, y: 97 };
function rigLeftHandPoint(pose, matrices) {
  const p = mApply(matrices.lLower, RIG_LEFT_HAND.x, RIG_LEFT_HAND.y);
  const sp = fullToScreen(p);
  const fxs = poseFaceScaleX(pose);
  if (fxs !== 1) {
    const centerX = C.fisherman.x + pose.offsetX * C.fisherman.scale;
    sp.x = centerX + (sp.x - centerX) * fxs;
  }
  return sp;
}

function updateStow(dt) {
  const st = game.stow;
  if (!st) return;

  if (st.phase === "layRod") {
    // Рыбак кладёт удочку на настил и остаётся лицом влево, чтобы подойти к ведру
    const dur = 2.0;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const T0 = 0.09, T1 = 0.59, T2 = 0.65;
    st.rodDown = p >= T1;
    let pose;
    if (p < T0) {
      pose = mixStowPose(STOW_STAND_POSE, STOW_STAND_LEFT_POSE, 0);
      pose.faceScaleX = Math.cos(Math.PI * p / T0); // вправо -> влево
    } else if (p < T1) {
      pose = mixStowPose(STOW_STAND_LEFT_POSE, STOW_DEEP_LEFT_POSE, easeInOutQuad((p - T0) / (T1 - T0)));
    } else if (p < T2) {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_DEEP_LEFT_POSE, 1);
    } else {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_STAND_LEFT_POSE, easeInOutQuad((p - T2) / (1 - T2)));
    }
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 1) {
      st.phase = "walk";
      st.t = 0;
      st.phaseW = 0;
      st.offsetX = 0;
      st.stepAmp = 0;
    }
  } else if (st.phase === "take") {
    // Левая рука тянется к рыбе на крючке, снимает её и прижимает к груди
    const dur = 1.25;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const reach = easeInOutQuad(Math.min(1, p / 0.38));
    const lower = easeInOutQuad(Math.max(0, Math.min(1, (p - 0.42) / 0.58)));
    const pose = {
      offsetX: 0,
      facingLeft: false,
      hipDrop: 1.4 * reach - 1.0 * lower,
      lean0: 3 * reach - 1.0 * lower,
      bend1: 1.2 * reach - 0.2 * lower,
      bend2: 0.8 * reach - 0.3 * lower,
      headTilt: 1.5 * reach * (1 - lower),
      armR: -34 * reach,
      elbowR: -28 * reach,
      armL: -130 * reach + 110 * lower,
      elbowL: -40 * reach + 15 * lower,
      rod: 3 - 78 * reach,
      phase: 0,
      stepAmp: 0
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    const hand = rigLeftHandPoint(pose, built.matrices);
    if (!st.taken && p >= 0.42) {
      st.taken = true;
      const tip = built.tipScreen;
      st.fishX = tip.x;
      st.fishY = tip.y + 112;
      st.fishRot = -Math.PI / 2;
    }
    if (st.taken) {
      const k = 1 - Math.exp(-dt * 12);
      // Сначала рыбка висит головой вверх у кисти, потом поворачивается в руке боком
      const tx = hand.x - 22 + 32 * lower;
      const ty = hand.y + 42 - 28 * lower;
      st.fishX += (tx - st.fishX) * k;
      st.fishY += (ty - st.fishY) * k;
      const targetRot = -Math.PI / 2 + (Math.PI / 2 + 0.08) * easeInOutQuad(lower);
      st.fishRot += (targetRot - st.fishRot) * k;
    }
    if (p >= 1) {
      st.phase = "putRod";
      st.t = 0;
    }
  } else if (st.phase === "putRod") {
    // разворачивается к настилу, глубоко наклоняется и плавно кладёт удочку:
    // рукоять слева под кистью, удилище — вправо по настилу
    const dur = 2.0;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const T0 = 0.09, T1 = 0.59, T2 = 0.65;
    st.rodDown = p >= T1;
    const takeEndPose = {
      offsetX: 0, facingLeft: false, hipDrop: 0.4, lean0: 2, bend1: 1, bend2: 0.5, headTilt: 0,
      armR: -34, elbowR: -28, armL: -20, elbowL: -25, rod: -75
    };
    const takeEndLeftPose = {
      offsetX: 0, facingLeft: true, hipDrop: 0.4, lean0: 2, bend1: 1, bend2: 0.5, headTilt: 0,
      armR: -34, elbowR: -28, armL: -20, elbowL: -25, rod: -75
    };
    let pose;
    if (p < T0) {
      // плавный разворот влево
      pose = mixStowPose(takeEndPose, takeEndPose, 0);
      pose.faceScaleX = Math.cos(Math.PI * p / T0);
    } else if (p < T1) {
      pose = mixStowPose(takeEndLeftPose, STOW_DEEP_CARRY_POSE, easeInOutQuad((p - T0) / (T1 - T0)));
    } else if (p < T2) {
      pose = mixStowPose(STOW_DEEP_CARRY_POSE, STOW_DEEP_CARRY_POSE, 1);
    } else {
      pose = mixStowPose(STOW_DEEP_CARRY_POSE, STOW_STAND_CARRY_LEFT_POSE, easeInOutQuad((p - T2) / (1 - T2)));
    }
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    const hand = rigLeftHandPoint(pose, built.matrices);
    const k = 1 - Math.exp(-dt * 14);
    st.fishX += (hand.x + 10 - st.fishX) * k;
    st.fishY += (Math.min(hand.y + 14, 566) - st.fishY) * k;
    st.fishRot += (0.06 - st.fishRot) * k;
    if (p >= 1) {
      st.phase = "walk";
      st.t = 0;
      st.phaseW = 0;
      st.offsetX = 0;
    }
  } else if (st.phase === "walk") {
    st.t += dt;
    const isBucket = st.mode === "bucket";
    const target = isBucket ? BUCKET_SIT_X : STOW_TO_BUCKET_X;
    const speed = 82;
    if (st.offsetX > target) st.offsetX = Math.max(target, st.offsetX - speed * dt);
    else st.offsetX = Math.min(target, st.offsetX + speed * dt);
    const remaining = Math.abs(target - st.offsetX);
    const settle = Math.min(1, remaining / 22);
    const amp = 0.3 + 0.7 * settle;
    st.phaseW += dt * 9.2;
    st.stepAmp = amp;
    const swing = Math.sin(st.phaseW);
    const pose = {
      offsetX: st.offsetX,
      facingLeft: true, // повернулся лицом к ведру и идёт влево
      hipDrop: 0.9 * Math.abs(Math.cos(st.phaseW)) * amp + 0.8,
      lean0: 2.2 + 2 * settle,
      bend1: 0.8,
      bend2: 0.4,
      headTilt: 0,
      armR: isBucket ? 0 : swing * 7,
      elbowR: isBucket ? 0 : -9,
      armL: isBucket ? 0 : -20 + swing * 2,
      elbowL: isBucket ? 0 : -25,
      rod: 0,
      phase: st.phaseW,
      stepAmp: amp
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (!isBucket) {
      const hand = rigLeftHandPoint(pose, built.matrices);
      const k = 1 - Math.exp(-dt * 16);
      st.fishX += (hand.x + 10 - st.fishX) * k;
      st.fishY += (hand.y + 14 + Math.sin(st.phaseW) * 1.5 - st.fishY) * k;
      st.fishRot += (-0.06 + Math.sin(st.phaseW) * 0.05 - st.fishRot) * k;
    }
    if (remaining < 0.4) {
      if (isBucket) {
        st.phase = "sit";
        st.t = 0;
        st.phaseW = 0;
        st.stepAmp = 0;
        st.sitFromX = st.offsetX;
      } else {
        st.phase = "drop";
        st.t = 0;
        st.dropStart = false;
        st.splashDone = false;
        st.fishAlpha = 1;
        st.fishScale = 1;
      }
    }
  } else if (st.phase === "sit") {
    // Присаживается на одно колено перед ведром
    const dur = 0.85;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const k = easeInOutQuad(p);
    const fromX = st.sitFromX != null ? st.sitFromX : st.offsetX;
    const ox = fromX + (BUCKET_SIT_X - fromX) * k;
    st.offsetX = ox;
    const standLeft = { ...STOW_STAND_LEFT_POSE, offsetX: ox };
    const kneel = { ...BUCKET_KNEEL_POSE, offsetX: ox };
    const pose = mixBucketPose(standLeft, kneel, k);
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 1) {
      st.offsetX = BUCKET_SIT_X;
      st.phase = "seated";
      st.t = 0;
    }
  } else if (st.phase === "seated") {
    // Сидит на одном колене у ведра, шкафчик с уловом открыт
    st.t += dt;
    const breath = Math.sin(st.t * 1.8) * 0.8;
    const pose = {
      ...BUCKET_KNEEL_POSE,
      offsetX: st.offsetX,
      lean0: BUCKET_KNEEL_POSE.lean0 + breath,
      headTilt: BUCKET_KNEEL_POSE.headTilt + Math.sin(st.t * 1.5 + 0.6) * 0.7
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
  } else if (st.phase === "standUp") {
    // После закрытия улова встаёт с колена и возвращается к удочке
    const dur = 0.8;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const k = easeInOutQuad(p);
    const standLeft = { ...STOW_STAND_LEFT_POSE, offsetX: st.offsetX };
    const kneel = { ...BUCKET_KNEEL_POSE, offsetX: st.offsetX };
    const pose = mixBucketPose(kneel, standLeft, k);
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 1) {
      st.phase = "back";
      st.t = 0;
      st.phaseW = 0;
    }
  } else if (st.phase === "drop") {
    const dur = 1.25;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const bendIn = Math.min(1, p / 0.3);
    const straighten = p > 0.68 ? Math.min(1, (p - 0.68) / 0.32) : 0;
    const bend = bendIn * (1 - straighten);
    const pose = {
      offsetX: st.offsetX,
      facingLeft: true, // повёрнут к ведру и наклоняется вперёд (влево)
      hipDrop: 1.8 + 8 * bend,
      lean0: 3 + 30 * bend,
      bend1: 3 * bend,
      bend2: 1.8 * bend,
      headTilt: 2.5 * bend,
      armR: -10 - 10 * bend,
      elbowR: -8 - 10 * bend,
      armL: -20 - 5 * bend,
      elbowL: -25 - 5 * bend,
      rod: 0,
      phase: 0,
      stepAmp: 0.1
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    const hand = rigLeftHandPoint(pose, built.matrices);
    const bp = bucketMouthPoint();
    if (p < 0.28) {
      const k = 1 - Math.exp(-dt * 16);
      st.fishX += (hand.x + 10 - st.fishX) * k;
      st.fishY += (hand.y + 14 - st.fishY) * k;
      st.fishRot += (-0.12 - st.fishRot) * k;
      st.dropFromX = st.fishX;
      st.dropFromY = st.fishY;
    } else if (p < 0.62) {
      if (!st.dropStart) {
        st.dropStart = true;
        st.dropFromX = st.fishX;
        st.dropFromY = st.fishY;
      }
      const q = (p - 0.28) / 0.34;
      const arc = Math.sin(q * Math.PI);
      st.fishX = st.dropFromX + (bp.x - st.dropFromX) * q;
      st.fishY = st.dropFromY + (bp.y - st.dropFromY) * q - arc * 20;
      st.fishRot = -0.12 - q * 0.7;
      st.fishScale = 1 - q * 0.35;
      st.fishAlpha = 1 - Math.max(0, q - 0.75) * 4;
    } else {
      st.fishAlpha = 0;
      if (st.dropStart && !st.splashDone) {
        st.splashDone = true;
        game.bucketSplash = 0.5;
        if (!st.fishStored) {
          st.fishStored = true;
          const hf = game.hangingFish;
          if (hf && game.bucketFish.length < 5) {
            game.bucketFish.push({ name: hf.name, color: hf.color, weight: hf.weight });
          }
        }
      }
    }
    if (p >= 1) {
      if (bucketFull()) {
        // Ведро заполнено: удочку не берёт, а садится на колено у ведра
        st.mode = "bucket";
        st.phase = "sit";
        st.t = 0;
        st.phaseW = 0;
        st.sitFromX = st.offsetX;
        st.invOpen = true;
        st.rodDown = true;
        game.hangingFish = null;
        setState("bucket");
      } else {
        st.phase = "back";
        st.t = 0;
        st.phaseW = 0;
      }
    }
  } else if (st.phase === "back") {
    st.t += dt;
    const speed = 88;
    if (st.offsetX < 0) st.offsetX = Math.min(0, st.offsetX + speed * dt);
    else st.offsetX = Math.max(0, st.offsetX - speed * dt);
    const remaining = Math.abs(st.offsetX);
    const settle = Math.min(1, remaining / 22);
    const amp = 0.18 + 0.82 * settle;
    st.phaseW += dt * 9.3;
    st.stepAmp = amp;
    const swing = Math.sin(st.phaseW);
    const pose = {
      offsetX: st.offsetX,
      facingLeft: false, // возвращается вправо, спиной к ведру — лицом по ходу
      faceScaleX: -Math.cos(Math.PI * Math.min(1, st.t / 0.22)), // плавный разворот из влево в вправо
      hipDrop: 0.9 * Math.abs(Math.cos(st.phaseW)) * amp,
      lean0: 3 * settle,
      bend1: 1 * settle,
      bend2: 0.5 * settle,
      headTilt: 0,
      armR: 0,
      elbowR: 0,
      armL: 0,
      elbowL: 0,
      rod: 0,
      phase: st.phaseW,
      stepAmp: amp
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (remaining < 0.3) {
      st.offsetX = 0;
      st.phase = "pickRod";
      st.t = 0;
    }
  } else if (st.phase === "pickRod") {
    // разворачивается, глубоко наклоняется к рукояти слева,
    // берёт удочку, плавно выпрямляется и разворачивается обратно вправо
    const dur = 2.0;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const T0 = 0.09, T1 = 0.59, T2 = 0.65, T3 = 0.91;
    st.rodDown = p < T1;
    let pose;
    if (p < T0) {
      pose = mixStowPose(STOW_STAND_POSE, STOW_STAND_POSE, 0);
      pose.faceScaleX = Math.cos(Math.PI * p / T0); // вправо -> влево
    } else if (p < T1) {
      pose = mixStowPose(STOW_STAND_LEFT_POSE, STOW_DEEP_LEFT_POSE, easeInOutQuad((p - T0) / (T1 - T0)));
    } else if (p < T2) {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_DEEP_LEFT_POSE, 1);
    } else if (p < T3) {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_STAND_LEFT_POSE, easeInOutQuad((p - T2) / (T3 - T2)));
    } else {
      pose = mixStowPose(STOW_STAND_LEFT_POSE, STOW_STAND_LEFT_POSE, 1);
      pose.faceScaleX = -Math.cos(Math.PI * (p - T3) / (1 - T3)); // влево -> вправо
    }
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 1) {
      st.rodDown = false;
      game.stow = null;
      game.hangingFish = null;
      game.rigPose = null;
      game.rigMatrices = null;
      game.rigTip = null;
      setState("idle");
    }
  }
}

// ---------- АНИМАЦИЯ: УХОД В ГОРОД С УДОЧКОЙ И ВЕДРОМ ----------
const LEAVE_PICK_X = STOW_TO_BUCKET_X; // где останавливается у ведра
const LEAVE_OFF_X = -320;              // полностью за левым краем кадра

function startCityLeave() {
  if (game.state !== "idle" || !rigReady()) return;
  game.message = null;
  game.hangingFish = null;
  game.returnWalk = null;
  game.stow = null;
  game.cabinetOpen = 0;
  game.hoverBucket = false;
  game.cityHover = false;
  game.standX = 0;
  setState("leaving");
  game.leave = {
    phase: "turn",
    t: 0,
    offsetX: 0,
    phaseW: 0,
    bucketTaken: false,
    handPoint: null,
    bucketSwing: 0
  };
  updateLeave(0);
}

function updateLeave(dt) {
  const lv = game.leave;
  if (!lv) return;

  if (lv.phase === "turn") {
    // Разворачивается к городу и закидывает удочку на спину
    const dur = 0.5;
    const p = Math.min(1, lv.t / dur);
    lv.t += dt;
    const e = easeInOutQuad(p);
    const sling = easeInOutQuad(Math.max(0, Math.min(1, (p - 0.4) / 0.6)));
    const lift = Math.sin(Math.PI * p) * e;
    const pose = mixStowPose(STOW_STAND_POSE, STOW_STAND_LEFT_POSE, 0);
    pose.facingLeft = true;
    pose.faceScaleX = Math.cos(Math.PI * p);
    pose.offsetX = 0;
    // Правая рука поднимает удочку через плечо и отпускает её за спину
    pose.armR = -34 * lift;
    pose.elbowR = -26 * lift;
    pose.rod = 3 + (ROD_BACK_DEG - 3) * e;
    pose.rodBackAngle = ROD_BACK_DEG;
    pose.rodOnBack = sling;
    pose.armL = -4 * e;
    pose.elbowL = -10 * e;
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 1) {
      lv.phase = "toBucket";
      lv.t = 0;
      lv.phaseW = 0;
    }
  } else if (lv.phase === "toBucket") {
    // Идёт к ведру, удочка уже висит за спиной
    lv.t += dt;
    const target = LEAVE_PICK_X;
    const speed = 82;
    if (lv.offsetX > target) lv.offsetX = Math.max(target, lv.offsetX - speed * dt);
    const remaining = Math.abs(target - lv.offsetX);
    const settle = Math.min(1, remaining / 22);
    const amp = 0.3 + 0.7 * settle;
    lv.phaseW += dt * 9.2;
    const swing = Math.sin(lv.phaseW);
    const pose = {
      offsetX: lv.offsetX,
      facingLeft: true,
      hipDrop: 0.9 * Math.abs(Math.cos(lv.phaseW)) * amp + 0.8,
      lean0: 2.2 + 2 * settle,
      bend1: 0.8,
      bend2: 0.4,
      headTilt: 0,
      armR: swing * 9 * amp,
      elbowR: -8,
      armL: -4 + swing * 4,
      elbowL: -10,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: lv.phaseW,
      stepAmp: amp
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (remaining < 0.4) {
      lv.offsetX = target;
      lv.phase = "takeBucket";
      lv.t = 0;
      lv.phaseW = 0;
      lv.stepAmp = 0;
    }
  } else if (lv.phase === "takeBucket") {
    // Наклоняется, берёт ведро левой рукой и выпрямляется
    const dur = 1.15;
    const p = Math.min(1, lv.t / dur);
    lv.t += dt;
    const T1 = 0.45, T2 = 0.62;
    let bend;
    if (p < T1) bend = easeInOutQuad(p / T1);
    else if (p < T2) bend = 1;
    else bend = 1 - easeInOutQuad((p - T2) / (1 - T2));
    bend = Math.max(0, Math.min(1, bend));
    const pose = {
      offsetX: LEAVE_PICK_X,
      facingLeft: true,
      hipDrop: 0.8 + 37.2 * bend,
      lean0: 2 + 57 * bend,
      bend1: 1 + 11 * bend,
      bend2: 0.5 + 5.5 * bend,
      headTilt: 4 * bend,
      armR: 12 + 10 * bend,
      elbowR: -10,
      armL: -4 - 14 * bend,
      elbowL: -10 - 20 * bend,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.05
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    const hand = rigLeftHandPoint(pose, built.matrices);
    lv.handPoint = { x: hand.x - 5 * bend, y: hand.y - 26 * bend };
    if (p >= T1 && !lv.bucketTaken) {
      lv.bucketTaken = true;
      game.bucketTaken = true;
    }
    if (p >= 1) {
      lv.phase = "walkOff";
      lv.t = 0;
      lv.phaseW = 0;
      lv.offsetX = LEAVE_PICK_X;
    }
  } else if (lv.phase === "walkOff") {
    // Уходит влево за кадр: удочка на спине, ведро в левой руке
    lv.t += dt;
    const target = LEAVE_OFF_X;
    const speed = 88;
    lv.offsetX = Math.max(target, lv.offsetX - speed * dt);
    lv.phaseW += dt * 9.4;
    const swing = Math.sin(lv.phaseW);
    const pose = {
      offsetX: lv.offsetX,
      facingLeft: true,
      hipDrop: 0.9 * Math.abs(Math.cos(lv.phaseW)) * 0.9 + 0.4,
      lean0: 3,
      bend1: 1,
      bend2: 0.5,
      headTilt: 0,
      armR: swing * 10,
      elbowR: -10,
      armL: -14 + swing * 4,
      elbowL: -16,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: lv.phaseW,
      stepAmp: 0.9
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    lv.handPoint = rigLeftHandPoint(pose, built.matrices);
    lv.bucketSwing = swing * 0.06;
    if (lv.offsetX <= target + 0.01) {
      game.bucketTaken = true;
      game.leave = null;
      enterVillage();
    }
  }
}

// ---------- ДЕРЕВНЯ: ГЛАВНАЯ УЛИЦА ----------
const VILLAGE_START_X = -300;  // появляется слева за кадром
const VILLAGE_STAND_X = 70;    // остановка на главной улице
const VILLAGE_EXIT_X = 570;    // уходит вправо за кадром
const VILLAGE_SPEED = 130;     // скорость шага (полных px/с)
const VILLAGE_STORE_X = (1128 - C.fisherman.x) / C.fisherman.scale; // дверь обычного магазина
const VILLAGE_STORE_RECT = { x: 1062, y: 492, w: 152, h: 94 };
function pointInVillageStore(pt) {
  if (game.scene !== "village" || game.state !== "village" || !game.village || game.village.phase !== "idle") return false;
  const r = VILLAGE_STORE_RECT;
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

function enterVillage(fromRight, hasBag) {
  game.scene = "village";
  game.cityHover = false;
  game.hoverBucket = false;
  game.signHover = false;
  game.lakeSignHover = false;
  game.storeHover = false;
  game.shopDoorHover = false;
  game.shopExitHover = false;
  game.stow = null;
  game.cabinetOpen = 0;
  game.bucketSplash = 0;
  game.bobber = null;
  game.hangingFish = null;
  game.returnWalk = null;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
  setState("village");
  game.village = {
    phase: "enter",
    offsetX: fromRight ? VILLAGE_EXIT_X : VILLAGE_START_X,
    fromRight: !!fromRight,
    phaseW: 0,
    t: 0,
    handPoint: null,
    bagPoint: null,
    hasBag: !!hasBag,
    bucketSwing: 0
  };
  updateVillage(0);
}

function setVillageWalkPose(vl, facingLeft) {
  const swing = Math.sin(vl.phaseW);
  const pose = {
    offsetX: vl.offsetX,
    facingLeft: !!facingLeft,
    hipDrop: 0.9 * Math.abs(Math.cos(vl.phaseW)) * 0.9 + 0.4,
    lean0: 3,
    bend1: 1,
    bend2: 0.5,
    headTilt: 0,
    armR: swing * 10,
    elbowR: -10,
    armL: -14 + swing * 4,
    elbowL: -16,
    rod: ROD_BACK_DEG,
    rodBackAngle: ROD_BACK_DEG,
    rodOnBack: 1,
    phase: vl.phaseW,
    stepAmp: 0.9
  };
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  vl.handPoint = rigLeftHandPoint(pose, built.matrices);
  vl.bagPoint = rigHandPoint(pose, built.matrices);
  vl.bucketSwing = swing * 0.06;
}

function setVillageIdlePose(vl, faceScaleX, noLook) {
  const breath = Math.sin(vl.t * 1.8) * 0.6;
  // Остановился — плавно поворачивает голову к указателю справа
  const look = easeInOutQuad(Math.min(1, vl.t / 0.45));
  const pose = {
    offsetX: vl.offsetX,
    facingLeft: false,
    faceScaleX: faceScaleX != null ? faceScaleX : undefined,
    hipDrop: 0.4 + breath * 0.2,
    lean0: 2,
    bend1: 1,
    bend2: 0.5,
    headTilt: noLook ? 0 : 9 * look + breath * 0.25,
    armR: 5,
    elbowR: -10,
    armL: -14,
    elbowL: -16,
    rod: ROD_BACK_DEG,
    rodBackAngle: ROD_BACK_DEG,
    rodOnBack: 1,
    phase: 0,
    stepAmp: 0.03
  };
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  vl.handPoint = rigLeftHandPoint(pose, built.matrices);
  vl.bagPoint = rigHandPoint(pose, built.matrices);
  vl.bucketSwing = Math.sin(vl.t * 1.6) * 0.025;
}

function updateVillage(dt) {
  const vl = game.village;
  if (!vl) return;

  if (vl.phase === "enter") {
    const dir = vl.fromRight ? -1 : 1;
    if (dt > 0) {
      vl.offsetX += dir * VILLAGE_SPEED * dt;
      vl.phaseW += dt * 9.4;
      const arrived = vl.fromRight ? vl.offsetX <= VILLAGE_STAND_X : vl.offsetX >= VILLAGE_STAND_X;
      if (arrived) {
        vl.offsetX = VILLAGE_STAND_X;
        vl.phase = vl.fromRight ? "turn" : "idle";
        vl.t = 0;
      }
    }
    if (vl.phase === "enter") setVillageWalkPose(vl, vl.fromRight);
    else if (vl.phase === "turn") setVillageIdlePose(vl, -1, true);
    else setVillageIdlePose(vl);
  } else if (vl.phase === "turn") {
    // Пришёл из лавки справа — разворачивается лицом к указателю
    const dur = 0.24;
    const p = Math.min(1, vl.t / dur);
    vl.t += dt;
    setVillageIdlePose(vl, -Math.cos(Math.PI * p), true);
    if (p >= 1) {
      vl.phase = "idle";
      vl.t = 0;
      setVillageIdlePose(vl);
    }
  } else if (vl.phase === "idle") {
    vl.t += dt;
    setVillageIdlePose(vl);
  } else if (vl.phase === "leave") {
    vl.t += dt;
    vl.offsetX += VILLAGE_SPEED * dt;
    vl.phaseW += dt * 9.4;
    if (vl.offsetX >= VILLAGE_EXIT_X) {
      vl.offsetX = VILLAGE_EXIT_X;
      vl.handPoint = null;
      game.signHover = false;
      game.lakeSignHover = false;
      enterShop();
      return;
    }
    setVillageWalkPose(vl);
  } else if (vl.phase === "toPier") {
    // Уходит влево за кадр — обратно к озеру и причалу
    vl.t += dt;
    vl.offsetX -= VILLAGE_SPEED * dt;
    vl.phaseW += dt * 9.4;
    if (vl.offsetX <= VILLAGE_START_X) {
      vl.handPoint = null;
      game.signHover = false;
      game.lakeSignHover = false;
      returnToPierFromVillage();
      return;
    }
    setVillageWalkPose(vl, true);
  } else if (vl.phase === "toStore") {
    // Идёт по улице к обычному магазину «Продукты»
    vl.t += dt;
    vl.offsetX += VILLAGE_SPEED * dt;
    vl.phaseW += dt * 9.4;
    if (vl.offsetX >= VILLAGE_STORE_X) {
      vl.offsetX = VILLAGE_STORE_X;
      vl.handPoint = null;
      game.storeHover = false;
      enterStore();
      return;
    }
    setVillageWalkPose(vl, false);
  } else if (vl.phase === "fromStore") {
    // Выходит из обычного магазина и возвращается на главную улицу
    vl.t += dt;
    vl.offsetX -= VILLAGE_SPEED * dt;
    vl.phaseW += dt * 9.4;
    if (vl.offsetX <= VILLAGE_STAND_X) {
      vl.offsetX = VILLAGE_STAND_X;
      vl.phase = "idle";
      vl.t = 0;
      setVillageIdlePose(vl);
      return;
    }
    setVillageWalkPose(vl, true);
  } else if (vl.phase === "after") {
    game.rigPose = null;
    game.rigMatrices = null;
    game.rigTip = null;
  }
}

function startVillageLeave() {
  const vl = game.village;
  if (game.state !== "village" || !vl || vl.phase !== "idle") return;
  vl.phase = "leave";
  vl.phaseW = 0;
  vl.t = 0;
  game.signHover = false;
  game.lakeSignHover = false;
}

function startVillageToLake() {
  const vl = game.village;
  if (game.state !== "village" || !vl || vl.phase !== "idle") return;
  vl.phase = "toPier";
  vl.phaseW = 0;
  vl.t = 0;
  game.signHover = false;
  game.lakeSignHover = false;
  game.storeHover = false;
}

function startVillageToStore() {
  const vl = game.village;
  if (game.state !== "village" || !vl || vl.phase !== "idle") return;
  vl.phase = "toStore";
  vl.phaseW = 0;
  vl.t = 0;
  game.signHover = false;
  game.lakeSignHover = false;
  game.storeHover = false;
}

function returnToPierFromVillage() {
  game.scene = "fishing";
  game.village = null;
  game.shop = null;
  game.stow = null;
  game.hangingFish = null;
  game.bobber = null;
  game.returnWalk = null;
  game.reaction = null;
  game.leave = null;
  game.intro = null;
  game.bait = null;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
  game.bucketTaken = true; // возвращается с ведром в руке
  game.bucketSplash = 0;
  game.cabinetOpen = 0;
  game.standX = 0;
  game.hoverBucket = false;
  game.cityHover = false;
  game.signHover = false;
  game.lakeSignHover = false;
  game.shopExitHover = false;
  game.shopDoorHover = false;
  game.hoverItem = -1;
  game.hoverBait = false;
  game.arrive = {
    phase: "walkIn",
    t: 0,
    offsetX: ARRIVE_START_X,
    phaseW: 0,
    handPoint: null,
    bucketSwing: 0,
    bucketPlaced: false
  };
  setState("arriving");
  updateArrive(0);
}

// Экранные прямоугольники табличек указателя
function signScreenRect(raw) {
  const t = VILLAGE_SIGN_XFORM;
  return {
    x: t.x + (raw.x - t.poleX) * t.scale,
    y: t.y + (raw.y - t.baseY) * t.scale,
    w: raw.w * t.scale,
    h: raw.h * t.scale,
    tip: raw.tip * t.scale
  };
}

function shopSignRect() {
  return signScreenRect(SHOP_SIGN_RAW);
}

function lakeSignRect() {
  return signScreenRect(LAKE_SIGN_RAW);
}

function pointInShopSign(pt) {
  const r = shopSignRect();
  return pt.x >= r.x - 4 && pt.x <= r.x + r.w + r.tip + 4 &&
         pt.y >= r.y - 2 && pt.y <= r.y + r.h + 2;
}

function pointInLakeSign(pt) {
  const r = lakeSignRect();
  return pt.x >= r.x - r.tip - 4 && pt.x <= r.x + r.w + 4 &&
         pt.y >= r.y - 2 && pt.y <= r.y + r.h + 2;
}

// ---------- МАГАЗИН: ЛОГИКА И ТОВАРЫ ----------
const SHOP_START_X = -330;   // входит слева за кадром
const SHOP_HOME_X = -50;     // место у входа (центр ~254)
const SHOP_COUNTER_X = 273;  // место у прилавка (центр ~900)
const SHOP_SPEED = 145;      // скорость шага (полных px/с)
const SHOP_GEAR = { bucketX: 196, bucketBaseY: 607, rodX: 170, rodY: 606, rodRot: -0.95 };

const SHOP_ITEMS = [
  { name: "Прикормка", short: "Прикормка", kind: "bait", price: 25 },
  { name: "Крючок №1", short: "Крючок №1", kind: "hook", n: 1, price: 15 },
  { name: "Крючок №2", short: "Крючок №2", kind: "hook", n: 2, price: 20 },
  { name: "Крючок №3", short: "Крючок №3", kind: "hook", n: 3, price: 25 },
  { name: "Удочка «Бамбук»", short: "Бамбук", kind: "rod", color: "#b98a4e", price: 180 },
  { name: "Удочка «Карбон»", short: "Карбон", kind: "rod", color: "#3b4652", price: 420 },
  { name: "Кепка рыбака", short: "Кепка", kind: "cap", color: "#647c3d", price: 120 },
  { name: "Кепка синяя", short: "Кепка синяя", kind: "cap", color: "#3e5f82", price: 120 },
  { name: "Шляпа соломенная", short: "Шляпа", kind: "hat", color: "#e2c277", price: 160 },
  { name: "Шляпа рыбацкая", short: "Шляпа рыбац.", kind: "hat", color: "#7c6a4b", price: 210 },
  { name: "Рубашка клетчатая", short: "Рубашка", kind: "shirt", color: "#b2432e", price: 240 },
  { name: "Футболка белая", short: "Футболка", kind: "tshirt", color: "#efeae0", price: 110 },
  { name: "Дождевик жёлтый", short: "Дождевик", kind: "raincoat", color: "#e2c03a", price: 260 },
  { name: "Штаны рабочие", short: "Штаны", kind: "pants", color: "#3f5877", price: 190 },
  { name: "Стул складной", short: "Стул складной", kind: "chair", style: "folding", price: 150 },
  { name: "Стул деревянный", short: "Стул дерев.", kind: "chair", style: "wood", price: 220 }
];

function shopUnitRect(unit) {
  const ux = 276 + unit * 148;
  return { x: ux, y: 268, w: 144, h: 268 };
}

function shopSlotRect(i) {
  const unit = Math.floor(i / 4), sub = i % 4;
  const col = sub % 2, row = Math.floor(sub / 2);
  const u = shopUnitRect(unit);
  const sx = u.x + 5 + col * 70;
  const sy = 292 + row * 120;
  return { x: sx, y: sy, w: 64, h: 112, cx: sx + 32, cy: sy + 56, row, col, unit };
}

function shopItemAtPoint(pt) {
  const sp = game.shop;
  if (game.state !== "shop" || !sp || sp.phase !== "idle") return -1;
  for (let i = 0; i < sp.items.length; i++) {
    const it = sp.items[i];
    if (it.taken) continue;
    const r = shopSlotRect(it.slot);
    if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) return i;
  }
  return -1;
}

// Продавец за прилавком (рыболов): клик по нему продаёт улов или открывает товары
const SHOPKEEPER_RECT = { x: 1124, y: 214, w: 152, h: 268 };
function pointInShopkeeper(pt) {
  const sp = game.shop;
  if (game.state !== "shop" || !sp) return false;
  if (!(sp.phase === "idle" || sp.phase === "counter" || sp.phase === "sold")) return false;
  const r = SHOPKEEPER_RECT;
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

const SELLER_PANEL = { x: 214, y: 104, w: 848, h: 444 };
function sellerPanelRect() { return SELLER_PANEL; }
function sellerCloseRect() {
  const p = SELLER_PANEL;
  return { x: p.x + p.w - 48, y: p.y + 12, w: 34, h: 34 };
}
function pointInSellerPanel(pt) {
  const p = SELLER_PANEL;
  return pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h;
}
function pointInSellerClose(pt) {
  const r = sellerCloseRect();
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}
function sellerItemRect(i) {
  const p = SELLER_PANEL, pad = 18, gap = 10, cols = 4, rows = 4;
  const top = p.y + 78;
  const cellW = (p.w - pad * 2 - gap * (cols - 1)) / cols;
  const cellH = (p.h - 78 - pad - gap * (rows - 1)) / rows;
  const col = i % cols, row = Math.floor(i / cols);
  return {
    x: p.x + pad + col * (cellW + gap),
    y: top + row * (cellH + gap),
    w: cellW,
    h: cellH
  };
}
function sellerItemAtPoint(pt) {
  const sp = game.shop;
  if (game.state !== "shop" || !sp || !sp.sellerOpen) return -1;
  for (let i = 0; i < sp.items.length; i++) {
    const r = sellerItemRect(i);
    if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) return i;
  }
  return -1;
}

// Нормальные размеры предметов: крючки крошечные, удочки — как у входа, стул — как настоящий
function shopItemScale(item, mode) {
  switch (item.kind) {
    case "hook": return mode === "shelf" ? 1.25 : 0.9;
    case "bait": return mode === "shelf" ? 0.95 : 0.82;
    case "cap": return mode === "shelf" ? 1.0 : 1.0;
    case "hat": return mode === "shelf" ? 1.0 : 1.0;
    case "shirt":
    case "tshirt":
    case "raincoat": return mode === "shelf" ? 1.15 : 1.05;
    case "pants": return mode === "shelf" ? 1.1 : 1.0;
    case "rod": return mode === "shelf" ? 1.95 : 4.0;
    case "chair": return mode === "shelf" ? 1.45 : 2.7;
    default: return 1;
  }
}

function shopItemIsSmall(item) {
  return item.kind === "bait" || item.kind === "hook";
}

function shopItemIsChair(item) {
  return item.kind === "chair";
}

function shopPlacedTotal(sp) {
  return sp && sp.placed ? sp.placed.reduce((s, p) => s + (p.item.price || 0), 0) : 0;
}

// ---------- ЦЕНЫ НА РЫБУ: ВИД, ВЕС И РАЗМЕР ----------
function fishSpeciesByName(name) {
  return C.fish.find((f) => f.name === name) || null;
}

function fishSizeInfo(fish) {
  const species = fishSpeciesByName(fish.name);
  const min = species ? species.minWeight : fish.weight;
  const max = species ? species.maxWeight : fish.weight;
  const perKg = species && species.price ? species.price : 100;
  const span = Math.max(0.0001, max - min);
  const k = Math.max(0, Math.min(1, (fish.weight - min) / span));
  let sizeKey = "small", sizeName = "мелкая", mult = 0.8;
  if (k >= 0.85) { sizeKey = "trophy"; sizeName = "трофейная"; mult = 1.6; }
  else if (k >= 0.6) { sizeKey = "large"; sizeName = "крупная"; mult = 1.25; }
  else if (k >= 0.25) { sizeKey = "medium"; sizeName = "средняя"; mult = 1.0; }
  const price = Math.max(5, Math.round(fish.weight * perKg * mult / 5) * 5);
  return { sizeKey, sizeName, mult, pricePerKg: perKg, price };
}

function fishPriceInfo(fish) {
  return {
    name: fish.name,
    color: fish.color,
    weight: fish.weight,
    ...fishSizeInfo(fish)
  };
}

function bucketSaleInfo() {
  const items = game.bucketFish.map(fishPriceInfo);
  return { items, total: items.reduce((s, it) => s + it.price, 0) };
}

const SHOP_EXIT_BTN = { x: W / 2 - 112, y: H - 70, w: 224, h: 44 };
const SHOP_DOOR_RECT = { x: 34, y: 226, w: 148, h: 328 };

function shopCanExit() {
  const sp = game.shop;
  return game.state === "shop" && sp &&
    (sp.phase === "idle" || sp.phase === "counter" || sp.phase === "sold");
}

function pointInShopExit(pt) {
  if (!shopCanExit()) return false;
  const b = SHOP_EXIT_BTN;
  return pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h;
}

function pointInShopDoor(pt) {
  if (!shopCanExit()) return false;
  const d = SHOP_DOOR_RECT;
  return pt.x >= d.x && pt.x <= d.x + d.w && pt.y >= d.y && pt.y <= d.y + d.h;
}

const SHOP_GEAR_PICK_X = -47; // место у двери, где лежат удочка и ведро
function beginShopExitToGear(sp) {
  sp.doorOpen = 0;
  if (sp.gearPlaced || sp.bucketPlaced) {
    sp.targetOffset = SHOP_GEAR_PICK_X;
    sp.walkLeft = sp.targetOffset < sp.offsetX;
    sp.phase = "exitToGear";
    sp.t = 0;
    sp.phaseW = 0;
  } else {
    sp.phase = "leave";
    sp.t = 0;
    sp.phaseW = 0;
  }
}
function startShopExit() {
  const sp = game.shop;
  if (!shopCanExit()) return;
  sp.sellerOpen = false;
  sp.sellerHover = -1;
  game.sellerHover = -1;
  game.shopExitHover = false;
  game.shopDoorHover = false;
  sp.doorOpen = 0;
  sp.exitBag = false;
  sp.bagCount = 0;
  sp.bagHand = null;
  sp.gearTaken = false;
  if (sp.placed && sp.placed.length > 0) {
    const hasChair = sp.placed.some((p) => shopItemIsChair(p.item));
    sp.targetOffset = hasChair ? 230 : SHOP_PLACE_X;
    sp.walkLeft = sp.targetOffset < sp.offsetX;
    sp.phase = "exitToItems";
    sp.t = 0;
    sp.phaseW = 0;
  } else {
    beginShopExitToGear(sp);
  }
}

function returnToVillageFromShop() {
  const hadBag = !!(game.shop && game.shop.exitBag);
  game.shop = null;
  game.shopExitHover = false;
  game.shopDoorHover = false;
  game.hoverItem = -1;
  game.shopkeeperHover = false;
  game.sellerHover = -1;
  enterVillage(true, hadBag);
}

function enterShop() {
  game.scene = "shop";
  game.cityHover = false;
  game.hoverBucket = false;
  game.signHover = false;
  game.hoverItem = -1;
  game.shopkeeperHover = false;
  game.sellerHover = -1;
  game.shopDoorHover = false;
  game.stow = null;
  game.cabinetOpen = 0;
  game.bucketSplash = 0;
  game.bobber = null;
  game.hangingFish = null;
  game.returnWalk = null;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
  setState("shop");
  game.shopExitHover = false;
  game.shop = {
    phase: "enter",
    t: 0,
    offsetX: SHOP_START_X,
    phaseW: 0,
    gearPlaced: false,   // удочка оставлена у двери
    bucketPlaced: false, // пустое ведро стоит у двери, пока рыбак ходит по лавке
    bucketHand: null,    // ведро в левой руке (если не оставлено у двери)
    bucketSwing: 0,
    saleItems: null,
    saleTotal: 0,
    salePaid: false,
    items: SHOP_ITEMS.map((it, i) => ({ ...it, slot: i, taken: false })),
    placed: [],
    carried: null,
    carryX: 0,
    carryY: 0,
    carryScale: 1,
    carryRot: 0,
    targetItem: -1,
    targetOffset: 0,
    walkLeft: false,
    itemPlaced: false,
    sellerOpen: false,
    sellerHover: -1,
    pendingSell: false,
    doorOpen: 0,
    exitBag: false,
    bagCount: 0,
    bagHand: null,
    gearTaken: false
  };
  updateShop(0);
}

function setShopPose(pose) {
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  return built;
}

function setShopWalkPose(sp, facingLeft) {
  const swing = Math.sin(sp.phaseW);
  const pose = {
    offsetX: sp.offsetX,
    facingLeft: !!facingLeft,
    hipDrop: 0.9 * Math.abs(Math.cos(sp.phaseW)) * 0.8 + 0.4,
    lean0: 3,
    bend1: 1,
    bend2: 0.5,
    headTilt: 0,
    armR: swing * 9,
    elbowR: -9,
    armL: -14 + swing * 4,
    elbowL: -16,
    rod: ROD_BACK_DEG,
    rodBackAngle: ROD_BACK_DEG,
    rodOnBack: 1,
    phase: sp.phaseW,
    stepAmp: 0.85
  };
  const built = setShopPose(pose);
  sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
  sp.bucketSwing = swing * 0.05;
  sp.bagHand = sp.exitBag ? rigHandPoint(pose, built.matrices) : null;
}

function setShopIdlePose(sp) {
  const breath = Math.sin(sp.t * 1.8) * 0.5;
  const pose = {
    offsetX: sp.offsetX,
    facingLeft: false,
    hipDrop: 0.4 + breath * 0.2,
    lean0: 1.8,
    bend1: 0.8,
    bend2: 0.4,
    headTilt: 3 + breath * 0.25,
    armR: 4,
    elbowR: -10,
    armL: -14,
    elbowL: -16,
    rod: ROD_BACK_DEG,
    rodBackAngle: ROD_BACK_DEG,
    rodOnBack: 1,
    phase: 0,
    stepAmp: 0.04
  };
  const built = setShopPose(pose);
  sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
  sp.bucketSwing = Math.sin(sp.t * 1.6) * 0.025;
  sp.bagHand = sp.exitBag ? rigHandPoint(pose, built.matrices) : null;
}

function setShopGearStandPose(sp, faceScaleX) {
  const pose = {
    offsetX: sp.offsetX,
    facingLeft: true,
    faceScaleX,
    hipDrop: 0.4,
    lean0: 2,
    bend1: 1,
    bend2: 0.5,
    headTilt: 0,
    armR: 4,
    elbowR: -10,
    armL: -14,
    elbowL: -16,
    rod: ROD_BACK_DEG,
    rodBackAngle: ROD_BACK_DEG,
    rodOnBack: 1,
    phase: 0,
    stepAmp: 0.04
  };
  const built = setShopPose(pose);
  sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
  sp.bucketSwing = 0;
}

const SHOP_PLACE_X = 280;
// Стулья ставятся на пол слева от прилавка, рядком, не на кассу и не на столешницу
const SHOP_CHAIR_SPOTS = [{ x: 808, y: 600 }, { x: 900, y: 600 }];
const SHOP_CHAIR_HAND_DX = 57; // смещение кистей в глубоком наклоне от центра рыбака
const SHOP_STEPBACK_X = 130;

function shopHandAnchor(sp, pose, built) {
  const rh = rigHandPoint(pose, built.matrices);
  if (sp.carried && shopItemIsChair(sp.carried)) {
    const lh = rigLeftHandPoint(pose, built.matrices);
    return { x: (rh.x + lh.x) / 2, y: (rh.y + lh.y) / 2 };
  }
  return rh;
}

function updateShopCarryPoint(sp, pose, built, dt, offX, offY, snap) {
  if (!sp.carried) return;
  const a = shopHandAnchor(sp, pose, built);
  const tx = a.x + (offX || 0), ty = a.y + (offY || 0);
  if (snap) {
    sp.carryX = tx;
    sp.carryY = ty;
  } else {
    const k = 1 - Math.exp(-Math.max(0, dt) * 16);
    sp.carryX += (tx - sp.carryX) * k;
    sp.carryY += (ty - sp.carryY) * k;
  }
}

function setShopCarryWalkPose(sp, facingLeft, dt) {
  const chair = shopItemIsChair(sp.carried);
  const swing = Math.sin(sp.phaseW);
  const pose = {
    offsetX: sp.offsetX,
    facingLeft: !!facingLeft,
    hipDrop: 0.9 * Math.abs(Math.cos(sp.phaseW)) * 0.8 + 0.4,
    lean0: 3,
    bend1: 1,
    bend2: 0.5,
    headTilt: 0,
    armR: chair ? -45 : -35 + swing * 2,
    elbowR: chair ? -20 : -20,
    armL: chair ? -45 : -14 + swing * 4,
    elbowL: chair ? -20 : -16,
    rod: ROD_BACK_DEG,
    rodBackAngle: ROD_BACK_DEG,
    rodOnBack: 1,
    phase: sp.phaseW,
    stepAmp: 0.85
  };
  const built = setShopPose(pose);
  sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
  sp.bucketSwing = swing * 0.05;
  updateShopCarryPoint(sp, pose, built, dt, 0, 0, false);
}

function startShopPick(index) {
  const sp = game.shop;
  if (game.state !== "shop" || !sp || sp.phase !== "idle") return;
  const it = sp.items[index];
  if (!it || it.taken) return;
  if ((game.money || 0) < it.price) {
    showMessage("Не хватает денег — продай улов рыболову", "#ffb3a8", 1.8);
    return;
  }
  if (shopItemIsSmall(it) && !canAddPocketItem({ kind: it.kind, name: it.name })) {
    showMessage("В кармане нет свободного места", "#ffd98a", 1.6);
    return;
  }
  sp.sellerOpen = false;
  sp.sellerHover = -1;
  const slot = shopSlotRect(it.slot);
  sp.targetItem = index;
  sp.targetOffset = (slot.cx - C.fisherman.x) / C.fisherman.scale;
  sp.walkLeft = sp.targetOffset < sp.offsetX;
  sp.phase = "walkToItem";
  sp.t = 0;
  sp.phaseW = 0;
  sp.carried = null;
  sp.itemPlaced = false;
  game.hoverItem = -1;
}

function shopChairCount(sp) {
  return sp.placed.filter((p) => shopItemIsChair(p.item)).length;
}
function shopNextChairSpot(sp) {
  const n = shopChairCount(sp);
  return SHOP_CHAIR_SPOTS[Math.min(n, SHOP_CHAIR_SPOTS.length - 1)];
}
function shopChairTargetOffset(spot) {
  return (spot.x - SHOP_CHAIR_HAND_DX - C.fisherman.x) / C.fisherman.scale;
}
function shopPlaceOffset(sp, item) {
  if (shopItemIsChair(item)) {
    return { x: 0, y: 12 };
  }
  // места на столешнице левее кассы, чтобы товары не ложились на кассу
  const spots = [[0, 0], [14, 0], [-14, 0], [8, 12], [-10, 12], [20, 6], [-20, 6]];
  const n = sp.placed.length % spots.length;
  return { x: spots[n][0], y: spots[n][1] };
}

function startShopSell(sp) {
  const sale = bucketSaleInfo();
  if (!sale.items.length) return false;
  sp.saleItems = sale.items;
  sp.saleTotal = sale.total;
  sp.salePaid = false;
  sp.phase = "sell";
  sp.t = 0;
  return true;
}

function updateShop(dt) {
  const sp = game.shop;
  if (!sp) return;

  if (sp.phase === "enter") {
    if (dt > 0) {
      sp.offsetX += SHOP_SPEED * dt;
      sp.phaseW += dt * 9.4;
      if (sp.offsetX >= SHOP_HOME_X) {
        sp.offsetX = SHOP_HOME_X;
        sp.phase = "turnLeft";
        sp.t = 0;
        sp.phaseW = 0;
      }
    }
    if (sp.phase === "enter") {
      const swing = Math.sin(sp.phaseW);
      const pose = {
        offsetX: sp.offsetX,
        facingLeft: false,
        hipDrop: 0.9 * Math.abs(Math.cos(sp.phaseW)) * 0.85 + 0.4,
        lean0: 3, bend1: 1, bend2: 0.5, headTilt: 0,
        armR: swing * 8, elbowR: -10,
        armL: -14 + swing * 4, elbowL: -16,
        rod: ROD_BACK_DEG, rodBackAngle: ROD_BACK_DEG, rodOnBack: 1,
        phase: sp.phaseW, stepAmp: 0.85
      };
      const built = setShopPose(pose);
      sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
      sp.bucketSwing = swing * 0.06;
    } else {
      setShopGearStandPose(sp, 1);
    }
  } else if (sp.phase === "turnLeft") {
    const dur = 0.22;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    setShopGearStandPose(sp, Math.cos(Math.PI * p));
    if (p >= 1) {
      sp.phase = "placeGear";
      sp.t = 0;
    }
  } else if (sp.phase === "placeGear") {
    // Наклоняется к стене у входа и оставляет только удочку; ведро остаётся в руке
    const dur = 1.0;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const T1 = 0.45, T2 = 0.62;
    let bend;
    if (p < T1) bend = easeInOutQuad(p / T1);
    else if (p < T2) bend = 1;
    else bend = 1 - easeInOutQuad((p - T2) / (1 - T2));
    bend = Math.max(0, Math.min(1, bend));
    if (p >= T1 && !sp.gearPlaced) {
      sp.gearPlaced = true;
      if (game.bucketFish.length === 0) sp.bucketPlaced = true;
    }
    const pose = {
      offsetX: SHOP_HOME_X,
      facingLeft: true,
      hipDrop: 0.4 + 20 * bend,
      lean0: 2 + 32 * bend,
      bend1: 1 + 7 * bend,
      bend2: 0.5 + 3.5 * bend,
      headTilt: 3 * bend,
      armR: -26 - 20 * bend,
      elbowR: -24 + 8 * bend,
      armL: -10,
      elbowL: -14,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setShopPose(pose);
    sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
    sp.bucketSwing = 0;
    if (p >= 1) {
      sp.phase = "turnRight";
      sp.t = 0;
    }
  } else if (sp.phase === "turnRight") {
    const dur = 0.22;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const pose = {
      offsetX: SHOP_HOME_X,
      facingLeft: false,
      faceScaleX: -Math.cos(Math.PI * p),
      hipDrop: 0.4, lean0: 2, bend1: 1, bend2: 0.5, headTilt: 0,
      armR: 4, elbowR: -10,
      armL: -14, elbowL: -16,
      rod: ROD_BACK_DEG, rodBackAngle: ROD_BACK_DEG, rodOnBack: 1,
      phase: 0, stepAmp: 0.04
    };
    const built = setShopPose(pose);
    sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
    if (p >= 1) {
      // Улов больше не продаётся автоматически: ждём клика по рыболову
      sp.phase = "idle";
      sp.t = 0;
      sp.phaseW = 0;
      sp.offsetX = SHOP_HOME_X;
      setShopIdlePose(sp);
    }
  } else if (sp.phase === "toCounter") {
    // Несёт ведро с уловом к прилавку рыбака
    sp.t += dt;
    sp.phaseW += dt * 9.4;
    const target = SHOP_COUNTER_X;
    if (sp.offsetX < target) sp.offsetX = Math.min(target, sp.offsetX + SHOP_SPEED * dt);
    else sp.offsetX = Math.max(target, sp.offsetX - SHOP_SPEED * dt);
    setShopWalkPose(sp, false);
    if (Math.abs(sp.offsetX - target) < 0.5) {
      sp.offsetX = target;
      sp.phase = "counter";
      sp.t = 0;
      sp.phaseW = 0;
      setShopIdlePose(sp);
      if (sp.pendingSell) {
        sp.pendingSell = false;
        startShopSell(sp);
      }
    }
  } else if (sp.phase === "counter") {
    sp.t += dt;
    setShopIdlePose(sp);
    // Стоит у прилавка с ведром и ждёт клика по рыболову — сам не продаёт
  } else if (sp.phase === "sell") {
    // Поднимает ведро к прилавку, рыболов оценивает и забирает рыбу
    const dur = 1.6;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const lift = Math.sin(Math.PI * Math.max(0, Math.min(1, p / 0.85)));
    const pose = {
      offsetX: sp.offsetX,
      facingLeft: false,
      hipDrop: 0.4 + Math.sin(sp.t * 1.8) * 0.15,
      lean0: 2 + 3 * lift,
      bend1: 1,
      bend2: 0.5,
      headTilt: 3 + 3 * lift,
      armR: 4 + 8 * lift,
      elbowR: -10,
      armL: -14 - 30 * lift,
      elbowL: -16 - 16 * lift,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.03
    };
    const built = setShopPose(pose);
    sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
    sp.bucketSwing = Math.sin(sp.t * 5) * 0.03 * lift;
    if (p >= 0.45 && !sp.salePaid) {
      sp.salePaid = true;
      game.money = (game.money || 0) + (sp.saleTotal || 0);
      game.bucketFish = [];
    }
    if (p >= 1) {
      showMessage(`Улов продан: +${sp.saleTotal || 0} ₽`, "#b8f28b", 2.2);
      sp.phase = "stepBack";
      sp.t = 0;
      sp.phaseW = 0;
    }
  } else if (sp.phase === "sold") {
    sp.t += dt;
    setShopIdlePose(sp);
  } else if (sp.phase === "idle") {
    sp.t += dt;
    setShopIdlePose(sp);
  } else if (sp.phase === "walkToItem") {
    sp.t += dt;
    sp.phaseW += dt * 9.4;
    const target = sp.targetOffset;
    if (sp.walkLeft) sp.offsetX = Math.max(target, sp.offsetX - SHOP_SPEED * dt);
    else sp.offsetX = Math.min(target, sp.offsetX + SHOP_SPEED * dt);
    setShopWalkPose(sp, sp.walkLeft);
    if (Math.abs(sp.offsetX - target) < 0.5) {
      sp.offsetX = target;
      sp.phase = "pickItem";
      sp.t = 0;
      sp.phaseW = 0;
    }
  } else if (sp.phase === "pickItem") {
    // Тянется рукой (или двумя руками к стулу) к полке и берёт предмет
    const item = sp.items[sp.targetItem];
    const slot = shopSlotRect(item.slot);
    const chair = shopItemIsChair(item);
    const dur = chair ? 1.15 : 0.9;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const up = easeInOutQuad(Math.min(1, p / 0.42));
    const down = easeInOutQuad(Math.max(0, (p - 0.64) / 0.36));
    const upper = slot.row === 0;
    const pickArmR = upper ? -130 : 30;
    const pickElbowR = -20;
    const carryArm = chair ? -45 : -35;
    const carryElbow = -20;
    let armR = 5 + (pickArmR - 5) * up;
    let elbowR = -10 + (pickElbowR + 10) * up;
    if (down > 0) {
      armR = pickArmR + (carryArm - pickArmR) * down;
      elbowR = pickElbowR + (carryElbow - pickElbowR) * down;
    }
    let armL = -14;
    let elbowL = -16;
    if (chair) {
      armL = -14 + (pickArmR + 14) * up;
      elbowL = -16 + (pickElbowR + 16) * up;
      if (down > 0) {
        armL = pickArmR + (carryArm - pickArmR) * down;
        elbowL = pickElbowR + (carryElbow - pickElbowR) * down;
      }
    }
    const pose = {
      offsetX: sp.offsetX,
      facingLeft: false,
      hipDrop: 0.4 + (upper ? 0.4 : 1.6) * up * (1 - down),
      lean0: 2 + (upper ? 4 : 3) * up * (1 - down),
      bend1: 1 + 0.5 * up * (1 - down),
      bend2: 0.5 + 0.3 * up * (1 - down),
      headTilt: (upper ? -5 : 3) * up * (1 - down),
      armR, elbowR, armL, elbowL,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setShopPose(pose);
    sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
    if (!sp.carried && p >= 0.48) {
      sp.carried = item;
      item.taken = true;
      game.money = Math.max(0, (game.money || 0) - (item.price || 0));
      sp.carryX = slot.cx;
      sp.carryY = slot.y + 43;
      sp.carryScale = shopItemScale(item, "shelf");
      sp.carryRot = 0;
    }
    if (sp.carried) {
      const offY = upper ? 22 : 0;
      updateShopCarryPoint(sp, pose, built, dt, 0, offY * (1 - down), false);
      const targetScale = shopItemScale(item, "carry");
      sp.carryScale += (targetScale - sp.carryScale) * (1 - Math.exp(-dt * 10));
    }
    if (p >= 1) {
      sp.t = 0;
      if (shopItemIsSmall(item)) {
        sp.phase = "toPocket";
      } else {
        sp.phase = "carryToCounter";
        const chairSpot = chair ? shopNextChairSpot(sp) : null;
        sp.targetOffset = chair ? shopChairTargetOffset(chairSpot) : SHOP_PLACE_X;
        sp.walkLeft = sp.targetOffset < sp.offsetX;
        sp.phaseW = 0;
      }
    }
  } else if (sp.phase === "toPocket") {
    // Мелкий купленный предмет (крючок, прикормка) отправляется в карман
    const item = sp.carried;
    const dur = 0.85;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const inK = easeInOutQuad(Math.min(1, p / 0.55));
    const outK = easeInOutQuad(Math.max(0, (p - 0.58) / 0.42));
    const pose = {
      offsetX: sp.offsetX,
      facingLeft: false,
      hipDrop: 0.4,
      lean0: 2,
      bend1: 1,
      bend2: 0.5,
      headTilt: 3 * inK * (1 - outK),
      armR: -35 + (-62 + 35) * inK - ((-62) + 35) * outK,
      elbowR: -20 + (-86 + 20) * inK - ((-86) + 20) * outK,
      armL: -14,
      elbowL: -16,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setShopPose(pose);
    sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
    if (item) {
      updateShopCarryPoint(sp, pose, built, dt, 0, 0, false);
    }
    if (p >= 0.58 && sp.carried) {
      const it = sp.carried;
      addPocketItem({ kind: it.kind, name: it.name, qty: 1 });
      showMessage(`${it.name} — в кармане`, "#ffe2a0", 1.5);
      sp.carried = null;
    }
    if (p >= 1) {
      sp.phase = "idle";
      sp.t = 0;
      setShopIdlePose(sp);
    }
  } else if (sp.phase === "carryToCounter") {
    sp.t += dt;
    sp.phaseW += dt * 9.4;
    const target = sp.targetOffset;
    if (sp.walkLeft) sp.offsetX = Math.max(target, sp.offsetX - SHOP_SPEED * dt);
    else sp.offsetX = Math.min(target, sp.offsetX + SHOP_SPEED * dt);
    setShopCarryWalkPose(sp, sp.walkLeft, dt);
    if (Math.abs(sp.offsetX - target) < 0.5) {
      sp.offsetX = target;
      sp.phase = "placeItem";
      sp.t = 0;
      sp.phaseW = 0;
      sp.itemPlaced = false;
      sp.placeChair = shopItemIsChair(sp.carried);
      const off = shopPlaceOffset(sp, sp.carried);
      sp.placeOffX = off.x;
      sp.placeOffY = off.y;
    }
  } else if (sp.phase === "placeItem") {
    // Наклоняется и физически кладёт предмет у кассы: предмет следует за рукой
    const item = sp.carried;
    const chair = !!sp.placeChair;
    const dur = chair ? 1.5 : 1.35;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const inK = easeInOutQuad(Math.min(1, p / 0.4));
    const outK = easeInOutQuad(Math.max(0, (p - 0.64) / 0.36));
    const bend = inK * (1 - outK);
    let armR, elbowR, armL, elbowL;
    if (chair) {
      armR = -45 + (-15 + 45) * bend;
      elbowR = -20;
      armL = -45 + (-15 + 45) * bend;
      elbowL = -20;
    } else {
      armR = -35 + (-15 + 35) * bend;
      elbowR = -20;
      armL = -14;
      elbowL = -16;
    }
    const pose = {
      offsetX: sp.offsetX,
      facingLeft: false,
      hipDrop: chair ? 0.4 + 49.6 * bend : 0.4 + 10 * bend,
      lean0: chair ? 2 + 48 * bend : 2 + 24 * bend,
      bend1: chair ? 1 + 7 * bend : 1 + 4 * bend,
      bend2: chair ? 0.5 + 3.5 * bend : 0.5 + 2 * bend,
      headTilt: 3 * bend,
      armR, elbowR, armL, elbowL,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setShopPose(pose);
    sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
    const offX = (sp.placeOffX || 0) * inK;
    const offY = (sp.placeOffY || 0) * inK;
    if (item) updateShopCarryPoint(sp, pose, built, dt, offX, offY, false);
    if (!sp.itemPlaced && p >= 0.58 && sp.carried) {
      sp.itemPlaced = true;
      sp.placed.push({
        item: sp.carried,
        x: sp.carryX,
        y: sp.carryY,
        scale: sp.carryScale,
        rot: sp.carryRot || 0
      });
      sp.carried = null;
    }
    if (p >= 1) {
      sp.phase = "stepBack";
      sp.t = 0;
      sp.phaseW = 0;
    }
  } else if (sp.phase === "stepBack") {
    sp.t += dt;
    sp.phaseW += dt * 9.4;
    sp.offsetX = Math.max(SHOP_STEPBACK_X, sp.offsetX - SHOP_SPEED * dt);
    setShopWalkPose(sp, true);
    if (sp.offsetX <= SHOP_STEPBACK_X + 0.001) {
      sp.offsetX = SHOP_STEPBACK_X;
      sp.phase = "idle";
      sp.t = 0;
      sp.phaseW = 0;
      setShopIdlePose(sp);
    }
  } else if (sp.phase === "exitToItems") {
    // Идёт собирать купленные вещи
    sp.t += dt;
    sp.phaseW += dt * 9.4;
    const target = sp.targetOffset;
    if (sp.walkLeft) sp.offsetX = Math.max(target, sp.offsetX - SHOP_SPEED * dt);
    else sp.offsetX = Math.min(target, sp.offsetX + SHOP_SPEED * dt);
    setShopWalkPose(sp, sp.walkLeft);
    if (Math.abs(sp.offsetX - target) < 0.5) {
      sp.offsetX = target;
      sp.phase = "exitTakeItems";
      sp.t = 0;
      sp.phaseW = 0;
    }
  } else if (sp.phase === "exitTakeItems") {
    // Наклоняется, собирает все покупки в пакет
    const dur = 1.05;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const T1 = 0.42, T2 = 0.6;
    let bend;
    if (p < T1) bend = easeInOutQuad(p / T1);
    else if (p < T2) bend = 1;
    else bend = 1 - easeInOutQuad((p - T2) / (1 - T2));
    bend = Math.max(0, Math.min(1, bend));
    const pose = {
      offsetX: sp.offsetX,
      facingLeft: false,
      hipDrop: 0.4 + 24 * bend,
      lean0: 2 + 32 * bend,
      bend1: 1 + 6 * bend,
      bend2: 0.5 + 3 * bend,
      headTilt: 3 * bend,
      armR: 4 - 16 * bend,
      elbowR: -16,
      armL: -14 - 12 * bend,
      elbowL: -16,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setShopPose(pose);
    sp.bucketHand = sp.bucketPlaced ? null : rigLeftHandPoint(pose, built.matrices);
    if (p >= T1 && !sp.exitBag) {
      sp.exitBag = true;
      sp.bagCount = sp.placed.length;
      sp.placed = [];
    }
    sp.bagHand = sp.exitBag ? rigHandPoint(pose, built.matrices) : null;
    if (p >= 1) beginShopExitToGear(sp);
  } else if (sp.phase === "exitToGear") {
    // Идёт к двери за удочкой и ведром
    sp.t += dt;
    sp.phaseW += dt * 9.4;
    const target = sp.targetOffset;
    if (sp.walkLeft) sp.offsetX = Math.max(target, sp.offsetX - SHOP_SPEED * dt);
    else sp.offsetX = Math.min(target, sp.offsetX + SHOP_SPEED * dt);
    setShopWalkPose(sp, sp.walkLeft);
    if (Math.abs(sp.offsetX - target) < 0.5) {
      sp.offsetX = target;
      sp.phase = "exitTakeGear";
      sp.t = 0;
      sp.phaseW = 0;
    }
  } else if (sp.phase === "exitTakeGear") {
    // Наклоняется у двери, берёт ведро в левую руку и вскидывает удочку на спину
    const dur = 1.2;
    const p = Math.min(1, sp.t / dur);
    sp.t += dt;
    const T1 = 0.42, T2 = 0.6;
    let bend;
    if (p < T1) bend = easeInOutQuad(p / T1);
    else if (p < T2) bend = 1;
    else bend = 1 - easeInOutQuad((p - T2) / (1 - T2));
    bend = Math.max(0, Math.min(1, bend));
    if (p >= T1 && !sp.gearTaken) {
      sp.gearTaken = true;
      sp.gearPlaced = false;
      sp.bucketPlaced = false;
    }
    const straight = Math.max(0, Math.min(1, (p - T1) / (1 - T1)));
    const pose = {
      offsetX: sp.offsetX,
      facingLeft: true,
      hipDrop: 0.4 + 37.6 * bend,
      lean0: 2 + 57 * bend,
      bend1: 1 + 11 * bend,
      bend2: 0.5 + 5.5 * bend,
      headTilt: 4 * bend,
      armR: 4 + 18 * bend,
      elbowR: -10,
      armL: -14 - 4 * bend,
      elbowL: -16 - 14 * bend,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: sp.gearTaken ? Math.min(1, 0.12 + 0.88 * straight) : 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setShopPose(pose);
    if (!sp.bucketPlaced) {
      const hand = rigLeftHandPoint(pose, built.matrices);
      sp.bucketHand = sp.gearTaken ? { x: hand.x, y: hand.y - 20 * bend } : null;
      sp.bucketSwing = 0;
    } else {
      sp.bucketHand = null;
    }
    sp.bagHand = sp.exitBag ? rigHandPoint(pose, built.matrices) : null;
    if (p >= 1) {
      sp.phase = "leave";
      sp.t = 0;
      sp.phaseW = 0;
      sp.doorOpen = 0;
    }
  } else if (sp.phase === "leave") {
    // Открывает дверь и выходит с вещами и покупками через проём
    sp.t += dt;
    sp.phaseW += dt * 9.4;
    sp.offsetX -= SHOP_SPEED * dt;
    sp.doorOpen = interiorDoorOpenK(sp.offsetX);
    setShopWalkPose(sp, true);
    if (sp.offsetX <= DOOR_CENTER_X + 0.01) {
      returnToVillageFromShop();
      return;
    }
  }
}

// ---------- ОБЫЧНЫЙ (НЕ РЫБОЛОВНЫЙ) МАГАЗИН «ПРОДУКТЫ» ----------
const STORE_GOODS = [
  { id: "bread",   name: "Хлеб",     short: "Хлеб",     price: 25 },
  { id: "milk",    name: "Молоко",   short: "Молоко",   price: 35 },
  { id: "eggs",    name: "Яйца",     short: "Яйца",     price: 45 },
  { id: "sausage", name: "Колбаса",  short: "Колбаса",  price: 90 },
  { id: "cheese",  name: "Сыр",      short: "Сыр",      price: 80 },
  { id: "canned",  name: "Консервы", short: "Консервы", price: 65 },
  { id: "tea",     name: "Чай",      short: "Чай",      price: 50 },
  { id: "matches", name: "Спички",   short: "Спички",   price: 10 }
];

const STORE_START_X = -280;
const STORE_HOME_X = 250;
const STORE_SPEED = 130;
const STORE_EXIT_BTN = { x: W / 2 - 112, y: H - 70, w: 224, h: 44 };
const STORE_DOOR_RECT = { x: 34, y: 226, w: 148, h: 328 };
const STORE_SELLER_RECT = { x: 932, y: 226, w: 148, h: 262 };
const STORE_SHELF_RECT = { x: 190, y: 250, w: 630, h: 290 };
const STORE_PANEL = { x: 250, y: 168, w: 780, h: 310 };

function storeCanExit() {
  const st = game.store;
  return game.state === "store" && !!st && st.phase === "idle";
}
function pointInStoreExit(pt) {
  if (!storeCanExit()) return false;
  const b = STORE_EXIT_BTN;
  return pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h;
}
function pointInStoreDoor(pt) {
  if (!storeCanExit()) return false;
  const d = STORE_DOOR_RECT;
  return pt.x >= d.x && pt.x <= d.x + d.w && pt.y >= d.y && pt.y <= d.y + d.h;
}
function pointInStoreSeller(pt) {
  const st = game.store;
  if (game.state !== "store" || !st || st.phase !== "idle") return false;
  const r = STORE_SELLER_RECT;
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}
function pointInStoreShelf(pt) {
  const st = game.store;
  if (game.state !== "store" || !st || st.phase !== "idle") return false;
  const r = STORE_SHELF_RECT;
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}
function pointInStorePanel(pt) {
  const p = STORE_PANEL;
  return pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h;
}
function storeCloseRect() {
  const p = STORE_PANEL;
  return { x: p.x + p.w - 48, y: p.y + 12, w: 34, h: 34 };
}
function pointInStoreClose(pt) {
  const r = storeCloseRect();
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}
function storeItemRect(i) {
  const p = STORE_PANEL, pad = 18, gap = 10, cols = 4, rows = 2;
  const top = p.y + 76;
  const cellW = (p.w - pad * 2 - gap * (cols - 1)) / cols;
  const cellH = (p.h - 76 - pad - gap * (rows - 1)) / rows;
  const col = i % cols, row = Math.floor(i / cols);
  return {
    x: p.x + pad + col * (cellW + gap),
    y: top + row * (cellH + gap),
    w: cellW,
    h: cellH
  };
}
function storeItemAtPoint(pt) {
  const st = game.store;
  if (game.state !== "store" || !st || !st.sellerOpen) return -1;
  for (let i = 0; i < STORE_GOODS.length; i++) {
    const r = storeItemRect(i);
    if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) return i;
  }
  return -1;
}

function setStoreRig(pose) {
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  return built;
}
function setStoreWalkPose(st, facingLeft) {
  const swing = Math.sin(st.phaseW);
  const pose = {
    offsetX: st.offsetX,
    facingLeft: !!facingLeft,
    hipDrop: 0.9 * Math.abs(Math.cos(st.phaseW)) * 0.85 + 0.4,
    lean0: 3, bend1: 1, bend2: 0.5, headTilt: 0,
    armR: swing * 9, elbowR: -9,
    armL: -14 + swing * 4, elbowL: -16,
    rod: ROD_BACK_DEG, rodBackAngle: ROD_BACK_DEG, rodOnBack: 1,
    phase: st.phaseW, stepAmp: 0.85
  };
  const built = setStoreRig(pose);
  st.handPoint = rigLeftHandPoint(pose, built.matrices);
  st.bucketSwing = swing * 0.05;
  st.bagHand = st.bagTaken ? rigHandPoint(pose, built.matrices) : null;
}
function setStoreIdlePose(st) {
  const breath = Math.sin(st.t * 1.8) * 0.5;
  const pose = {
    offsetX: st.offsetX,
    facingLeft: false,
    hipDrop: 0.4 + breath * 0.2,
    lean0: 1.8, bend1: 0.8, bend2: 0.4,
    headTilt: 3 + breath * 0.25,
    armR: 4, elbowR: -10,
    armL: -14, elbowL: -16,
    rod: ROD_BACK_DEG, rodBackAngle: ROD_BACK_DEG, rodOnBack: 1,
    phase: 0, stepAmp: 0.04
  };
  const built = setStoreRig(pose);
  st.handPoint = rigLeftHandPoint(pose, built.matrices);
  st.bucketSwing = Math.sin(st.t * 1.6) * 0.025;
  st.bagHand = st.bagTaken ? rigHandPoint(pose, built.matrices) : null;
}

function enterStore() {
  game.scene = "store";
  game.village = null;
  game.shop = null;
  game.cityHover = false;
  game.hoverBucket = false;
  game.signHover = false;
  game.lakeSignHover = false;
  game.storeHover = false;
  game.storeSellerHover = false;
  game.storeShelfHover = false;
  game.storeItemHover = -1;
  game.hoverItem = -1;
  game.shopkeeperHover = false;
  game.sellerHover = -1;
  game.stow = null;
  game.cabinetOpen = 0;
  game.bucketSplash = 0;
  game.bobber = null;
  game.hangingFish = null;
  game.returnWalk = null;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
  setState("store");
  game.store = {
    phase: "enter",
    t: 0,
    offsetX: STORE_START_X,
    phaseW: 0,
    handPoint: null,
    bagHand: null,
    bagTaken: !!game.groceriesBag,
    bucketSwing: 0,
    sellerOpen: false,
    sellerHover: -1,
    doorOpen: 0
  };
  updateStore(0);
}

function returnToVillageFromStore() {
  const hasBag = !!(game.groceriesBag && game.store && game.store.bagTaken);
  game.store = null;
  game.scene = "village";
  game.storeSellerHover = false;
  game.storeShelfHover = false;
  game.storeItemHover = -1;
  game.storeHover = false;
  game.signHover = false;
  game.lakeSignHover = false;
  setState("village");
  game.village = {
    phase: "fromStore",
    offsetX: VILLAGE_STORE_X,
    fromRight: false,
    phaseW: 0,
    t: 0,
    handPoint: null,
    bagPoint: null,
    hasBag,
    bucketSwing: 0
  };
  updateVillage(0);
}

function startStoreExit() {
  const st = game.store;
  if (!storeCanExit()) return;
  st.sellerOpen = false;
  st.sellerHover = -1;
  st.doorOpen = 0;
  game.storeSellerHover = false;
  game.storeShelfHover = false;
  game.storeItemHover = -1;
  const basket = Object.values(game.pantry).reduce((s, n) => s + n, 0);
  if (basket > 0 && !game.groceriesBag) {
    st.phase = "takeBag";
    st.t = 0;
    st.phaseW = 0;
  } else {
    st.bagTaken = !!game.groceriesBag;
    st.phase = "leave";
    st.t = 0;
    st.phaseW = 0;
  }
}

function updateStore(dt) {
  const st = game.store;
  if (!st) return;
  if (st.phase === "enter") {
    if (dt > 0) {
      st.offsetX += STORE_SPEED * dt;
      st.phaseW += dt * 9.4;
      if (st.offsetX >= STORE_HOME_X) {
        st.offsetX = STORE_HOME_X;
        st.phase = "idle";
        st.t = 0;
        st.phaseW = 0;
        setStoreIdlePose(st);
      }
    }
    if (st.phase === "enter") setStoreWalkPose(st, false);
  } else if (st.phase === "idle") {
    st.t += dt;
    setStoreIdlePose(st);
  } else if (st.phase === "takeBag") {
    // Берёт у продавца пакет с купленными продуктами
    const dur = 0.95;
    const p = Math.min(1, st.t / dur);
    st.t += dt;
    const T1 = 0.42, T2 = 0.6;
    let bend;
    if (p < T1) bend = easeInOutQuad(p / T1);
    else if (p < T2) bend = 1;
    else bend = 1 - easeInOutQuad((p - T2) / (1 - T2));
    bend = Math.max(0, Math.min(1, bend));
    const pose = {
      offsetX: st.offsetX,
      facingLeft: false,
      hipDrop: 0.4 + 10 * bend,
      lean0: 1.8 + 20 * bend,
      bend1: 0.8 + 4 * bend,
      bend2: 0.4 + 2 * bend,
      headTilt: 3 * bend,
      armR: 4 - 28 * bend,
      elbowR: -10 - 8 * bend,
      armL: -14,
      elbowL: -16,
      rod: ROD_BACK_DEG,
      rodBackAngle: ROD_BACK_DEG,
      rodOnBack: 1,
      phase: 0,
      stepAmp: 0.04
    };
    const built = setStoreRig(pose);
    st.handPoint = rigLeftHandPoint(pose, built.matrices);
    if (p >= T1 && !game.groceriesBag) {
      game.groceriesBag = true;
      st.bagTaken = true;
    }
    st.bagHand = st.bagTaken ? rigHandPoint(pose, built.matrices) : null;
    if (p >= 1) {
      st.phase = "leave";
      st.t = 0;
      st.phaseW = 0;
      st.doorOpen = 0;
    }
  } else if (st.phase === "leave") {
    // Открывает дверь и выходит с пакетом покупок через проём
    st.t += dt;
    st.phaseW += dt * 9.4;
    st.offsetX -= STORE_SPEED * dt;
    st.doorOpen = interiorDoorOpenK(st.offsetX);
    setStoreWalkPose(st, true);
    if (st.offsetX <= DOOR_CENTER_X + 0.01) {
      returnToVillageFromStore();
      return;
    }
  }
}

function storeBuyItem(index) {
  const st = game.store;
  const good = STORE_GOODS[index];
  if (!st || !st.sellerOpen || !good) return;
  if ((game.money || 0) < good.price) {
    showMessage("Не хватает денег — продай улов рыболову", "#ffb3a8", 1.8);
    return;
  }
  game.money -= good.price;
  game.pantry[good.id] = (game.pantry[good.id] || 0) + 1;
  showMessage(`Куплено: ${good.name}`, "#ffe2a0", 1.5);
}

function drawStoreGoodIcon(good, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  if (scale) ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  const outline = "#3a2614";
  if (good.id === "bread") {
    ctx.fillStyle = "#c98f4f"; ctx.strokeStyle = outline; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#7a4c22"; ctx.lineWidth = 2;
    for (const bx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(bx - 3, -4); ctx.lineTo(bx + 3, 6); ctx.stroke(); }
  } else if (good.id === "milk") {
    ctx.fillStyle = "#f2efe6"; ctx.strokeStyle = "#5a6b78"; ctx.lineWidth = 1.8;
    roundRect(-7, -12, 14, 26, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#7fa9cf"; ctx.fillRect(-7, -4, 14, 7);
    ctx.fillStyle = "#4f7ea8"; ctx.fillRect(-4, -17, 8, 5);
  } else if (good.id === "eggs") {
    ctx.fillStyle = "#bf9b6d"; ctx.strokeStyle = outline; ctx.lineWidth = 1.6;
    roundRect(-15, 0, 30, 12, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f7f0df"; ctx.strokeStyle = "#8a7b64"; ctx.lineWidth = 1.2;
    for (const ex of [-8, 0, 8]) { ctx.beginPath(); ctx.ellipse(ex, -3, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  } else if (good.id === "sausage") {
    ctx.fillStyle = "#a34a3a"; ctx.strokeStyle = "#4d2119"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 8, -0.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e0c07a"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-16, 2); ctx.lineTo(-19, 5); ctx.moveTo(15, -4); ctx.lineTo(18, -7); ctx.stroke();
  } else if (good.id === "cheese") {
    ctx.fillStyle = "#e9c35a"; ctx.strokeStyle = "#7a5a1e"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-15, 6); ctx.lineTo(14, 6); ctx.lineTo(14, -2); ctx.lineTo(2, -12); ctx.lineTo(-15, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#b98d2f";
    for (const [hx, hy, hr] of [[-5, 1, 2.2], [5, 2, 1.8], [8, -3, 1.6]]) { ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill(); }
  } else if (good.id === "canned") {
    ctx.fillStyle = "#aeb6ba"; ctx.strokeStyle = "#4a555c"; ctx.lineWidth = 1.8;
    roundRect(-9, -12, 18, 24, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#b8533d"; ctx.fillRect(-9, -4, 18, 10);
    ctx.fillStyle = "#e6d7ac"; ctx.beginPath(); ctx.arc(0, 1, 3, 0, Math.PI * 2); ctx.fill();
  } else if (good.id === "tea") {
    ctx.fillStyle = "#b2432e"; ctx.strokeStyle = outline; ctx.lineWidth = 1.8;
    roundRect(-10, -13, 20, 26, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f1d58a"; ctx.fillRect(-6, -7, 12, 7);
    ctx.fillStyle = "#f1d58a"; ctx.font = "bold 7px Segoe UI, Arial"; ctx.textAlign = "center";
    ctx.fillText("ЧАЙ", 0, 10);
  } else if (good.id === "matches") {
    ctx.fillStyle = "#d9b57a"; ctx.strokeStyle = outline; ctx.lineWidth = 1.6;
    roundRect(-11, -7, 22, 15, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#8f5a2e"; ctx.fillRect(-11, -1, 22, 5);
    ctx.strokeStyle = "#c9a06a"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(4, -7); ctx.lineTo(12, -15); ctx.stroke();
    ctx.fillStyle = "#b2432e"; ctx.beginPath(); ctx.arc(12, -15, 2.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawStorekeeper() {
  const cx = 1006, cy = 354;
  const bob = Math.sin((game.time || 0) * 1.7) * 1.1;
  const hy = cy + bob;
  ctx.save();
  // туловище
  ctx.fillStyle = "#7a5335";
  roundRect(cx - 44, cy + 25, 88, 140, 22);
  ctx.fill();
  // голубой фартук
  ctx.fillStyle = "#5f87a8";
  roundRect(cx - 30, cy + 52, 60, 112, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(30,50,70,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#416581";
  roundRect(cx - 14, cy + 88, 28, 20, 4);
  ctx.fill();
  // шея
  ctx.fillStyle = "#e0a174";
  ctx.fillRect(cx - 8, cy + 15, 16, 16);
  // голова
  ctx.fillStyle = "#f0bc8c";
  ctx.beginPath();
  ctx.ellipse(cx, hy, 23, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a2a20";
  ctx.lineWidth = 2;
  ctx.stroke();
  // волосы/платок
  ctx.fillStyle = "#8a5a36";
  ctx.beginPath();
  ctx.arc(cx, hy - 7, 23, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6f4528";
  roundRect(cx - 24, hy - 20, 48, 10, 5);
  ctx.fill();
  // глаза и улыбка
  ctx.fillStyle = "#2b1d13";
  ctx.beginPath(); ctx.arc(cx - 8, hy + 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 8, hy + 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a3d2c";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, hy + 8, 7, 0.2, Math.PI - 0.2); ctx.stroke();
  if (game.storeSellerHover && !game.store.sellerOpen) {
    ctx.strokeStyle = "rgba(255, 224, 138, 0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, hy - 1, 34, 40, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStoreScene() {
  const st = game.store;
  // стены
  const wall = ctx.createLinearGradient(0, 0, 0, 560);
  wall.addColorStop(0, "#d8c19c");
  wall.addColorStop(0.55, "#e6d2b0");
  wall.addColorStop(1, "#c3a57d");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, 560);
  // окно слева
  ctx.fillStyle = "#8f6339";
  roundRect(170, 118, 180, 92, 6); ctx.fill();
  ctx.fillStyle = "#a9d3e3";
  roundRect(178, 126, 164, 76, 3); ctx.fill();
  ctx.strokeStyle = "#8f6339"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(260, 126); ctx.lineTo(260, 202); ctx.moveTo(178, 164); ctx.lineTo(342, 164); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.moveTo(190, 130); ctx.lineTo(224, 130); ctx.lineTo(190, 168); ctx.fill();
  // пол
  const floor = ctx.createLinearGradient(0, 560, 0, H);
  floor.addColorStop(0, "#a67b52");
  floor.addColorStop(1, "#7f5a38");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 560, W, H - 560);
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = "rgba(60, 38, 18, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 578 + i * 18);
    ctx.lineTo(W, 574 + i * 18);
    ctx.stroke();
  }
  // стеллаж с продуктами
  ctx.fillStyle = "rgba(20,12,6,0.28)";
  roundRect(196, 258, 630, 290, 8); ctx.fill();
  ctx.fillStyle = "#3a2614";
  roundRect(190, 250, 630, 290, 8); ctx.fill();
  ctx.fillStyle = "#57391f";
  ctx.fillRect(200, 260, 610, 270);
  for (const sy of [390, 520]) {
    ctx.fillStyle = "#8f6039";
    ctx.fillRect(200, sy, 610, 9);
    ctx.fillStyle = "rgba(255,225,175,0.3)";
    ctx.fillRect(200, sy, 610, 2);
  }
  ctx.textAlign = "center";
  ctx.font = "bold 26px Segoe UI, Arial";
  ctx.fillStyle = "#f4e3bd";
  ctx.fillText("ПРОДУКТЫ", 490, 296);
  for (let i = 0; i < STORE_GOODS.length; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const gx = 270 + col * 150;
    const gy = row === 0 ? 350 : 478;
    ctx.fillStyle = "rgba(20, 12, 7, 0.35)";
    ctx.beginPath(); ctx.ellipse(gx, gy + 24, 28, 6, 0, 0, Math.PI * 2); ctx.fill();
    drawStoreGoodIcon(STORE_GOODS[i], gx, gy, 1.55);
    ctx.font = "bold 13px Segoe UI, Arial";
    ctx.fillStyle = "#f2e2c2";
    ctx.fillText(STORE_GOODS[i].short, gx, gy + 42);
    ctx.font = "12px Segoe UI, Arial";
    ctx.fillStyle = "#f0c97c";
    ctx.fillText(`${STORE_GOODS[i].price} ₽`, gx, gy + 58);
  }
  if (game.storeShelfHover && st && !st.sellerOpen && st.phase === "idle") {
    ctx.strokeStyle = "rgba(255, 224, 138, 0.9)";
    ctx.lineWidth = 3;
    roundRect(STORE_SHELF_RECT.x, STORE_SHELF_RECT.y, STORE_SHELF_RECT.w, STORE_SHELF_RECT.h, 8);
    ctx.stroke();
  }
  // дверь слева (открывается при выходе)
  drawInteriorDoor(st ? st.doorOpen || 0 : 0, storeCanExit() && game.shopDoorHover);
  // продавец
  drawStorekeeper();
  // прилавок
  ctx.fillStyle = "rgba(20, 14, 8, 0.3)";
  ctx.beginPath(); ctx.ellipse(1090, 650, 190, 13, 0, 0, Math.PI * 2); ctx.fill();
  const counter = ctx.createLinearGradient(0, 486, 0, 650);
  counter.addColorStop(0, "#9a6a3e");
  counter.addColorStop(0.6, "#7b512c");
  counter.addColorStop(1, "#58381d");
  ctx.fillStyle = counter;
  roundRect(908, 486, 372, 164, 4);
  ctx.fill();
  ctx.strokeStyle = "#3b2513";
  ctx.lineWidth = 3;
  roundRect(908, 486, 372, 164, 4);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const px = 920 + i * 118;
    ctx.fillStyle = "rgba(35, 20, 10, 0.3)";
    ctx.fillRect(px, 500, 104, 132);
    ctx.strokeStyle = "rgba(205, 155, 95, 0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(px, 500, 104, 132);
  }
  ctx.fillStyle = "#a9774a";
  ctx.fillRect(904, 484, 380, 12);
  ctx.fillStyle = "rgba(255, 228, 180, 0.35)";
  ctx.fillRect(904, 484, 380, 3);
  // касса
  const regX = 1130, regY = 430;
  ctx.fillStyle = "#3d444b";
  roundRect(regX, regY, 104, 56, 5); ctx.fill();
  ctx.fillStyle = "#59626b";
  roundRect(regX + 4, regY + 4, 96, 18, 3); ctx.fill();
  ctx.fillStyle = "#25352e";
  roundRect(regX + 10, regY + 26, 52, 16, 2); ctx.fill();
  ctx.fillStyle = "#9fe08a"; ctx.font = "bold 11px Consolas, monospace"; ctx.textAlign = "left";
  ctx.fillText(`${game.money || 0} ₽`, regX + 14, regY + 38);
  ctx.fillStyle = "#8b949c";
  for (let rx = 0; rx < 5; rx++) for (let ry = 0; ry < 2; ry++) ctx.fillRect(regX + 68 + rx * 6, regY + 27 + ry * 7, 4, 4);
}

function drawStoreSellerPrompt() {
  const st = game.store;
  if (!st || st.sellerOpen) return;
  if (!game.storeSellerHover && !game.storeShelfHover) return;
  const text = game.storeSellerHover ? "Товары продавца" : "Клик — посмотреть товары";
  ctx.save();
  ctx.font = "bold 16px Segoe UI, Arial";
  const tw = ctx.measureText(text).width;
  const bw = tw + 32, bh = 38;
  const x = game.storeShelfHover && !game.storeSellerHover ? STORE_SHELF_RECT.x + STORE_SHELF_RECT.w / 2 - bw / 2 : W - bw - 24;
  const y = 206;
  ctx.fillStyle = "rgba(28, 18, 10, 0.94)";
  roundRect(x, y, bw, bh, 9); ctx.fill();
  ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 2; roundRect(x, y, bw, bh, 9); ctx.stroke();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffe6ad";
  ctx.fillText(text, x + bw / 2, y + bh / 2 + 1);
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

function drawStoreSellerPanel(st) {
  const p = STORE_PANEL;
  ctx.save();
  ctx.fillStyle = "rgba(10, 8, 6, 0.42)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(12, 8, 5, 0.4)";
  roundRect(p.x + 6, p.y + 8, p.w, p.h, 14); ctx.fill();
  ctx.fillStyle = "#2f1d10";
  roundRect(p.x, p.y, p.w, p.h, 14); ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8, 11); ctx.fill();
  const paper = ctx.createLinearGradient(0, p.y + 10, 0, p.y + p.h - 10);
  paper.addColorStop(0, "#f5ead0"); paper.addColorStop(1, "#e0c9a1");
  ctx.fillStyle = paper;
  roundRect(p.x + 10, p.y + 10, p.w - 20, p.h - 20, 7); ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "bold 22px Segoe UI, Arial";
  ctx.fillStyle = "#2f4228";
  ctx.fillText("ПРОДУКТОВЫЙ МАГАЗИН", p.x + 26, p.y + 39);
  ctx.textAlign = "right";
  ctx.font = "bold 15px Segoe UI, Arial";
  ctx.fillStyle = "#6b2d1c";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽`, p.x + p.w - 64, p.y + 38);
  ctx.textAlign = "left";
  ctx.font = "13px Segoe UI, Arial";
  ctx.fillStyle = "#6b4c30";
  ctx.fillText("Клик по товару — купить · крестик или клик по продавцу — закрыть", p.x + 26, p.y + 58);
  ctx.strokeStyle = "rgba(105, 72, 38, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(p.x + 22, p.y + 66); ctx.lineTo(p.x + p.w - 22, p.y + 66); ctx.stroke();
  const cb = storeCloseRect();
  ctx.fillStyle = "rgba(90, 56, 29, 0.16)";
  roundRect(cb.x, cb.y, cb.w, cb.h, 6); ctx.fill();
  ctx.strokeStyle = "rgba(90, 56, 29, 0.55)";
  ctx.lineWidth = 1.5; roundRect(cb.x, cb.y, cb.w, cb.h, 6); ctx.stroke();
  ctx.strokeStyle = "#4a2d16"; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cb.x + 10, cb.y + 10); ctx.lineTo(cb.x + cb.w - 10, cb.y + cb.h - 10);
  ctx.moveTo(cb.x + cb.w - 10, cb.y + 10); ctx.lineTo(cb.x + 10, cb.y + cb.h - 10);
  ctx.stroke();
  for (let i = 0; i < STORE_GOODS.length; i++) {
    const g = STORE_GOODS[i];
    const r = storeItemRect(i);
    const hover = game.storeItemHover === i;
    ctx.fillStyle = hover ? "rgba(255, 220, 130, 0.45)" : "rgba(120, 80, 40, 0.09)";
    roundRect(r.x, r.y, r.w, r.h, 6); ctx.fill();
    ctx.strokeStyle = hover ? "#b47d2c" : "rgba(120, 85, 45, 0.35)";
    ctx.lineWidth = hover ? 2.2 : 1.3;
    roundRect(r.x, r.y, r.w, r.h, 6); ctx.stroke();
    drawStoreGoodIcon(g, r.x + 42, r.y + r.h / 2, 1.55);
    ctx.textAlign = "left";
    ctx.font = "bold 15px Segoe UI, Arial";
    ctx.fillStyle = "#2f3a24";
    ctx.fillText(g.short, r.x + 78, r.y + 38, r.w - 86);
    ctx.font = "bold 15px Segoe UI, Arial";
    ctx.fillStyle = "#7a3d1d";
    ctx.fillText(`${g.price} ₽`, r.x + 78, r.y + 61);
    if ((game.money || 0) < g.price) {
      ctx.font = "11px Segoe UI, Arial";
      ctx.fillStyle = "#9a3d2c";
      ctx.fillText("не хватает денег", r.x + 78, r.y + 80, r.w - 86);
    }
    const have = game.pantry[g.id] || 0;
    if (have > 0) {
      ctx.textAlign = "right";
      ctx.font = "11px Segoe UI, Arial";
      ctx.fillStyle = "#3f6a3b";
      ctx.fillText(`куплено: ${have}`, r.x + r.w - 10, r.y + r.h - 10);
    }
  }
  ctx.restore();
}

function drawStoreHud() {
  const st = game.store;
  ctx.save();
  if (st && st.sellerOpen) drawStoreSellerPanel(st);
  else drawStoreSellerPrompt();
  if (game.message && !(st && st.sellerOpen)) {
    const a = Math.min(1, game.message.left / 0.3);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.font = "bold 34px Segoe UI, Arial";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(10, 20, 30, 0.75)";
    ctx.strokeText(game.message.text, W / 2, 130);
    ctx.fillStyle = game.message.color;
    ctx.fillText(game.message.text, W / 2, 130);
    ctx.restore();
  }
  ctx.fillStyle = "rgba(10, 20, 30, 0.56)";
  roundRect(24, 22, 378, 52, 14); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillText("Обычный магазин «Продукты»", 44, 55);
  const basket = Object.values(game.pantry).reduce((s, n) => s + n, 0);
  ctx.fillStyle = "rgba(10, 20, 30, 0.56)";
  roundRect(W - 386, 22, 362, 52, 14); ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.textAlign = "right";
  ctx.font = "bold 18px Segoe UI, Arial";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽ · В корзине: ${basket}`, W - 42, 55);
  let hint = "";
  if (st) {
    if (st.phase === "enter") hint = "Заходит в продуктовый магазин…";
    else if (st.phase === "leave") hint = "Выходит из магазина в деревню…";
    else if (st.phase === "idle") {
      if (st.sellerOpen) {
        if (game.storeItemHover >= 0) {
          const g = STORE_GOODS[game.storeItemHover];
          hint = (game.money || 0) < g.price ? `Не хватает денег на «${g.name}» — нужно ${g.price} ₽` : `Купить: ${g.name} — ${g.price} ₽`;
        } else {
          hint = "Клик по товару — купить · крестик или клик по продавцу — закрыть";
        }
      } else if (game.storeSellerHover) {
        hint = "Клик по продавцу — открыть товары";
      } else if (game.storeShelfHover) {
        hint = "Клик по полкам — посмотреть товары";
      } else {
        hint = "Это обычный магазин продуктов · клик по продавцу или полке — товары";
      }
    }
  }
  const canExit = storeCanExit();
  if (hint) {
    ctx.textAlign = "center";
    ctx.font = "20px Segoe UI, Arial";
    const tw = ctx.measureText(hint).width;
    const hy = canExit ? H - 116 : H - 56;
    ctx.fillStyle = "rgba(10, 20, 30, 0.52)";
    roundRect(W / 2 - tw / 2 - 18, hy, tw + 36, 36, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(hint, W / 2, hy + 25);
  }
  if (canExit) {
    const b = STORE_EXIT_BTN;
    ctx.fillStyle = game.shopExitHover ? "#8a5a30" : "#5a3a20";
    roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.strokeStyle = game.shopExitHover ? "#ffe08a" : "#c89557";
    ctx.lineWidth = 2.5;
    roundRect(b.x, b.y, b.w, b.h, 8); ctx.stroke();
    ctx.textAlign = "center";
    ctx.font = "bold 18px Segoe UI, Arial";
    ctx.fillStyle = "#f6e3bb";
    ctx.fillText("Выйти в деревню", W / 2, b.y + 29);
  }
  ctx.restore();
}

// ---------- ПРИКОРМКА: АНИМАЦИЯ И ЭФФЕКТ НА ВОДЕ ----------
const BAIT_STAND_X = 38; // у края пирса (центр ~430)
const BAIT_KNEEL_POSE = {
  offsetX: 0, facingLeft: false, hipDrop: 42, lean0: 20, bend1: 8, bend2: 4, headTilt: 8,
  armL: -46, elbowL: -16, armR: -40, elbowR: -28, rod: 0,
  kneel: 1, footOffsetL: 28
};

function startBaitAction() {
  if (game.scene !== "fishing" || game.state !== "idle" || !rigReady()) return;
  game.message = null;
  game.hangingFish = null;
  game.returnWalk = null;
  game.stow = null;
  game.bobber = null;
  game.cabinetOpen = 0;
  game.hoverBucket = false;
  game.cityHover = false;
  game.hoverBait = false;
  game.standX = 0;
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
  setState("bait");
  game.bait = {
    phase: "layRod",
    t: 0,
    offsetX: 0,
    phaseW: 0,
    variant: Math.random() < 0.5 ? "stand" : "kneel",
    rodDown: false,
    tubInHand: false,
    tubTilt: 0,
    handPoint: null,
    rightHand: null,
    throwFx: null,
    fxSpawned: false
  };
  updateBait(0);
}

function updateBait(dt) {
  const b = game.bait;
  if (!b) return;

  // полёт прикормки при броске стоя
  if (b.throwFx) {
    b.throwFx.t += dt;
    if (b.throwFx.t >= b.throwFx.dur) {
      spawnBaitFx(b.throwFx.x1, b.throwFx.y1);
      b.throwFx = null;
    }
  }

  if (b.phase === "layRod") {
    // Кладёт удочку на настил слева от себя
    const dur = 2.0;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    const T0 = 0.09, T1 = 0.59, T2 = 0.65;
    b.rodDown = p >= T1;
    let pose;
    if (p < T0) {
      pose = mixStowPose(STOW_STAND_POSE, STOW_STAND_LEFT_POSE, 0);
      pose.faceScaleX = Math.cos(Math.PI * p / T0);
    } else if (p < T1) {
      pose = mixStowPose(STOW_STAND_LEFT_POSE, STOW_DEEP_LEFT_POSE, easeInOutQuad((p - T0) / (T1 - T0)));
    } else if (p < T2) {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_DEEP_LEFT_POSE, 1);
    } else {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_STAND_LEFT_POSE, easeInOutQuad((p - T2) / (1 - T2)));
    }
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 1) {
      b.phase = "takeBait";
      b.t = 0;
    }
  } else if (b.phase === "takeBait") {
    // Достаёт маленькое ведёрко с прикормкой
    const dur = 0.8;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    const T1 = 0.42;
    const bend = p < T1 ? easeInOutQuad(p / T1) : 1 - easeInOutQuad((p - T1) / (1 - T1));
    const hold = p < T1 ? 0 : easeInOutQuad((p - T1) / (1 - T1));
    const pose = {
      offsetX: 0,
      facingLeft: true,
      hipDrop: 0.4 + 16 * bend,
      lean0: 2 + 26 * bend,
      bend1: 1 + 6 * bend,
      bend2: 0.5 + 3 * bend,
      headTilt: 3 * bend,
      armL: -10 * bend - 30 * hold,
      elbowL: -8 * bend - 22 * hold,
      armR: -4 * bend,
      elbowR: -8 * bend,
      rod: 0,
      phase: 0,
      stepAmp: 0.04
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 0.35) b.tubInHand = true;
    b.handPoint = rigLeftHandPoint(pose, built.matrices);
    if (p >= 1) {
      b.phase = "turnRight";
      b.t = 0;
    }
  } else if (b.phase === "turnRight") {
    const dur = 0.22;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    const pose = {
      offsetX: 0,
      facingLeft: false,
      faceScaleX: -Math.cos(Math.PI * p),
      hipDrop: 0.4, lean0: 2, bend1: 1, bend2: 0.5, headTilt: 0,
      armL: -30, elbowL: -22, armR: -4, elbowR: -8, rod: 0,
      phase: 0, stepAmp: 0.04
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    b.handPoint = rigLeftHandPoint(pose, built.matrices);
    if (p >= 1) {
      b.phase = "walkToWater";
      b.t = 0;
      b.phaseW = 0;
    }
  } else if (b.phase === "walkToWater") {
    b.t += dt;
    const target = BAIT_STAND_X;
    const speed = 74;
    b.offsetX = Math.min(target, b.offsetX + speed * dt);
    const remaining = Math.abs(target - b.offsetX);
    const settle = Math.min(1, remaining / 20);
    const amp = 0.3 + 0.7 * settle;
    b.phaseW += dt * 8.6;
    const swing = Math.sin(b.phaseW);
    const pose = {
      offsetX: b.offsetX,
      facingLeft: false,
      hipDrop: 0.8 * Math.abs(Math.cos(b.phaseW)) * amp + 0.4,
      lean0: 2.5 + 1.5 * settle,
      bend1: 0.8, bend2: 0.4, headTilt: 0,
      armL: -30 + swing * 2, elbowL: -22,
      armR: -5 + swing * 4, elbowR: -9,
      rod: 0, phase: b.phaseW, stepAmp: amp
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    b.handPoint = rigLeftHandPoint(pose, built.matrices);
    if (remaining < 0.4) {
      b.offsetX = target;
      b.phase = b.variant === "stand" ? "throwStand" : "kneelDown";
      b.t = 0;
      b.phaseW = 0;
    }
  } else if (b.phase === "throwStand") {
    // Вариант 1: стоя кидает прикормку в воду
    const dur = 1.15;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    let armR, elbowR;
    if (p < 0.34) {
      const k = easeInOutQuad(p / 0.34);
      armR = -5 + 45 * k;
      elbowR = -10 - 22 * k;
    } else if (p < 0.54) {
      const k = easeOutCubic((p - 0.34) / 0.20);
      armR = 40 - 120 * k;
      elbowR = -32 - 10 * k;
    } else {
      const k = easeInOutQuad((p - 0.54) / 0.46);
      armR = -80 + 50 * k;
      elbowR = -42 + 20 * k;
    }
    const bodyLean = Math.sin(Math.min(1, p / 0.55) * Math.PI);
    const pose = {
      offsetX: BAIT_STAND_X,
      facingLeft: false,
      hipDrop: 1.8 + 3.5 * bodyLean,
      lean0: 2 + 8 * bodyLean,
      bend1: 1 + 2 * bodyLean,
      bend2: 0.5 + 1 * bodyLean,
      headTilt: 1.2 * bodyLean,
      armL: -30, elbowL: -22,
      armR, elbowR,
      rod: 0, phase: 0, stepAmp: 0.05
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    b.handPoint = rigLeftHandPoint(pose, built.matrices);
    b.rightHand = rigHandPoint(pose, built.matrices);
    if (!b.throwFx && p >= 0.44) {
      b.throwFx = {
        x0: b.rightHand.x,
        y0: b.rightHand.y,
        x1: 640,
        y1: 596,
        t: 0,
        dur: 0.55
      };
    }
    if (p >= 1) {
      b.tubInHand = false;
      b.phase = "walkBack";
      b.t = 0;
      b.phaseW = 0;
    }
  } else if (b.phase === "kneelDown") {
    // Вариант 2: встаёт на одно колено
    const dur = 0.55;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    const k = easeInOutQuad(p);
    const standPose = {
      offsetX: BAIT_STAND_X, facingLeft: false, hipDrop: 0.4, lean0: 2, bend1: 1, bend2: 0.5,
      headTilt: 0, armL: -30, elbowL: -22, armR: -6, elbowR: -10, rod: 0,
      phase: 0, stepAmp: 0.04, kneel: 0, footOffsetL: 0
    };
    const kneelPose = { ...BAIT_KNEEL_POSE, offsetX: BAIT_STAND_X };
    const pose = mixBucketPose(standPose, kneelPose, k);
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    b.handPoint = rigLeftHandPoint(pose, built.matrices);
    b.rightHand = rigHandPoint(pose, built.matrices);
    if (p >= 1) {
      b.phase = "sprinkle";
      b.t = 0;
    }
  } else if (b.phase === "sprinkle") {
    // Насыпает прикормку в воду с колена
    const dur = 2.2;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    const pourK = p < 0.18 ? easeInOutQuad(p / 0.18) : 1;
    const wob = Math.sin(b.t * 7.5);
    const pose = {
      ...BAIT_KNEEL_POSE,
      offsetX: BAIT_STAND_X,
      lean0: 20 + Math.sin(b.t * 2.2) * 1.5,
      headTilt: 8 + Math.sin(b.t * 3.1) * 1.2,
      armL: -46 - 12 * pourK,
      elbowL: -16 + 6 * pourK,
      armR: -40 + wob * 8,
      elbowR: -28 + Math.cos(b.t * 7.5) * 6
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    b.handPoint = rigLeftHandPoint(pose, built.matrices);
    b.rightHand = rigHandPoint(pose, built.matrices);
    b.tubTilt = 0.85 * pourK;
    if (p >= 0.18 && !b.fxSpawned) {
      b.fxSpawned = true;
      spawnBaitFx(560, 596);
    }
    if (p >= 1) {
      b.tubTilt = 0;
      b.phase = "standUp";
      b.t = 0;
    }
  } else if (b.phase === "standUp") {
    const dur = 0.55;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    const k = easeInOutQuad(p);
    const standPose = {
      offsetX: BAIT_STAND_X, facingLeft: false, hipDrop: 0.4, lean0: 2, bend1: 1, bend2: 0.5,
      headTilt: 0, armL: -30, elbowL: -22, armR: -6, elbowR: -10, rod: 0,
      phase: 0, stepAmp: 0.04, kneel: 0, footOffsetL: 0
    };
    const kneelPose = { ...BAIT_KNEEL_POSE, offsetX: BAIT_STAND_X };
    const pose = mixBucketPose(kneelPose, standPose, k);
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    b.handPoint = rigLeftHandPoint(pose, built.matrices);
    if (p >= 1) {
      b.tubInHand = false;
      b.phase = "walkBack";
      b.t = 0;
      b.phaseW = 0;
    }
  } else if (b.phase === "walkBack") {
    b.t += dt;
    const target = 0;
    const speed = 76;
    b.offsetX = Math.max(target, b.offsetX - speed * dt);
    const remaining = Math.abs(target - b.offsetX);
    const settle = Math.min(1, remaining / 20);
    const amp = 0.3 + 0.7 * settle;
    b.phaseW += dt * 8.8;
    const swing = Math.sin(b.phaseW);
    const pose = {
      offsetX: b.offsetX,
      facingLeft: true,
      hipDrop: 0.8 * Math.abs(Math.cos(b.phaseW)) * amp + 0.4,
      lean0: 2.5 + 1.5 * settle,
      bend1: 0.8, bend2: 0.4, headTilt: 0,
      armL: -8 - swing * 5, elbowL: -8,
      armR: -6 + swing * 5, elbowR: -8,
      rod: 0, phase: b.phaseW, stepAmp: amp
    };
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (remaining < 0.4) {
      b.offsetX = 0;
      b.phase = "pickRod";
      b.t = 0;
      b.phaseW = 0;
    }
  } else if (b.phase === "pickRod") {
    // Поднимает удочку и возвращается в исходную стойку
    const dur = 2.0;
    const p = Math.min(1, b.t / dur);
    b.t += dt;
    const T1 = 0.42, T2 = 0.54, T3 = 0.78;
    b.rodDown = p < T1;
    let pose;
    if (p < T1) {
      pose = mixStowPose(STOW_STAND_LEFT_POSE, STOW_DEEP_LEFT_POSE, easeInOutQuad(p / T1));
    } else if (p < T2) {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_DEEP_LEFT_POSE, 1);
    } else if (p < T3) {
      pose = mixStowPose(STOW_DEEP_LEFT_POSE, STOW_STAND_LEFT_POSE, easeInOutQuad((p - T2) / (T3 - T2)));
    } else {
      const k = easeInOutQuad((p - T3) / (1 - T3));
      pose = mixStowPose(STOW_STAND_LEFT_POSE, STOW_STAND_POSE, k);
      pose.faceScaleX = -Math.cos(Math.PI * k);
    }
    pose.offsetX = 0;
    const built = buildRig(pose);
    game.rigPose = pose;
    game.rigMatrices = built.matrices;
    game.rigTip = built.tipScreen;
    if (p >= 1) {
      b.rodDown = false;
      game.bait = null;
      game.rigPose = null;
      game.rigMatrices = null;
      game.rigTip = null;
      setState("idle");
    }
  }
}

function spawnBaitFx(x, y) {
  const colors = ["#e7cf9b", "#d4b477", "#b9935a", "#8c6b42", "#f1e1b4", "#c7a060"];
  const particles = [];
  for (let i = 0; i < 84; i++) {
    particles.push({
      a: Math.random() * Math.PI * 2,
      r0: Math.random() * 6,
      spread: 18 + Math.random() * 150,
      delay: Math.random() * 0.35,
      size: 1.0 + Math.random() * 2.2,
      color: colors[(Math.random() * colors.length) | 0],
      phase: Math.random() * Math.PI * 2,
      drift: (Math.random() - 0.5) * 0.8
    });
  }
  game.baitFx = { x, y, t: 0, dur: 60, particles };
  addRipple(x, y, 66, 0.85);
  addRipple(x + 8, y + 2, 42, 0.6);
}

function drawBaitFx() {
  const fx = game.baitFx;
  if (!fx) return;
  const t = fx.t, p = t / fx.dur;
  const alpha = Math.min(1, t / 0.4) * Math.min(1, (fx.dur - t) / 5);
  if (alpha <= 0.01) return;
  const spreadK = 1 - Math.exp(-t / 11);
  const cloudR = 20 + 135 * spreadK;

  ctx.save();
  // размытое облачко прикормки на воде
  ctx.save();
  ctx.translate(fx.x, fx.y);
  ctx.scale(1, 0.34);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, cloudR);
  g.addColorStop(0, `rgba(233, 214, 168, ${(0.26 * alpha).toFixed(3)})`);
  g.addColorStop(0.55, `rgba(212, 186, 136, ${(0.13 * alpha).toFixed(3)})`);
  g.addColorStop(1, "rgba(212, 186, 136, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, cloudR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // лёгкие расходящиеся круги
  for (let k = 0; k < 3; k++) {
    const q = ((t * 0.085 + k / 3) % 1 + 1) % 1;
    const rr = 16 + q * (58 + 72 * spreadK);
    ctx.strokeStyle = `rgba(250, 245, 225, ${(0.14 * (1 - q) * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(fx.x, fx.y, rr, rr * 0.33, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // крошки, расплывающиеся частицами по воде
  ctx.globalAlpha = alpha;
  for (const pt of fx.particles) {
    const lt = Math.max(0, t - pt.delay);
    const sp = 1 - Math.exp(-lt / 10);
    const rr = (pt.r0 + pt.spread * sp) * (1 - 0.1 * p);
    const ang = pt.a + Math.sin(lt * 0.35 + pt.phase) * 0.12 + lt * 0.02 * pt.drift;
    const px = fx.x + Math.cos(ang) * rr;
    const py = fx.y + Math.sin(ang) * rr * 0.34 + Math.sin(lt * 1.3 + pt.phase) * 1.2;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.ellipse(px, py, pt.size, pt.size * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Маленькое ведёрко с прикормкой в руке
function drawBaitTubAt(hx, hy, tilt, scale) {
  const sc = scale == null ? 1 : scale;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(tilt || 0);
  ctx.scale(sc, sc);
  // дужка
  ctx.strokeStyle = "#3a4047";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-13, 8);
  ctx.quadraticCurveTo(0, -8, 13, 8);
  ctx.stroke();
  ctx.strokeStyle = "rgba(200, 220, 230, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-12, 7);
  ctx.quadraticCurveTo(0, -6.5, 12, 7);
  ctx.stroke();
  // корпус
  const topY = 7, botY = 36, topRx = 15, botRx = 12;
  const grad = ctx.createLinearGradient(-15, 0, 15, 0);
  grad.addColorStop(0, "#3c2818");
  grad.addColorStop(0.3, "#74502e");
  grad.addColorStop(0.68, "#b07a45");
  grad.addColorStop(0.86, "#d9a563");
  grad.addColorStop(1, "#79512c");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-topRx, topY);
  ctx.lineTo(topRx, topY);
  ctx.lineTo(botRx, botY);
  ctx.quadraticCurveTo(0, botY + 4, -botRx, botY);
  ctx.closePath();
  ctx.fill();
  // обручи
  ctx.strokeStyle = "#2f353c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-13.5, 17); ctx.lineTo(13.5, 17);
  ctx.moveTo(-11.5, 30); ctx.lineTo(11.5, 30);
  ctx.stroke();
  // верхний борт и содержимое
  ctx.fillStyle = "#2b1c10";
  ctx.beginPath();
  ctx.ellipse(0, topY, topRx, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#d9b87d";
  ctx.beginPath();
  ctx.ellipse(0, topY + 0.8, topRx - 2.8, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f0d9a8";
  for (const [dx, dy] of [[-5, 0.6], [2, 1.4], [6, 0.2], [-1, -0.6]]) {
    ctx.beginPath();
    ctx.arc(dx, topY + dy, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Визуал анимации прикормки: ведёрко в руке, летящая прикормка, струйка крошек
function drawBaitActionOverlay() {
  const b = game.bait;
  if (!b) return;
  if (b.tubInHand && b.handPoint) {
    drawBaitTubAt(b.handPoint.x, b.handPoint.y, b.tubTilt || 0, 1);
  }
  if (b.throwFx) {
    const fx = b.throwFx;
    const q = Math.min(1, fx.t / fx.dur);
    const x = fx.x0 + (fx.x1 - fx.x0) * q;
    const y = fx.y0 + (fx.y1 - fx.y0) * q - Math.sin(Math.PI * q) * 92;
    ctx.save();
    ctx.translate(x, y);
    // комочек прикормки и разлетающиеся крошки
    ctx.fillStyle = "#d9bf86";
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 4.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8f6b3d";
    ctx.beginPath();
    ctx.ellipse(2, 1.2, 3.5, 2.2, 0.4, 0, Math.PI * 2);
    ctx.fill();
    const cols = ["#e7cf9b", "#c7a060", "#8c6b42", "#f1e1b4"];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.3 + q * 7;
      const rr = 5 + Math.sin(i * 1.9 + q * 5) * 7;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.8 + 2, 1.5 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (b.phase === "sprinkle" && b.handPoint) {
    const sx = b.handPoint.x + 12, sy = b.handPoint.y + 12;
    const tx = 560, ty = 596;
    const cols = ["#e7cf9b", "#d4b477", "#b9935a", "#f1e1b4"];
    for (let i = 0; i < 20; i++) {
      const life = 0.9;
      const q = (((game.time * 1.7 + i * 0.127) % life) + life) % life / life;
      const x = sx + (tx - sx) * q + Math.sin(i * 7.3 + game.time * 5) * (3 + 10 * q);
      const y = sy + (ty - sy) * (q * q);
      ctx.globalAlpha = 0.9 * (1 - 0.35 * q);
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(x, y, 1.2 + (i % 3) * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

const BAIT_BTN = { x: 24, y: 106, w: 206, h: 50 };
function pointInBaitButton(pt) {
  if (game.scene !== "fishing" || game.cabinetOpen > 0.05) return false;
  const r = BAIT_BTN;
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

function drawBaitButton() {
  if (game.scene !== "fishing" || game.cabinetOpen > 0.05) return;
  const r = BAIT_BTN;
  const hover = game.hoverBait && game.state === "idle";
  ctx.save();
  ctx.fillStyle = "rgba(10, 20, 30, 0.55)";
  roundRect(r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  if (hover) {
    ctx.strokeStyle = "rgba(255, 226, 140, 0.95)";
    ctx.lineWidth = 2;
    roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 11);
    ctx.stroke();
  }
  drawBaitTubAt(r.x + 25, r.y + 14, 0.08, 0.62);
  ctx.textAlign = "left";
  ctx.font = "bold 16px Segoe UI, Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Прикормка", r.x + 48, r.y + 23);
  ctx.font = "11px Segoe UI, Arial";
  if (game.baitFx) {
    const left = Math.max(0, Math.ceil(game.baitFx.dur - game.baitFx.t));
    ctx.fillStyle = "#ffd98a";
    ctx.fillText(`крошки в воде · ${left} с`, r.x + 48, r.y + 39);
  } else {
    ctx.fillStyle = "#c9e2d2";
    ctx.fillText("клик — прикормить воду", r.x + 48, r.y + 39);
  }
  ctx.restore();
}

// ---------- КАРМАН НА ПРИЧАЛЕ: МИНИ-ИНВЕНТАРЬ НА ДВЕ ЯЧЕЙКИ ----------
const POCKET_PANEL = { x: 398, y: 286, w: 336, h: 206 };
const POCKET_LOCAL = { x: 113, y: 133, w: 15, h: 17 };

function pocketActive() {
  return game.scene === "fishing" && game.state === "idle" && (game.cabinetOpen || 0) <= 0.05;
}

function pocketRect() {
  const f = C.fisherman, fs = f.fullSheet, s = f.scale;
  const dx = f.x - fs.anchorX * s + (game.standX || 0);
  const dy = f.bottomY - fs.anchorY * s;
  return {
    x: dx + POCKET_LOCAL.x * s,
    y: dy + POCKET_LOCAL.y * s,
    w: POCKET_LOCAL.w * s,
    h: POCKET_LOCAL.h * s
  };
}

function pocketHitRect() {
  const r = pocketRect();
  return { x1: r.x - 8, y1: r.y - 8, x2: r.x + r.w + 8, y2: r.y + r.h + 8 };
}

function pointInPocket(pt) {
  if (!pocketActive()) return false;
  const r = pocketHitRect();
  return pt.x >= r.x1 && pt.x <= r.x2 && pt.y >= r.y1 && pt.y <= r.y2;
}

function pointInPocketPanel(pt) {
  if (!game.pocketOpen) return false;
  const p = POCKET_PANEL;
  return pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h;
}

function pocketSlotRect(i) {
  const p = POCKET_PANEL, sw = 68, sh = 68;
  return { x: p.x + 20 + i * (sw + 12), y: p.y + 44, w: sw, h: sh };
}

function pocketSlotAtPoint(pt) {
  if (!game.pocketOpen) return -1;
  for (let i = 0; i < 2; i++) {
    const r = pocketSlotRect(i);
    if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) return i;
  }
  return -1;
}

function closePocket() {
  game.pocketOpen = false;
  game.pocketSlotHover = -1;
}

// Добавить мелкий предмет в карман (например, купленные крючки или прикормку)
function canAddPocketItem(item) {
  if (!item) return false;
  const same = game.pocket.findIndex((it) => it && it.kind === item.kind && it.name === item.name);
  if (same >= 0) return true;
  return game.pocket.some((it) => !it);
}

function addPocketItem(item) {
  if (!item) return false;
  const qty = item.qty || 1;
  const same = game.pocket.findIndex((it) => it && it.kind === item.kind && it.name === item.name);
  if (same >= 0) {
    game.pocket[same].qty += qty;
    return true;
  }
  const empty = game.pocket.findIndex((it) => !it);
  if (empty >= 0) {
    game.pocket[empty] = { kind: item.kind, name: item.name, qty };
    return true;
  }
  return false;
}

function usePocketSlot(index) {
  const it = game.pocket[index];
  if (!it || !it.qty) return false;
  if (it.kind === "bait") {
    if (game.baitFx) {
      showMessage("Прикормка уже рассыпана в воде", "#ffd98a", 1.5);
      return false;
    }
    if (game.state !== "idle" || !rigReady()) return false;
    it.qty -= 1;
    if (it.qty <= 0) game.pocket[index] = null;
    closePocket();
    startBaitAction();
    return true;
  }
  if (it.kind === "hook") {
    showMessage(`${it.name} — запасной крючок в кармане`, "#d9c79a", 1.6);
    return true;
  }
  return false;
}

function drawPocketItemIcon(it, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (it.kind === "bait") {
    ctx.fillStyle = "#c9a86b";
    ctx.strokeStyle = "#4b341b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.quadraticCurveTo(-15, 4, -9, 12);
    ctx.quadraticCurveTo(0, 16, 10, 12);
    ctx.quadraticCurveTo(15, 3, 10, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8f6d3d";
    roundRect(-9, -15, 18, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#e6d2a2";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.quadraticCurveTo(0, -5, 8, -9);
    ctx.stroke();
    ctx.fillStyle = "#8b5e2f";
    for (const [gx, gy, gr] of [[-4, 2, 1.4], [4, 1, 1.3], [1, 7, 1.5], [-5, 9, 1.1], [6, 9, 1.2]]) {
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,240,200,0.4)";
    ctx.beginPath();
    ctx.ellipse(-4, 6, 2.4, 4, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (it.kind === "hook") {
    ctx.strokeStyle = "#cfd8de";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(3, -11, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3, -8);
    ctx.lineTo(3, 6);
    ctx.arc(-3, 6, 6, 0, Math.PI, false);
    ctx.lineTo(-9, 2);
    ctx.stroke();
    ctx.strokeStyle = "#eef3f6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.lineTo(-6, -1);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1, -7);
    ctx.lineTo(1, 4);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#a8b6be";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPocketOnCharacter() {
  if (!pocketActive()) return;
  const r = pocketRect();
  const hot = game.hoverPocket || game.pocketOpen;
  ctx.save();
  if (hot) {
    ctx.shadowColor = "rgba(255, 222, 130, 0.9)";
    ctx.shadowBlur = 12;
  }
  // сам карман-накладка на рубашке
  ctx.beginPath();
  ctx.moveTo(r.x, r.y);
  ctx.lineTo(r.x + r.w, r.y);
  ctx.lineTo(r.x + r.w, r.y + r.h - 4);
  ctx.quadraticCurveTo(r.x + r.w, r.y + r.h, r.x + r.w - 4, r.y + r.h);
  ctx.lineTo(r.x + 4, r.y + r.h);
  ctx.quadraticCurveTo(r.x, r.y + r.h, r.x, r.y + r.h - 4);
  ctx.closePath();
  ctx.fillStyle = "#6b2a22";
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hot ? "#ffe08a" : "#361510";
  ctx.lineWidth = hot ? 2 : 1.4;
  ctx.stroke();
  // клапан кармана
  ctx.beginPath();
  ctx.moveTo(r.x + 1, r.y + 1);
  ctx.lineTo(r.x + r.w - 1, r.y + 1);
  ctx.lineTo(r.x + r.w - 1, r.y + r.h * 0.32);
  ctx.quadraticCurveTo(r.x + r.w / 2, r.y + r.h * 0.52, r.x + 1, r.y + r.h * 0.32);
  ctx.closePath();
  ctx.fillStyle = "#803428";
  ctx.fill();
  ctx.strokeStyle = "rgba(40, 16, 12, 0.7)";
  ctx.lineWidth = 1;
  ctx.stroke();
  // строчка по краю
  ctx.strokeStyle = "rgba(230, 195, 160, 0.72)";
  ctx.lineWidth = 1;
  ctx.setLineDash([1.5, 1.8]);
  ctx.beginPath();
  ctx.moveTo(r.x + 2.5, r.y + r.h * 0.42);
  ctx.lineTo(r.x + 2.5, r.y + r.h - 3.5);
  ctx.lineTo(r.x + r.w - 2.5, r.y + r.h - 3.5);
  ctx.lineTo(r.x + r.w - 2.5, r.y + r.h * 0.42);
  ctx.stroke();
  ctx.setLineDash([]);
  // пуговица
  ctx.fillStyle = "#e0b24a";
  ctx.beginPath();
  ctx.arc(r.x + r.w / 2, r.y + r.h * 0.33, Math.max(1.8, r.w * 0.075), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#4a3218";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // подсказка при наведении
  if (game.hoverPocket && !game.pocketOpen) {
    const label = "Карман";
    ctx.font = "bold 13px Segoe UI, Arial";
    const tw = ctx.measureText(label).width;
    const bx = r.x + r.w / 2 - tw / 2 - 10;
    const by = r.y - 30;
    ctx.fillStyle = "rgba(10, 20, 30, 0.86)";
    roundRect(bx, by, tw + 20, 24, 7);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 226, 140, 0.85)";
    ctx.lineWidth = 1.2;
    roundRect(bx, by, tw + 20, 24, 7);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffe8b0";
    ctx.fillText(label, r.x + r.w / 2, by + 12.5);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
}

function drawPocketPanel() {
  if (!game.pocketOpen || game.scene !== "fishing") return;
  const p = POCKET_PANEL;
  ctx.save();
  ctx.fillStyle = "rgba(5, 12, 18, 0.4)";
  roundRect(p.x + 5, p.y + 6, p.w, p.h, 14);
  ctx.fill();
  ctx.fillStyle = "rgba(16, 27, 38, 0.95)";
  roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2;
  roundRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2, 13);
  ctx.stroke();
  // заголовок
  ctx.textAlign = "left";
  ctx.font = "bold 19px Segoe UI, Arial";
  ctx.fillStyle = "#f4e2bb";
  ctx.fillText("Карман", p.x + 20, p.y + 30);
  ctx.textAlign = "right";
  ctx.font = "11px Segoe UI, Arial";
  ctx.fillStyle = "#9fb6c3";
  ctx.fillText("мини-инвентарь · 2 ячейки", p.x + p.w - 18, p.y + 29);
  // две ячейки
  for (let i = 0; i < 2; i++) {
    const r = pocketSlotRect(i);
    const it = game.pocket[i];
    const hov = game.pocketSlotHover === i;
    ctx.fillStyle = hov ? "rgba(42, 66, 80, 0.95)" : "rgba(20, 37, 49, 0.95)";
    roundRect(r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = hov ? "#ffe08a" : "rgba(160, 125, 80, 0.7)";
    ctx.lineWidth = hov ? 2 : 1.4;
    roundRect(r.x, r.y, r.w, r.h, 8);
    ctx.stroke();
    if (it && it.qty > 0) {
      drawPocketItemIcon(it, r.x + r.w / 2, r.y + r.h / 2 - 4);
      if (it.qty > 1) {
        ctx.fillStyle = "rgba(6, 14, 20, 0.85)";
        roundRect(r.x + r.w - 26, r.y + r.h - 21, 22, 17, 6);
        ctx.fill();
        ctx.textAlign = "center";
        ctx.font = "bold 11px Segoe UI, Arial";
        ctx.fillStyle = "#ffe7ad";
        ctx.fillText(`×${it.qty}`, r.x + r.w - 15, r.y + r.h - 9);
      }
      ctx.textAlign = "center";
      ctx.font = "bold 12px Segoe UI, Arial";
      ctx.fillStyle = "#e6f1f5";
      ctx.fillText(it.name, r.x + r.w / 2, r.y + r.h + 16);
    } else {
      ctx.textAlign = "center";
      ctx.font = "12px Segoe UI, Arial";
      ctx.fillStyle = "rgba(170, 195, 205, 0.55)";
      ctx.fillText("пусто", r.x + r.w / 2, r.y + r.h / 2 + 4);
    }
  }
  // описание выбранного предмета справа
  const infoX = p.x + 190;
  const sel = game.pocketSlotHover >= 0 ? game.pocket[game.pocketSlotHover] : game.pocket.find((it) => it && it.qty > 0);
  ctx.textAlign = "left";
  if (sel) {
    ctx.font = "bold 14px Segoe UI, Arial";
    ctx.fillStyle = "#f4e2bb";
    ctx.fillText(sel.name, infoX, p.y + 58);
    ctx.font = "12px Segoe UI, Arial";
    ctx.fillStyle = "#b7ccd6";
    const lines = sel.kind === "bait"
      ? ["Клик — взять", "прикормку и", "прикормить воду."]
      : ["Запасной крючок.", "Уже привязан", "к удочке."];
    lines.forEach((ln, k) => ctx.fillText(ln, infoX, p.y + 80 + k * 17));
  } else {
    ctx.font = "12px Segoe UI, Arial";
    ctx.fillStyle = "#b7ccd6";
    ctx.fillText("В кармане пусто.", infoX, p.y + 70);
    ctx.fillText("Сюда кладутся", infoX, p.y + 90);
    ctx.fillText("крючки и прикормка.", infoX, p.y + 108);
  }
  ctx.textAlign = "left";
  ctx.font = "11px Segoe UI, Arial";
  ctx.fillStyle = "rgba(160, 185, 195, 0.65)";
  ctx.fillText("ESC или клик по карману — закрыть", p.x + 20, p.y + p.h - 14);
  ctx.restore();
}

// Геометрия мини-игры «рыбка в белой зоне» (панель в нижней части экрана)
const FISHZONE = {
  panelW: 640,
  panelH: 160,
  bottomMargin: 14,
  zoneW: 104,
  zoneH: 32,
  fishW: 62,
  fishH: 34,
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
    // белая зона с инерцией: чуть быстрее рыбки (макс. 250 px/с),
    // нажал — разгоняется вправо, отпустил — скользит с тормозным путём и едет влево
    const rightSpeed = 330, leftSpeed = 290; // px/с по дорожке (рыба: 120–250)
    if (game.zoneHold) {
      r.zoneVel = Math.min(rightSpeed, r.zoneVel + 1700 * dt); // разгон с инерцией
    } else {
      r.zoneVel = Math.max(-leftSpeed, r.zoneVel - 1150 * dt); // торможение и скольжение влево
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
      r.fishTargetVX = 0;
      r.fishTurn = -1;
      r.turnIn = 0;
    } else {
      // рыбка случайно решает, куда плыть
      r.turnIn -= dt;
      if (r.turnIn <= 0) {
        r.turnIn = rand(0.45, 1.0);
        const dir = Math.random() < 0.5 ? -1 : 1;
        const pause = Math.random() < 0.15;
        r.fishTargetVX = pause ? 0 : dir * rand(f.fishSpeedMin, f.fishSpeedMax);
      }

      // упёрлась в край дорожки — разворачивается обратно
      if (r.fishX <= 0) {
        r.fishX = 0;
        if (r.fishVX < 0) r.fishVX = 0;
        if (r.fishTargetVX <= 0) {
          r.fishTargetVX = rand(f.fishSpeedMin, f.fishSpeedMax) * 0.8;
          r.turnIn = Math.max(r.turnIn, 0.3);
        }
      }
      if (r.fishX >= 1) {
        r.fishX = 1;
        if (r.fishVX > 0) r.fishVX = 0;
        if (r.fishTargetVX >= 0) {
          r.fishTargetVX = -rand(f.fishSpeedMin, f.fishSpeedMax) * 0.8;
          r.turnIn = Math.max(r.turnIn, 0.3);
        }
      }

      const wantDir = Math.abs(r.fishTargetVX) > 1 ? Math.sign(r.fishTargetVX) : 0;
      if (r.fishTurn >= 0) {
        // анимация разворота: рыбка замирает и переворачивается
        r.fishVX = 0;
        r.fishTurn += dt / f.fishTurnTime;
        if (r.fishTurn >= 1) {
          r.fishFace = r.fishTurnTo;
          r.fishTurn = -1;
        }
      } else if (wantDir !== 0 && wantDir !== r.fishFace && Math.abs(r.fishVX) < f.fishTurnSpeed) {
        // почти остановилась — начинаем разворот
        r.fishTurn = 0;
        r.fishTurnFrom = r.fishFace;
        r.fishTurnTo = wantDir;
        r.fishVX = 0;
      } else {
        // инерция: разгон и тормозной путь до желаемой скорости
        const braking = r.fishTargetVX === 0 || (r.fishVX !== 0 && Math.sign(r.fishTargetVX) !== Math.sign(r.fishVX));
        const accel = braking ? f.fishBrake : f.fishAccel;
        const dv = r.fishTargetVX - r.fishVX;
        const step = accel * dt;
        if (Math.abs(dv) <= step) r.fishVX = r.fishTargetVX;
        else r.fishVX += Math.sign(dv) * step;
        r.fishX += (r.fishVX / field.fishRange) * dt;
      }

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
// ---------- ДАЛЬНИЙ ПЛАН: ЛЕС, ДЕРЕВНЯ И ЦЕРКОВЬ ----------
let sceneryCanvas = null;
let smokeSources = [];
let villageLights = [];
let villageReflectionBands = [];

function bgHash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// Дальняя приглушённая ель для лесного пояса
function drawFarPine(g, x, baseY, h, dark, lit) {
  for (let k = 0; k < 3; k++) {
    const ty = baseY - h + h * 0.16 * k;
    const by = ty + h * 0.46;
    const hw = h * (0.10 + 0.10 * k);
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(x, ty);
    g.lineTo(x + hw, by);
    g.lineTo(x - hw, by);
    g.closePath();
    g.fill();
    g.fillStyle = lit;
    g.beginPath();
    g.moveTo(x, ty);
    g.lineTo(x + hw, by);
    g.lineTo(x + hw * 0.15, by);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "#3c2c1f";
  g.fillRect(x - 1, baseY - h * 0.12, 2, h * 0.14);
}

// Ель с объёмными ярусами и подсветкой солнцем справа
function drawSpruce(g, x, baseY, h) {
  const trunkH = h * 0.2;
  const topY = baseY - h;
  const foliageH = baseY - topY - trunkH;
  const tg = g.createLinearGradient(x - h * 0.045, 0, x + h * 0.045, 0);
  tg.addColorStop(0, "#3d2b1c");
  tg.addColorStop(0.55, "#5d422a");
  tg.addColorStop(1, "#7a5a38");
  g.fillStyle = tg;
  g.beginPath();
  g.moveTo(x - h * 0.055, baseY);
  g.lineTo(x - h * 0.032, baseY - trunkH * 1.1);
  g.lineTo(x + h * 0.032, baseY - trunkH * 1.1);
  g.lineTo(x + h * 0.055, baseY);
  g.closePath();
  g.fill();
  const tiers = 5;
  for (let t = tiers - 1; t >= 0; t--) {
    const f = t / (tiers - 1);
    const tierTop = topY + foliageH * (0.02 + 0.70 * (1 - f));
    const tierBottom = tierTop + foliageH * (0.34 + 0.10 * (1 - f));
    const half = h * (0.06 + 0.22 * (1 - f));
    const drop = foliageH * 0.055;
    const dark = t % 2 === 0 ? "#1d4a32" : "#204f36";
    const mid = t % 2 === 0 ? "#2d6944" : "#31704a";
    const lit = "#4b8a50";
    const hi = "#6da65d";
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(x, tierTop);
    g.quadraticCurveTo(x + half * 0.55, tierTop + (tierBottom - tierTop) * 0.55, x + half, tierBottom);
    g.quadraticCurveTo(x + half * 0.45, tierBottom - drop, x, tierBottom + drop * 0.5);
    g.quadraticCurveTo(x - half * 0.45, tierBottom - drop, x - half, tierBottom);
    g.quadraticCurveTo(x - half * 0.55, tierTop + (tierBottom - tierTop) * 0.55, x, tierTop);
    g.closePath();
    g.fill();
    g.fillStyle = mid;
    g.beginPath();
    g.moveTo(x, tierTop + 1);
    g.quadraticCurveTo(x - half * 0.15, tierTop + (tierBottom - tierTop) * 0.6, x - half * 0.2, tierBottom - drop * 0.3);
    g.quadraticCurveTo(x + half * 0.3, tierBottom - drop * 0.45, x + half * 0.35, tierBottom - drop * 0.6);
    g.quadraticCurveTo(x + half * 0.2, tierTop + (tierBottom - tierTop) * 0.5, x, tierTop + 1);
    g.closePath();
    g.fill();
    g.fillStyle = lit;
    g.beginPath();
    g.moveTo(x + 0.5, tierTop + 1);
    g.quadraticCurveTo(x + half * 0.5, tierTop + (tierBottom - tierTop) * 0.55, x + half, tierBottom);
    g.quadraticCurveTo(x + half * 0.45, tierBottom - drop, x + half * 0.12, tierBottom - drop * 0.15);
    g.closePath();
    g.fill();
    g.strokeStyle = hi;
    g.globalAlpha = 0.75;
    g.lineWidth = Math.max(1, h * 0.012);
    g.beginPath();
    g.moveTo(x + half * 0.18, tierTop + (tierBottom - tierTop) * 0.35);
    g.quadraticCurveTo(x + half * 0.6, tierTop + (tierBottom - tierTop) * 0.7, x + half * 0.92, tierBottom - 1);
    g.stroke();
    g.globalAlpha = 1;
  }
}

// Дуб: объёмная крона, ствол с корнями; hollow — дупло на стволе
function drawOak(g, x, baseY, h, seed, hollow) {
  const trunkH = h * 0.52;
  const lean = (seed - 0.5) * h * 0.05;
  const topX = x + lean;
  const tw = h * 0.095;
  const tg = g.createLinearGradient(x - tw, 0, x + tw, 0);
  tg.addColorStop(0, "#3a281a");
  tg.addColorStop(0.55, "#5c4129");
  tg.addColorStop(0.85, "#7d5c3a");
  tg.addColorStop(1, "#927048");
  g.fillStyle = tg;
  g.beginPath();
  g.moveTo(x - tw * 1.1, baseY);
  g.quadraticCurveTo(x - tw * 0.55, baseY - trunkH * 0.45, topX - tw * 0.55, baseY - trunkH);
  g.lineTo(topX + tw * 0.55, baseY - trunkH);
  g.quadraticCurveTo(x + tw * 0.55, baseY - trunkH * 0.45, x + tw * 1.1, baseY);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(x - tw * 1.1, baseY);
  g.lineTo(x - tw * 1.9, baseY + 1);
  g.lineTo(x - tw * 0.6, baseY - h * 0.06);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(x + tw * 1.1, baseY);
  g.lineTo(x + tw * 1.9, baseY + 1);
  g.lineTo(x + tw * 0.6, baseY - h * 0.06);
  g.closePath();
  g.fill();
  g.strokeStyle = "#4a3422";
  g.lineCap = "round";
  g.lineWidth = Math.max(2, h * 0.045);
  g.beginPath();
  g.moveTo(topX - tw * 0.2, baseY - trunkH * 0.78);
  g.quadraticCurveTo(topX - h * 0.18, baseY - trunkH * 0.95, topX - h * 0.27, baseY - h * 0.8);
  g.moveTo(topX + tw * 0.25, baseY - trunkH * 0.82);
  g.quadraticCurveTo(topX + h * 0.16, baseY - trunkH * 0.96, topX + h * 0.25, baseY - h * 0.82);
  g.stroke();
  if (hollow) {
    const hx = x - tw * 0.08, hy = baseY - trunkH * 0.48;
    g.fillStyle = "#120b06";
    g.beginPath();
    g.ellipse(hx, hy, h * 0.048, h * 0.095, -0.08, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(170, 132, 86, 0.55)";
    g.lineWidth = Math.max(1, h * 0.016);
    g.beginPath();
    g.arc(hx, hy, h * 0.055, Math.PI * 0.55, Math.PI * 1.65);
    g.stroke();
    g.fillStyle = "rgba(0, 0, 0, 0.35)";
    g.beginPath();
    g.ellipse(hx + 1, hy + h * 0.01, h * 0.028, h * 0.065, -0.08, 0, Math.PI * 2);
    g.fill();
  }
  const cx = topX, cy = baseY - h * 0.66;
  const blobs = [
    { ox: -0.24, oy: 0.05, r: 0.22 },
    { ox: 0.24, oy: 0.06, r: 0.21 },
    { ox: 0, oy: -0.11, r: 0.24 },
    { ox: -0.12, oy: -0.04, r: 0.22 },
    { ox: 0.13, oy: -0.02, r: 0.23 },
    { ox: -0.3, oy: -0.05, r: 0.17 },
    { ox: 0.3, oy: -0.03, r: 0.17 }
  ];
  for (const b of blobs) {
    g.fillStyle = "#254f33";
    g.beginPath();
    g.ellipse(cx + b.ox * h, cy + b.oy * h + h * 0.02, b.r * h, b.r * h * 0.84, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (const b of blobs) {
    g.fillStyle = "#3b7245";
    g.beginPath();
    g.ellipse(cx + b.ox * h - b.r * h * 0.05, cy + b.oy * h - h * 0.02, b.r * h * 0.86, b.r * h * 0.72, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#5f9a55";
  for (const b of blobs) {
    const rr = b.r * h * 0.58;
    g.beginPath();
    g.ellipse(cx + b.ox * h + b.r * h * 0.26, cy + b.oy * h - b.r * h * 0.2, rr, rr * 0.8, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#8dbf6b";
  const hiSpots = [
    [cx + 0.17 * h, cy - 0.12 * h, 0.12],
    [cx - 0.08 * h, cy - 0.15 * h, 0.09],
    [cx + 0.3 * h, cy - 0.04 * h, 0.075]
  ];
  for (const [hx, hy, hr] of hiSpots) {
    g.beginPath();
    g.ellipse(hx, hy, hr * h, hr * h * 0.72, 0, 0, Math.PI * 2);
    g.fill();
  }
}

// Берёза: белый ствол с чёрточками и воздушная крона
function drawBirch(g, x, baseY, h, seed) {
  const lean = (seed - 0.5) * h * 0.12;
  const topX = x + lean;
  g.strokeStyle = "#c9c3b2";
  g.lineWidth = Math.max(2, h * 0.038);
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x, baseY);
  g.quadraticCurveTo(x + lean * 0.4, baseY - h * 0.4, topX, baseY - h * 0.68);
  g.stroke();
  g.strokeStyle = "rgba(255, 252, 240, 0.45)";
  g.lineWidth = Math.max(1, h * 0.012);
  g.beginPath();
  g.moveTo(x + h * 0.01, baseY);
  g.quadraticCurveTo(x + lean * 0.4 + h * 0.01, baseY - h * 0.4, topX + h * 0.01, baseY - h * 0.66);
  g.stroke();
  g.fillStyle = "rgba(52, 48, 42, 0.55)";
  for (let i = 0; i < 6; i++) {
    const tt = 0.16 + i * 0.1;
    const bx = x + lean * tt * tt * 1.15 + Math.sin(i * 2.1 + seed * 9) * h * 0.012;
    const by = baseY - h * 0.68 * tt;
    g.fillRect(bx - h * 0.02, by, h * (0.022 + 0.018 * bgHash(i + seed * 13)), Math.max(1, h * 0.013));
  }
  const cx = topX, cy = baseY - h * 0.74;
  const blobs = [
    { ox: 0, oy: 0.05, r: 0.18 },
    { ox: -0.14, oy: 0.02, r: 0.15 },
    { ox: 0.15, oy: 0, r: 0.16 },
    { ox: -0.05, oy: -0.1, r: 0.16 },
    { ox: 0.1, oy: -0.12, r: 0.14 },
    { ox: -0.19, oy: -0.07, r: 0.12 }
  ];
  for (const b of blobs) {
    g.fillStyle = "#3b6e40";
    g.beginPath();
    g.ellipse(cx + b.ox * h, cy + b.oy * h, b.r * h, b.r * h * 0.8, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (const b of blobs) {
    g.fillStyle = "#5f9b4f";
    g.beginPath();
    g.ellipse(cx + b.ox * h + b.r * h * 0.08, cy + b.oy * h - b.r * h * 0.12, b.r * h * 0.82, b.r * h * 0.62, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#a7cf6f";
  for (let i = 0; i < 6; i++) {
    const hx = cx + (bgHash(i + seed * 17) - 0.35) * h * 0.32;
    const hy = cy - (0.02 + bgHash(i + 5 + seed * 11) * 0.1) * h;
    g.beginPath();
    g.ellipse(hx, hy, h * 0.055, h * 0.035, 0, 0, Math.PI * 2);
    g.fill();
  }
}

// Дом в псевдо-3D: фасад, боковая стена, двускатная крыша, труба, окна
// Цвет дерева: +1 — светлее, -1 — темнее
function houseColor(hex, amt) {
  let s = (hex || "#b8865a").replace("#", "");
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  let r = parseInt(s.slice(0, 2), 16);
  let gg = parseInt(s.slice(2, 4), 16);
  let b = parseInt(s.slice(4, 6), 16);
  if (amt >= 0) {
    r += (255 - r) * amt; gg += (255 - gg) * amt; b += (255 - b) * amt;
  } else {
    const k = 1 + amt;
    r *= k; gg *= k; b *= k;
  }
  return `rgb(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(gg)))},${Math.max(0, Math.min(255, Math.round(b)))})`;
}

// Скруглённый прямоугольник для произвольного контекста (не только ctx)
function houseRoundRect(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// Окно бревенчатой избы в резной деревянной наличнике
function drawLogWindow(g, wx, wy, ww, wh, style, big) {
  const fp = big ? Math.max(2, ww * 0.16) : 1;
  // ставни
  if (big && (style === 2 || style === 4)) {
    const sw = ww * 0.34;
    for (const side of [-1, 1]) {
      const sx = side < 0 ? wx - fp - sw : wx + ww + fp;
      const grad = g.createLinearGradient(sx, 0, sx + sw, 0);
      grad.addColorStop(0, "#5d6d50");
      grad.addColorStop(1, "#48573e");
      g.fillStyle = grad;
      g.fillRect(sx, wy - fp, sw, wh + 2 * fp);
      g.strokeStyle = "#2c3524";
      g.lineWidth = 1;
      g.strokeRect(sx + 0.5, wy - fp + 0.5, sw - 1, wh + 2 * fp - 1);
      g.strokeStyle = "rgba(30,38,24,0.45)";
      g.beginPath();
      for (let k = 1; k < 4; k++) {
        g.moveTo(sx + 1, wy - fp + (wh + 2 * fp) * k / 4);
        g.lineTo(sx + sw - 1, wy - fp + (wh + 2 * fp) * k / 4);
      }
      g.stroke();
    }
  }
  // резная наличниковая рамка
  g.fillStyle = "#e2c696";
  g.strokeStyle = "#3d2918";
  g.lineWidth = big ? 1.2 : 0.8;
  houseRoundRect(g, wx - fp, wy - fp, ww + 2 * fp, wh + 2 * fp, big ? 2 : 1);
  g.fill();
  g.stroke();
  if (big) {
    const ped = Math.max(3, ww * 0.34);
    g.beginPath();
    g.moveTo(wx - fp - 1.5, wy - fp + 1);
    g.lineTo(wx + ww / 2, wy - fp - ped);
    g.lineTo(wx + ww + fp + 1.5, wy - fp + 1);
    g.closePath();
    g.fillStyle = "#ecd2a6";
    g.fill();
    g.stroke();
    g.fillStyle = "#7a5130";
    g.beginPath();
    g.arc(wx + ww / 2, wy - fp - ped * 0.32, Math.max(1.1, ped * 0.16), 0, Math.PI * 2);
    g.fill();
  }
  // стекло: холодное, с отражением неба
  const wglass = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
  wglass.addColorStop(0, "#b9d4e2");
  wglass.addColorStop(0.5, "#7d9fb3");
  wglass.addColorStop(1, "#537188");
  g.fillStyle = wglass;
  g.fillRect(wx, wy, ww, wh);
  g.fillStyle = "rgba(255,255,255,0.4)";
  g.beginPath();
  g.moveTo(wx + 0.5, wy + wh * 0.46);
  g.lineTo(wx + ww * 0.46, wy + 0.6);
  g.lineTo(wx + ww * 0.72, wy + 0.6);
  g.lineTo(wx + 0.5, wy + wh * 0.78);
  g.closePath();
  g.fill();
  g.strokeStyle = "#2d2118";
  g.lineWidth = big ? 1.1 : 0.8;
  g.strokeRect(wx + 0.5, wy + 0.5, ww - 1, wh - 1);
  g.beginPath();
  g.moveTo(wx + ww / 2, wy);
  g.lineTo(wx + ww / 2, wy + wh);
  g.moveTo(wx, wy + wh * 0.46);
  g.lineTo(wx + ww, wy + wh * 0.46);
  g.stroke();
  if (big) {
    // подоконная доска
    g.fillStyle = "#d7b783";
    g.strokeStyle = "#4a3320";
    g.lineWidth = 1;
    g.fillRect(wx - fp - 2, wy + wh + fp, ww + 2 * fp + 4, Math.max(2, wh * 0.12));
    g.strokeRect(wx - fp - 2 + 0.5, wy + wh + fp + 0.5, ww + 2 * fp + 3, Math.max(2, wh * 0.12) - 1);
    // ящик с цветами
    if (style === 3) {
      const bx = wx - 2, bw = ww + 4, by = wy + wh + fp + Math.max(3, wh * 0.2), bh = Math.max(3, wh * 0.2);
      g.fillStyle = "#6d4529";
      g.fillRect(bx, by, bw, bh);
      g.strokeStyle = "#3d2918";
      g.lineWidth = 0.8;
      g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      g.fillStyle = "#4f7a43";
      g.fillRect(bx + 1, by - 1.2, bw - 2, 2);
      const petals = ["#f0d76a", "#e88b8b", "#f4f0e2", "#e3a14d"];
      for (let k = 0; k < 4; k++) {
        g.fillStyle = petals[(k + style) % petals.length];
        g.beginPath();
        g.arc(bx + 2 + (bw - 4) * k / 3, by - 2, Math.max(1.1, bw * 0.055), 0, Math.PI * 2);
        g.fill();
      }
    }
  }
}

function drawHouse(g, hs) {
  const x = hs.x, baseY = hs.y, w = hs.w, h = hs.h;
  const seed = hs.seed != null ? hs.seed : (((x * 0.0137 + w * 0.071) % 1) + 1) % 1;
  const variant = hs.variant != null ? hs.variant : Math.floor(seed * 5) % 5;
  const dx = Math.max(2, Math.round(w * 0.34));
  const dy = Math.max(1, Math.round(w * 0.15));
  const wallTop = baseY - h;
  const roofPitch = hs.roofPitch != null ? hs.roofPitch : 0.56 + (variant % 3) * 0.045;
  const apexX = x + w / 2;
  const apexY = wallTop - h * roofPitch;
  const ex = Math.max(2, Math.round(w * 0.055));
  const big = w >= 70;
  const wallBase = hs.wall || "#b8865a";
  const roofBase = hs.roof || "#79503a";
  const logCount = Math.max(3, Math.round(h / (big ? 9 : 5)));
  const logH = h / logCount;
  const ext = big ? Math.max(3, w * 0.035) : Math.max(1.2, w * 0.055);
  const fh = Math.max(2, h * 0.11);

  // ---- боковая стена из брёвен ----
  g.save();
  g.beginPath();
  g.moveTo(x + w, wallTop);
  g.lineTo(x + w + dx, wallTop - dy);
  g.lineTo(x + w + dx, baseY - dy);
  g.lineTo(x + w, baseY);
  g.closePath();
  g.fillStyle = houseColor(wallBase, -0.18);
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < logCount; i++) {
    const ly = wallTop + i * logH;
    g.beginPath();
    g.moveTo(x + w, ly + logH * 0.05);
    g.lineTo(x + w + dx, ly + logH * 0.05 - dy);
    g.lineTo(x + w + dx, ly + logH * 0.95 - dy);
    g.lineTo(x + w, ly + logH * 0.95);
    g.closePath();
    g.fillStyle = i % 2 ? "rgba(255,230,190,0.07)" : "rgba(25,16,10,0.10)";
    g.fill();
    g.strokeStyle = "rgba(40,24,12,0.42)";
    g.lineWidth = big ? 1.1 : 0.8;
    g.beginPath();
    g.moveTo(x + w, ly + logH);
    g.lineTo(x + w + dx, ly + logH - dy * Math.min(1, (ly + logH - wallTop) / h));
    g.stroke();
  }
  g.restore();
  // каменный цоколь сбоку
  g.beginPath();
  g.moveTo(x + w, baseY - fh);
  g.lineTo(x + w + dx, baseY - fh - dy);
  g.lineTo(x + w + dx, baseY - dy);
  g.lineTo(x + w, baseY);
  g.closePath();
  g.fillStyle = "#777166";
  g.fill();
  g.strokeStyle = "rgba(35,28,20,0.45)";
  g.lineWidth = 0.8;
  g.stroke();
  g.restore();

  // ---- передняя стена: брёвна ----
  for (let i = 0; i < logCount; i++) {
    const ly = wallTop + i * logH;
    const lx = x - ext, lw = w + ext * 2;
    const y = ly + logH * 0.03, lh = logH * 0.94;
    houseRoundRect(g, lx, y, lw, lh, lh * 0.46);
    g.fillStyle = i % 2 ? houseColor(wallBase, 0.025) : houseColor(wallBase, -0.025);
    g.fill();
    const lg = g.createLinearGradient(0, y, 0, y + lh);
    lg.addColorStop(0, "rgba(255,235,200,0.30)");
    lg.addColorStop(0.3, "rgba(255,235,200,0.06)");
    lg.addColorStop(0.75, "rgba(60,35,18,0.08)");
    lg.addColorStop(1, "rgba(32,18,9,0.34)");
    g.fillStyle = lg;
    g.fill();
    g.strokeStyle = "rgba(40,24,12,0.5)";
    g.lineWidth = big ? 1 : 0.7;
    g.beginPath();
    g.moveTo(lx + lh * 0.3, y + lh + 0.3);
    g.lineTo(lx + lw - lh * 0.3, y + lh + 0.3);
    g.stroke();
    if (big) {
      // волокна дерева
      g.strokeStyle = "rgba(65,40,20,0.23)";
      g.lineWidth = 0.8;
      g.beginPath();
      const gy1 = y + lh * 0.45, gy2 = y + lh * 0.65;
      const gx1 = lx + lw * (0.12 + 0.08 * ((i + variant) % 3));
      const gx2 = lx + lw * (0.42 + 0.06 * ((i + variant) % 2));
      g.moveTo(gx1, gy1); g.lineTo(gx2, gy1);
      g.moveTo(gx1 + lw * 0.2, gy2); g.lineTo(gx2 + lw * 0.14, gy2);
      g.stroke();
      // круглые торцы брёвен на углах
      for (const cx of [lx + lh * 0.36, lx + lw - lh * 0.36]) {
        g.fillStyle = houseColor(wallBase, 0.16);
        g.beginPath();
        g.arc(cx, y + lh * 0.5, lh * 0.34, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(45,28,14,0.65)";
        g.lineWidth = 0.9;
        g.stroke();
        g.strokeStyle = "rgba(80,50,25,0.5)";
        g.lineWidth = 0.7;
        g.beginPath();
        g.arc(cx, y + lh * 0.5, lh * 0.18, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }
  // лёгкое затемнение передней стены слева и тёплый свет справа
  const wg = g.createLinearGradient(x, 0, x + w, 0);
  wg.addColorStop(0, "rgba(35,22,12,0.20)");
  wg.addColorStop(0.55, "rgba(255,235,200,0.03)");
  wg.addColorStop(1, "rgba(255,236,190,0.14)");
  g.fillStyle = wg;
  g.fillRect(x - ext, wallTop, w + ext * 2, h);

  // ---- каменный цоколь спереди ----
  g.fillStyle = "#7d776b";
  g.fillRect(x - ext, baseY - fh, w + ext * 2, fh);
  g.fillStyle = "rgba(255,245,225,0.18)";
  g.fillRect(x - ext, baseY - fh, w + ext * 2, Math.max(1, fh * 0.22));
  g.strokeStyle = "rgba(40,32,24,0.55)";
  g.lineWidth = big ? 1 : 0.7;
  const stoneStep = big ? Math.max(7, w * 0.085) : Math.max(3, w * 0.16);
  for (let sx = x - ext + stoneStep; sx < x + w + ext; sx += stoneStep) {
    g.beginPath();
    g.moveTo(sx, baseY - fh + 0.5);
    g.lineTo(sx, baseY - 0.3);
    g.stroke();
  }
  if (big) {
    g.beginPath();
    g.moveTo(x - ext, baseY - fh * 0.5);
    g.lineTo(x + w + ext, baseY - fh * 0.5);
    g.stroke();
  }

  // ---- деревянный фронтон ----
  g.beginPath();
  g.moveTo(x, wallTop);
  g.lineTo(apexX, apexY);
  g.lineTo(x + w, wallTop);
  g.closePath();
  g.fillStyle = houseColor(wallBase, 0.06);
  g.fill();
  g.save();
  g.clip();
  if (big) {
    g.strokeStyle = "rgba(70,42,20,0.28)";
    g.lineWidth = 1;
    g.beginPath();
    const gableH = wallTop - apexY;
    for (let px = x + w * 0.12; px < x + w * 0.9; px += Math.max(5, w * 0.055)) {
      g.moveTo(px, wallTop);
      g.lineTo(px + (apexX - px) * 0.08, apexY + 2);
      g.stroke();
    }
  } else {
    g.strokeStyle = "rgba(70,42,20,0.3)";
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(apexX, apexY + 1);
    g.lineTo(apexX, wallTop);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "rgba(45,28,14,0.55)";
  g.lineWidth = big ? 1.4 : 0.8;
  g.beginPath();
  g.moveTo(x, wallTop);
  g.lineTo(apexX, apexY);
  g.lineTo(x + w, wallTop);
  g.stroke();
  // чердачное окошко / резной ромб на фронтоне
  if (big) {
    const gableH = wallTop - apexY;
    if (variant === 0 || variant === 3) {
      const aw = Math.max(8, w * 0.085), ah = Math.max(10, gableH * 0.34);
      const awx = apexX - aw / 2, awy = wallTop - gableH * 0.48 - ah / 2;
      g.fillStyle = "#e2c696";
      g.strokeStyle = "#3d2918";
      g.lineWidth = 1;
      houseRoundRect(g, awx - 1.5, awy - 1.5, aw + 3, ah + 3, 2);
      g.fill();
      g.stroke();
      const ag = g.createLinearGradient(awx, awy, awx + aw, awy + ah);
      ag.addColorStop(0, "#b9d4e2");
      ag.addColorStop(1, "#537188");
      g.fillStyle = ag;
      g.fillRect(awx, awy, aw, ah);
      g.strokeStyle = "#2d2118";
      g.lineWidth = 0.9;
      g.strokeRect(awx + 0.5, awy + 0.5, aw - 1, ah - 1);
      g.beginPath();
      g.moveTo(awx + aw / 2, awy); g.lineTo(awx + aw / 2, awy + ah);
      g.stroke();
    } else {
      const cy = wallTop - gableH * 0.48, r0 = Math.max(4, gableH * 0.16);
      g.fillStyle = "#d8b782";
      g.strokeStyle = "#5a3a20";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(apexX, cy - r0);
      g.lineTo(apexX + r0 * 0.7, cy);
      g.lineTo(apexX, cy + r0);
      g.lineTo(apexX - r0 * 0.7, cy);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(apexX, cy, r0 * 0.3, 0, Math.PI * 2);
      g.stroke();
    }
  }

  // ---- деревянная крыша из тёса/дранки ----
  const bax = apexX + dx, bay = apexY - dy;
  function roofSlope(A, B, C, D, tone) {
    g.save();
    g.beginPath();
    g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y);
    g.closePath();
    g.fillStyle = roofBase;
    g.fill();
    g.clip();
    if (tone > 0) {
      g.fillStyle = `rgba(255,235,195,${0.16 * tone})`;
      g.fillRect(Math.min(A.x, B.x, C.x, D.x) - 2, Math.min(A.y, B.y, C.y, D.y) - 2,
        Math.abs(C.x - A.x) + Math.abs(B.x - A.x) + 20, Math.abs(B.y - A.y) + 24);
    } else {
      g.fillStyle = "rgba(20,12,8,0.18)";
      g.fillRect(Math.min(A.x, B.x, C.x, D.x) - 2, Math.min(A.y, B.y, C.y, D.y) - 2,
        Math.abs(C.x - A.x) + Math.abs(B.x - A.x) + 20, Math.abs(B.y - A.y) + 24);
    }
    const nCourses = big ? Math.max(5, Math.round(h / 5.5)) : Math.max(3, Math.round(h / 4));
    const lerpPt = (P, Q, t) => ({ x: P.x + (Q.x - P.x) * t, y: P.y + (Q.y - P.y) * t });
    const slopeDir = { x: B.x - A.x, y: B.y - A.y };
    for (let i = 0; i < nCourses; i++) {
      const t0 = i / nCourses, t1 = (i + 1) / nCourses;
      const p00 = lerpPt(A, B, t0), p01 = lerpPt(D, C, t0);
      const p10 = lerpPt(A, B, t1), p11 = lerpPt(D, C, t1);
      if (i % 2 === 0) {
        g.fillStyle = "rgba(255,230,190,0.08)";
      } else {
        g.fillStyle = "rgba(25,15,8,0.16)";
      }
      g.beginPath();
      g.moveTo(p00.x, p00.y); g.lineTo(p01.x, p01.y); g.lineTo(p11.x, p11.y); g.lineTo(p10.x, p10.y);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(28,16,8,0.5)";
      g.lineWidth = big ? 1 : 0.65;
      g.beginPath();
      g.moveTo(p10.x, p10.y); g.lineTo(p11.x, p11.y);
      g.stroke();
      if (big && i < nCourses - 1) {
        // поперечные стыки дранки
        const len = Math.hypot(p11.x - p10.x, p11.y - p10.y);
        const cuts = Math.max(3, Math.round(len / Math.max(7, w * 0.07)));
        const segLen = (Math.hypot(slopeDir.x, slopeDir.y) / nCourses) * 0.42;
        const dirLen = Math.hypot(slopeDir.x, slopeDir.y) || 1;
        const ux = slopeDir.x / dirLen, uy = slopeDir.y / dirLen;
        g.strokeStyle = "rgba(28,16,8,0.32)";
        g.lineWidth = 0.8;
        g.beginPath();
        for (let k = 1; k < cuts; k++) {
          const u = k / cuts;
          const qx = p10.x + (p11.x - p10.x) * u;
          const qy = p10.y + (p11.y - p10.y) * u;
          g.moveTo(qx, qy);
          g.lineTo(qx + ux * segLen, qy + uy * segLen);
        }
        g.stroke();
      }
    }
    g.restore();
    // обводка и доска карниза
    g.strokeStyle = houseColor(roofBase, -0.48);
    g.lineWidth = big ? 2.2 : 1;
    g.beginPath();
    g.moveTo(A.x, A.y); g.lineTo(B.x, B.y);
    g.stroke();
    g.strokeStyle = "rgba(255,235,195,0.28)";
    g.lineWidth = big ? 0.9 : 0.6;
    g.beginPath();
    g.moveTo(A.x, A.y + 1.4); g.lineTo(B.x, B.y - 1);
    g.stroke();
  }
  roofSlope(
    { x: apexX, y: apexY },
    { x: x - ex, y: wallTop + 1 },
    { x: x - ex + dx, y: wallTop + 1 - dy },
    { x: bax, y: bay }, -1
  );
  roofSlope(
    { x: apexX, y: apexY },
    { x: x + w + ex, y: wallTop + 1 },
    { x: x + w + ex + dx, y: wallTop + 1 - dy },
    { x: bax, y: bay }, 1
  );
  // конёк крыши
  g.strokeStyle = houseColor(roofBase, -0.52);
  g.lineWidth = big ? 3 : 1.5;
  g.beginPath();
  g.moveTo(apexX, apexY);
  g.lineTo(bax, bay);
  g.stroke();
  g.strokeStyle = "rgba(255,236,190,0.38)";
  g.lineWidth = big ? 1 : 0.6;
  g.beginPath();
  g.moveTo(apexX, apexY - 0.8);
  g.lineTo(bax, bay - 0.8);
  g.stroke();

  // ---- труба ----
  const chimSide = variant % 2 === 0 ? 1 : -1;
  let chx, chy;
  if (chimSide > 0) {
    const fx = x + w + ex + dx, fy = wallTop + 1 - dy;
    chx = apexX + (fx - apexX) * 0.56;
    chy = apexY + (fy - apexY) * 0.48;
  } else {
    const fx = x - ex + dx, fy = wallTop + 1 - dy;
    chx = apexX + (fx - apexX) * 0.56;
    chy = apexY + (fy - apexY) * 0.48;
  }
  const cw = Math.max(big ? 6 : 2.2, w * 0.048);
  const chTop = chy - Math.max(big ? 14 : 5, h * 0.24);
  const capH = Math.max(big ? 3 : 1.5, cw * 0.45);
  g.fillStyle = houseColor("#7d6c5c", 0.02);
  g.fillRect(chx - cw / 2, chTop, cw, chy - chTop + h * 0.08);
  g.fillStyle = "rgba(0,0,0,0.22)";
  g.fillRect(chx + cw * 0.12, chTop, cw * 0.36, chy - chTop + h * 0.08);
  if (big) {
    g.strokeStyle = "rgba(48,36,26,0.42)";
    g.lineWidth = 0.8;
    g.beginPath();
    for (let by = chTop + 4; by < chy; by += 4) {
      g.moveTo(chx - cw / 2, by);
      g.lineTo(chx + cw / 2, by);
    }
    g.stroke();
  }
  g.fillStyle = houseColor("#5c4c40", 0.02);
  g.fillRect(chx - cw * 0.72, chTop - capH, cw * 1.44, capH);
  g.fillStyle = "rgba(255,240,210,0.25)";
  g.fillRect(chx - cw * 0.72, chTop - capH, cw * 1.44, Math.max(0.7, capH * 0.3));

  // ---- дверь и окна ----
  const doorFracs = [0.5, 0.24, 0.78, 0.5, 0.76];
  const winFracsAll = [
    [0.24, 0.76], [0.55, 0.82], [0.20, 0.46], [0.23, 0.77], [0.23, 0.5]
  ];
  const doorFrac = doorFracs[variant % 5];
  const winFracs = winFracsAll[variant % 5];
  const dw = big ? Math.max(11, w * 0.115) : Math.max(4, w * 0.15);
  const dh = big ? Math.max(18, Math.min(h * 0.44, 32)) : Math.max(7, h * 0.4);
  const doorX = x + w * doorFrac - dw / 2;
  const doorBottom = baseY - fh * 0.15;
  const doorTop = doorBottom - dh;
  // навес над крыльцом у некоторых изб
  if (big && (variant === 1 || variant === 4)) {
    const px = doorX - 5, pw = dw + 10, py = doorTop - 8;
    // столбики крыльца
    g.fillStyle = houseColor(wallBase, -0.28);
    g.fillRect(px + 1.5, py + 4, Math.max(2, w * 0.018), doorBottom - py - 4 + fh * 0.15);
    g.fillRect(px + pw - 3.5, py + 4, Math.max(2, w * 0.018), doorBottom - py - 4 + fh * 0.15);
    // односкатный навес
    g.beginPath();
    g.moveTo(px - 2, py + 4); g.lineTo(px + pw + 2, py + 4);
    g.lineTo(px + pw - 1, py - 4); g.lineTo(px + 3, py - 4);
    g.closePath();
    g.fillStyle = houseColor(roofBase, 0.04);
    g.fill();
    g.strokeStyle = houseColor(roofBase, -0.45);
    g.lineWidth = 1.2;
    g.stroke();
    g.strokeStyle = "rgba(255,230,190,0.25)";
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(px + 2, py - 1.5); g.lineTo(px + pw - 2, py - 1.5);
    g.stroke();
  }
  // дверная коробка
  g.fillStyle = "#d8b884";
  g.strokeStyle = "#3d2918";
  g.lineWidth = big ? 1.2 : 0.8;
  g.fillRect(doorX - 1.5, doorTop - 1.5, dw + 3, dh + 3);
  g.strokeRect(doorX - 1.5 + 0.5, doorTop - 1.5 + 0.5, dw + 2, dh + 2);
  // дверное полотно из досок
  const dg = g.createLinearGradient(doorX, 0, doorX + dw, 0);
  dg.addColorStop(0, "#6e4527");
  dg.addColorStop(0.55, "#80532f");
  dg.addColorStop(1, "#5c3820");
  g.fillStyle = dg;
  g.fillRect(doorX, doorTop, dw, dh);
  g.strokeStyle = "rgba(35,20,10,0.45)";
  g.lineWidth = big ? 0.8 : 0.6;
  g.beginPath();
  for (let k = 1; k < 3; k++) {
    const px = doorX + dw * k / 3;
    g.moveTo(px, doorTop + 1);
    g.lineTo(px, doorBottom - 1);
  }
  g.stroke();
  // ручка
  g.fillStyle = "#e0b24a";
  g.beginPath();
  g.arc(doorX + dw * 0.78, doorTop + dh * 0.55, big ? 1.6 : 0.7, 0, Math.PI * 2);
  g.fill();
  // порожек
  g.fillStyle = "#8e7d66";
  g.fillRect(doorX - 2.5, baseY - 1.5, dw + 5, Math.max(big ? 3 : 1.5, h * 0.035));
  // окна
  const ww = big ? Math.min(22, Math.max(10, w * 0.135)) : Math.max(3, w * 0.16);
  const wh = big ? Math.min(24, Math.max(12, h * 0.26)) : Math.max(4, h * 0.25);
  const winY = baseY - fh - wh - h * 0.16;
  for (const wf of winFracs) {
    const wx = x + w * wf - ww / 2;
    drawLogWindow(g, wx, winY, ww, wh, variant % 5, big);
  }
  return { x: chx + 0.5, y: chTop - capH };
}

// Церковь: основной объём, золотой купол, шатровая колокольня
function drawChurch(g, cx, baseY, recordBand) {
  g.save();
  g.translate(cx, baseY);
  const hw = 24, bh = 24, dx = 11, dy = 5;
  g.fillStyle = "#e9dcc0";
  g.beginPath();
  g.moveTo(hw, -bh);
  g.lineTo(hw + dx, -bh - dy);
  g.lineTo(hw + dx, -dy);
  g.lineTo(hw, 0);
  g.closePath();
  g.fill();
  const wallGrad = g.createLinearGradient(-hw, 0, hw, 0);
  wallGrad.addColorStop(0, "#c9bda1");
  wallGrad.addColorStop(0.65, "#e3d6b8");
  wallGrad.addColorStop(1, "#f0e4c6");
  g.fillStyle = wallGrad;
  g.fillRect(-hw, -bh, hw * 2, bh);
  g.fillStyle = "rgba(150, 130, 96, 0.45)";
  g.fillRect(-hw, -bh + 5, hw * 2, 1.5);
  g.fillRect(-hw, -6, hw * 2, 1.5);
  const roofGrad = g.createLinearGradient(0, -bh - 15, 0, -bh);
  roofGrad.addColorStop(0, "#4d7a55");
  roofGrad.addColorStop(1, "#2c5038");
  g.fillStyle = roofGrad;
  g.beginPath();
  g.moveTo(-hw - 4, -bh);
  g.lineTo(-hw + 6, -bh - 13);
  g.lineTo(hw - 2, -bh - 13);
  g.lineTo(hw + 4, -bh);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(230, 245, 210, 0.25)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-hw, -bh - 1);
  g.lineTo(-hw + 6, -bh - 12);
  g.stroke();
  for (const wx of [-13, 0, 13]) {
    const wy = -bh + 10;
    // днём — прохладное стекло с бликом, без тёплого света
    const cg = g.createLinearGradient(wx, wy, wx, wy + 10);
    cg.addColorStop(0, "#b7d2df");
    cg.addColorStop(1, "#5f8398");
    g.fillStyle = cg;
    g.beginPath();
    g.moveTo(wx - 2.4, wy + 10);
    g.lineTo(wx - 2.4, wy + 3);
    g.quadraticCurveTo(wx, wy - 1.5, wx + 2.4, wy + 3);
    g.lineTo(wx + 2.4, wy + 10);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.4)";
    g.beginPath();
    g.moveTo(wx - 1.4, wy + 8.5);
    g.lineTo(wx - 1.4, wy + 3);
    g.quadraticCurveTo(wx - 0.4, wy + 1.4, wx + 0.8, wy + 1.6);
    g.lineTo(wx - 0.4, wy + 8.5);
    g.closePath();
    g.fill();
    g.strokeStyle = "#5a4630";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(wx - 2.4, wy + 10);
    g.lineTo(wx - 2.4, wy + 3);
    g.quadraticCurveTo(wx, wy - 1.5, wx + 2.4, wy + 3);
    g.lineTo(wx + 2.4, wy + 10);
    g.stroke();
  }
  g.fillStyle = "#4a3422";
  g.beginPath();
  g.moveTo(-4.5, 0);
  g.lineTo(-4.5, -10);
  g.quadraticCurveTo(0, -15, 4.5, -10);
  g.lineTo(4.5, 0);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(240, 210, 150, 0.35)";
  g.fillRect(-1.5, -11, 3, 1.5);
  // барабан под куполом
  const drumY = -bh - 13;
  const dg = g.createLinearGradient(-9, 0, 9, 0);
  dg.addColorStop(0, "#a99c82");
  dg.addColorStop(0.6, "#ded2b5");
  dg.addColorStop(1, "#f2e8cf");
  g.fillStyle = dg;
  g.fillRect(-9, drumY - 11, 18, 11);
  g.fillStyle = "rgba(90, 74, 52, 0.35)";
  g.fillRect(-9, drumY - 11, 18, 1.5);
  for (const wx of [-4.5, 4.5]) {
    g.fillStyle = "#4c5f6e";
    g.fillRect(wx - 1.5, drumY - 8, 3, 5);
  }
  // золотой луковичный купол
  const bulbBase = drumY - 11;
  const gold = g.createLinearGradient(-16, 0, 16, 0);
  gold.addColorStop(0, "#9c6b1c");
  gold.addColorStop(0.35, "#d9a63c");
  gold.addColorStop(0.62, "#ffdf7e");
  gold.addColorStop(1, "#b47e22");
  g.fillStyle = gold;
  g.beginPath();
  g.moveTo(-7, bulbBase);
  g.bezierCurveTo(-15, bulbBase - 5, -17, bulbBase - 12, -8, bulbBase - 18);
  g.bezierCurveTo(-4, bulbBase - 21, -2, bulbBase - 24, 0, bulbBase - 30);
  g.bezierCurveTo(2, bulbBase - 24, 4, bulbBase - 21, 8, bulbBase - 18);
  g.bezierCurveTo(17, bulbBase - 12, 15, bulbBase - 5, 7, bulbBase);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(110, 70, 15, 0.5)";
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = "rgba(255, 250, 220, 0.45)";
  g.beginPath();
  g.ellipse(-4, bulbBase - 12, 2.8, 6, 0.25, 0, Math.PI * 2);
  g.fill();
  // крест
  const crossBase = bulbBase - 30;
  g.strokeStyle = "#d9b24a";
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(0, crossBase);
  g.lineTo(0, crossBase - 13);
  g.moveTo(-4.5, crossBase - 8);
  g.lineTo(4.5, crossBase - 8);
  g.moveTo(-3, crossBase - 5);
  g.lineTo(3, crossBase - 6.5);
  g.stroke();
  // колокольня слева
  const tw = 13, th = 43, tx = -hw - tw + 4;
  const towerGrad = g.createLinearGradient(tx, 0, tx + tw, 0);
  towerGrad.addColorStop(0, "#bfb296");
  towerGrad.addColorStop(0.6, "#e2d6b9");
  towerGrad.addColorStop(1, "#f4ead2");
  g.fillStyle = towerGrad;
  g.fillRect(tx, -th, tw, th);
  g.fillStyle = "rgba(255, 240, 205, 0.25)";
  g.beginPath();
  g.moveTo(tx + tw, -th);
  g.lineTo(tx + tw + dx * 0.6, -th - dy * 0.6);
  g.lineTo(tx + tw + dx * 0.6, 0);
  g.lineTo(tx + tw, 0);
  g.closePath();
  g.fill();
  g.fillStyle = "#3d4f5c";
  g.beginPath();
  g.moveTo(tx + 3, -th + 9);
  g.lineTo(tx + 3, -th + 19);
  g.quadraticCurveTo(tx + tw / 2, -th + 11, tx + tw - 3, -th + 19);
  g.lineTo(tx + tw - 3, -th + 9);
  g.closePath();
  g.fill();
  g.fillStyle = "#d9b24a";
  g.beginPath();
  g.ellipse(tx + tw / 2, -th + 20, 2.2, 3.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3c6647";
  g.beginPath();
  g.moveTo(tx - 3, -th);
  g.lineTo(tx + tw / 2, -th - 23);
  g.lineTo(tx + tw + 3, -th);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(150, 200, 150, 0.24)";
  g.beginPath();
  g.moveTo(tx + tw / 2, -th - 23);
  g.lineTo(tx + tw + 3, -th);
  g.lineTo(tx + tw / 2, -th);
  g.closePath();
  g.fill();
  g.fillStyle = "#c79a33";
  g.beginPath();
  g.ellipse(tx + tw / 2, -th - 25, 3.4, 4.4, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#c79a33";
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(tx + tw / 2, -th - 29);
  g.lineTo(tx + tw / 2, -th - 36);
  g.moveTo(tx + tw / 2 - 2.6, -th - 32.5);
  g.lineTo(tx + tw / 2 + 2.6, -th - 32.5);
  g.stroke();
  g.restore();
  if (recordBand !== false) {
    villageReflectionBands.push({ x: cx - hw - 4, w: hw * 2 + dx + 16 });
  }
}

// Статичный дальний план (кэшируется в offscreen-canvas)
// Неровная береговая линия: бухточки, мыски и песчаные отмели
function shoreSandAmount(x) {
  const patches = [
    [120, 110, 1.0],
    [520, 78, 0.95],
    [765, 58, 0.75],
    [1010, 72, 0.85],
    [1225, 80, 0.95]
  ];
  let best = 0;
  for (const [cx, half, amt] of patches) {
    const d = Math.abs(x - cx) / half;
    if (d < 1) best = Math.max(best, (0.5 + 0.5 * Math.cos(d * Math.PI)) * amt);
  }
  return best;
}

// Кромка воды у берега (может чуть выступать в воду на песчаных отмелях)
function shoreEdgeY(x) {
  const wy = C.scene.waterY;
  return wy - 2
    + Math.sin(x * 0.009 + 0.6) * 5.5
    + Math.sin(x * 0.025 + 1.4) * 2.2
    + shoreSandAmount(x) * 3.2;
}

// Уровень земли, на котором стоят деревья и дома (тоже неровный)
function shoreGroundY(x) {
  const wy = C.scene.waterY;
  return wy - 12
    + Math.sin(x * 0.009 + 0.6) * 2.8
    + Math.sin(x * 0.021 + 0.3) * 2.2;
}

function drawSceneryStatic(g) {
  const wy = C.scene.waterY;
  smokeSources = [];
  villageLights = [];
  villageReflectionBands = [];

  // маска суши: всё, что ниже неровной кромки берега, скрыто (там вода)
  g.save();
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(W, 0);
  g.lineTo(W, shoreEdgeY(W));
  for (let x = W; x >= 0; x -= 8) g.lineTo(x, shoreEdgeY(x));
  g.closePath();
  g.clip();

  // 1) самые дальние холмы в голубоватой дымке
  const farHills = g.createLinearGradient(0, wy - 140, 0, wy);
  farHills.addColorStop(0, "rgba(178, 204, 214, 0.80)");
  farHills.addColorStop(0.55, "rgba(142, 174, 188, 0.76)");
  farHills.addColorStop(1, "rgba(116, 152, 166, 0.68)");
  g.fillStyle = farHills;
  g.beginPath();
  g.moveTo(0, wy);
  g.lineTo(0, wy - 62);
  g.quadraticCurveTo(130, wy - 116, 320, wy - 88);
  g.quadraticCurveTo(470, wy - 64, 620, wy - 106);
  g.quadraticCurveTo(760, wy - 142, 900, wy - 98);
  g.quadraticCurveTo(1030, wy - 58, 1150, wy - 110);
  g.quadraticCurveTo(1235, wy - 140, 1280, wy - 96);
  g.lineTo(W, wy);
  g.closePath();
  g.fill();

  // 2) средние холмы — зеленее, с освещёнными склонами
  const midHills = g.createLinearGradient(0, wy - 104, 0, wy);
  midHills.addColorStop(0, "rgba(136, 174, 154, 0.94)");
  midHills.addColorStop(0.5, "rgba(108, 148, 120, 0.94)");
  midHills.addColorStop(1, "rgba(92, 130, 104, 0.92)");
  g.fillStyle = midHills;
  g.beginPath();
  g.moveTo(0, wy);
  g.lineTo(0, wy - 44);
  g.quadraticCurveTo(170, wy - 96, 360, wy - 62);
  g.quadraticCurveTo(520, wy - 30, 660, wy - 76);
  g.quadraticCurveTo(815, wy - 118, 975, wy - 70);
  g.quadraticCurveTo(1115, wy - 32, 1280, wy - 74);
  g.lineTo(W, wy);
  g.closePath();
  g.fill();
  // солнечные блики на правых склонах средних холмов
  g.fillStyle = "rgba(214, 232, 170, 0.22)";
  g.beginPath();
  g.ellipse(1030, wy - 52, 185, 24, -0.08, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(760, wy - 82, 125, 18, -0.12, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(120, wy - 62, 130, 16, 0.08, 0, Math.PI * 2);
  g.fill();

  // 3) ближний берег с плавными холмами (на нём деревня и лес)
  const hillGrad = g.createLinearGradient(0, wy - 70, W, wy);
  hillGrad.addColorStop(0, "#5d8160");
  hillGrad.addColorStop(0.55, "#6b8f63");
  hillGrad.addColorStop(1, "#7fa268");
  g.fillStyle = hillGrad;
  g.beginPath();
  g.moveTo(0, wy);
  g.lineTo(0, wy - 38);
  g.quadraticCurveTo(200, wy - 76, 400, wy - 30);
  g.quadraticCurveTo(550, wy - 2, 700, wy - 40);
  g.quadraticCurveTo(920, wy - 72, 1280, wy - 26);
  g.lineTo(W, wy);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(196, 214, 140, 0.18)";
  g.beginPath();
  g.ellipse(1010, wy - 28, 220, 26, -0.05, 0, Math.PI * 2);
  g.fill();
  // мягкие линии складок холмов
  g.strokeStyle = "rgba(48, 80, 54, 0.22)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(420, wy - 16);
  g.quadraticCurveTo(530, wy - 50, 660, wy - 32);
  g.stroke();
  g.beginPath();
  g.moveTo(900, wy - 22);
  g.quadraticCurveTo(1020, wy - 54, 1180, wy - 32);
  g.stroke();
  g.strokeStyle = "rgba(70, 108, 80, 0.20)";
  g.beginPath();
  g.moveTo(40, wy - 20);
  g.quadraticCurveTo(150, wy - 48, 290, wy - 30);
  g.stroke();
  // дальний лесной пояс
  for (let i = 0; i < 62; i++) {
    const x = 8 + i * (W - 16) / 61 + (bgHash(i + 3) - 0.5) * 10;
    const h = 11 + bgHash(i * 3.7 + 1) * 16;
    const baseY = wy - 4 - bgHash(i + 9) * 3;
    if (bgHash(i * 5.1) > 0.34) {
      drawFarPine(g, x, baseY, h, "#3b5c4c", "#52785d");
    } else {
      g.fillStyle = "#466852";
      g.beginPath();
      g.ellipse(x, baseY - h * 0.55, h * 0.34, h * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#5c8463";
      g.beginPath();
      g.ellipse(x + h * 0.08, baseY - h * 0.6, h * 0.22, h * 0.28, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  // --- берег: неровная кромка с травой, песком, камешками и камышами ---
  // травяной/земляной берег от уровня деревьев до воды
  g.beginPath();
  for (let x = 0; x <= W; x += 10) {
    const yy = shoreGroundY(x) + 2;
    if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
  }
  for (let x = W; x >= 0; x -= 10) g.lineTo(x, shoreEdgeY(x));
  g.closePath();
  const bankGrad = g.createLinearGradient(0, wy - 20, 0, wy + 12);
  bankGrad.addColorStop(0, "#557a4b");
  bankGrad.addColorStop(0.55, "#648855");
  bankGrad.addColorStop(1, "#7e945b");
  g.fillStyle = bankGrad;
  g.fill();

  // песчаные отмели (несколько дуг вдоль берега)
  let sandSeg = [];
  const flushSand = () => {
    if (sandSeg.length < 2) { sandSeg = []; return; }
    g.beginPath();
    sandSeg.forEach(([x, top], idx) => {
      if (idx === 0) g.moveTo(x, top); else g.lineTo(x, top);
    });
    for (let i = sandSeg.length - 1; i >= 0; i--) {
      g.lineTo(sandSeg[i][0], shoreEdgeY(sandSeg[i][0]) + 1);
    }
    g.closePath();
    const sg = g.createLinearGradient(0, wy - 18, 0, wy + 12);
    sg.addColorStop(0, "#ecd8a6");
    sg.addColorStop(0.55, "#dfc68f");
    sg.addColorStop(1, "#b99a68");
    g.fillStyle = sg;
    g.fill();
    // влажная кромка у самой воды
    g.strokeStyle = "rgba(148, 118, 78, 0.55)";
    g.lineWidth = 1.5;
    g.beginPath();
    sandSeg.forEach(([x], idx) => {
      const yy = shoreEdgeY(x) + 0.8;
      if (idx === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
    });
    g.stroke();
    // камешки на песке
    for (let k = 1; k < sandSeg.length; k += 2) {
      const [x, top] = sandSeg[k];
      const seed = bgHash(Math.round(x * 0.37) + 11);
      const e = shoreEdgeY(x);
      const py = top + (e - top) * (0.3 + seed * 0.45);
      g.fillStyle = seed > 0.5 ? "rgba(130, 108, 78, 0.5)" : "rgba(250, 236, 200, 0.55)";
      g.beginPath();
      g.ellipse(x + (seed - 0.5) * 7, py, 1.3 + seed * 1.5, 0.9 + seed * 0.8, 0, 0, Math.PI * 2);
      g.fill();
    }
    sandSeg = [];
  };
  for (let x = 0; x <= W; x += 6) {
    const amt = shoreSandAmount(x);
    if (amt > 0.05) {
      sandSeg.push([x, shoreEdgeY(x) - (3 + 10.5 * amt)]);
    } else if (sandSeg.length) {
      flushSand();
    }
  }
  if (sandSeg.length) flushSand();

  // камешки на травяном берегу
  for (let i = 0; i < 26; i++) {
    const x = 18 + bgHash(i + 71) * (W - 36);
    const y = shoreEdgeY(x) - 2 - bgHash(i * 1.9 + 4) * 8;
    g.fillStyle = "rgba(118, 116, 104, 0.55)";
    g.beginPath();
    g.ellipse(x, y, 2 + bgHash(i * 2.9) * 2.1, 1.2 + bgHash(i * 3.3) * 1.1, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(232, 226, 204, 0.38)";
    g.beginPath();
    g.ellipse(x - 0.6, y - 0.6, 1.1, 0.6, 0, 0, Math.PI * 2);
    g.fill();
  }

  // травинки и камыши по кромке, где нет песка
  for (let i = 0; i < 105; i++) {
    const x = 5 + i * (W - 10) / 104 + (bgHash(i + 21) - 0.5) * 9;
    if (shoreSandAmount(x) > 0.22) continue;
    const e = shoreEdgeY(x);
    const hh = 3 + bgHash(i * 3.1 + 2) * 5.5;
    g.strokeStyle = bgHash(i * 1.7) > 0.5 ? "rgba(43, 78, 40, 0.78)" : "rgba(72, 112, 56, 0.78)";
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(x, e + 0.5);
    g.quadraticCurveTo(x + (bgHash(i * 2.3) - 0.5) * 3, e - hh * 0.6, x + (bgHash(i * 4.7) - 0.5) * 5, e - hh);
    g.stroke();
  }

  // деревья только по краям деревни и в свободных промежутках, не за домами
  const backTrees = [
    { x: 550, h: 50, k: "spruce" },
    { x: 574, h: 38, k: "birch", s: 0.4 },
    { x: 800, h: 38, k: "birch", s: 0.7 },
    { x: 1028, h: 46, k: "spruce" }
  ];
  for (const t of backTrees) {
    const base = shoreGroundY(t.x) + 1;
    if (t.k === "spruce") drawSpruce(g, t.x, base, t.h);
    else if (t.k === "oak") drawOak(g, t.x, base, t.h, t.s, false);
    else drawBirch(g, t.x, base, t.h, t.s);
  }

  // церковь на заднем плане, за домами
  const bgChurchX = 858;
  const bgChurchBase = shoreGroundY(bgChurchX) + 1;
  g.save();
  g.translate(bgChurchX, bgChurchBase);
  g.scale(1.22, 1.22);
  drawChurch(g, 0, 0, false);
  g.restore();
  villageReflectionBands.push({ x: bgChurchX - 46, w: 92 });

  // деревня: разные бревенчатые дома с трубами и окнами
  const houses = [
    { x: 594, w: 30, h: 20, variant: 0, wall: "#b88652", roof: "#7a4b33", roofPitch: 0.60, seed: 0.11, smoke: true },
    { x: 632, w: 24, h: 17, variant: 1, wall: "#a57a52", roof: "#62694f", roofPitch: 0.64, seed: 0.27 },
    { x: 663, w: 32, h: 22, variant: 2, wall: "#c49a63", roof: "#8a5138", roofPitch: 0.57, seed: 0.43, smoke: true },
    { x: 704, w: 25, h: 18, variant: 3, wall: "#9c7550", roof: "#6f5a45", roofPitch: 0.64, seed: 0.59 },
    { x: 738, w: 36, h: 23, variant: 4, wall: "#b88a5c", roof: "#7b4e36", roofPitch: 0.55, seed: 0.74, smoke: true },
    { x: 906, w: 27, h: 18, variant: 1, wall: "#a57a52", roof: "#62694f", roofPitch: 0.63, seed: 0.22 },
    { x: 940, w: 32, h: 21, variant: 0, wall: "#b88652", roof: "#7a4b33", roofPitch: 0.59, seed: 0.37, smoke: true },
    { x: 980, w: 26, h: 17, variant: 3, wall: "#9c7550", roof: "#6f5a45", roofPitch: 0.65, seed: 0.86 }
  ];
  for (const hs of houses) {
    hs.y = shoreGroundY(hs.x + hs.w / 2) + 1;
    const smoke = drawHouse(g, hs);
    if (hs.smoke && smoke) {
      smokeSources.push({ x: smoke.x, y: smoke.y, s: hs.w / 30, seed: bgHash(hs.x) });
    }
    villageReflectionBands.push({ x: hs.x - 2, w: hs.w + hs.w * 0.36 + 4 });
  }

  // передний лес слева: большая ель, дуб с дуплом, берёзы
  const gy = (x) => shoreGroundY(x) + 1;
  drawSpruce(g, 62, gy(62), 74);
  drawSpruce(g, 104, gy(104), 96);
  drawOak(g, 144, gy(144), 64, 0.62, false);
  drawBirch(g, 188, gy(188), 72, 0.4);
  drawSpruce(g, 228, gy(228), 88);
  drawSpruce(g, 268, gy(268), 64);
  drawOak(g, 310, gy(310), 72, 0.27, false);
  drawSpruce(g, 348, gy(348), 92);
  drawBirch(g, 390, gy(390), 66, 0.8);
  drawSpruce(g, 432, gy(432), 80);
  drawOak(g, 470, gy(470), 58, 0.55, false);
  drawOak(g, 516, gy(516), 84, 0.38, true);

  // передний лес справа
  drawSpruce(g, 1058, gy(1058), 70);
  drawOak(g, 1102, gy(1102), 66, 0.72, false);
  drawSpruce(g, 1146, gy(1146), 90);
  drawBirch(g, 1190, gy(1190), 68, 0.5);
  drawSpruce(g, 1234, gy(1234), 78);
  drawOak(g, 1260, gy(1260), 54, 0.35, false);
  g.restore();
}

function buildScenery() {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = C.scene.waterY + 22;
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  drawSceneryStatic(g);
  sceneryCanvas = cv;
}

// Анимированный дым из труб домов деревни
function drawVillageSmoke(g) {
  for (const s of smokeSources) {
    for (let k = 0; k < 5; k++) {
      const tt = ((game.time * 0.22 + k / 5 + s.seed) % 1 + 1) % 1;
      const yy = s.y - tt * (38 + 20 * s.s);
      const drift = tt * tt * (20 * s.s) + Math.sin(game.time * 1.4 + k * 1.9 + s.seed * 12) * (2 + tt * 6) * s.s;
      const r = (2.5 + tt * 7.5) * s.s;
      const a = Math.sin(Math.PI * Math.min(1, tt * 1.08)) * 0.42;
      if (a <= 0.01) continue;
      g.fillStyle = `rgba(226, 230, 234, ${a.toFixed(3)})`;
      g.beginPath();
      g.ellipse(s.x + drift, yy, r, r * 0.82, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

// Отражения деревни и тёплых окон в воде
function drawVillageReflections(g, wy) {
  for (const rb of villageReflectionBands) {
    const grad = g.createLinearGradient(0, wy, 0, wy + 34);
    grad.addColorStop(0, "rgba(28, 34, 30, 0.30)");
    grad.addColorStop(1, "rgba(28, 34, 30, 0)");
    g.fillStyle = grad;
    g.fillRect(rb.x, wy, rb.w, 34);
  }
  for (const l of villageLights) {
    for (let k = 0; k < 4; k++) {
      const yy = wy + 10 + k * 9;
      const wob = Math.sin(game.time * 2.2 + l.x * 0.03 + k * 1.4) * (2 + k * 1.2);
      const a = (0.20 - k * 0.04) * (0.5 + 0.5 * Math.sin(game.time * 1.9 + l.x * 0.07 + k));
      g.fillStyle = `rgba(255, 218, 135, ${Math.max(0, a).toFixed(3)})`;
      g.fillRect(l.x - 1.5 + wob, yy, 3.2, 2 + k * 0.6);
    }
  }
}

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

  // облака: случайная генерация, медленно плывут
  drawClouds();

  // ---------- ВОДА ----------
  const wy = C.scene.waterY;
  const waterH = H - wy;

  // базовый градиент: светло у горизонта, глубже к низу (заливаем с запасом
  // выше линии воды, чтобы в бухточках вода заходила под неровный берег)
  const waterTopY = wy - 16;
  const water = ctx.createLinearGradient(0, waterTopY, 0, H);
  water.addColorStop(0, "#7cc5e4");
  water.addColorStop(0.06, "#66b7dc");
  water.addColorStop(0.14, C.colors.waterTop || "#3f8fc4");
  water.addColorStop(0.52, "#296b9a");
  water.addColorStop(1, "#0f3354");
  ctx.fillStyle = water;
  ctx.fillRect(0, waterTopY, W, H - waterTopY);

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

  // отражения деревни, окна и огни на воде
  drawVillageReflections(ctx, wy);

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

  // солнце высоко в небе: на воде только короткий дневной блик у горизонта
  const sunX = 1040;
  ctx.save();
  ctx.translate(sunX, wy + 30);
  ctx.scale(1, 0.4);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 95);
  glow.addColorStop(0, "rgba(255, 248, 210, 0.30)");
  glow.addColorStop(0.55, "rgba(255, 244, 200, 0.12)");
  glow.addColorStop(1, "rgba(255, 244, 200, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // короткие дрожащие искры под солнцем
  for (let i = 0; i < 22; i++) {
    const t = i / 22;
    const yy = wy + 8 + t * 64;
    const spread = 10 + t * 34;
    const off = Math.sin(i * 2.37 + game.time * (1.1 + (i % 5) * 0.22)) * spread;
    const w = (12 + t * 40) * (0.5 + 0.5 * Math.abs(Math.sin(game.time * 2.1 + i * 1.7)));
    const a = (0.50 - t * 0.32) * (0.35 + 0.65 * Math.abs(Math.sin(game.time * 1.7 + i * 2.4)));
    ctx.fillStyle = `rgba(255, 247, 214, ${Math.max(0, a).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(sunX + off, yy, w * 0.5, 1.4 + t * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // дальний берег, лес и деревня поверх воды — берег с неровной кромкой и песком
  if (!sceneryCanvas) buildScenery();
  ctx.drawImage(sceneryCanvas, 0, 0);
  drawVillageSmoke(ctx);
}

// ---------- ОБЛАКА: СЛУЧАЙНАЯ РЕАЛИСТИЧНАЯ ГЕНЕРАЦИЯ ----------
let cloudSprites = [];
let cloudList = [];
let cloudsReady = false;

// Облако рисуется в offscreen-canvas из множества мягких клубов:
// снизу-слева холодная тень, сверху-справа — свет солнца.
// Каждое облако генерируется уникальным: свой набор вершин, пропорции и асимметрия.
function makeCloudSprite(w, h, seed) {
  // запас по краям канваса, чтобы мягкие края клубов не обрезались в прямоугольник
  const pad = Math.ceil(h * 0.5);
  const cv = document.createElement("canvas");
  cv.width = w + pad * 2;
  cv.height = h + pad * 2;
  const g = cv.getContext("2d");
  g.translate(pad, pad);
  // нормальный ГПСЧ (mulberry32) — формы не повторяются
  let a = seed >>> 0;
  const rnd = () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const style = rnd();
  const wispy = style < 0.28; // вытянутое плоское/перистое облако
  const tall = style > 0.72;  // высокое кучевое
  const baseY = h * (wispy ? 0.64 : 0.72);
  const puffs = [];

  if (wispy) {
    // плотная вытянутая гряда: клубы сильно перекрываются, без «бусин»
    const n = 12 + Math.floor(rnd() * 6);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const arch = Math.sin(u * Math.PI);
      const r = h * (0.16 + 0.12 * arch) * (0.8 + 0.4 * rnd());
      const px = w * (0.08 + 0.84 * u) + (rnd() - 0.5) * w * 0.025;
      const py = baseY - r * 0.45 - rnd() * h * 0.07 * arch;
      puffs.push({ x: px, y: py, r });
    }
  } else {
    // плотная нижняя гряда по всей ширине
    const nBase = 10 + Math.floor(rnd() * 5);
    for (let i = 0; i < nBase; i++) {
      const u = i / (nBase - 1);
      const arch = Math.sin(u * Math.PI);
      const r = h * (0.16 + 0.12 * arch) * (0.82 + 0.34 * rnd());
      const px = w * (0.08 + 0.84 * u) + (rnd() - 0.5) * w * 0.02;
      const py = baseY - r * 0.5 - rnd() * h * 0.05;
      puffs.push({ x: px, y: py, r });
    }
    // 2–4 вершины разной высоты и ширины: клубы стопкой с перекрытием
    const peaks = 2 + Math.floor(rnd() * 3);
    for (let p = 0; p < peaks; p++) {
      const u = 0.18 + ((p + 0.2 + rnd() * 0.6) / peaks) * 0.64;
      const peakH = h * (0.22 + rnd() * (tall ? 0.4 : 0.26));
      const baseR = h * (0.17 + rnd() * 0.08);
      const cx = w * u;
      const levels = 3 + Math.floor(rnd() * 2);
      for (let k = 0; k < levels; k++) {
        const t = k / (levels - 1);
        const r = baseR * (1 - t * 0.55) * (0.85 + rnd() * 0.3);
        const ox = (rnd() - 0.5) * baseR * 0.7 * (1 - t * 0.4);
        const px = Math.max(w * 0.05 + r * 0.8, Math.min(w * 0.95 - r * 0.8, cx + ox));
        const py = baseY - h * 0.08 - peakH * t - r * 0.35;
        puffs.push({ x: px, y: py, r });
      }
      // боковые клубы у вершины
      const sideCount = 1 + Math.floor(rnd() * 2);
      for (let s = 0; s < sideCount; s++) {
        const r = baseR * (0.7 + rnd() * 0.25);
        const sgn = rnd() < 0.5 ? -1 : 1;
        const px = Math.max(w * 0.05 + r * 0.8, Math.min(w * 0.95 - r * 0.8, cx + sgn * baseR * 0.9));
        const py = baseY - h * 0.1 - rnd() * peakH * 0.45 - r * 0.35;
        puffs.push({ x: px, y: py, r });
      }
    }
    // немного верхних клубов над грядой (держатся вплотную к облаку)
    const extra = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < extra; i++) {
      const r = h * (0.12 + rnd() * 0.08);
      const px = w * (0.14 + rnd() * 0.72);
      const py = baseY - r * 0.6 - h * (0.08 + rnd() * 0.14);
      puffs.push({ x: px, y: py, r });
    }
  }
  puffs.sort((p, q) => p.y - q.y);

  // холодная тень снизу-слева
  for (const p of puffs) {
    const sx = p.x - p.r * 0.16;
    const sy = p.y + p.r * 0.42;
    const grad = g.createRadialGradient(sx, sy, p.r * 0.1, sx, sy, p.r);
    grad.addColorStop(0, "rgba(126, 148, 180, 0.40)");
    grad.addColorStop(0.62, "rgba(140, 162, 192, 0.20)");
    grad.addColorStop(1, "rgba(150, 172, 200, 0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(sx, sy, p.r, 0, Math.PI * 2);
    g.fill();
  }
  // освещённые белые шапки (со сдвигом к солнцу — вправо-вверх)
  for (const p of puffs) {
    const lx = p.x + p.r * 0.14;
    const ly = p.y - p.r * 0.12;
    const grad = g.createRadialGradient(lx, ly, p.r * 0.08, lx, ly, p.r * 1.05);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    grad.addColorStop(0.52, "rgba(250, 252, 255, 0.72)");
    grad.addColorStop(0.8, "rgba(240, 246, 255, 0.30)");
    grad.addColorStop(1, "rgba(240, 246, 255, 0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(lx, ly, p.r * 1.05, 0, Math.PI * 2);
    g.fill();
  }
  // тёплый солнечный отблеск справа
  const sunSide = g.createRadialGradient(w * 0.68, h * 0.42, w * 0.04, w * 0.68, h * 0.42, w * 0.3);
  sunSide.addColorStop(0, "rgba(255, 248, 220, 0.20)");
  sunSide.addColorStop(1, "rgba(255, 248, 220, 0)");
  g.fillStyle = sunSide;
  g.beginPath();
  g.arc(w * 0.68, h * 0.42, w * 0.3, 0, Math.PI * 2);
  g.fill();
  return cv;
}

function initClouds() {
  cloudsReady = true;
  cloudSprites = [];
  cloudList = [];
  const count = 7 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    // каждое облако — со своей уникальной формой и пропорциями
    const w = 230 + Math.floor(Math.random() * 170);
    const h = Math.floor(w * (0.32 + Math.random() * 0.26));
    cloudSprites.push(makeCloudSprite(w, h, (Math.random() * 0xffffffff) >>> 0));
    const far = Math.random() < 0.35;
    const scale = far ? 0.5 + Math.random() * 0.25 : 0.85 + Math.random() * 0.45;
    const baseX = Math.random() * (W + 600) - 300;
    const y = far ? 60 + Math.random() * 85 : 95 + Math.random() * 155;
    const speed = far ? 4 + Math.random() * 5 : 9 + Math.random() * 10;
    const alpha = far ? 0.55 + Math.random() * 0.2 : 0.78 + Math.random() * 0.2;
    const flip = Math.random() < 0.5 ? -1 : 1;
    cloudList.push({ spriteIndex: i, baseX, y, scale, speed, alpha, flip });
  }
  cloudList.sort((a, b) => a.scale - b.scale);
}

function drawClouds() {
  if (!cloudsReady) initClouds();
  const margin = 460;
  const span = W + margin * 2;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  for (const c of cloudList) {
    const sp = cloudSprites[c.spriteIndex];
    const w = sp.width * c.scale;
    const h = sp.height * c.scale;
    const x = ((c.baseX + game.time * c.speed) % span + span) % span - margin;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, c.y);
    ctx.scale(c.flip || 1, 1);
    ctx.drawImage(sp, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
}

// Ведро, нарисованное в заданной точке (для ведра на пирсе и в руке)
function drawBucketAt(bucketX, bucketBaseY, withShadow) {
  const bucketTopY = bucketBaseY - 36;
  const bTopRx = 21, bTopRy = 6.4;
  const bBotRx = 15, bBotRy = 4.6;
  if (withShadow !== false) {
    const bShadow = ctx.createLinearGradient(bucketX + 4, 0, bucketX - 42, 0);
    bShadow.addColorStop(0, "rgba(8, 14, 20, 0.36)");
    bShadow.addColorStop(1, "rgba(8, 14, 20, 0)");
    ctx.fillStyle = bShadow;
    ctx.beginPath();
    ctx.ellipse(bucketX - 16, bucketBaseY + 1, 30, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(8, 12, 16, 0.35)";
    ctx.beginPath();
    ctx.ellipse(bucketX + 1, bucketBaseY + 0.5, 16, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const bodyGrad = ctx.createLinearGradient(bucketX - bTopRx, 0, bucketX + bTopRx, 0);
  bodyGrad.addColorStop(0, "#3c2818");
  bodyGrad.addColorStop(0.28, "#6f4a2b");
  bodyGrad.addColorStop(0.62, "#a77442");
  bodyGrad.addColorStop(0.82, "#d9a563");
  bodyGrad.addColorStop(1, "#7c5331");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(bucketX - bTopRx, bucketTopY);
  ctx.lineTo(bucketX + bTopRx, bucketTopY);
  ctx.lineTo(bucketX + bBotRx, bucketBaseY);
  ctx.quadraticCurveTo(bucketX, bucketBaseY + bBotRy, bucketX - bBotRx, bucketBaseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(40, 24, 12, 0.38)";
  ctx.lineWidth = 1;
  for (const u of [-0.62, -0.3, 0, 0.32, 0.64]) {
    ctx.beginPath();
    ctx.moveTo(bucketX + u * bTopRx, bucketTopY + 1);
    ctx.quadraticCurveTo(bucketX + u * (bTopRx + bBotRx) * 0.52, (bucketTopY + bucketBaseY) / 2, bucketX + u * bBotRx, bucketBaseY + 2);
    ctx.stroke();
  }
  for (const [hy, k] of [[bucketTopY + 9, 1], [bucketBaseY - 8, 0.82]]) {
    const rx = bTopRx * k, ry = bTopRy * k;
    ctx.strokeStyle = "#2f353c";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(bucketX, hy, rx, ry, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.strokeStyle = "rgba(200, 215, 230, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(bucketX, hy - 0.8, rx - 0.5, ry - 0.5, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    for (const u of [-0.75, -0.35, 0.05, 0.45, 0.8]) {
      const px = bucketX + Math.sin(u * Math.PI / 2) * rx * 0.98;
      const py = hy + Math.cos(u * Math.PI / 2) * ry * 0.95;
      ctx.fillStyle = "rgba(15, 18, 22, 0.6)";
      ctx.beginPath();
      ctx.arc(px, py, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(255, 240, 200, 0.22)";
  ctx.beginPath();
  ctx.moveTo(bucketX + bTopRx * 0.6, bucketTopY + 3);
  ctx.lineTo(bucketX + bTopRx * 0.8, bucketTopY + 3);
  ctx.lineTo(bucketX + bBotRx * 0.8, bucketBaseY - 3);
  ctx.lineTo(bucketX + bBotRx * 0.55, bucketBaseY - 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2b1c10";
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY, bTopRx, bTopRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY, bTopRx, bTopRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 235, 190, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY - 0.6, bTopRx - 0.5, bTopRy - 0.5, 0, -Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  const waterGrad = ctx.createLinearGradient(bucketX - 12, 0, bucketX + 12, 0);
  waterGrad.addColorStop(0, "#22486a");
  waterGrad.addColorStop(0.55, "#3f8fc4");
  waterGrad.addColorStop(1, "#7cc4e8");
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY + 1.8, bTopRx - 3.2, bTopRy - 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(235, 250, 255, 0.65)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(bucketX + 4, bucketTopY + 1.4, 7, 1.5, -0.12, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = "#262d35";
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(bucketX - bTopRx + 1, bucketTopY - 1);
  ctx.quadraticCurveTo(bucketX - 2, bucketTopY - 31, bucketX + bTopRx - 1, bucketTopY - 1);
  ctx.stroke();
  ctx.strokeStyle = "rgba(190, 205, 220, 0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bucketX - bTopRx + 2, bucketTopY - 2.4);
  ctx.quadraticCurveTo(bucketX - 2, bucketTopY - 32.4, bucketX + bTopRx - 2, bucketTopY - 2.4);
  ctx.stroke();
  ctx.lineCap = "butt";
  for (const sx of [bucketX - bTopRx + 1, bucketX + bTopRx - 1]) {
    ctx.fillStyle = "#3a424c";
    ctx.beginPath();
    ctx.arc(sx, bucketTopY - 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.arc(sx + 0.5, bucketTopY - 1.2, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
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

  // --- фонарный столб у края пристани (объёмный 3D-стиль) ---
  const lx = 448;
  const lampBase = deckTop;
  const lampTop = lampBase - 118;
  const fx = lx + 14, fy = lampTop + 6;

  // тень от столба и фонаря на настиле (солнце справа)
  const postShadow = ctx.createLinearGradient(lx, 0, lx - 64, 0);
  postShadow.addColorStop(0, "rgba(8, 14, 20, 0.34)");
  postShadow.addColorStop(1, "rgba(8, 14, 20, 0)");
  ctx.fillStyle = postShadow;
  ctx.beginPath();
  ctx.moveTo(lx - 5, lampBase + 3);
  ctx.lineTo(lx + 7, lampBase + 3);
  ctx.lineTo(lx - 38, lampBase - 2);
  ctx.lineTo(lx - 64, lampBase - 1);
  ctx.lineTo(lx - 40, lampBase + 5);
  ctx.closePath();
  ctx.fill();

  // тёплое световое пятно от фонаря на настиле
  const lampPool = ctx.createRadialGradient(fx, lampBase + 1, 2, fx, lampBase + 1, 46);
  lampPool.addColorStop(0, "rgba(255, 226, 140, 0.18)");
  lampPool.addColorStop(1, "rgba(255, 226, 140, 0)");
  ctx.fillStyle = lampPool;
  ctx.beginPath();
  ctx.ellipse(fx, lampBase + 1, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // ступенчатое основание столба
  ctx.fillStyle = "rgba(8, 12, 16, 0.35)";
  ctx.beginPath();
  ctx.ellipse(lx + 2, lampBase + 2, 15, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  const baseGrad = ctx.createLinearGradient(lx - 11, 0, lx + 11, 0);
  baseGrad.addColorStop(0, "#232a31");
  baseGrad.addColorStop(0.45, "#4d5864");
  baseGrad.addColorStop(0.8, "#8a98a8");
  baseGrad.addColorStop(1, "#3f4954");
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.ellipse(lx, lampBase, 11, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(lx - 10, lampBase - 5, 20, 5);
  ctx.beginPath();
  ctx.ellipse(lx, lampBase - 5, 10, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // сужающийся постамент
  ctx.beginPath();
  ctx.moveTo(lx - 8, lampBase - 5);
  ctx.lineTo(lx - 5, lampBase - 20);
  ctx.lineTo(lx + 5, lampBase - 20);
  ctx.lineTo(lx + 8, lampBase - 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 235, 190, 0.16)";
  ctx.beginPath();
  ctx.moveTo(lx + 1, lampBase - 6);
  ctx.lineTo(lx + 1, lampBase - 19);
  ctx.lineTo(lx + 5, lampBase - 19);
  ctx.lineTo(lx + 8, lampBase - 5);
  ctx.lineTo(lx + 4, lampBase - 5);
  ctx.closePath();
  ctx.fill();

  // ствол столба (цилиндр с блеском справа)
  const shaftTop = lampTop + 14;
  const shaftGrad = ctx.createLinearGradient(lx - 3.5, 0, lx + 3.5, 0);
  shaftGrad.addColorStop(0, "#1e252c");
  shaftGrad.addColorStop(0.38, "#46515e");
  shaftGrad.addColorStop(0.72, "#8b9aab");
  shaftGrad.addColorStop(1, "#39424d");
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(lx - 4.5, lampBase - 18);
  ctx.lineTo(lx - 3.2, shaftTop);
  ctx.lineTo(lx + 3.2, shaftTop);
  ctx.lineTo(lx + 4.5, lampBase - 18);
  ctx.closePath();
  ctx.fill();
  // латунные кольца-пояски
  for (const ry of [lampBase - 22, (lampBase + shaftTop) / 2 + 6, shaftTop + 6]) {
    ctx.fillStyle = "#c79a3f";
    ctx.beginPath();
    ctx.ellipse(lx, ry, 5.2, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 238, 175, 0.45)";
    ctx.beginPath();
    ctx.ellipse(lx + 1.5, ry - 0.6, 2.4, 1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // верхняя накладка столба
  ctx.fillStyle = "#2c343d";
  ctx.fillRect(lx - 5, shaftTop - 4, 10, 5);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(lx + 1, shaftTop - 4, 2.5, 5);

  // кованый кронштейн с завитком
  ctx.lineCap = "round";
  ctx.strokeStyle = "#1f262d";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lx, shaftTop - 2);
  ctx.quadraticCurveTo(lx + 15, shaftTop - 12, fx, fy - 12);
  ctx.stroke();
  ctx.strokeStyle = "#7f8d9c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx + 1.5, shaftTop - 4);
  ctx.quadraticCurveTo(lx + 15, shaftTop - 13, fx - 1, fy - 13);
  ctx.stroke();
  // нижняя растяжка кронштейна
  ctx.strokeStyle = "#232a32";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx, shaftTop + 10);
  ctx.quadraticCurveTo(lx + 11, shaftTop + 2, fx - 3, fy - 10);
  ctx.stroke();
  // завиток
  ctx.strokeStyle = "#232a32";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(lx + 5, shaftTop + 2, 6, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();
  ctx.lineCap = "butt";

  // тёплое свечение фонаря
  const glow = ctx.createRadialGradient(fx, fy, 2, fx, fy, 52);
  glow.addColorStop(0, "rgba(255, 233, 150, 0.40)");
  glow.addColorStop(0.4, "rgba(255, 226, 130, 0.16)");
  glow.addColorStop(1, "rgba(255, 226, 130, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(fx, fy, 52, 0, Math.PI * 2);
  ctx.fill();

  // корпус фонаря: колпак, стеклянная камера, поддон
  const lampCapGrad = ctx.createLinearGradient(fx - 9, 0, fx + 9, 0);
  lampCapGrad.addColorStop(0, "#1c232a");
  lampCapGrad.addColorStop(0.6, "#48535f");
  lampCapGrad.addColorStop(1, "#8a99aa");
  ctx.fillStyle = lampCapGrad;
  ctx.beginPath();
  ctx.moveTo(fx - 10, fy - 10);
  ctx.quadraticCurveTo(fx - 7, fy - 14, fx, fy - 18);
  ctx.quadraticCurveTo(fx + 7, fy - 14, fx + 10, fy - 10);
  ctx.lineTo(fx + 9, fy - 7.5);
  ctx.lineTo(fx - 9, fy - 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c79a3f";
  ctx.beginPath();
  ctx.arc(fx, fy - 19, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a3139";
  ctx.fillRect(fx - 8, fy - 8, 16, 2);
  ctx.fillRect(fx - 7.5, fy - 6, 1.5, 13);
  ctx.fillRect(fx + 6, fy - 6, 1.5, 13);
  // стекло с тёплым градиентом
  const glassGrad = ctx.createRadialGradient(fx, fy + 1, 1, fx, fy + 1, 10);
  glassGrad.addColorStop(0, "#fff7cf");
  glassGrad.addColorStop(0.45, "#ffe08a");
  glassGrad.addColorStop(1, "#d99a2e");
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(fx - 6, fy - 6);
  ctx.lineTo(fx + 6, fy - 6);
  ctx.lineTo(fx + 5.2, fy + 7);
  ctx.lineTo(fx - 5.2, fy + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.ellipse(fx - 2.5, fy - 2, 1.6, 3.4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fffbe6";
  ctx.beginPath();
  ctx.ellipse(fx + 0.5, fy + 1, 2.1, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // перекладины решётки
  ctx.strokeStyle = "rgba(42, 49, 57, 0.8)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx, fy - 6);
  ctx.lineTo(fx, fy + 7);
  ctx.moveTo(fx - 5.7, fy + 0.5);
  ctx.lineTo(fx + 5.7, fy + 0.5);
  ctx.stroke();
  // поддон фонаря
  ctx.fillStyle = "#2a3139";
  ctx.beginPath();
  ctx.moveTo(fx - 8, fy + 7);
  ctx.lineTo(fx + 8, fy + 7);
  ctx.lineTo(fx + 6, fy + 10);
  ctx.lineTo(fx - 6, fy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 230, 170, 0.35)";
  ctx.fillRect(fx - 6.5, fy + 7, 13, 1.2);

  // --- спасательный круг на столбе (объёмный) ---
  const buoyX = lx, buoyY = lampBase - 64;
  // тень на столбе
  ctx.strokeStyle = "rgba(8, 14, 20, 0.25)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(buoyX - 2, buoyY + 2, 16, 0, Math.PI * 2);
  ctx.stroke();
  // тёмная объёмная подложка
  ctx.strokeStyle = "rgba(40, 30, 24, 0.55)";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(buoyX, buoyY, 16, 0, Math.PI * 2);
  ctx.stroke();
  // цветные сегменты с бликом и тенью
  for (let s = 0; s < 4; s++) {
    const a0 = s * Math.PI / 2 + 0.18;
    const a1 = (s + 1) * Math.PI / 2 - 0.18;
    ctx.strokeStyle = s % 2 === 0 ? pal.buoy : "#f4f0e6";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(buoyX, buoyY, 16, a0, a1);
    ctx.stroke();
    ctx.strokeStyle = s % 2 === 0 ? "rgba(255, 170, 150, 0.65)" : "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(buoyX, buoyY, 18, a0 + 0.08, a1 - 0.08);
    ctx.stroke();
    ctx.strokeStyle = "rgba(30, 22, 18, 0.35)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(buoyX, buoyY, 14, a0 + 0.08, a1 - 0.08);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(40, 30, 20, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(buoyX, buoyY, 19.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(buoyX, buoyY, 12.8, 0, Math.PI * 2);
  ctx.stroke();
  // верёвочный леер
  ctx.strokeStyle = pal.rope;
  ctx.lineWidth = 1.6;
  for (let q = 0; q < 4; q++) {
    const ang = q * Math.PI / 2 + Math.PI / 4;
    const bx = buoyX + Math.cos(ang) * 16;
    const by = buoyY + Math.sin(ang) * 16;
    ctx.beginPath();
    ctx.ellipse(bx, by, 4.5, 2, ang + Math.PI / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // крепление к столбу
  ctx.fillStyle = "#2a3139";
  ctx.fillRect(buoyX - 4, buoyY - 3, 8, 6);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(buoyX, buoyY - 3, 2, 4);

  // --- ведро на настиле (объёмное 3D, увеличенное) ---
  if (!game.bucketTaken) {
  const bucketX = 116;
  const bucketBaseY = deckTop + 3;
  const bucketTopY = bucketBaseY - 36;
  const bTopRx = 21, bTopRy = 6.4;
  const bBotRx = 15, bBotRy = 4.6;
  // тень на настиле (солнце справа — тень уходит влево)
  const bShadow = ctx.createLinearGradient(bucketX + 4, 0, bucketX - 42, 0);
  bShadow.addColorStop(0, "rgba(8, 14, 20, 0.36)");
  bShadow.addColorStop(1, "rgba(8, 14, 20, 0)");
  ctx.fillStyle = bShadow;
  ctx.beginPath();
  ctx.ellipse(bucketX - 16, bucketBaseY + 1, 30, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(8, 12, 16, 0.35)";
  ctx.beginPath();
  ctx.ellipse(bucketX + 1, bucketBaseY + 0.5, 16, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // корпус-усечённый цилиндр
  const bodyGrad = ctx.createLinearGradient(bucketX - bTopRx, 0, bucketX + bTopRx, 0);
  bodyGrad.addColorStop(0, "#3c2818");
  bodyGrad.addColorStop(0.28, "#6f4a2b");
  bodyGrad.addColorStop(0.62, "#a77442");
  bodyGrad.addColorStop(0.82, "#d9a563");
  bodyGrad.addColorStop(1, "#7c5331");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(bucketX - bTopRx, bucketTopY);
  ctx.lineTo(bucketX + bTopRx, bucketTopY);
  ctx.lineTo(bucketX + bBotRx, bucketBaseY);
  ctx.quadraticCurveTo(bucketX, bucketBaseY + bBotRy, bucketX - bBotRx, bucketBaseY);
  ctx.closePath();
  ctx.fill();
  // клёпки-дощечки
  ctx.strokeStyle = "rgba(40, 24, 12, 0.38)";
  ctx.lineWidth = 1;
  for (const u of [-0.62, -0.3, 0, 0.32, 0.64]) {
    ctx.beginPath();
    ctx.moveTo(bucketX + u * bTopRx, bucketTopY + 1);
    ctx.quadraticCurveTo(bucketX + u * (bTopRx + bBotRx) * 0.52, (bucketTopY + bucketBaseY) / 2, bucketX + u * bBotRx, bucketBaseY + 2);
    ctx.stroke();
  }
  // металлические обручи
  for (const [hy, k] of [[bucketTopY + 9, 1], [bucketBaseY - 8, 0.82]]) {
    const rx = bTopRx * k, ry = bTopRy * k;
    ctx.strokeStyle = "#2f353c";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(bucketX, hy, rx, ry, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.strokeStyle = "rgba(200, 215, 230, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(bucketX, hy - 0.8, rx - 0.5, ry - 0.5, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    for (const u of [-0.75, -0.35, 0.05, 0.45, 0.8]) {
      const px = bucketX + Math.sin(u * Math.PI / 2) * rx * 0.98;
      const py = hy + Math.cos(u * Math.PI / 2) * ry * 0.95;
      ctx.fillStyle = "rgba(15, 18, 22, 0.6)";
      ctx.beginPath();
      ctx.arc(px, py, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // блик на правой стороне корпуса
  ctx.fillStyle = "rgba(255, 240, 200, 0.22)";
  ctx.beginPath();
  ctx.moveTo(bucketX + bTopRx * 0.6, bucketTopY + 3);
  ctx.lineTo(bucketX + bTopRx * 0.8, bucketTopY + 3);
  ctx.lineTo(bucketX + bBotRx * 0.8, bucketBaseY - 3);
  ctx.lineTo(bucketX + bBotRx * 0.55, bucketBaseY - 3);
  ctx.closePath();
  ctx.fill();
  // верхний борт: объёмное кольцо
  ctx.fillStyle = "#2b1c10";
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY, bTopRx, bTopRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY, bTopRx, bTopRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 235, 190, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY - 0.6, bTopRx - 0.5, bTopRy - 0.5, 0, -Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  // вода внутри
  const waterGrad = ctx.createLinearGradient(bucketX - 12, 0, bucketX + 12, 0);
  waterGrad.addColorStop(0, "#22486a");
  waterGrad.addColorStop(0.55, "#3f8fc4");
  waterGrad.addColorStop(1, "#7cc4e8");
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.ellipse(bucketX, bucketTopY + 1.8, bTopRx - 3.2, bTopRy - 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(235, 250, 255, 0.65)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(bucketX + 4, bucketTopY + 1.4, 7, 1.5, -0.12, 0, Math.PI);
  ctx.stroke();
  // дужка ведра с ушками
  ctx.strokeStyle = "#262d35";
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(bucketX - bTopRx + 1, bucketTopY - 1);
  ctx.quadraticCurveTo(bucketX - 2, bucketTopY - 31, bucketX + bTopRx - 1, bucketTopY - 1);
  ctx.stroke();
  ctx.strokeStyle = "rgba(190, 205, 220, 0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bucketX - bTopRx + 2, bucketTopY - 2.4);
  ctx.quadraticCurveTo(bucketX - 2, bucketTopY - 32.4, bucketX + bTopRx - 2, bucketTopY - 2.4);
  ctx.stroke();
  ctx.lineCap = "butt";
  for (const sx of [bucketX - bTopRx + 1, bucketX + bTopRx - 1]) {
    ctx.fillStyle = "#3a424c";
    ctx.beginPath();
    ctx.arc(sx, bucketTopY - 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.arc(sx + 0.5, bucketTopY - 1.2, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  }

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
  if (game.state === "away") return null;
  if (game.state === "village") {
    if (!game.village || game.village.phase === "after" || !game.rigPose) return null;
    return f.x + game.village.offsetX * f.scale;
  }
  if (game.state === "shop") {
    if (!game.shop || !game.rigPose) return null;
    return f.x + game.shop.offsetX * f.scale;
  }
  if (game.state === "store") {
    if (!game.store || !game.rigPose) return null;
    return f.x + game.store.offsetX * f.scale;
  }
  if ((game.state === "reel" || game.state === "intro" || game.state === "arriving" || game.state === "result" || game.state === "bucket" || game.state === "leaving" || game.state === "bait") && game.rigPose) {
    return f.x + game.rigPose.offsetX * f.scale;
  }
  if ((game.state === "intro" || game.state === "arriving") && !game.rigPose) return null;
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
  // мимика поверх головы покадрового спрайта
  const expr = getFaceExpression();
  const blink = game.face && game.face.blinkLeft > 0;
  if (expr !== "neutral" || blink) {
    ctx.save();
    ctx.translate(dx + (game.standX || 0), dy);
    ctx.scale(s, s);
    drawFacePixels(96, 56, expr, blink && (expr === "neutral" || expr === "focus" || expr === "sad"));
    ctx.restore();
  }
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
  const bo = bobberWaterOffsets(b);
  let by = b.y + bo.dip;
  if (game.state === "waiting") by += Math.sin(game.time * 3) * 2.5 * Math.min(1, bo.wt);
  else if (game.state === "biting") by += Math.sin(game.time * 28) * 3 + 2;

  // леска: изгибается при броске (отстаёт от поплавка) и плавно провисает на воде
  const bend = game.lineBend;
  const cx = (tip.x + b.x) / 2 + bend.x;
  const cy = (tip.y + by) / 2 + bend.y;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(cx, cy, b.x, by);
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

// Смещения поплавка и крючка после падения в воду: тонут и всплывают
function bobberWaterOffsets(b) {
  const inWater = game.state === "waiting" || game.state === "biting" || game.state === "reel";
  const wt = inWater ? (b.waterT || 0) : 0;
  return {
    inWater,
    wt,
    dip: inWater ? 18 * Math.exp(-wt * 3.8) * Math.sin(wt * 10) : 0,
    hookDip: inWater ? 20 * Math.exp(-wt * 3.2) * Math.sin(wt * 8.5) : 0
  };
}

// Анимация потерянной рыбы: брызги, уходящая под воду рыбка и поплавок
function drawLostFx() {
  const fx = game.lostFx;
  if (!fx) return;
  const t = fx.t;

  // брызги от места поклёвки/схода
  for (const d of fx.drops) {
    const dy = fx.y + d.vy * t + 160 * t * t;
    if (dy > fx.y + 16) continue;
    const a = Math.max(0, 1 - t / 0.8);
    if (a <= 0.02) continue;
    ctx.fillStyle = `rgba(225,246,255,${(0.82 * a).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(fx.x + d.vx * t, dy, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const bb = C.fisherman.bobber;
  const bw = bb.width * (bb.scale || 3);
  const bh = bb.height * (bb.scale || 3);
  const hasBobber = bobberReady && bobberImg.naturalWidth > 0;

  if (fx.kind === "missed") {
    // поплавок резко уходит под воду
    const dive = Math.min(1, t / 0.6);
    if (dive < 1 && hasBobber) {
      const alpha = 1 - dive * 0.95;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.translate(fx.x, fx.y + easeInQuad(dive) * 42);
      ctx.rotate(dive * 0.9);
      ctx.drawImage(bobberImg, Math.round(-bw / 2), Math.round(-bh / 2), bw, bh);
      ctx.restore();
    }
  } else {
    // сход: поплавок выпрыгивает из воды и вращается
    const pb = Math.min(1, t / 0.55);
    if (pb < 1 && hasBobber) {
      const alpha = Math.max(0, 1 - pb * pb * pb);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.translate(fx.x - 36 * pb, fx.y - Math.sin(pb * Math.PI) * 48 - 8);
      ctx.rotate(pb * Math.PI * 4);
      ctx.drawImage(bobberImg, Math.round(-bw / 2), Math.round(-bh / 2), bw, bh);
      ctx.restore();
    }
    // короткий всплеск в месте схода
    if (t < 0.5) {
      const q = t / 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(235,250,255,${(0.8 * (1 - q)).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, 8 + 34 * q, 3 + 10 * q, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // рыбка выпрыгивает и уходит под воду дугой вправо
  const p = Math.min(1, Math.max(0, (t - 0.08) / 1.0));
  if (p > 0 && p < 1) {
    const alpha = 1 - Math.max(0, p - 0.78) / 0.22;
    if (alpha > 0.02) {
      const fxp = fx.x + 14 + 100 * p;
      const fyp = fx.y - Math.sin(Math.PI * p) * 48 + p * 6;
      const rot = -0.55 + p * 1.75;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      drawFishIcon(fxp, fyp, 64, 37, fx.color, 1, rot, 0);
      ctx.restore();
    }
  }
}

function drawBobber() {
  const b = game.bobber;
  if (!b || !b.launched) return;

  const bo = bobberWaterOffsets(b);
  let y = b.y + bo.dip;
  if (game.state === "waiting") {
    y += Math.sin(game.time * 3) * 2.5 * Math.min(1, bo.wt);
  } else if (game.state === "biting") {
    y += Math.sin(game.time * 28) * 3 + 2;
  }
  const angle = (!bo.inWater && game.state === "casting") ? (b.angle || 0) : 0;

  ctx.save();
  ctx.translate(b.x, y);
  ctx.rotate(angle);

  // поплавок (дорисованный спрайт assets/bobber.png)
  let bobberBottom = 10;
  if (bobberReady && bobberImg.naturalWidth > 0) {
    const bb = C.fisherman.bobber;
    const sc = bb.scale || 3;
    const bw = bb.width * sc;
    const bh = bb.height * sc;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bobberImg, Math.round(-bw / 2), Math.round(-bh / 2), bw, bh);
    bobberBottom = bh / 2;
  } else {
    // запасной вариант, если картинки поплавка нет
    ctx.fillStyle = "#e33b2e";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 4, 6, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(0, -20);
    ctx.stroke();
    bobberBottom = 10;
  }

  // крючок на леске под поплавком; при погружении опускается и всплывает
  if (hookReady && hookImg.naturalWidth > 0) {
    const hk = C.fisherman.hook;
    const sc = hk.scale || 3;
    const hw = hk.width * sc;
    const hh = hk.height * sc;
    if (Math.abs(bo.hookDip) > 0.4) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, bobberBottom - 2);
      ctx.lineTo(0, bobberBottom - 2 + bo.hookDip);
      ctx.stroke();
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = bo.inWater ? 0.55 : 1;
    ctx.drawImage(hookImg, Math.round(-hw / 2), Math.round(bobberBottom - 2 + bo.hookDip), hw, hh);
    ctx.restore();
  }
  ctx.restore();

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

// Базовое преобразование рига на экран; лицом влево риг отражается вокруг центра персонажа
function applyRigScreenBase(g) {
  const f = C.fisherman, s = f.scale;
  const dx = f.x - f.fullSheet.anchorX * s;
  const dy = f.bottomY - f.fullSheet.anchorY * s;
  const pose = game.rigPose;
  const fxs = poseFaceScaleX(pose);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (fxs !== 1) {
    const centerX = f.x + (pose ? pose.offsetX : 0) * s;
    g.translate(centerX, 0);
    g.scale(fxs, 1);
    g.translate(-centerX, 0);
  }
  g.translate(dx + 96 * s, dy + 56 * s);
  g.scale(s, s);
}

function drawRigPart(matrix, key) {
  const img = rigImgs[key], part = C.fisherman.rigParts[key];
  if (!img || !img.naturalWidth || !part) return;
  ctx.save();
  applyRigScreenBase(ctx);
  ctx.transform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, part.x, part.y, part.w, part.h);
  ctx.restore();
}

function drawRigJoint(matrix, x, y, radius) {
  ctx.save();
  applyRigScreenBase(ctx);
  ctx.transform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4], matrix[5]);
  ctx.fillStyle = "#1d2327";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRigFisherman() {
  if (!game.rigPose || !game.rigMatrices) return false;
  const M = game.rigMatrices;
  // Порядок слоёв: ноги, дальняя рука (за корпусом), корпус, голова, удочка, ближняя рука.
  // Дальняя рука раскрашена темнее и обведена — руки не сливаются друг с другом.
  drawRigPart(M.bootL, "boot"); drawRigPart(M.shinL, "shin"); drawRigPart(M.thighL, "thigh");
  drawRigPart(M.bootR, "boot"); drawRigPart(M.shinR, "shin"); drawRigPart(M.thighR, "thigh");
  drawRigPart(M.lUpper, "lUpper"); drawRigPart(M.lLower, "lLower");
  const hideRod = (game.stow && game.stow.rodDown) ||
    (game.bait && game.bait.rodDown) ||
    (game.scene === "shop" && game.shop && game.shop.gearPlaced);
  const backK = Math.max(0, Math.min(1, game.rigPose.rodOnBack || 0));
  const rodBehind = !hideRod && backK > 0.5;
  const drawRod = () => {
    const bend = getRodBend();
    if (bend > 0.05) drawRigRodBent(M.rod, bend);
    else drawRigPart(M.rod, "rod");
  };
  if (rodBehind) drawRod();
  drawRigPart(M.backLow, "backLow");
  drawRigPart(M.backMid, "backMid");
  drawRigPart(M.backTop, "backTop");
  drawRigPart(M.head, "head");
  // мимика поверх головы рига (в тех же координатах, что и часть head)
  const expr = getFaceExpression();
  const blink = game.face && game.face.blinkLeft > 0;
  if (expr !== "neutral" || blink) {
    ctx.save();
    applyRigScreenBase(ctx);
    ctx.transform(M.head[0], M.head[1], M.head[2], M.head[3], M.head[4], M.head[5]);
    drawFacePixels(0, 0, expr, blink && (expr === "neutral" || expr === "focus" || expr === "sad"));
    ctx.restore();
  }
  if (!hideRod && !rodBehind) drawRod();
  drawRigPart(M.rUpper, "rUpper"); drawRigPart(M.rLower, "rLower");
  return true;
}

// Удочка, лежащая на настиле, пока рыбак убирает рыбу в ведро:
// лежит сбоку слева от рыбака (не пересекает тело), рукоять справа у руки,
// удилище уходит влево по настилу
const LYING_ROD = { x: 300, y: 607, rot: -2.349 };
const DECK_ROD_DEG = LYING_ROD.rot * 180 / Math.PI;
// Угол удочки в руке для отражённого влево рига, при котором она совпадает с лежащей
const DECK_ROD_DEG_MIRROR = DECK_ROD_DEG < 0 ? DECK_ROD_DEG + 180 : DECK_ROD_DEG - 180;

// Глубокая поза лицом влево: кисть доходит точно до рукояти (300, 607),
// а удочка в руке в этот момент совпадает с лежащей сбоку на настиле
const STOW_DEEP_LEFT_POSE = {
  offsetX: 0, facingLeft: true, hipDrop: 30, lean0: 80, bend1: 15, bend2: 5, headTilt: 2.5,
  armR: -68, elbowR: 20, armL: -75, elbowL: 0, rod: DECK_ROD_DEG_MIRROR
};
const STOW_STAND_POSE = {
  offsetX: 0, facingLeft: false, hipDrop: 0, lean0: 0, bend1: 0, bend2: 0, headTilt: 0,
  armR: 0, elbowR: 0, armL: 0, elbowL: 0, rod: 3
};
const STOW_STAND_LEFT_POSE = {
  offsetX: 0, facingLeft: true, hipDrop: 0, lean0: 0, bend1: 0, bend2: 0, headTilt: 0,
  armR: 0, elbowR: 0, armL: 0, elbowL: 0, rod: 3
};
// Позы, когда рыба после снятия с крючка остаётся в левой руке
const STOW_STAND_CARRY_LEFT_POSE = {
  ...STOW_STAND_LEFT_POSE, armL: -20, elbowL: -25
};
const STOW_DEEP_CARRY_POSE = {
  ...STOW_DEEP_LEFT_POSE, armL: -25, elbowL: -25
};

// Поза у ведра: одно колено на настиле, вторая нога стоит на ступне
const BUCKET_KNEEL_POSE = {
  offsetX: 0, facingLeft: true, hipDrop: 42, lean0: 15, bend1: 7, bend2: 4, headTilt: 8,
  armR: -26, elbowR: -24, armL: -16, elbowL: -18, rod: 0,
  kneel: 1, footOffsetL: 28
};

function mixBucketPose(a, b, k) {
  const pose = mixStowPose(a, b, k);
  pose.offsetX = (a.offsetX || 0) + ((b.offsetX || 0) - (a.offsetX || 0)) * k;
  pose.kneel = (a.kneel || 0) + ((b.kneel || 0) - (a.kneel || 0)) * k;
  pose.footOffsetL = (a.footOffsetL || 0) + ((b.footOffsetL || 0) - (a.footOffsetL || 0)) * k;
  return pose;
}

function mixStowPose(a, b, k) {
  const keys = ["hipDrop", "lean0", "bend1", "bend2", "headTilt", "armR", "elbowR", "armL", "elbowL", "rod"];
  const afx = poseFaceScaleX(a), bfx = poseFaceScaleX(b);
  const pose = {
    offsetX: 0, facingLeft: !!b.facingLeft,
    faceScaleX: afx + (bfx - afx) * k,
    phase: 0, stepAmp: 0.08
  };
  for (const key of keys) pose[key] = a[key] + (b[key] - a[key]) * k;
  return pose;
}

function drawLyingRod() {
  const rodDown = (game.stow && game.stow.rodDown) || (game.bait && game.bait.rodDown);
  if (!rodDown) return;
  const img = rigImgs.rod, part = C.fisherman.rigParts.rod;
  if (!img || !img.naturalWidth || !part) return;
  const f = C.fisherman, s = f.scale;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(LYING_ROD.x, LYING_ROD.y);
  ctx.rotate(LYING_ROD.rot);
  ctx.scale(s, s);
  ctx.translate(-RIG.grip.x, -RIG.grip.y);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, part.x, part.y, part.w, part.h);
  ctx.restore();
}

// Иконка рыбки: assets/fish.png, а если файла ещё нет — нарисованная заглушка
// ---------- ДЕТАЛИЗИРОВАННАЯ ПИКСЕЛЬНАЯ РЫБА ----------
const fishSpriteCache = {};

function fishShade(hex, amt) {
  let h = (hex || "#7fa33a").replace("#", "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  let r = parseInt(h.slice(0, 2), 16);
  let g = parseInt(h.slice(2, 4), 16);
  let b = parseInt(h.slice(4, 6), 16);
  if (amt >= 0) {
    r += (252 - r) * amt;
    g += (246 - g) * amt;
    b += (214 - b) * amt;
  } else {
    const k = 1 + amt;
    r *= k;
    g *= k;
    b *= k;
  }
  return `rgb(${Math.max(0, Math.min(255, Math.round(r)))},${Math.max(0, Math.min(255, Math.round(g)))},${Math.max(0, Math.min(255, Math.round(b)))})`;
}

// Пиксельная линия (без сглаживания): 1px квадратики по алгоритму Брезенхэма
function fishPixelLine(g, x0, y0, x1, y1, color) {
  g.fillStyle = color;
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 2000; guard++) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
}

// Пиксельная заливка полигона (построчно, целые квадратики)
function fishPixelPoly(g, pts, color) {
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  g.fillStyle = color;
  const y0 = Math.floor(minY), y1 = Math.ceil(maxY);
  for (let y = y0; y <= y1; y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) {
        xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.floor(xs[i]);
      const xb = Math.ceil(xs[i + 1]);
      if (xb > xa) g.fillRect(xa, y, xb - xa, 1);
    }
  }
}

function fishPixelDisc(g, cx, cy, r, color) {
  g.fillStyle = color;
  cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const span = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
    g.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
  }
}

// Маленькая дуга-чешуйка: тёмный контур + светлый блик
function fishScaleMark(g, x, y, sw, sh, dark, hi) {
  const half = Math.max(1, Math.round(sw * 0.42));
  const hh = Math.max(2, Math.round(sh * 0.7));
  const midY = y + Math.max(1, Math.round(hh * 0.45));
  fishPixelLine(g, x - half, y, x - half + 1, midY, dark);
  fishPixelLine(g, x - half + 1, midY, x, y + hh, dark);
  fishPixelLine(g, x, y + hh, x + half - 1, midY, dark);
  fishPixelLine(g, x + half - 1, midY, x + half, y, dark);
  g.fillStyle = hi;
  g.fillRect(x - half + 1, y + 1, 1, Math.max(1, Math.round(sh * 0.25)));
}

// Полная попиксельная рыбка: отдельные голова (жабра, глаз, рот),
// туловище в несколько тонов со множеством чешуек, хвост и плавники с лучами
function makeFishSprite(color, w, h) {
  w = Math.max(28, Math.round(w));
  h = Math.max(18, Math.round(h));
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d");
  const body = color || "#7fa33a";
  const backDark = fishShade(body, -0.42);
  const backMid = fishShade(body, -0.18);
  const bodyMain = body;
  const belly = fishShade(body, 0.32);
  const bellyLight = fishShade(body, 0.55);
  const outline = fishShade(body, -0.72);
  const finDark = fishShade(body, -0.3);
  const finMid = fishShade(body, -0.05);
  const finLight = fishShade(body, 0.35);
  const scaleDark = fishShade(body, -0.32);
  const scaleHi = fishShade(body, 0.36);

  const noseX = w * 0.97;
  const tailX = w * 0.31;
  const bodyLen = noseX - tailX;
  const cy = h * 0.54;
  const b = h * 0.25;
  const profAt = (x) => {
    const u = (noseX - x) / bodyLen;
    if (u <= 0.015 || u >= 1) return 0;
    return Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.72) * b;
  };
  const topAt = (x) => cy - profAt(x) * 1.02;
  const botAt = (x) => cy + profAt(x) * 0.9;

  // 1) ХВОСТОВОЙ ПЛАВНИК — вилкообразный, из двух лопастей с лучами
  const tailPts = [
    [tailX + 1, cy - b * 0.52],
    [w * 0.035, cy - b * 1.08],
    [w * 0.115, cy - b * 0.34],
    [w * 0.17, cy],
    [w * 0.115, cy + b * 0.38],
    [w * 0.035, cy + b * 1.1],
    [tailX + 1, cy + b * 0.5]
  ];
  fishPixelPoly(g, tailPts, finDark);
  const tailInner = tailPts.map(([px, py]) => [tailX + (px - tailX) * 0.84 + 2, cy + (py - cy) * 0.82]);
  fishPixelPoly(g, tailInner, finMid);
  const rayX = [w * 0.05, w * 0.07, w * 0.1, w * 0.1, w * 0.07, w * 0.05];
  const rayY = [-b * 0.98, -b * 0.6, -b * 0.24, b * 0.28, b * 0.62, b * 1.0];
  const rayBaseY = [-b * 0.34, -b * 0.24, -b * 0.1, b * 0.12, b * 0.26, b * 0.34];
  for (let i = 0; i < rayX.length; i++) {
    fishPixelLine(g, tailX, cy + rayBaseY[i], rayX[i], cy + rayY[i], i % 2 ? finLight : finDark);
  }
  fishPixelLine(g, tailX + 1, cy - b * 0.52, w * 0.035, cy - b * 1.08, outline);
  fishPixelLine(g, w * 0.035, cy - b * 1.08, w * 0.115, cy - b * 0.34, outline);
  fishPixelLine(g, w * 0.115, cy - b * 0.34, w * 0.17, cy, outline);
  fishPixelLine(g, w * 0.17, cy, w * 0.115, cy + b * 0.38, outline);
  fishPixelLine(g, w * 0.115, cy + b * 0.38, w * 0.035, cy + b * 1.1, outline);
  fishPixelLine(g, w * 0.035, cy + b * 1.1, tailX + 1, cy + b * 0.5, outline);

  // 2) СПИННОЙ ПЛАВНИК — колючий, сверху
  const dfX0 = tailX + bodyLen * 0.38;
  const dfX1 = tailX + bodyLen * 0.74;
  const dfW = dfX1 - dfX0;
  const dB = (x) => Math.round(topAt(x)) + 1;
  const dorsalPts = [
    [dfX0, dB(dfX0)],
    [dfX0 + dfW * 0.1, dB(dfX0) - b * 0.7],
    [dfX0 + dfW * 0.26, dB(dfX0 + dfW * 0.26) - b * 0.32],
    [dfX0 + dfW * 0.44, dB(dfX0 + dfW * 0.44) - b * 0.76],
    [dfX0 + dfW * 0.64, dB(dfX0 + dfW * 0.64) - b * 0.38],
    [dfX0 + dfW * 0.82, dB(dfX0 + dfW * 0.82) - b * 0.46],
    [dfX1, dB(dfX1) - b * 0.12],
    [dfX1, dB(dfX1) + 2]
  ];
  fishPixelPoly(g, dorsalPts, finDark);
  fishPixelPoly(g, dorsalPts.map(([px, py]) => [px, cy - (cy - py) * 0.78]), finMid);
  for (let i = 1; i < dorsalPts.length - 1; i++) {
    const [px, py] = dorsalPts[i];
    fishPixelLine(g, px, py, px - 1, dB(px) + 1, i % 2 ? finLight : finDark);
  }
  for (let i = 0; i < dorsalPts.length - 2; i++) {
    fishPixelLine(g, dorsalPts[i][0], dorsalPts[i][1], dorsalPts[i + 1][0], dorsalPts[i + 1][1], outline);
  }

  // 3) АНАЛЬНЫЙ ПЛАВНИК — снизу ближе к хвосту
  const afX0 = tailX + bodyLen * 0.22;
  const afX1 = tailX + bodyLen * 0.46;
  const afW = afX1 - afX0;
  const aB = (x) => Math.round(botAt(x)) - 1;
  const analPts = [
    [afX0, aB(afX0)],
    [afX1, aB(afX1)],
    [afX1 - afW * 0.18, aB(afX1) + b * 0.56],
    [afX1 - afW * 0.46, aB(afX1 - afW * 0.46) + b * 0.36],
    [afX0 + afW * 0.14, aB(afX0) + b * 0.28]
  ];
  fishPixelPoly(g, analPts, finDark);
  fishPixelPoly(g, analPts.map(([px, py]) => [px, cy + (py - cy) * 0.76]), finMid);
  for (let i = 0; i < analPts.length; i++) {
    const [x1, y1] = analPts[i];
    const [x2, y2] = analPts[(i + 1) % analPts.length];
    fishPixelLine(g, x1, y1, x2, y2, outline);
  }
  for (let i = 1; i <= 3; i++) {
    const xx = afX0 + afW * i / 4;
    fishPixelLine(g, xx, aB(xx) - 1, xx - afW * 0.06, aB(xx) + b * 0.3, i % 2 ? finLight : finDark);
  }

  // 4) БРЮШНЫЕ ПЛАВНИКИ — пара снизу посередине
  const pfX = tailX + bodyLen * 0.52;
  const pfY = Math.round(botAt(pfX)) - 1;
  const pfPts = [
    [pfX - bodyLen * 0.04, pfY],
    [pfX + bodyLen * 0.06, pfY],
    [pfX - bodyLen * 0.01, pfY + b * 0.5],
    [pfX - bodyLen * 0.07, pfY + b * 0.3]
  ];
  fishPixelPoly(g, pfPts, finMid);
  for (let i = 0; i < pfPts.length; i++) {
    const [x1, y1] = pfPts[i];
    const [x2, y2] = pfPts[(i + 1) % pfPts.length];
    fishPixelLine(g, x1, y1, x2, y2, outline);
  }
  fishPixelLine(g, pfX, pfY, pfX - bodyLen * 0.03, pfY + b * 0.36, finLight);

  // 5) ТУЛОВИЩЕ — попиксельные срезы: тёмная спина, светлое брюхо, контур
  const xStart = Math.floor(tailX);
  const xEnd = Math.ceil(noseX);
  for (let x = xStart; x <= xEnd; x++) {
    const prof = profAt(x);
    if (prof < 0.6) continue;
    const topY = Math.round(topAt(x));
    const botY = Math.round(botAt(x));
    const depth = botY - topY;
    if (depth < 2) continue;
    const backH = Math.max(2, Math.round(depth * 0.27));
    const bellyH = Math.max(2, Math.round(depth * 0.3));
    const midBand = Math.max(1, Math.round(depth * 0.12));
    g.fillStyle = backDark;
    g.fillRect(x, topY, 1, backH);
    g.fillStyle = backMid;
    g.fillRect(x, topY + backH, 1, midBand);
    g.fillStyle = bodyMain;
    g.fillRect(x, topY + backH + midBand, 1, Math.max(0, botY - bellyH - (topY + backH + midBand)));
    g.fillStyle = belly;
    g.fillRect(x, botY - bellyH, 1, bellyH);
    const bl = Math.max(1, Math.round(bellyH * 0.45));
    g.fillStyle = bellyLight;
    g.fillRect(x, botY - bl, 1, bl);
    g.fillStyle = outline;
    g.fillRect(x, topY, 1, 1);
    g.fillRect(x, botY, 1, 1);
  }

  // 6) ЖАБЕРНАЯ КРЫШКА — граница головы и туловища
  const gillX = noseX - bodyLen * 0.26;
  const gTop = Math.round(cy - profAt(gillX) * 0.86);
  const gBot = Math.round(cy + profAt(gillX) * 0.78);
  for (let y = gTop; y <= gBot; y++) {
    const t = (y - cy) / Math.max(1, b * 0.9);
    const bend = Math.round((1 - Math.min(1, t * t)) * bodyLen * 0.045);
    const xx = Math.round(gillX) + bend;
    g.fillStyle = outline;
    g.fillRect(xx, y, 1, 1);
    if (y % 2 === 0) {
      g.fillStyle = backDark;
      g.fillRect(xx + 1, y, 1, 1);
    }
    if (y > cy - profAt(gillX) * 0.4 && y < cy + profAt(gillX) * 0.2) {
      g.fillStyle = scaleHi;
      g.fillRect(xx - 1, y, 1, 1);
    }
  }
  g.fillStyle = bellyLight;
  g.fillRect(Math.round(gillX + bodyLen * 0.1), Math.round(cy - b * 0.36), 2, 1);

  // 7) ЧЕШУЯ — ряды перекрывающихся дуг по всему туловищу (кроме головы)
  const sw = Math.max(4, Math.round(w * 0.052));
  const sh = Math.max(3, Math.round(h * 0.072));
  let row = 0;
  for (let y = Math.round(cy - b * 0.8); y <= Math.round(cy + b * 0.68); y += sh) {
    for (let x = Math.round(tailX) + 2 + (row % 2 ? Math.round(sw / 2) : 0); x < gillX - 3; x += sw) {
      const top = cy - profAt(x) * 1.02 + 2;
      const bot = cy + profAt(x) * 0.9 - 2;
      if (y < top + 1 || y + sh * 0.7 > bot) continue;
      fishScaleMark(g, x, y, sw, sh, scaleDark, scaleHi);
    }
    row++;
  }

  // 8) ГЛАЗ (с обводкой, белком, зрачком и бликом) и РОТ
  const eyeX = Math.round(noseX - bodyLen * 0.115);
  const eyeY = Math.round(cy - b * 0.3);
  const eyeR = Math.max(2, Math.round(h * 0.07));
  fishPixelDisc(g, eyeX, eyeY, eyeR + 1, outline);
  fishPixelDisc(g, eyeX, eyeY, eyeR, "#f4f0de");
  fishPixelDisc(
    g, eyeX + Math.max(1, Math.round(eyeR * 0.25)), eyeY,
    Math.max(1, Math.round(eyeR * 0.55)), "#111820"
  );
  g.fillStyle = "#ffffff";
  g.fillRect(
    eyeX + Math.max(1, Math.round(eyeR * 0.45)),
    eyeY - Math.max(1, Math.round(eyeR * 0.4)), 1, 1
  );
  const mouthX = Math.round(noseX - bodyLen * 0.055);
  const mouthY = Math.round(cy + b * 0.12);
  g.fillStyle = outline;
  g.fillRect(mouthX, mouthY, Math.max(2, Math.round(bodyLen * 0.05)), 1);
  g.fillRect(
    mouthX + Math.max(1, Math.round(bodyLen * 0.03)), mouthY + 1,
    Math.max(1, Math.round(bodyLen * 0.02)), 1
  );

  // 9) ГРУДНОЙ ПЛАВНИК на боку (поверх туловища)
  const pectX = Math.round(noseX - bodyLen * 0.34);
  const pectY = Math.round(cy + b * 0.1);
  const pW = bodyLen * 0.18;
  const pH = b * 0.46;
  const pectPts = [
    [pectX, pectY - pH * 0.45],
    [pectX - pW * 0.55, pectY - pH * 0.2],
    [pectX - pW, pectY + pH * 0.75],
    [pectX - pW * 0.45, pectY + pH * 0.95],
    [pectX + 2, pectY + pH * 0.35]
  ];
  fishPixelPoly(g, pectPts, finMid);
  fishPixelPoly(g, pectPts.map(([px, py]) => [pectX + (px - pectX) * 0.72, pectY + (py - pectY) * 0.7]), finLight);
  for (let i = 0; i < pectPts.length; i++) {
    const [x1, y1] = pectPts[i];
    const [x2, y2] = pectPts[(i + 1) % pectPts.length];
    fishPixelLine(g, x1, y1, x2, y2, outline);
  }
  fishPixelLine(g, pectX, pectY, pectX - pW * 0.85, pectY + pH * 0.6, finDark);
  fishPixelLine(g, pectX, pectY, pectX - pW * 0.5, pectY + pH * 0.78, finDark);

  // 10) БЛИК ПО ХРЕБТУ (солнечный свет сверху)
  for (let x = Math.round(tailX + bodyLen * 0.12); x <= Math.round(noseX - bodyLen * 0.1); x += 3) {
    const prof = profAt(x);
    if (prof < 2.2) continue;
    const topY = Math.round(topAt(x));
    g.fillStyle = scaleHi;
    g.fillRect(x, topY + 1, 2, 1);
  }

  return cv;
}

function getFishSprite(color, w, h) {
  const key = `${color || "#7fa33a"}_${Math.round(w)}x${Math.round(h)}`;
  if (!fishSpriteCache[key]) {
    fishSpriteCache[key] = makeFishSprite(color || "#7fa33a", w, h);
  }
  return fishSpriteCache[key];
}

function drawFishIcon(cx, cy, w, h, color, flip, rot, bob, scaleXOverride) {
  ctx.save();
  ctx.translate(cx, cy + (bob || 0));
  ctx.rotate(rot || 0);
  ctx.scale(scaleXOverride != null ? scaleXOverride : (flip < 0 ? -1 : 1), 1);
  ctx.imageSmoothingEnabled = false;
  if (fishSpriteReady) {
    ctx.drawImage(fishImg, -w / 2, -h / 2, w, h);
  } else {
    const iw = Math.round(w), ih = Math.round(h);
    const spr = getFishSprite(color || "#7fa33a", iw, ih);
    ctx.drawImage(spr, -iw / 2, -ih / 2);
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

  // рыбка; при развороте — плавный переворот через ребро, лёгкий наклон и подскок
  const fx = field.laneX + FISHZONE.fishW / 2 + r.fishX * field.fishRange;
  let fishW = FISHZONE.fishW, fishH = FISHZONE.fishH;
  let fishRot = 0, fishBob = Math.sin(game.time * 4) * 2;
  let fishScaleX = r.fishFace < 0 ? -1 : 1;
  if (r.fishTurn >= 0) {
    const p = Math.max(0, Math.min(1, r.fishTurn));
    const wave = Math.sin(Math.PI * p);
    const from = r.fishTurnFrom || r.fishFace;
    fishScaleX = from * Math.cos(Math.PI * p); // +1 → 0 → -1 (или наоборот)
    fishRot = from * 0.28 * wave;
    fishBob = -wave * 5;
    fishH = FISHZONE.fishH * (1 + 0.22 * wave);
  }
  drawFishIcon(
    fx, field.laneCY, fishW, fishH,
    r.fish ? r.fish.color : "#7fa33a",
    r.fishFace, fishRot, fishBob, fishScaleX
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
  if (game.stow && game.stow.taken) return; // рыбку уже сняли с крючка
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
  ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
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
  const w = 98, h = 54;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(-Math.PI / 2 - rad);
  if (fishSpriteReady) {
    ctx.imageSmoothingEnabled = false;
    const mouthX = w * 0.44;
    ctx.drawImage(fishImg, -mouthX, -h / 2, w, h);
  } else {
    // наш спрайт: рот (нос) на x = 0.47w — сдвигаем, чтобы он был в (0,0)
    ctx.translate(-w * 0.47, 0);
    drawFishIcon(0, 0, w, h, hf.color, 1, 0, 0);
  }
  ctx.restore();
}

// Рыбка в руках / при броске в ведро + всплеск в ведре
// Ведро в левой руке при уходе в город
function drawCarriedBucket() {
  let h = null, swing = 0;
  if (game.leave && game.leave.bucketTaken && game.leave.handPoint) {
    h = game.leave.handPoint;
    swing = game.leave.bucketSwing || 0;
  } else if (game.scene === "village" && game.village && game.village.phase !== "after" && game.village.handPoint) {
    h = game.village.handPoint;
    swing = game.village.bucketSwing || 0;
  } else if (game.scene === "shop" && game.shop && game.shop.bucketHand) {
    h = game.shop.bucketHand;
    swing = game.shop.bucketSwing || 0;
  } else if (game.scene === "fishing" && game.arrive && game.arrive.handPoint) {
    h = game.arrive.handPoint;
    swing = game.arrive.bucketSwing || 0;
  } else if (game.scene === "store" && game.store && game.store.handPoint) {
    h = game.store.handPoint;
    swing = game.store.bucketSwing || 0;
  }
  if (!h) return;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(swing);
  ctx.translate(-h.x, -h.y);
  drawBucketAt(h.x, h.y + 52, false);
  ctx.restore();
}

// Пакет с покупками в правой руке (при выходе из магазинов и в деревне)
function drawShoppingBagAt(hand, count, swing) {
  if (!hand) return;
  const x = hand.x, y = hand.y;
  ctx.save();
  ctx.translate(x, y);
  if (swing) ctx.rotate(swing);
  // ручки пакета к кисти
  ctx.strokeStyle = "#6b4525";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-11, 16);
  ctx.quadraticCurveTo(-12, 0, 0, 0);
  ctx.quadraticCurveTo(12, 0, 11, 16);
  ctx.stroke();
  // продукты, выглядывающие из пакета
  ctx.fillStyle = "#c98f4f";
  ctx.strokeStyle = "#6b4320";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(-9, 10, 5, 12, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#f2efe6";
  ctx.strokeStyle = "#5a6b78";
  ctx.beginPath();
  ctx.rect(2, 2, 9, 15);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#7fa9cf";
  ctx.fillRect(2, 7, 9, 4);
  ctx.fillStyle = "#4f7ea8";
  ctx.fillRect(4, 0, 5, 3);
  ctx.fillStyle = "#e2c03a";
  ctx.strokeStyle = "#7a5a1e";
  ctx.beginPath();
  ctx.arc(12, 12, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // бумажный пакет
  const bagGrad = ctx.createLinearGradient(-20, 0, 20, 0);
  bagGrad.addColorStop(0, "#b98d58");
  bagGrad.addColorStop(0.45, "#dfba85");
  bagGrad.addColorStop(1, "#c79a63");
  ctx.fillStyle = bagGrad;
  ctx.strokeStyle = "#5a3c20";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, 15);
  ctx.lineTo(20, 15);
  ctx.lineTo(17, 52);
  ctx.lineTo(-17, 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // складки и верхний край
  ctx.strokeStyle = "rgba(80, 52, 24, 0.45)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-18, 21);
  ctx.lineTo(18, 21);
  ctx.moveTo(-13, 24);
  ctx.lineTo(-11, 49);
  ctx.moveTo(10, 24);
  ctx.lineTo(9, 49);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 244, 214, 0.28)";
  ctx.fillRect(-14, 17, 5, 31);
  if (count > 1) {
    ctx.fillStyle = "#b2432e";
    ctx.strokeStyle = "#fff0cf";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(16, 44, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 11px Segoe UI, Arial";
    ctx.fillText(String(count), 16, 44);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
}

function drawCarriedShoppingBag() {
  let hand = null, count = 0, swing = 0;
  if (game.scene === "shop" && game.shop && game.shop.exitBag && game.shop.bagHand) {
    hand = game.shop.bagHand;
    count = game.shop.bagCount || 1;
    if (game.shop.phase === "leave") swing = Math.sin(game.shop.phaseW) * 0.05;
  } else if (game.scene === "store" && game.store && game.store.bagTaken && game.store.bagHand) {
    hand = game.store.bagHand;
    count = Math.max(1, Object.values(game.pantry).reduce((s, n) => s + n, 0));
    if (game.store.phase === "leave") swing = Math.sin(game.store.phaseW) * 0.05;
  } else if (game.scene === "village" && game.village && game.village.hasBag && game.village.bagPoint) {
    hand = game.village.bagPoint;
    count = Math.max(1, Object.values(game.pantry).reduce((s, n) => s + n, 0));
    swing = (game.village.bucketSwing || 0);
  }
  if (hand) drawShoppingBagAt(hand, count, swing);
}

function drawStowOverlay() {
  const st = game.stow;
  const hf = game.hangingFish;
  if (st && st.taken && hf) {
    const alpha = st.fishAlpha == null ? 1 : st.fishAlpha;
    if (alpha > 0.02) {
      const scale = st.fishScale == null ? 1 : st.fishScale;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      drawFishIcon(st.fishX, st.fishY, 80 * scale, 44 * scale, hf.color, 1, st.fishRot || 0, 0);
      ctx.restore();
    }
  }
  if (game.bucketSplash > 0) {
    const bp = bucketMouthPoint();
    const p = 1 - Math.max(0, Math.min(1, game.bucketSplash / 0.5));
    ctx.save();
    ctx.strokeStyle = `rgba(230, 248, 255, ${(0.8 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(bp.x, bp.y, 5 + 15 * p, 2 + 5 * p, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(bp.x, bp.y - 1, 2 + 8 * p, 1 + 2.8 * p, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(225, 246, 255, ${(0.75 * (1 - p)).toFixed(3)})`;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.9 + i * Math.PI * 0.2;
      const d = 4 + 20 * p;
      ctx.beginPath();
      ctx.arc(bp.x + Math.cos(a) * d, bp.y - 2 + Math.sin(a) * d, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// Шкафчик с уловом у ведра: выезжает слева направо, 5 ячеек с рыбами
function drawCabinet() {
  const open = Math.max(0, Math.min(1, game.cabinetOpen || 0));
  if (open <= 0.01) return;
  const x = 24, y = 108, w = 356, h = 124;
  const maxFish = 5;
  const rev = easeInOutQuad(open);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 8, y - 8, (w + 16) * rev, h + 24);
  ctx.clip();

  // тень
  ctx.fillStyle = "rgba(5, 14, 20, 0.35)";
  roundRect(x + 5, y + 7, w, h, 10);
  ctx.fill();
  // корпус шкафчика
  ctx.fillStyle = "#2f1d10";
  roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(x + 3, y + 3, w - 6, h - 6, 8);
  ctx.fill();
  ctx.fillStyle = "#57361b";
  roundRect(x + 6, y + 6, w - 12, h - 12, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(233, 190, 120, 0.25)";
  ctx.fillRect(x + 10, y + 4, w - 20, 2);

  // табличка с названием и количеством
  ctx.fillStyle = "#3a2614";
  roundRect(x + 13, y + 10, w - 26, 22, 4);
  ctx.fill();
  ctx.strokeStyle = "#a06c3a";
  ctx.lineWidth = 1;
  roundRect(x + 13, y + 10, w - 26, 22, 4);
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.font = "bold 14px Segoe UI, Arial";
  ctx.fillStyle = "#f0dcb0";
  ctx.fillText("УЛОВ", x + 24, y + 26);
  ctx.textAlign = "right";
  ctx.fillStyle = game.bucketFish.length >= maxFish ? "#ffd06a" : "#c9e2d2";
  ctx.fillText(`${game.bucketFish.length}/${maxFish}`, x + w - 24, y + 26);

  // пять ячеек-полочек
  const pad = 13, gap = 5, slotW = 62, slotH = 78, slotY = y + 36;
  for (let i = 0; i < maxFish; i++) {
    const sx = x + pad + i * (slotW + gap);
    ctx.fillStyle = "#23160c";
    roundRect(sx, slotY, slotW, slotH, 4);
    ctx.fill();
    ctx.fillStyle = "#122329";
    roundRect(sx + 2, slotY + 2, slotW - 4, slotH - 4, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(6, 15, 20, 0.55)";
    ctx.fillRect(sx + 3, slotY + 5, slotW - 6, 3);

    const f = game.bucketFish[i];
    if (f) {
      drawFishIcon(sx + slotW / 2, slotY + 31, 52, 34, f.color, 1, 0, 0);
      ctx.textAlign = "center";
      ctx.font = "bold 10px Segoe UI, Arial";
      ctx.fillStyle = "#e4f1ee";
      ctx.fillText(f.name || "Рыба", sx + slotW / 2, slotY + 60);
      if (f.weight != null) {
        ctx.font = "9px Segoe UI, Arial";
        ctx.fillStyle = "#9fb8bd";
        ctx.fillText(`${f.weight.toFixed(2)} кг`, sx + slotW / 2, slotY + 72);
      }
    } else {
      ctx.strokeStyle = "rgba(130, 170, 175, 0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sx + slotW / 2, slotY + 32, 16, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHud() {
  // счётчик
  const hudH = game.money > 0 ? 102 : 74;
  ctx.fillStyle = "rgba(10, 20, 30, 0.55)";
  roundRect(24, 22, 250, hudH, 14);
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
  if (game.money > 0) {
    ctx.font = "bold 17px Segoe UI, Arial";
    ctx.fillStyle = "#ffd98a";
    ctx.fillText(`Кошелёк: ${game.money} ₽`, 44, 106);
  }

  // подсказка
  let hint = "";
  if (game.state === "idle") hint = "ПРОБЕЛ/КЛИК — заброс · ведро — улов · карман на груди — предметы";
  else if (game.state === "casting") hint = "Заброс…";
  else if (game.state === "waiting") hint = "Ждём поклёвку…";
  else if (game.state === "biting") hint = "КЛЮЁТ! ПРОБЕЛ или КЛИК — подсекай!";
  else if (game.state === "result") hint = "";
  else if (game.state === "arriving") {
    const ar = game.arrive;
    if (ar) {
      if (ar.phase === "walkIn" || ar.phase === "walkToStand") hint = "Возвращается на озеро, на причал…";
      else if (ar.phase === "turnToBucket" || ar.phase === "putBucket") hint = "Ставит ведро на место…";
      else if (ar.phase === "takeRod") hint = "Снимает удочку со спины…";
    }
  }
  else if (game.state === "bait") {
    const b = game.bait;
    if (b) {
      if (b.phase === "layRod") hint = "Кладёт удочку…";
      else if (b.phase === "takeBait" || b.phase === "turnRight") hint = "Достаёт ведёрко с прикормкой…";
      else if (b.phase === "walkToWater") hint = "Несёт прикормку к воде…";
      else if (b.phase === "throwStand") hint = "Бросает прикормку в воду…";
      else if (b.phase === "kneelDown" || b.phase === "sprinkle" || b.phase === "standUp") hint = "Насыпает прикормку в воду…";
      else if (b.phase === "pickRod" || b.phase === "walkBack") hint = "Возвращается к удочке…";
    }
  }
  else if (game.state === "bucket") {
    const st = game.stow;
    if (st && st.phase === "seated") {
      if (bucketFull()) {
        hint = st.invOpen !== false
          ? "Ведро полно (5/5) · КЛИК — закрыть улов"
          : "Ведро полно · клик по ведру — открыть улов";
      } else {
        hint = "КЛИК — закрыть улов";
      }
    }
    else if (st && st.phase === "layRod") hint = "Кладёт удочку…";
    else if (st && (st.phase === "walk" || st.phase === "sit")) hint = "Подходит к ведру…";
    else if (st) hint = "Возвращается…";
  }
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
  if (game.pocketOpen) drawPocketPanel();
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
  if (game.scene === "shop") {
    drawShopScene();
    drawFishermanShadow();
  } else if (game.scene === "store") {
    drawStoreScene();
    drawFishermanShadow();
  } else if (game.scene === "village") {
    drawVillageScene();
    drawFishermanShadow();
  } else {
    drawBackground();
    drawBonuses();
    drawBaitFx();
    drawPier();
    drawBucketHover();
    drawFishermanShadow();
    drawLyingRod();
  }

  if (game.state === "village" || game.state === "shop" || game.state === "store") {
    if (rigReady() && game.rigPose && game.rigMatrices) drawRigFisherman();
  } else if ((game.state === "reel" || game.state === "intro" || game.state === "arriving" || game.state === "result" || game.state === "bucket" || game.state === "leaving" || game.state === "bait") && rigReady() && game.rigPose && game.rigMatrices) {
    drawRigFisherman();
    drawLineAndBobber();
  } else if (game.state === "intro" || game.state === "arriving") {
    // ждём загрузки частей рига — рыбака ещё нет на экране
  } else if (game.state === "away") {
    // рыбак ушёл в город вместе с удочкой и ведром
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

  if (game.scene === "fishing") drawPocketOnCharacter();
  drawHangingFish();
  drawStowOverlay();
  drawCarriedBucket();
  drawCarriedShoppingBag();
  if (game.scene === "fishing") drawBaitActionOverlay();
  if (game.scene === "shop") {
    drawShopCarriedItem();
    drawShopHud();
  } else if (game.scene === "store") {
    drawStoreHud();
  } else if (game.scene === "village") {
    drawVillageHud();
  } else {
    drawLostFx();
    drawBobber();
    drawFishMinigame();
    drawCabinet();
    drawHud();
    drawCityTab();
  }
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
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height)
  };
}

function updateHover(pt) {
  const overBucket = game.scene === "fishing" && !game.bucketTaken && pointInBucket(pt) && (game.state === "idle" || bucketSeated());
  const overCity = game.scene === "fishing" && game.state === "idle" && pointInCityTab(pt);
  const overPocket = pointInPocket(pt);
  const pocketSlot = pocketSlotAtPoint(pt);
  const overPocketSlot = pocketSlot >= 0;
  const overSign = game.scene === "village" && game.state === "village" && game.village &&
    game.village.phase === "idle" && pointInShopSign(pt);
  const overLakeSign = game.scene === "village" && game.state === "village" && game.village &&
    game.village.phase === "idle" && pointInLakeSign(pt);
  const overStore = pointInVillageStore(pt);
  const overShopExit = pointInShopExit(pt) || pointInStoreExit(pt);
  const overShopDoor = pointInShopDoor(pt) || pointInStoreDoor(pt);
  const spNow = game.shop;
  const sellerOpen = !!(spNow && spNow.sellerOpen);
  const shopIdx = sellerOpen ? -1 : shopItemAtPoint(pt);
  const overShopItem = shopIdx >= 0;
  const overShopkeeper = pointInShopkeeper(pt);
  const sellerIdx = sellerOpen ? sellerItemAtPoint(pt) : -1;
  const overSellerClose = sellerOpen && pointInSellerClose(pt);
  const stNow = game.store;
  const storePanelOpen = !!(stNow && stNow.sellerOpen);
  const storeIdx = storePanelOpen ? storeItemAtPoint(pt) : -1;
  const overStoreClose = storePanelOpen && pointInStoreClose(pt);
  const overStoreSeller = pointInStoreSeller(pt);
  const overStoreShelf = !storePanelOpen && pointInStoreShelf(pt);
  const st = game.stow;
  const invOpen = st && st.invOpen !== false;
  const clickClose = bucketSeated() && (bucketFull()
    ? (invOpen && !pointInCabinet(pt))
    : !pointInCabinet(pt));
  game.hoverBucket = overBucket;
  game.cityHover = overCity;
  game.hoverBait = false;
  game.hoverPocket = overPocket;
  game.pocketSlotHover = pocketSlot;
  game.signHover = overSign;
  game.lakeSignHover = overLakeSign;
  game.storeHover = overStore;
  game.hoverItem = overShopItem ? shopIdx : -1;
  game.shopkeeperHover = overShopkeeper;
  game.sellerHover = sellerIdx;
  game.storeSellerHover = overStoreSeller;
  game.storeShelfHover = overStoreShelf;
  game.storeItemHover = storeIdx;
  game.shopExitHover = overShopExit;
  game.shopDoorHover = overShopDoor;
  canvas.style.cursor = (overBucket || overCity || clickClose || overPocket || overPocketSlot || overSign || overLakeSign || overStore || overShopExit || overShopDoor || overShopItem || overShopkeeper || sellerIdx >= 0 || overSellerClose || overStoreSeller || overStoreShelf || storeIdx >= 0 || overStoreClose) ? "pointer" : "default";
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (game.store && game.store.sellerOpen) { game.store.sellerOpen = false; game.storeItemHover = -1; }
    else if (game.state === "store" && storeCanExit()) startStoreExit();
    else if (game.shop && game.shop.sellerOpen) { game.shop.sellerOpen = false; game.sellerHover = -1; }
    else if (game.pocketOpen) closePocket();
    else if (shopCanExit()) startShopExit();
    else closeBucketVisit();
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat) return;
    if (game.state === "bucket") {
      if (bucketSeated()) closeBucketVisit();
      return;
    }
    if (game.state === "reel") game.zoneHold = true;
    else handleAction();
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") game.zoneHold = false;
});
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  const pt = canvasPoint(e);
  if (game.state === "reel") {
    game.zoneHold = true;
    return;
  }
  if (game.state === "village") {
    if (game.village && game.village.phase === "idle") {
      if (pointInShopSign(pt)) startVillageLeave();
      else if (pointInLakeSign(pt)) startVillageToLake();
      else if (pointInVillageStore(pt)) startVillageToStore();
    }
    updateHover(pt);
    return;
  }
  if (game.state === "store") {
    const st = game.store;
    if (pointInStoreExit(pt) || pointInStoreDoor(pt)) {
      if (st) st.sellerOpen = false;
      startStoreExit();
    } else if (st) {
      if (st.sellerOpen) {
        const idx = storeItemAtPoint(pt);
        if (idx >= 0) storeBuyItem(idx);
        else if (pointInStoreClose(pt) || pointInStoreSeller(pt) || !pointInStorePanel(pt)) {
          st.sellerOpen = false;
          st.sellerHover = -1;
          game.storeItemHover = -1;
        }
      } else if (st.phase === "idle" && (pointInStoreSeller(pt) || pointInStoreShelf(pt))) {
        st.sellerOpen = true;
        st.sellerHover = -1;
      }
    }
    updateHover(pt);
    return;
  }
  if (game.state === "shop") {
    const sp = game.shop;
    if (pointInShopExit(pt) || pointInShopDoor(pt)) {
      if (sp) sp.sellerOpen = false;
      startShopExit();
    } else if (sp) {
      if (sp.sellerOpen) {
        const idx = sellerItemAtPoint(pt);
        if (idx >= 0) {
          if (!sp.items[idx].taken && sp.phase === "idle") startShopPick(idx);
        } else if (pointInSellerClose(pt) || pointInShopkeeper(pt) || !pointInSellerPanel(pt)) {
          sp.sellerOpen = false;
          sp.sellerHover = -1;
        }
      } else if (pointInShopkeeper(pt)) {
        if (game.bucketFish.length > 0) {
          if (sp.phase === "counter") {
            startShopSell(sp);
          } else if (sp.phase === "idle") {
            sp.pendingSell = true;
            sp.sellerOpen = false;
            sp.phase = "toCounter";
            sp.t = 0;
            sp.phaseW = 0;
          }
        } else if (sp.phase === "idle" || sp.phase === "counter" || sp.phase === "sold") {
          if (sp.phase !== "idle") { sp.phase = "idle"; sp.t = 0; sp.phaseW = 0; }
          sp.sellerOpen = true;
          sp.sellerHover = -1;
          sp.pendingSell = false;
        }
      } else if (sp.phase === "idle") {
        const idx = shopItemAtPoint(pt);
        if (idx >= 0) startShopPick(idx);
      }
    }
    updateHover(pt);
    return;
  }
  if (game.state === "idle" && game.scene === "fishing" && (game.cabinetOpen || 0) <= 0.05) {
    if (game.pocketOpen) {
      const slot = pocketSlotAtPoint(pt);
      if (slot >= 0) {
        usePocketSlot(slot);
        updateHover(pt);
        return;
      }
      if (pointInPocket(pt)) {
        closePocket();
        updateHover(pt);
        return;
      }
      if (!pointInPocketPanel(pt)) {
        closePocket();
        updateHover(pt);
        return;
      }
      updateHover(pt);
      return;
    }
    if (pointInPocket(pt)) {
      game.pocketOpen = true;
      game.pocketSlotHover = -1;
      updateHover(pt);
      return;
    }
  }
  if (game.state === "idle" && pointInCityTab(pt)) {
    startCityLeave();
    updateHover(pt);
    return;
  }
  if (game.state === "bucket") {
    if (bucketSeated()) {
      if (pointInBucket(pt)) {
        if (bucketFull()) {
          const st = game.stow;
          st.invOpen = !(st.invOpen !== false);
        } else {
          closeBucketVisit();
        }
      } else if (!pointInCabinet(pt)) {
        closeBucketVisit();
      }
    }
    updateHover(pt);
    return;
  }
  if (game.state === "idle" && pointInBucket(pt)) {
    startBucketVisit();
    updateHover(pt);
    return;
  }
  handleAction();
});
canvas.addEventListener("pointermove", (e) => updateHover(canvasPoint(e)));
canvas.addEventListener("pointerleave", () => {
  game.hoverBucket = false;
  game.cityHover = false;
  game.signHover = false;
  game.lakeSignHover = false;
  game.hoverItem = -1;
  game.shopExitHover = false;
  game.shopDoorHover = false;
  game.hoverBait = false;
  game.hoverPocket = false;
  game.pocketSlotHover = -1;
  canvas.style.cursor = "default";
});
window.addEventListener("pointerup", () => { game.zoneHold = false; });
window.addEventListener("pointercancel", () => { game.zoneHold = false; });
window.addEventListener("blur", () => { game.zoneHold = false; });

requestAnimationFrame(loop);
