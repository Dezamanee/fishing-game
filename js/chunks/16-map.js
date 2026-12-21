// ============================================================
//  ЧАНК: 16-map — карта локаций «Рыбалка»
//  Открывается по клику на свёрнутую карту в панели сумки.
//  Полноэкранная карта выезжает снизу вверх, персонаж от
//  первого лица держит лист двумя руками по бокам.
//  Клик по локации закрывает карту и телепортирует игрока.
// ============================================================
// ---------- СОСТОЯНИЕ КАРТЫ ----------
function openMap() {
  game.map = { t: 0, rising: true, hover: -1 };
  game.pocketOpen = false;
  game.pocketSlotHover = -1;
}

function closeMap() {
  game.map = { t: 0, rising: false, hover: -1 };
}

// Обновление анимации (вызывается из update-цикла)
function updateMap(dt) {
  const m = game.map;
  if (!m) return;
  const speed = 1.35; // скорость подъёма/опускания (t в секундах)
  if (m.rising) m.t = Math.min(1, m.t + dt * speed);
  else m.t = Math.max(0, m.t - dt * speed);
  if (m.t <= 0 && !m.rising) game.map = null;
}

// Локации на карте (в координатах бумаги, до масштабирования/сползания)
const MAP_LOCS = [
  { id: "lake",  name: "Озеро · причал", x: 0.30, y: 0.42, r: 56 },
  { id: "fishing", name: "Рыболовный магазин", x: 0.72, y: 0.38, r: 52 },
  { id: "store", name: "Магазин «Продукты»", x: 0.72, y: 0.72, r: 52 }
];

// Геометрия бумаги на экране с учётом анимации подъёма
function mapPaperRect() {
  const m = game.map;
  const e = easeOutCubic(m.t);
  // Карта «вырастает» снизу: ширина/высота растут, нижний край всегда на экране
  const pw = Math.min(W * 0.9, 760);
  const ph = Math.min(H * 0.86, 560);
  const bottom = H - 26;           // нижняя кромка листа (по ней держат руки)
  const ch = Math.max(1, ph * e);  // текущая высота листа
  const cw = Math.max(1, pw * e);  // текущая ширина листа
  const px = (W - cw) / 2;
  const py = bottom - ch;
  return { x: px, y: py, w: cw, h: ch, e };
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

// Локация под курсором на карте (в экранных координатах)
function mapLocIdAt(pt) {
  const m = game.map;
  if (!m || m.t < 0.6) return -1;
  const r = mapPaperRect();
  // Локации масштабируются под размер бумаги
  let best = -1, bestD = 1e9;
  for (let i = 0; i < MAP_LOCS.length; i++) {
    const L = MAP_LOCS[i];
    const lx = r.x + L.x * r.w;
    const ly = r.y + L.y * r.h;
    const rr = L.r * Math.min(r.w, r.h) / 760 * 4.2;
    const d = Math.hypot(pt.x - lx, pt.y - ly);
    if (d < rr && d < bestD) { best = i; bestD = d; }
  }
  return best;
}

function pointInMap(pt) {
  const m = game.map;
  if (!m) return false;
  const r = mapPaperRect();
  return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

// Затемнение при входе/выходе из локации
function startFadeIn() { game.fade = { a: 1, to: 0 }; }
function updateFade(dt) {
  const f = game.fade;
  if (!f) return;
  const speed = 3.4;
  if (f.a > f.to) f.a = Math.max(f.to, f.a - dt * speed);
  else if (f.a < f.to) f.a = Math.min(f.to, f.a + dt * speed);
  if (f.a <= 0 && f.to <= 0) game.fade = null;
}
function drawFade() {
  const f = game.fade;
  if (!f || f.a <= 0.001) return;
  ctx.save();
  ctx.fillStyle = `rgba(6, 8, 12, ${Math.min(1, f.a)})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// Переход по карте: персонаж идёт к локации с анимацией пути
function mapGoTo(idx) {
  const L = MAP_LOCS[idx];
  if (!L) return;
  game.map = null; // закрываем мгновенно, без сворачивания поверх новой сцены
  game.mapTarget = null;
  if (L.id === "lake") {
    if (game.scene !== "fishing" && game.state === "village") {
      startVillageToLake();
    }
  } else if (L.id === "fishing" || L.id === "store") {
    if (game.scene === "village" && game.village && game.village.phase === "idle") {
      // уже в деревне — идём в магазин сразу
      if (L.id === "store") startVillageToStore();
      else startVillageLeave();
    } else if (game.scene === "fishing" && game.state === "idle") {
      // на озере — уходим в деревню, дальше пойдёт mapTarget сам
      game.mapTarget = L.id;
      startCityLeave();
    }
  }
}

// Дойдя до деревни с карты, автоматически идти к выбранному магазину
function autoTravelFromVillage() {
  const t = game.mapTarget;
  game.mapTarget = null;
  if (t === "fishing") startVillageLeave();
  else if (t === "store") startVillageToStore();
}

// ---------- ОТРИСОВКА КАРТЫ ----------
function drawMap() {
  const m = game.map;
  if (!m) return;
  const r = mapPaperRect();
  const e = r.e;
  ctx.save();

  // Затемнение фона (чем выше карта, тем темнее задник)
  ctx.fillStyle = `rgba(6, 12, 8, ${0.45 * e})`;
  ctx.fillRect(0, 0, W, H);

  // ---- Бумага ----
  // Тень
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  const paper = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  paper.addColorStop(0, "#f2e6c6");
  paper.addColorStop(1, "#dfc895");
  ctx.fillStyle = paper;
  roundRect(r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  // Рамка-пергамент
  ctx.strokeStyle = "#8a6a3a";
  ctx.lineWidth = 3;
  roundRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12, 8);
  ctx.stroke();
  // Клетка-текстура бумаги
  ctx.strokeStyle = "rgba(150, 110, 60, 0.13)";
  ctx.lineWidth = 1;
  const gs = 30;
  for (let gx = r.x; gx < r.x + r.w; gx += gs) {
    ctx.beginPath(); ctx.moveTo(gx, r.y); ctx.lineTo(gx, r.y + r.h); ctx.stroke();
  }
  for (let gy = r.y; gy < r.y + r.h; gy += gs) {
    ctx.beginPath(); ctx.moveTo(r.x, gy); ctx.lineTo(r.x + r.w, gy); ctx.stroke();
  }

  // Заголовок карты
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = "bold 28px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "#5a4226";
  ctx.fillText("КАРТА БЕРЕГА ОЗЕРА", r.x + r.w / 2, r.y + 46);

  // ---- Содержимое карты (рисуется в координатах бумаги) ----
  ctx.save();
  ctx.beginPath();
  roundRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12, 8);
  ctx.clip();

  // Берег/дорога
  ctx.strokeStyle = "rgba(90,60,30,0.4)";
  ctx.lineWidth = 10;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.moveTo(r.x + r.w * 0.05, r.y + r.h * 0.98);
  ctx.quadraticCurveTo(r.x + r.w * 0.5, r.y + r.h * 0.7, r.x + r.w * 0.95, r.y + r.h * 0.4);
  ctx.stroke();
  ctx.setLineDash([]);

  // Озеро (верх-центр)
  drawMapLake(r);
  // Причал
  drawMapPier(r);
  // Рыболовный магазин (справа-сверху)
  drawMapFishingShop(r);
  // Обычный магазин (справа-снизу)
  drawMapStore(r);
  // Декорации: деревья, домики, мостик
  drawMapDecor(r);

  // Подсветка локации под курсором
  if (m.hover >= 0) {
    const L = MAP_LOCS[m.hover];
    const lx = r.x + L.x * r.w;
    const ly = r.y + L.y * r.h;
    const rr = L.r * Math.min(r.w, r.h) / 760 * 4.2;
    ctx.strokeStyle = "rgba(255, 220, 110, 0.95)";
    ctx.lineWidth = 5;
    ctx.shadowColor = "rgba(255, 210, 80, 0.9)";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(lx, ly, rr + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Подпись выбранной локации
    ctx.font = "bold 18px Georgia, serif";
    ctx.fillStyle = "#3f2e14";
    ctx.fillText(L.name, lx, ly - rr - 14);
  }

  // Пометки локаций (иконки меток)
  for (let i = 0; i < MAP_LOCS.length; i++) {
    const L = MAP_LOCS[i];
    const lx = r.x + L.x * r.w;
    const ly = r.y + L.y * r.h;
    drawMapPin(lx, ly, i === m.hover);
  }

  ctx.restore();

  // ---- FPV-руки держат лист карты по бокам ----
  drawMapHands(r, e);

  // Подсказка внизу
  ctx.textAlign = "center";
  ctx.font = "bold 13px Segoe UI, Arial";
  ctx.fillStyle = "rgba(255, 235, 190, 0.9)";
  ctx.fillText("Клик по локации — перейти · ESC — свернуть карту", r.x + r.w / 2, H - 16);

  ctx.restore();
}

function drawMapLake(r) {
  // Вода озера
  const lx = r.x + MAP_LOCS[0].x * r.w;
  const ly = r.y + MAP_LOCS[0].y * r.h;
  const rr = MAP_LOCS[0].r * Math.min(r.w, r.h) / 760 * 4.2;
  const grad = ctx.createRadialGradient(lx, ly, 4, lx, ly, rr * 1.5);
  grad.addColorStop(0, "#7fb2d6");
  grad.addColorStop(1, "#4f7fa3");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(lx, ly, rr * 1.5, rr * 1.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(40,70,95,0.7)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // волны
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(lx - rr * 0.8 + k * 12, ly - rr * 0.3 + k * 9);
    ctx.quadraticCurveTo(lx - rr * 0.6 + k * 12, ly - rr * 0.42 + k * 9, lx - rr * 0.4 + k * 12, ly - rr * 0.3 + k * 9);
    ctx.stroke();
  }
}

function drawMapPier(r) {
  const lx = r.x + MAP_LOCS[0].x * r.w;
  const ly = r.y + MAP_LOCS[0].y * r.h;
  ctx.strokeStyle = "#7a5a38";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(lx + 8, ly - 10);
  ctx.lineTo(lx + 70, ly - 24);
  ctx.stroke();
  // настил
  ctx.fillStyle = "#8a6a42";
  roundRect(lx + 60, ly - 34, 34, 12, 3);
  ctx.fill();
  ctx.strokeStyle = "#5c3f22";
  ctx.lineWidth = 1.4;
  roundRect(lx + 60, ly - 34, 34, 12, 3);
  ctx.stroke();
}

function drawMapPin(lx, ly, hot) {
  ctx.fillStyle = hot ? "#ff3b30" : "#c83b2a";
  ctx.beginPath();
  ctx.arc(lx, ly, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hot ? "#fff2cc" : "#5a1a12";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lx, ly + 9);
  ctx.lineTo(lx - 4, ly + 14);
  ctx.lineTo(lx + 4, ly + 14);
  ctx.closePath();
  ctx.fillStyle = hot ? "#ff3b30" : "#c83b2a";
  ctx.fill();
  ctx.stroke();
  // белое пятно
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(lx - 2, ly - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawMapFishingShop(r) {
  const L = MAP_LOCS[1];
  const cx = r.x + L.x * r.w;
  const cy = r.y + L.y * r.h;
  // корпус лавки
  ctx.fillStyle = "#a0763f";
  roundRect(cx - 26, cy - 14, 52, 34, 3);
  ctx.fill();
  ctx.strokeStyle = "#5c3f22";
  ctx.lineWidth = 1.6;
  roundRect(cx - 26, cy - 14, 52, 34, 3);
  ctx.stroke();
  // крыша
  ctx.fillStyle = "#6d3f1f";
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy - 14);
  ctx.lineTo(cx, cy - 30);
  ctx.lineTo(cx + 32, cy - 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#45260f";
  ctx.stroke();
  // дверь
  ctx.fillStyle = "#4a2e14";
  roundRect(cx - 7, cy + 6, 14, 14, 2);
  ctx.fill();
  // подпись
  ctx.font = "bold 11px Segoe UI, Arial";
  ctx.fillStyle = "#3f2e14";
  ctx.textAlign = "center";
  ctx.fillText("Рыболовная", cx, cy + 36);
  ctx.font = "bold 9px Segoe UI, Arial";
  ctx.fillText("лавка", cx, cy + 48);
}

function drawMapStore(r) {
  const L = MAP_LOCS[2];
  const cx = r.x + L.x * r.w;
  const cy = r.y + L.y * r.h;
  // корпус магазина
  ctx.fillStyle = "#c98f4f";
  roundRect(cx - 26, cy - 14, 52, 34, 3);
  ctx.fill();
  ctx.strokeStyle = "#5c3f22";
  ctx.lineWidth = 1.6;
  roundRect(cx - 26, cy - 14, 52, 34, 3);
  ctx.stroke();
  // крыша
  ctx.fillStyle = "#4a5a66";
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy - 14);
  ctx.lineTo(cx, cy - 30);
  ctx.lineTo(cx + 32, cy - 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#2f3c45";
  ctx.stroke();
  // дверь и окно
  ctx.fillStyle = "#3a2c18";
  roundRect(cx - 7, cy + 6, 14, 14, 2);
  ctx.fill();
  ctx.fillStyle = "#bfe0f0";
  roundRect(cx + 12, cy - 8, 9, 9, 1);
  ctx.fill();
  // подпись
  ctx.font = "bold 11px Segoe UI, Arial";
  ctx.fillStyle = "#3f2e14";
  ctx.textAlign = "center";
  ctx.fillText("Продукты", cx, cy + 36);
  ctx.font = "bold 9px Segoe UI, Arial";
  ctx.fillText("магазин", cx, cy + 48);
}

function drawMapDecor(r) {
  // Елочки
  const trees = [
    [0.14, 0.24, 0.7], [0.2, 0.34, 0.9], [0.12, 0.5, 0.8],
    [0.5, 0.16, 0.6], [0.42, 0.24, 0.85], [0.6, 0.12, 0.5],
    [0.85, 0.9, 0.8], [0.92, 0.82, 0.6], [0.05, 0.75, 0.7],
    [0.12, 0.9, 0.9]
  ];
  for (const [tx, ty, s] of trees) {
    const x = r.x + tx * r.w;
    const y = r.y + ty * r.h;
    const h = 34 * s;
    const greens = ["#2f6b45", "#377a4d", "#3f8a55"];
    for (let tier = 2; tier >= 0; tier--) {
      const ty0 = y - h * (0.25 + 0.23 * tier);
      const ty1 = y - h * (0.02 + 0.23 * tier);
      const hw = h * (0.18 + 0.10 * (2 - tier));
      ctx.fillStyle = greens[tier];
      ctx.beginPath();
      ctx.moveTo(x, ty0);
      ctx.lineTo(x + hw, ty1);
      ctx.lineTo(x - hw, ty1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#4a3118";
    ctx.fillRect(x - 2, y - 4, 4, 4);
  }

  // Домики вдали
  const houses = [[0.3, 0.14, 0.7], [0.36, 0.2, 0.9], [0.5, 0.28, 0.75], [0.1, 0.6, 0.8]];
  for (const [hx, hy, s] of houses) {
    const x = r.x + hx * r.w;
    const y = r.y + hy * r.h;
    const w = 30 * s, hB = 22 * s;
    ctx.fillStyle = "#b08858";
    roundRect(x - w / 2, y - hB, w, hB, 2);
    ctx.fill();
    ctx.fillStyle = "#6d3f1f";
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 4, y - hB);
    ctx.lineTo(x, y - hB - 16 * s);
    ctx.lineTo(x + w / 2 + 4, y - hB);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#bfe0f0";
    roundRect(x - w * 0.18, y - hB * 0.6, 7, 7, 1);
    ctx.fill();
  }

  // Лодка у берега
  const bx = r.x + 0.4 * r.w, by = r.y + 0.55 * r.h;
  ctx.fillStyle = "#8a5a30";
  ctx.beginPath();
  ctx.moveTo(bx - 16, by);
  ctx.quadraticCurveTo(bx, by + 10, bx + 16, by);
  ctx.lineTo(bx + 12, by - 6);
  ctx.lineTo(bx - 12, by - 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#5c3a1d";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = "#4a3118";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, by - 6);
  ctx.lineTo(bx, by - 18);
  ctx.stroke();
}

// FPV-руки держат лист карты снизу по бокам
function drawMapHands(r, e) {
  if (e < 0.06) return;
  ctx.save();
  const bottom = H - 26;
  // Плечи у нижних краёв экрана; руки поднимаются наружу вверх к нижним углам листа
  drawMapArm(r.x - 18, bottom, r.x - 130, bottom - 120, r.x, bottom, -1, e);
  drawMapArm(r.x + r.w + 18, bottom, r.x + r.w + 130, bottom - 120, r.x + r.w, bottom, 1, e);
  ctx.restore();
}

// Рука: от плеча (sx,sy) через локоть (elx,ely) к кисти, держащей угол листа (tipX, tipY)
function drawMapArm(sx, sy, elx, ely, tipX, tipY, dir, e) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Тень-контур руки
  ctx.strokeStyle = "rgba(20,10,6,0.5)";
  ctx.lineWidth = 42;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(elx, ely, tipX, tipY);
  ctx.stroke();
  // рукав
  const g = ctx.createLinearGradient(sx, sy, sx, sy - 200);
  g.addColorStop(0, "#9c4a38");
  g.addColorStop(1, "#7a3026");
  ctx.strokeStyle = g;
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(elx, ely, tipX, tipY);
  ctx.stroke();
  // светлая полоса по рукаву
  ctx.strokeStyle = "rgba(255,190,150,0.45)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sx + dir * 8, sy - 8);
  ctx.quadraticCurveTo(elx + dir * 6, ely - 8, tipX, tipY);
  ctx.stroke();
  // кисть (кожная) поверх угла листа
  ctx.fillStyle = "#d9a06b";
  ctx.strokeStyle = "rgba(110,60,30,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tipX, tipY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // пальцы, сжимающие край листа
  ctx.strokeStyle = "#c98f5f";
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(tipX + (9 + i * 3) * dir, tipY - (7 + i * 2), tipX + (17 + i * 2) * dir, tipY + (1 + i));
    ctx.stroke();
  }
  ctx.restore();
}