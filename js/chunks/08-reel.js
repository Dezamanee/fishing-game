// ============================================================
//  ЧАНК: 08-reel — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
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
  const dy = f.bottomY + rigGroundOffsetY() - fs.anchorY * s;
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
  // Карта фаз: каждый переход между фазами — простая смена ar.phase
  const ARRIVE_PHASES = {
    walkIn: () => arriveWalkIn(dt, ar),
    turnToBucket: () => arriveTurnToBucket(dt, ar),
    putBucket: () => arrivePutBucket(dt, ar),
    takeRod: () => arriveTakeRod(dt, ar),
    walkToStand: () => arriveWalkToStand(dt, ar)
  };
  if (typeof ar.phase === "string" && ARRIVE_PHASES[ar.phase]) ARRIVE_PHASES[ar.phase]();
}

// Рыбак входит слева, несёт ведро в руке и удочку за спиной
function arriveSetPose(pose) {
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  return built;
}

function arriveWalkIn(dt, ar) {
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
    const built = arriveSetPose(pose);
    ar.handPoint = rigLeftHandPoint(pose, built.matrices);
    ar.bucketSwing = swing * 0.06;
  }
}

function arriveTurnToBucket(dt, ar) {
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
  const built = arriveSetPose(pose);
  ar.handPoint = rigLeftHandPoint(pose, built.matrices);
  ar.bucketSwing = 0;
  if (p >= 1) {
    ar.phase = "putBucket";
    ar.t = 0;
  }
}

function arrivePutBucket(dt, ar) {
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
  const built = arriveSetPose(pose);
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
}

function arriveTakeRod(dt, ar) {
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
  arriveSetPose(pose);
  if (pRev <= 0) {
    ar.phase = "walkToStand";
    ar.t = 0;
    ar.phaseW = 0;
    ar.offsetX = ARRIVE_BUCKET_X;
  }
}

function arriveWalkToStand(dt, ar) {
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
