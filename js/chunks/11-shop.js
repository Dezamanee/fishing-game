// ============================================================
//  ЧАНК: 11-shop — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- МАГАЗИН: ЛОГИКА И ТОВАРЫ ----------
// Новый фон лавки: assets/shop/output/fish-shop-assembled-x4-1280x720.png (320×180 → ×4 NEAREST).
// Торговка стоит за прилавком слева (~284), рыбак ходит по переднему краю пола (ноги y ≈ 700).
const SHOP_FEET_DY = 100;    // смещение линии ног рыбака (600 + 100 = 700)
const SHOP_START_X = -330;   // входит слева за кадром (центр ~ -306)
const SHOP_HOME_X = 173;     // место у входа (центр ~700)
const SHOP_COUNTER_X = 58;   // место у прилавка продавца (центр ~470)
const SHOP_SPEED = 145;      // скорость шага (полных px/с)
const SHOP_GEAR = { bucketX: 642, bucketBaseY: 706, rodX: 616, rodY: 700, rodRot: -0.95 };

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
  { name: "Штаны рабочие", short: "Штаны", kind: "pants", color: "#3f5877", price: 190 }
];

function shopUnitRect(unit) {
  const ux = 276 + unit * 148;
  return { x: ux, y: 268, w: 144, h: 268 };
}

// Новый фон: полок нет, товар берётся у торговки за прилавком слева.
// Все «слоты» указывают на одну точку у прилавка (центр ~470), row = 1 — тянуться вперёд.
function shopSlotRect(i) {
  const cx = 470, sy = 470;
  return { x: cx - 32, y: sy, w: 64, h: 112, cx, cy: sy + 56, row: 1, col: 0, unit: 0 };
}

// Витринных полок в новой лавке нет: товар продаёт торговка за прилавком
// (покупка — через окно «Товары продавца», клик по торговке). Прямых кликов по полкам нет.
function shopItemAtPoint(pt) {
  return -1;
}

// Торговка за прилавком слева (новый фон): клик по ней продаёт улов или открывает товары
const SHOPKEEPER_RECT = { x: 206, y: 336, w: 150, h: 214 };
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
const SHOP_DOOR_RECT = { x: 952, y: 104, w: 168, h: 320 }; // дверь на задней стене (новый фон)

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

const SHOP_GEAR_PICK_X = 176; // место, где лежат удочка и ведро (центр ~706)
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
  closeFisherShopWindow();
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
  startFadeIn();
  game.shopWin = null;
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

function setShopIdlePose(sp, facingLeft) {
  const breath = Math.sin(sp.t * 1.8) * 0.5;
  const pose = {
    offsetX: sp.offsetX,
    facingLeft: !!facingLeft,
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

const SHOP_PLACE_X = 58;   // кладёт покупку у прилавка продавца (центр ~470)
// Стулья ставятся на пол перед прилавком, рядком, не на стойку
const SHOP_CHAIR_SPOTS = [{ x: 560, y: 700 }, { x: 660, y: 700 }];
const SHOP_CHAIR_HAND_DX = 57; // смещение кистей в глубоком наклоне от центра рыбака
const SHOP_STEPBACK_X = 173; // отходит от прилавка вправо, к месту у входа (центр ~700)
const SHOP_EXIT_OFF_X = -290; // уходит влево за кадр (центр ~ -226)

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
    showMessage("В рюкзаке нет свободного места", "#ffd98a", 1.6);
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
  // Карта фаз рыболовного магазина: каждый переход между фазами — просто смена sp.phase
  const SHOP_PHASES = {
    enter: () => shopEnter(dt, sp),
    turnLeft: () => shopTurnLeft(dt, sp),
    placeGear: () => shopPlaceGear(dt, sp),
    turnRight: () => shopTurnRight(dt, sp),
    toCounter: () => shopToCounter(dt, sp),
    counter: () => shopCounter(dt, sp),
    sell: () => shopSell(dt, sp),
    sold: () => shopSold(dt, sp),
    idle: () => shopIdle(dt, sp),
    walkToItem: () => shopWalkToItem(dt, sp),
    pickItem: () => shopPickItem(dt, sp),
    toPocket: () => shopToPocket(dt, sp),
    carryToCounter: () => shopCarryToCounter(dt, sp),
    placeItem: () => shopPlaceItem(dt, sp),
    stepBack: () => shopStepBack(dt, sp),
    exitToItems: () => shopExitToItems(dt, sp),
    exitTakeItems: () => shopExitTakeItems(dt, sp),
    exitToGear: () => shopExitToGear(dt, sp),
    exitTakeGear: () => shopExitTakeGear(dt, sp),
    leave: () => shopLeave(dt, sp)
  };
  if (typeof sp.phase === "string" && SHOP_PHASES[sp.phase]) SHOP_PHASES[sp.phase]();
  else if (!(sp.phase in SHOP_PHASES)) console.error("updateShop: неизвестная фаза", sp.phase);
}

function shopEnter(dt, sp) {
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
}

function shopTurnLeft(dt, sp) {
  const dur = 0.22;
  const p = Math.min(1, sp.t / dur);
  sp.t += dt;
  setShopGearStandPose(sp, Math.cos(Math.PI * p));
  if (p >= 1) {
    sp.phase = "placeGear";
    sp.t = 0;
  }
}

function shopPlaceGear(dt, sp) {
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
}

function shopTurnRight(dt, sp) {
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
}

function shopToCounter(dt, sp) {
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
    setShopIdlePose(sp, true); // лицом к торговке слева
    if (sp.pendingSell) {
      sp.pendingSell = false;
      startShopSell(sp);
    }
  }
}

function shopCounter(dt, sp) {
  sp.t += dt;
  setShopIdlePose(sp, true);
  // Стоит у прилавка с ведром и ждёт клика по торговке — сам не продаёт
}

function shopSell(dt, sp) {
  // Поднимает ведро к прилавку, рыболов оценивает и забирает рыбу
  const dur = 1.6;
  const p = Math.min(1, sp.t / dur);
  sp.t += dt;
  const lift = Math.sin(Math.PI * Math.max(0, Math.min(1, p / 0.85)));
  const pose = {
    offsetX: sp.offsetX,
    facingLeft: true,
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
}

function shopSold(dt, sp) {
  sp.t += dt;
  setShopIdlePose(sp, true);
}

function shopIdle(dt, sp) {
  sp.t += dt;
  setShopIdlePose(sp);
}

function shopWalkToItem(dt, sp) {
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
}

function shopPickItem(dt, sp) {
  // Тянется рукой (или двумя руками к стулу) к полке и берёт предмет
  const item = sp.items[sp.targetItem];
  if (!item) { sp.phase = "idle"; sp.t = 0; return; }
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
    facingLeft: true,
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
}

function shopToPocket(dt, sp) {
  // Мелкий купленный предмет (крючок, прикормка) отправляется в карман
  const item = sp.carried;
  const dur = 0.85;
  const p = Math.min(1, sp.t / dur);
  sp.t += dt;
  const inK = easeInOutQuad(Math.min(1, p / 0.55));
  const outK = easeInOutQuad(Math.max(0, (p - 0.58) / 0.42));
  const pose = {
    offsetX: sp.offsetX,
    facingLeft: true,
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
    showMessage(`${it.name} — в рюкзаке`, "#ffe2a0", 1.5);
    sp.carried = null;
  }
  if (p >= 1) {
    sp.phase = "idle";
    sp.t = 0;
    setShopIdlePose(sp, true);
  }
}

function shopCarryToCounter(dt, sp) {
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
}

function shopPlaceItem(dt, sp) {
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
    facingLeft: true,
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
}

function shopStepBack(dt, sp) {
  // Отходит от прилавка вправо, к месту у входа
  sp.t += dt;
  sp.phaseW += dt * 9.4;
  sp.offsetX = Math.min(SHOP_STEPBACK_X, sp.offsetX + SHOP_SPEED * dt);
  setShopWalkPose(sp, false);
  if (sp.offsetX >= SHOP_STEPBACK_X - 0.001) {
    sp.offsetX = SHOP_STEPBACK_X;
    sp.phase = "idle";
    sp.t = 0;
    sp.phaseW = 0;
    setShopIdlePose(sp);
  }
}

function shopExitToItems(dt, sp) {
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
}

function shopExitTakeItems(dt, sp) {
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
    facingLeft: true,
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
}

function shopExitToGear(dt, sp) {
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
}

function shopExitTakeGear(dt, sp) {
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
}

function shopLeave(dt, sp) {
  // Выходит с вещами и покупками влево за кадр (новый фон: дверь на задней стене — декор)
  sp.t += dt;
  sp.phaseW += dt * 9.4;
  sp.offsetX -= SHOP_SPEED * dt;
  sp.doorOpen = interiorDoorOpenK(sp.offsetX);
  setShopWalkPose(sp, true);
  if (sp.offsetX <= SHOP_EXIT_OFF_X + 0.01) {
    returnToVillageFromShop();
    return;
  }
}
