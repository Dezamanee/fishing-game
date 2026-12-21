// ============================================================
//  ЧАНК: 10-village — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- ДЕРЕВНЯ: ГЛАВНАЯ УЛИЦА (фон assets/village, 480×270 → 1280×720) ----------
const VILLAGE_START_X = -300;  // появляется слева за кадром (со стороны озера)
const VILLAGE_STAND_X = 70;    // остановка на главной улице
const VILLAGE_SPEED = 130;     // скорость шага (полных px/с)
const VILLAGE_FEET_DY = 32;    // линия ног — центр тропинки на фоне (native y≈237 → 632 px)

// Двери магазинов на фоне (native 480×270 × 8/3): «РЫБА» слева, «ПРОДУКТЫ» справа
const VILLAGE_SHOP_RECT = { x: 64, y: 430, w: 82, h: 130 };         // дверь «РЫБА» (native 26..52, 164..208)
const VILLAGE_SHOP_X = (105 - C.fisherman.x) / C.fisherman.scale;   // остановка у двери «РЫБА»
const VILLAGE_STORE_RECT = { x: 986, y: 430, w: 82, h: 130 };       // дверь «ПРОДУКТЫ» (native 372..398, 164..208)
const VILLAGE_STORE_X = (1027 - C.fisherman.x) / C.fisherman.scale; // остановка у двери «ПРОДУКТЫ»

// Вертикальное смещение рига на экране для текущей сцены:
// в деревне — на центр тропинки, в рыболовной лавке — на передний край пола
function rigGroundOffsetY() {
  if (game.scene === "village") return VILLAGE_FEET_DY;
  if (game.scene === "shop") return SHOP_FEET_DY;
  return 0;
}

function pointInVillageStore(pt) {
  if (game.scene !== "village" || game.state !== "village" || !game.village || game.village.phase !== "idle") return false;
  const r = VILLAGE_STORE_RECT;
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

function pointInVillageShop(pt) {
  if (game.scene !== "village" || game.state !== "village" || !game.village || game.village.phase !== "idle") return false;
  const r = VILLAGE_SHOP_RECT;
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

function enterVillage(fromShop, hasBag) {
  startFadeIn();
  game.scene = "village";
  game.cityHover = false;
  game.hoverBucket = false;
  game.signHover = false;
  game.lakeSignHover = false;
  game.storeHover = false;
  game.fishShopHover = false;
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
    // из лавки выходит из двери «РЫБА» слева, со стороны озера — входит слева за кадром
    offsetX: fromShop ? VILLAGE_SHOP_X : VILLAGE_START_X,
    fromRight: false,
    fromShop: !!fromShop,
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
  // Карта фаз деревни
  const VILLAGE_PHASES = {
    enter: () => villageEnter(dt, vl),
    turn: () => villageTurn(dt, vl),
    idle: () => villageIdle(dt, vl),
    leave: () => villageLeave(dt, vl),
    toPier: () => villageToPier(dt, vl),
    toStore: () => villageToStore(dt, vl),
    fromStore: () => villageFromStore(dt, vl),
    after: () => villageAfter(dt, vl)
  };
  if (typeof vl.phase === "string" && VILLAGE_PHASES[vl.phase]) VILLAGE_PHASES[vl.phase]();
  else if (!(vl.phase in VILLAGE_PHASES)) console.error("updateVillage: неизвестная фаза", vl.phase);
}

function villageEnter(dt, vl) {
  // Идёт вправо по тропинке: слева за кадром или от двери «РЫБА» — к месту остановки
  if (dt > 0) {
    vl.offsetX += VILLAGE_SPEED * dt;
    vl.phaseW += dt * 9.4;
    if (vl.offsetX >= VILLAGE_STAND_X) {
      vl.offsetX = VILLAGE_STAND_X;
      vl.phase = "idle";
      vl.t = 0;
      autoTravelFromVillage();
    }
  }
  if (vl.phase === "enter") setVillageWalkPose(vl, false);
  else setVillageIdlePose(vl);
}

function villageTurn(dt, vl) {
  // Пришёл из лавки справа — разворачивается лицом к указателю
  const dur = 0.24;
  const p = Math.min(1, vl.t / dur);
  vl.t += dt;
  setVillageIdlePose(vl, -Math.cos(Math.PI * p), true);
  if (p >= 1) {
    vl.phase = "idle";
    vl.t = 0;
    setVillageIdlePose(vl);
    autoTravelFromVillage();
  }
}

function villageIdle(dt, vl) {
  vl.t += dt;
  setVillageIdlePose(vl);
}

function villageLeave(dt, vl) {
  // Идёт влево к двери рыболовного магазина «РЫБА» и заходит внутрь
  vl.t += dt;
  vl.offsetX -= VILLAGE_SPEED * dt;
  vl.phaseW += dt * 9.4;
  if (vl.offsetX <= VILLAGE_SHOP_X) {
    vl.offsetX = VILLAGE_SHOP_X;
    vl.handPoint = null;
    game.signHover = false;
    game.lakeSignHover = false;
    game.fishShopHover = false;
    enterShop();
    return;
  }
  setVillageWalkPose(vl, true);
}

function villageToPier(dt, vl) {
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
}

function villageToStore(dt, vl) {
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
}

function villageFromStore(dt, vl) {
  // Выходит из обычного магазина и возвращается на главную улицу
  vl.t += dt;
  vl.offsetX -= VILLAGE_SPEED * dt;
  vl.phaseW += dt * 9.4;
  if (vl.offsetX <= VILLAGE_STAND_X) {
    vl.offsetX = VILLAGE_STAND_X;
    vl.phase = "idle";
    vl.t = 0;
    setVillageIdlePose(vl);
    autoTravelFromVillage();
    return;
  }
  setVillageWalkPose(vl, true);
}

function villageAfter(dt, vl) {
  game.rigPose = null;
  game.rigMatrices = null;
  game.rigTip = null;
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
  startFadeIn();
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
