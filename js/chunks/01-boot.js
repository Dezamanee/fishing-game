// ============================================================
//  ЧАНК: 01-boot — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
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
  shopWin: null,        // окно «Магазин рыбака»: { tab, selected, offset, hoverRow, ... } | null
  storeHover: false,    // курсор на двери «ПРОДУКТЫ» в деревне
  fishShopHover: false, // курсор на двери «РЫБА» в деревне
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
  pocket: new Array(30).fill(null), // инвентарь-рюкзак 6×5: 30 слотов, индекс = row * 6 + col
  pocketOpen: false,
  pocketAnim: 0,        // 0..1 — прогресс анимации появления рюкзака
  pocketClosing: false, // рюкзак убирается (играет анимация закрытия)
  hoverPocket: false,
  pocketSlotHover: -1,
  pocketMapHover: false, // наведение на кнопку карты в рюкзаке
  fade: null,           // затемнение при переходе между локациями { a, to }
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
