// ============================================================
//  ЧАНК: 13-bait — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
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

  // Карта фаз прикормки
  const BAIT_PHASES = {
    layRod: () => baitLayRod(dt, b),
    takeBait: () => baitTakeBait(dt, b),
    turnRight: () => baitTurnRight(dt, b),
    walkToWater: () => baitWalkToWater(dt, b),
    throwStand: () => baitThrowStand(dt, b),
    kneelDown: () => baitKneelDown(dt, b),
    sprinkle: () => baitSprinkle(dt, b),
    standUp: () => baitStandUp(dt, b),
    walkBack: () => baitWalkBack(dt, b),
    pickRod: () => baitPickRod(dt, b)
  };
  if (typeof b.phase === "string" && BAIT_PHASES[b.phase]) BAIT_PHASES[b.phase]();
  else if (!(b.phase in BAIT_PHASES)) console.error("updateBait: неизвестная фаза", b.phase);
}

function baitApplyPose(pose) {
  const built = buildRig(pose);
  game.rigPose = pose;
  game.rigMatrices = built.matrices;
  game.rigTip = built.tipScreen;
  return built;
}

function baitLayRod(dt, b) {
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
  baitApplyPose(pose);
  if (p >= 1) {
    b.phase = "takeBait";
    b.t = 0;
  }
}

function baitTakeBait(dt, b) {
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
  const built = baitApplyPose(pose);
  if (p >= 0.35) b.tubInHand = true;
  b.handPoint = rigLeftHandPoint(pose, built.matrices);
  if (p >= 1) {
    b.phase = "turnRight";
    b.t = 0;
  }
}

function baitTurnRight(dt, b) {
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
  const built = baitApplyPose(pose);
  b.handPoint = rigLeftHandPoint(pose, built.matrices);
  if (p >= 1) {
    b.phase = "walkToWater";
    b.t = 0;
    b.phaseW = 0;
  }
}

function baitWalkToWater(dt, b) {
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
  const built = baitApplyPose(pose);
  b.handPoint = rigLeftHandPoint(pose, built.matrices);
  if (remaining < 0.4) {
    b.offsetX = target;
    b.phase = b.variant === "stand" ? "throwStand" : "kneelDown";
    b.t = 0;
    b.phaseW = 0;
  }
}

function baitThrowStand(dt, b) {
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
  const built = baitApplyPose(pose);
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
}

function baitKneelDown(dt, b) {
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
  const built = baitApplyPose(pose);
  b.handPoint = rigLeftHandPoint(pose, built.matrices);
  b.rightHand = rigHandPoint(pose, built.matrices);
  if (p >= 1) {
    b.phase = "sprinkle";
    b.t = 0;
  }
}

function baitSprinkle(dt, b) {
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
  const built = baitApplyPose(pose);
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
}

function baitStandUp(dt, b) {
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
  const built = baitApplyPose(pose);
  b.handPoint = rigLeftHandPoint(pose, built.matrices);
  if (p >= 1) {
    b.tubInHand = false;
    b.phase = "walkBack";
    b.t = 0;
    b.phaseW = 0;
  }
}

function baitWalkBack(dt, b) {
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
  const built = baitApplyPose(pose);
  if (remaining < 0.4) {
    b.offsetX = 0;
    b.phase = "pickRod";
    b.t = 0;
    b.phaseW = 0;
  }
}

function baitPickRod(dt, b) {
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
  const built = baitApplyPose(pose);
  if (p >= 1) {
    b.rodDown = false;
    game.bait = null;
    game.rigPose = null;
    game.rigMatrices = null;
    game.rigTip = null;
    setState("idle");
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

// ---------- РЮКЗАК: ИНВЕНТАРЬ 6×5 (30 СЛОТОВ) ----------
// Ассеты: assets/ui/inventory/ — набор 2× (база рюкзака 195×210 → 390×420),
// рисуется 1:1 целыми координатами, только nearest-neighbor.
const pocketBgImg = new Image();
let pocketBgReady = false;
pocketBgImg.onload = () => { pocketBgReady = true; };
pocketBgImg.src = "assets/ui/inventory/odero-inventory-backpack-390x420.png";

const pocketMapImg = new Image();
let pocketMapReady = false;
pocketMapImg.onload = () => { pocketMapReady = true; };
pocketMapImg.src = "assets/ui/inventory/odero-map-icon-374x374.png";

const pocketMapHoverImg = new Image();
let pocketMapHoverReady = false;
pocketMapHoverImg.onload = () => { pocketMapHoverReady = true; };
pocketMapHoverImg.src = "assets/ui/inventory/odero-map-icon-hover-374x374.png";

// Окно рюкзака 390×420 (набор 2×, 1:1) по центру экрана
const POCKET_UI = { w: 390, h: 420, x: Math.round((W - 390) / 2), y: Math.round((H - 420) / 2) };
const POCKET_COLS = 6;
const POCKET_ROWS = 5;
const POCKET_SLOTS = POCKET_COLS * POCKET_ROWS; // 30 слотов, индекс = row * 6 + col

// Сетка слотов из ТЗ (раздел 3), координаты для базы 195×210.
// В окне 2× все значения умножаются на POCKET_GRID.scale (= 2).
const POCKET_GRID = {
  scale: 2,
  w: 18,                             // ширина слота (база 1×)
  colX: [36, 57, 78, 99, 120, 141],  // левые края колонок (база 1×)
  rows: [                            // y и высота ряда (база 1×)
    { y: 33, h: 22 },
    { y: 58, h: 22 },
    { y: 83, h: 20 },
    { y: 107, h: 21 },
    { y: 132, h: 21 }
  ]
};

// Кнопка карты в углу рюкзака (раздел 4 ТЗ).
// Рекомендованный размер 96 px (48 при базе 1×) перекрыл бы слот r0c5,
// поэтому по правилу «при нехватке места уменьшить кнопку» взят максимум,
// который помещается в углу вне сетки: 390 - 12 (отступ) - 324 (край сетки) = 54 px.
const MAP_BUTTON_CORNER = "top-right"; // "top-right" | "top-left" | "bottom-right" | "bottom-left"
const MAP_BUTTON_SIZE = 54;            // px при базе 390×420
const MAP_BUTTON_MARGIN = 12;          // отступ от края рюкзака (6 px при базе 1×)

// Рюкзак за спиной: координаты в пикселях спрайта (112x152)
const BACKPACK_BOX = { x: -3, y: 64, w: 18, h: 40 };
const BACKPACK_SHOULDER = { x: 21.5, y: 52.5 }; // центр плеча в спрайтовых координатах

function pocketActive() {
  const fish = game.scene === "fishing" && game.state === "idle" && (game.cabinetOpen || 0) <= 0.05;
  const vill = game.scene === "village" && game.state === "village" && game.village && game.village.phase === "idle";
  const shop = game.scene === "shop" && shopCanExit();
  const store = game.scene === "store" && game.state === "store" && game.store && game.store.phase === "idle";
  return fish || vill || shop || store;
}

// Экранный прямоугольник рюкзака, когда персонаж нарисован ригом (деревня и т.п.)
function backpackRectFromRig() {
  if (!game.rigPose || !game.rigMatrices || !game.rigMatrices.backMid) return null;
  const f = C.fisherman, s = f.scale;
  const dx = f.x - f.fullSheet.anchorX * s;
  const dy = f.bottomY + rigGroundOffsetY() - f.fullSheet.anchorY * s;
  const fxs = poseFaceScaleX(game.rigPose);
  const centerX = f.x + (game.rigPose.offsetX || 0) * s;
  const M = game.rigMatrices.backMid;
  const corners = [
    [BACKPACK_BOX.x, BACKPACK_BOX.y],
    [BACKPACK_BOX.x + BACKPACK_BOX.w, BACKPACK_BOX.y],
    [BACKPACK_BOX.x, BACKPACK_BOX.y + BACKPACK_BOX.h],
    [BACKPACK_BOX.x + BACKPACK_BOX.w, BACKPACK_BOX.y + BACKPACK_BOX.h]
  ];
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const [cx, cy] of corners) {
    const p = mApply(M, cx, cy);
    let X = dx + 96 * s + s * p.x;
    const Y = dy + 56 * s + s * p.y;
    if (fxs !== 1) X = centerX + fxs * (X - centerX);
    if (X < minX) minX = X; if (X > maxX) maxX = X;
    if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function pocketRect() {
  if (game.scene === "village" || game.scene === "shop" || game.scene === "store") {
    const br = backpackRectFromRig();
    if (br) return br;
  }
  const s = C.fisherman.scale;
  const f = C.fisherman;
  // в покадровом спрайте (fisherman-cast-full) координаты сдвинуты: rig x = кадр x - 96, rig y = кадр y - 56
  if (typeof fullSheetReady !== "undefined" && fullSheetReady) {
    const fs = f.fullSheet;
    const dx = f.x - fs.anchorX * s + (game.standX || 0);
    const dy = f.bottomY - fs.anchorY * s;
    return {
      x: dx + (BACKPACK_BOX.x + 96) * s,
      y: dy + (BACKPACK_BOX.y + 56) * s,
      w: BACKPACK_BOX.w * s,
      h: BACKPACK_BOX.h * s
    };
  }
  const sh = shoulderPoint();
  return {
    x: sh.x + (BACKPACK_BOX.x - BACKPACK_SHOULDER.x) * s + (game.standX || 0),
    y: sh.y + (BACKPACK_BOX.y - BACKPACK_SHOULDER.y) * s,
    w: BACKPACK_BOX.w * s,
    h: BACKPACK_BOX.h * s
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
  if (!game.pocketOpen || game.pocketClosing) return false;
  const p = POCKET_UI;
  return pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h;
}

// Прямоугольник кнопки карты в углу рюкзака (экранные координаты)
function mapButtonRect() {
  const S = MAP_BUTTON_SIZE, m = MAP_BUTTON_MARGIN;
  const px = POCKET_UI.x, py = POCKET_UI.y, pw = POCKET_UI.w, ph = POCKET_UI.h;
  let x, y;
  if (MAP_BUTTON_CORNER === "top-left") { x = px + m; y = py + m; }
  else if (MAP_BUTTON_CORNER === "bottom-right") { x = px + pw - S - m; y = py + ph - S - m; }
  else if (MAP_BUTTON_CORNER === "bottom-left") { x = px + m; y = py + ph - S - m; }
  else { x = px + pw - S - m; y = py + m; } // top-right (по умолчанию)
  return { x, y, w: S, h: S };
}

function pocketMapRect() {
  return mapButtonRect();
}

function pointInPocketMap(pt) {
  if (!game.pocketOpen || game.pocketClosing) return false;
  const m = mapButtonRect();
  return pt.x >= m.x && pt.x <= m.x + m.w && pt.y >= m.y && pt.y <= m.y + m.h;
}

// Действие кнопки карты рюкзака — открыть существующий экран карты локаций
function onMapButtonClick() {
  openMap();
}

// Прямоугольник слота по индексу 0..29 (index = row * 6 + col), экранные координаты
function pocketSlotRect(i) {
  const col = i % POCKET_COLS;
  const row = Math.floor(i / POCKET_COLS);
  const g = POCKET_GRID, k = g.scale, rowDef = g.rows[row];
  if (!rowDef || col < 0 || col >= POCKET_COLS) return { x: 0, y: 0, w: 0, h: 0 };
  return {
    x: POCKET_UI.x + g.colX[col] * k,
    y: POCKET_UI.y + rowDef.y * k,
    w: g.w * k,
    h: rowDef.h * k
  };
}

function pocketSlotAtPoint(pt) {
  if (!game.pocketOpen || game.pocketClosing) return -1;
  for (let i = 0; i < POCKET_SLOTS; i++) {
    const r = pocketSlotRect(i);
    if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) return i;
  }
  return -1;
}

// Скорость анимации рюкзака (1/с): выезд из-за нижнего края и убирание вниз
const POCKET_OPEN_SPEED = 2.6;
const POCKET_CLOSE_SPEED = 3.2;

// Открыть рюкзак с анимацией появления (выезд снизу + затемнение сцены)
function openPocketPanel() {
  if (game.pocketOpen && !game.pocketClosing) return;
  game.pocketOpen = true;
  game.pocketClosing = false;
  game.pocketSlotHover = -1;
  game.pocketMapHover = false;
  // панель продавца закрываем, чтобы не перекрывала рюкзак
  if (game.shop) { game.shop.sellerOpen = false; game.shop.sellerHover = -1; game.sellerHover = -1; }
  if (game.store) { game.store.sellerOpen = false; game.store.sellerHover = -1; game.storeItemHover = -1; }
}

// Убрать рюкзак с анимацией: панель уезжает вниз, затем pocketOpen сбрасывается в updatePocketAnim
function closePocket() {
  if (!game.pocketOpen || game.pocketClosing) return;
  game.pocketClosing = true;
  game.pocketSlotHover = -1;
  game.pocketMapHover = false;
}

// Мгновенно убрать рюкзак (например, при открытии карты поверх него)
function closePocketInstant() {
  game.pocketOpen = false;
  game.pocketClosing = false;
  game.pocketAnim = 0;
  game.pocketSlotHover = -1;
  game.pocketMapHover = false;
}

// Обновление анимации рюкзака (вызывается из update-цикла)
function updatePocketAnim(dt) {
  if (game.pocketOpen) {
    if (game.pocketClosing) {
      game.pocketAnim = Math.max(0, game.pocketAnim - dt * POCKET_CLOSE_SPEED);
      if (game.pocketAnim <= 0) { game.pocketOpen = false; game.pocketClosing = false; }
    } else {
      game.pocketAnim = Math.min(1, game.pocketAnim + dt * POCKET_OPEN_SPEED);
    }
  } else if (game.pocketAnim !== 0) {
    game.pocketAnim = 0;
  }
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
    if (game.scene !== "fishing") {
      showMessage("Прикормку можно рассыпать только на озере", "#ffd98a", 1.6);
      return false;
    }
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
    showMessage(`${it.name} — запасной крючок в рюкзаке`, "#d9c79a", 1.6);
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

// Пиксельный рюкзак в локальных координатах (1 единица = 1 пиксель спрайта)
function drawBackpackLocal(hot) {
  const out = hot ? "#ffe08a" : "#2a1a0e";
  const main = "#7a4a26";
  const mid = "#8f5a30";
  const light = "#a36a3a";
  const shade = "#5c381c";
  const strap = "#4a2c16";
  const gold = "#e3b54c";
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // лямка через плечо (уходит вверх-вперёд, за спину)
  ctx.fillStyle = strap;
  ctx.fillRect(11, -6, 4, 3);
  ctx.fillRect(13, -3, 4, 3);
  ctx.fillRect(15, 0, 4, 4);
  ctx.fillRect(17, 3, 3, 4);
  // ручка сверху
  ctx.fillRect(7, -2, 5, 2);
  // контур рюкзака (пиксельно скруглённые углы)
  ctx.fillStyle = out;
  ctx.fillRect(2, 0, 14, 1);
  ctx.fillRect(1, 1, 16, 2);
  ctx.fillRect(0, 3, 18, 33);
  ctx.fillRect(1, 36, 16, 2);
  ctx.fillRect(2, 38, 14, 1);
  // верхний клапан
  ctx.fillStyle = mid;
  ctx.fillRect(3, 1, 12, 1);
  ctx.fillRect(2, 2, 14, 1);
  ctx.fillRect(1, 3, 16, 9);
  // корпус
  ctx.fillStyle = main;
  ctx.fillRect(1, 12, 16, 21);
  // низ-тень
  ctx.fillStyle = shade;
  ctx.fillRect(1, 33, 16, 2);
  ctx.fillRect(2, 35, 14, 3);
  // блик на клапане
  ctx.fillStyle = light;
  ctx.fillRect(2, 4, 5, 1);
  ctx.fillRect(2, 14, 1, 5);
  // ремешок с пряжкой
  ctx.fillStyle = strap;
  ctx.fillRect(8, 1, 2, 12);
  ctx.fillStyle = gold;
  ctx.fillRect(8, 13, 2, 3);
  ctx.fillStyle = "#8a6a2a";
  ctx.fillRect(9, 14, 1, 1);
  // боковой карман
  ctx.fillStyle = out;
  ctx.fillRect(3, 19, 12, 13);
  ctx.fillStyle = light;
  ctx.fillRect(4, 20, 10, 11);
  ctx.fillStyle = mid;
  ctx.fillRect(4, 20, 10, 3);
  ctx.fillStyle = gold;
  ctx.fillRect(8, 21, 2, 2);
  ctx.restore();
}

// Подпись «Рюкзак» при наведении (для рига: деревня, магазины)
function drawPocketHoverLabel() {
  if (!game.hoverPocket || game.pocketOpen) return;
  const label = "Рюкзак";
  const r = pocketRect();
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

// Рюкзак в риге: прикреплён к спине (backMid), рисуется до тела
function drawRigBackpack(M) {
  if (!M || !M.backMid) return;
  const hot = game.hoverPocket || game.pocketOpen;
  ctx.save();
  applyRigScreenBase(ctx);
  ctx.transform(M.backMid[0], M.backMid[1], M.backMid[2], M.backMid[3], M.backMid[4], M.backMid[5]);
  ctx.translate(BACKPACK_BOX.x, BACKPACK_BOX.y);
  drawBackpackLocal(hot);
  ctx.restore();
  drawPocketHoverLabel();
}

// Рюкзак на покадровом спрайте/слоях (озеро: покой, заброс, ожидание, поклёвка)
// fullSheetMode = true — персонаж рисуется из fisherman-cast-full (свои координаты кадра)
function drawPocketOnCharacter(fullSheetMode) {
  const hot = game.hoverPocket || game.pocketOpen;
  const s = C.fisherman.scale;
  const f = C.fisherman;
  let px, py;
  if (fullSheetMode) {
    const fs = f.fullSheet;
    const dx = f.x - fs.anchorX * s + (game.standX || 0);
    const dy = f.bottomY - fs.anchorY * s;
    px = dx + (BACKPACK_BOX.x + 96) * s;
    py = dy + (BACKPACK_BOX.y + 56) * s;
  } else {
    const sh = shoulderPoint();
    px = sh.x + (BACKPACK_BOX.x - BACKPACK_SHOULDER.x) * s + (game.standX || 0);
    py = sh.y + (BACKPACK_BOX.y - BACKPACK_SHOULDER.y) * s;
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(s, s);
  drawBackpackLocal(hot);
  ctx.restore();
  // подсказка при наведении
  drawPocketHoverLabel();
}

// Кнопка карты в углу рюкзака: обычный / hover спрайт, один и тот же квадратный холст
function drawPocketMapButton() {
  const m = mapButtonRect();
  const hot = !!game.pocketMapHover;
  const img = hot ? pocketMapHoverImg : pocketMapImg;
  const ready = hot ? pocketMapHoverReady : pocketMapReady;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (ready) {
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, m.x, m.y, m.w, m.h);
  } else {
    // заглушка, пока спрайт кнопки не загрузился
    ctx.fillStyle = hot ? "#f3e59a" : "#e8d9ae";
    roundRect(m.x + 6, m.y + 6, m.w - 12, m.h - 12, 4);
    ctx.fill();
    ctx.strokeStyle = "#5a4626";
    ctx.lineWidth = 2;
    roundRect(m.x + 6, m.y + 6, m.w - 12, m.h - 12, 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPocketPanel() {
  if (!game.pocketOpen) return;
  const p = POCKET_UI;
  // Анимация: появление — подъём снизу с плавным торможением (easeOutCubic),
  // убирание — обратное движение вниз за край экрана (быстрее, как у карты)
  const a = Math.max(0, Math.min(1, game.pocketAnim || 0));
  const e = easeOutCubic(a);
  const slideY = Math.round((1 - e) * (H - p.y + 48));
  ctx.save();

  // лёгкое затемнение сцены под открытым рюкзаком (растёт вместе с появлением)
  ctx.fillStyle = `rgba(5, 10, 16, ${(0.35 * e).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);

  // выезд/убирание рюкзака снизу
  ctx.translate(0, slideY);

  ctx.imageSmoothingEnabled = false;

  // 1) фон рюкзака: 390×420 (набор 2×), 1:1, целые координаты
  if (pocketBgReady) {
    ctx.drawImage(pocketBgImg, p.x, p.y, p.w, p.h);
  } else {
    ctx.fillStyle = "#3a2614";
    roundRect(p.x, p.y, p.w, p.h, 16);
    ctx.fill();
  }

  // 2) предметы в слотах 6×5 (индекс = row * 6 + col); пустой слот — просто фон
  for (let i = 0; i < POCKET_SLOTS; i++) {
    const r = pocketSlotRect(i);
    const it = game.pocket[i];
    const hov = game.pocketSlotHover === i;
    if (hov) {
      ctx.fillStyle = "rgba(255, 228, 150, 0.12)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = "rgba(255, 224, 138, 0.95)";
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    }
    if (!it || !it.qty) continue;
    // предмет центрируем в прямоугольнике слота и масштабируем под слот
    const fit = Math.min(1, (r.w - 4) / 30, (r.h - 4) / 31);
    ctx.save();
    ctx.translate(Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2));
    if (fit !== 1) ctx.scale(fit, fit);
    drawPocketItemIcon(it, 0, 0);
    ctx.restore();
    if (it.qty > 1) {
      const bw = 18, bh = 12;
      const bx = r.x + r.w - bw - 2, by = r.y + r.h - bh - 2;
      ctx.fillStyle = "rgba(6, 14, 20, 0.88)";
      roundRect(bx, by, bw, bh, 3);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 10px Segoe UI, Arial";
      ctx.fillStyle = "#ffe7ad";
      ctx.fillText(`×${it.qty}`, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.textBaseline = "alphabetic";
    }
  }

  // 3) кнопка карты поверх предметов (в углу рюкзака, вне сетки слотов)
  drawPocketMapButton();

  // 4) подсказка под рюкзаком
  ctx.textAlign = "center";
  ctx.font = "bold 13px Segoe UI, Arial";
  ctx.fillStyle = "rgba(255, 235, 190, 0.9)";
  ctx.fillText("ESC или клик по рюкзаку — закрыть · клик по предмету — использовать", W / 2, Math.min(H - 12, p.y + p.h + 26));

  // 5) всплывающая подсказка о предмете под курсором (самый верхний слой)
  const hi = game.pocketSlotHover;
  if (hi >= 0) {
    const it = game.pocket[hi];
    if (it && it.qty) {
      const r = pocketSlotRect(hi);
      const line1 = it.name;
      const line2 = it.kind === "bait"
        ? "Клик — прикормить воду"
        : (it.kind === "hook" ? "Запасной крючок (уже привязан)" : "Клик — использовать");
      ctx.font = "bold 13px Segoe UI, Arial";
      const w1 = ctx.measureText(line1).width;
      ctx.font = "11px Segoe UI, Arial";
      const w2 = ctx.measureText(line2).width;
      const tw = Math.max(w1, w2) + 20;
      const th = 42;
      let tx = Math.round(r.x + r.w / 2 - tw / 2);
      let ty = r.y + r.h + 8;
      if (ty + th > p.y + p.h - 4) ty = r.y - th - 8;
      tx = Math.max(8, Math.min(W - tw - 8, tx));
      ctx.fillStyle = "rgba(10, 20, 30, 0.92)";
      roundRect(tx, ty, tw, th, 7);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 226, 140, 0.85)";
      ctx.lineWidth = 1.3;
      roundRect(tx, ty, tw, th, 7);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = "bold 13px Segoe UI, Arial";
      ctx.fillStyle = "#ffe8b0";
      ctx.fillText(line1, tx + tw / 2, ty + 17);
      ctx.font = "11px Segoe UI, Arial";
      ctx.fillStyle = "#b7ccd6";
      ctx.fillText(line2, tx + tw / 2, ty + 33);
    }
  }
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
