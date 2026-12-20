// ============================================================
//  ЧАНК: 09-stow — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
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
