// ============================================================
//  ЧАНК: 03-fisherman — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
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
    if (bucketFull()) {
      showMessage("Ведро полно — продай улов в городе", "#ffe2a0", 1.8);
      return;
    }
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
  st.invOpen = false;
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
