// ============================================================
//  ЧАНК: 12-store — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- ОБЫЧНЫЙ (НЕ РЫБОЛОВНЫЙ) МАГАЗИН «ПРОДУКТЫ» ----------
const STORE_GOODS = [
  { id: "bread",     name: "Хлеб",     short: "Хлеб",     kind: "food", price: 25 },
  { id: "milk",      name: "Молоко",   short: "Молоко",   kind: "food", price: 35 },
  { id: "eggs",      name: "Яйца",     short: "Яйца",     kind: "food", price: 45 },
  { id: "sausage",   name: "Колбаса",  short: "Колбаса",  kind: "food", price: 90 },
  { id: "cheese",    name: "Сыр",      short: "Сыр",      kind: "food", price: 80 },
  { id: "canned",    name: "Консервы", short: "Консервы", kind: "food", price: 65 },
  { id: "condensed", name: "Сгущёнка", short: "Сгущёнка", kind: "food", price: 55 },
  { id: "tea",       name: "Чай",      short: "Чай",      kind: "food", price: 50 },
  { id: "matches",   name: "Спички",   short: "Спички",   kind: "food", price: 10 },
  { id: "sugar",     name: "Сахар",    short: "Сахар",    kind: "food", price: 40 },
  { id: "chair-f",   name: "Стул скл.", short: "Стул скл.", kind: "chair", style: "folding", price: 150 },
  { id: "chair-w",   name: "Стул дер.", short: "Стул дер.", kind: "chair", style: "wood", price: 220 }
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
  const p = STORE_PANEL, pad = 18, gap = 10, cols = 4, rows = 3;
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
  startFadeIn();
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
  startFadeIn();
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
  // Карта фаз обычного магазина «Продукты»
  const STORE_PHASES = {
    enter: () => storeEnter(dt, st),
    idle: () => storeIdle(dt, st),
    takeBag: () => storeTakeBag(dt, st),
    leave: () => storeLeave(dt, st)
  };
  if (typeof st.phase === "string" && STORE_PHASES[st.phase]) STORE_PHASES[st.phase]();
  else if (!(st.phase in STORE_PHASES)) console.error("updateStore: неизвестная фаза", st.phase);
}

function storeEnter(dt, st) {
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
}

function storeIdle(dt, st) {
  st.t += dt;
  setStoreIdlePose(st);
}

function storeTakeBag(dt, st) {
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
}

function storeLeave(dt, st) {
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
  } else if (good.id === "condensed") {
    // Сгущёнка: бело-голубая банка с наклонной этикеткой
    ctx.fillStyle = "#d8e4ec"; ctx.strokeStyle = "#4a5a66"; ctx.lineWidth = 1.8;
    roundRect(-9, -6, 18, 20, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#3f78b8"; ctx.fillRect(-9, -2, 18, 8);
    ctx.fillStyle = "#eaf3f7"; ctx.fillRect(-2, -8, 4, 4);
    ctx.fillStyle = "#2b5a8a"; ctx.font = "bold 6px Segoe UI, Arial"; ctx.textAlign = "center";
    ctx.fillText("МАК", 0, -9);
  } else if (good.id === "sugar") {
    ctx.fillStyle = "#f7f3ea"; ctx.strokeStyle = outline; ctx.lineWidth = 1.8;
    roundRect(-12, -8, 24, 18, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d8b36a"; ctx.fillRect(-12, 2, 24, 5);
    ctx.fillStyle = "#8a5a26"; for (const sx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(sx, 2); ctx.lineTo(sx + 4, 8); ctx.stroke(); }
  } else if (good.id === "chair-f") {
    // Складной стул
    ctx.strokeStyle = "#5a4326"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-12, 17); ctx.lineTo(-9, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, 17); ctx.lineTo(10, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(9, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, 17); ctx.lineTo(12, 13); ctx.stroke();
    ctx.fillStyle = "#7a4d28";
    ctx.beginPath(); ctx.moveTo(-15, -1); ctx.lineTo(10, -11); ctx.lineTo(13, -1); ctx.lineTo(-8, 8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#c9a06a"; ctx.fillRect(-13, 2, 24, 3);
  } else if (good.id === "chair-w") {
    // Деревянный стул
    ctx.strokeStyle = "#5a3c20"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-10, 18); ctx.lineTo(-10, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 18); ctx.lineTo(10, -4); ctx.stroke();
    ctx.fillStyle = "#a57a45";
    ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(14, -8); ctx.lineTo(12, 0); ctx.lineTo(-12, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#8a5f2f";
    ctx.fillRect(-14, -8, 28, 3);
    ctx.fillStyle = "#6b4520"; ctx.fillRect(-13, 0, 4, 18); ctx.fillStyle = "#6b4520"; ctx.fillRect(9, 0, 4, 18);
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
  for (const sy of [380, 454]) {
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
    const gy = [332, 406, 480][row] ?? 480;
    ctx.fillStyle = "rgba(20, 12, 7, 0.35)";
    ctx.beginPath(); ctx.ellipse(gx, gy + 18, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
    drawStoreGoodIcon(STORE_GOODS[i], gx, gy, 1.3);
    ctx.font = "bold 13px Segoe UI, Arial";
    ctx.fillStyle = "#f2e2c2";
    ctx.fillText(STORE_GOODS[i].short, gx, gy + 30);
    ctx.font = "12px Segoe UI, Arial";
    ctx.fillStyle = "#f0c97c";
    ctx.fillText(`${STORE_GOODS[i].price} ₽`, gx, gy + 44);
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
