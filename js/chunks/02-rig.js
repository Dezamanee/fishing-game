// ============================================================
//  ЧАНК: 02-rig — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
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
