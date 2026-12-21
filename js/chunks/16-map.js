// ============================================================
//  ЧАНК: 16-map — карта локаций «Рыбалка»
//  Карта деревни «Одэро»: assets/map/map-odero-3d-houses.png (320x200),
//  руки (assets/map/hands-overlay.png) рисуются ЗА картой и выступают
//  за её края, поверх — рамка и уменьшенные иконки из
//  assets/map/icons-sheet.png (кадры 40x40: shop-fish, shop-fish-hover,
//  shop-grocery, shop-grocery-hover, bus-stop, bus-stop-hover).
//  Рисуется 1:1 без сглаживания, масштаб только целым множителем.
// ============================================================
const mapBgImg = new Image();
let mapBgReady = false;
mapBgImg.onload = () => { mapBgReady = true; };
mapBgImg.onerror = () => { mapBgReady = false; };
mapBgImg.src = "assets/map/map-odero-3d-houses.png";

const mapHandsImg = new Image();
let mapHandsReady = false;
mapHandsImg.onload = () => { mapHandsReady = true; };
mapHandsImg.onerror = () => { mapHandsReady = false; };
mapHandsImg.src = "assets/map/hands-overlay.png";

const mapIconsImg = new Image();
let mapIconsReady = false;
mapIconsImg.onload = () => { mapIconsReady = true; };
mapIconsImg.onerror = () => { mapIconsReady = false; };
mapIconsImg.src = "assets/map/icons-sheet.png";

const MAP_IMG_W = 320, MAP_IMG_H = 200;
const MAP_ICON_FRAME = 40;                         // размер кадра в icons-sheet.png
const MAP_ICON_SIZE = 24;                          // размер иконки на карте (было 40 — крупно)
const MAP_ICON_ANCHOR = { x: MAP_ICON_SIZE / 2, y: MAP_ICON_SIZE * 0.9 }; // низ по центру
const MAP_FRAME = 10;                              // толщина рамки вокруг карты, px экрана

// Локации на карте (координаты в пикселях карты 320x200, L.x/L.y — точка якоря иконки).
// frame / hoverFrame — кадры в icons-sheet.png: 0 shop-fish, 1 shop-fish-hover,
// 2 shop-grocery, 3 shop-grocery-hover, 4 bus-stop, 5 bus-stop-hover.
const MAP_LOCS = [
  { id: "fishing", name: "Рыболовный магазин", frame: 0, hoverFrame: 1, x: 63, y: 54 },
  { id: "store", name: "Магазин «Продукты»", frame: 2, hoverFrame: 3, x: 184, y: 44 },
  { id: "bus", name: "Автобусная остановка", frame: 4, hoverFrame: 5, x: 249, y: 80 },
  { id: "lake", name: "Озеро · причал", zone: { x: 8, y: 100, w: 152, h: 96 } }
];

// ---------- СОСТОЯНИЕ КАРТЫ ----------
function openMap() {
  game.map = { t: 0, rising: true, hover: -1, target: null };
  closePocketInstant();
}

// Убрать карту: она плавно уезжает вниз с текущей высоты (не исчезает мгновенно)
function closeMap() {
  const m = game.map;
  if (!m || !m.rising) return;
  m.rising = false;
  m.hover = -1;
}

const MAP_RISE_SPEED = 1.35; // выезд карты снизу вверх (t в секундах)
const MAP_FALL_SPEED = 2.2;  // убирание карты вниз — быстрее подъёма

// Обновление анимации (вызывается из update-цикла)
function updateMap(dt) {
  const m = game.map;
  if (!m) return;
  if (m.rising) m.t = Math.min(1, m.t + dt * MAP_RISE_SPEED);
  else m.t = Math.max(0, m.t - dt * MAP_FALL_SPEED);
  if (m.t <= 0 && !m.rising) {
    const target = m.target;
    game.map = null;
    // карта уехала — выполняем отложенный переход
    if (target != null) mapGoToNow(target);
  }
}

// Экранная область карты: целочисленный масштаб, выезд снизу вверх
function mapScreenRect() {
  const m = game.map;
  const e = m ? easeOutCubic(m.t) : 1;
  const scale = Math.max(1, Math.min(Math.floor(W / MAP_IMG_W), Math.floor(H / MAP_IMG_H)));
  const w = MAP_IMG_W * scale, h = MAP_IMG_H * scale;
  const x = Math.round((W - w) / 2);
  const baseY = Math.round((H - h) / 2);
  const y = Math.round(baseY + (1 - e) * (H + 24));
  return { x, y, w, h, scale, e };
}

// Локация под курсором: индекс в MAP_LOCS или -1 (пока карта поднимается или уже убирается — -1)
function mapLocIdAt(pt) {
  const m = game.map;
  if (!m || !m.rising || m.t < 0.6) return -1;
  const r = mapScreenRect();
  if (pt.x < r.x || pt.x > r.x + r.w || pt.y < r.y || pt.y > r.y + r.h) return -1;
  const mx = (pt.x - r.x) / r.scale;
  const my = (pt.y - r.y) / r.scale;
  for (let i = 0; i < MAP_LOCS.length; i++) {
    const L = MAP_LOCS[i];
    if (L.zone) {
      const z = L.zone;
      if (mx >= z.x && mx <= z.x + z.w && my >= z.y && my <= z.y + z.h) return i;
    } else {
      const pad = 3;
      const x0 = L.x - MAP_ICON_ANCHOR.x - pad, y0 = L.y - MAP_ICON_ANCHOR.y - pad;
      if (mx >= x0 && mx <= x0 + MAP_ICON_SIZE + pad * 2 && my >= y0 && my <= y0 + MAP_ICON_SIZE + pad * 2) return i;
    }
  }
  return -1;
}

function pointInMap(pt) {
  const m = game.map;
  if (!m) return false;
  const r = mapScreenRect();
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

// Клик по локации: карта сначала убирается вниз, затем updateMap вызовет mapGoToNow
function mapGoTo(idx) {
  const L = MAP_LOCS[idx];
  const m = game.map;
  if (!L || !m || !m.rising) return;
  m.rising = false;
  m.hover = -1;
  m.target = idx;
}

// Переход по карте: персонаж идёт к локации с анимацией пути
function mapGoToNow(idx) {
  const L = MAP_LOCS[idx];
  if (!L) return;
  game.map = null;
  game.mapTarget = null;
  // Из магазинов: сначала выходим в деревню, затем autoTravelFromVillage доведёт до цели
  if (game.scene === "shop" && shopCanExit()) {
    if (L.id === "fishing") { showMessage("Вы уже в рыболовной лавке", "#ffe2a0", 1.6); return; }
    game.mapTarget = L.id;
    startShopExit();
    return;
  }
  if (game.scene === "store" && storeCanExit()) {
    if (L.id === "store") { showMessage("Вы уже в магазине «Продукты»", "#ffe2a0", 1.6); return; }
    game.mapTarget = L.id;
    startStoreExit();
    return;
  }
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
  } else if (L.id === "bus") {
    if (game.scene === "fishing" && game.state === "idle") {
      startCityLeave(); // уехать в город
    } else if (game.scene === "village" && game.village && game.village.phase === "idle") {
      showMessage("Автобус в город приедет позже", "#ffe2a0", 1.6);
    }
  }
}

// Дойдя до деревни с карты, автоматически идти к выбранной локации
function autoTravelFromVillage() {
  const t = game.mapTarget;
  if (!t) return;
  game.mapTarget = null;
  if (t === "fishing") startVillageLeave();
  else if (t === "store") startVillageToStore();
  else if (t === "lake") startVillageToLake();
  else if (t === "bus") showMessage("Автобус в город приедет позже", "#ffe2a0", 1.6);
}

// ---------- ОТРИСОВКА КАРТЫ ----------
// Руки держат карту СЗАДИ: оверлей 320x200 увеличивается и сдвигается наружу,
// а карта с рамкой рисуется поверх него.
function drawMapHands(r) {
  if (!mapHandsReady) return;
  const hs = 1.22; // руки крупнее карты
  const out = 10;  // на сколько пикселей карты руки выступают за её левый/правый край
  const dw = Math.round(160 * hs * r.scale);
  const dh = Math.round(200 * hs * r.scale);
  const dy = Math.round(r.y + (100 - 100 * hs) * r.scale);
  const dxL = Math.round(r.x + (160 - 160 * hs - out) * r.scale);
  const dxR = Math.round(r.x + (160 + out) * r.scale);
  ctx.drawImage(mapHandsImg, 0, 0, 160, 200, dxL, dy, dw, dh);
  ctx.drawImage(mapHandsImg, 160, 0, 160, 200, dxR, dy, dw, dh);
}

// Деревянная рамка вокруг карты
function drawMapFrame(r) {
  const t = MAP_FRAME;
  const fx = r.x - t, fy = r.y - t, fw = r.w + t * 2, fh = r.h + t * 2;
  // тень
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  roundRect(fx + 4, fy + 7, fw, fh, 12);
  ctx.fill();
  // основа
  ctx.fillStyle = "#3a2614";
  roundRect(fx, fy, fw, fh, 10);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(fx + 2, fy + 2, fw - 4, fh - 4, 8);
  ctx.fill();
  // скосы: сверху светлее, снизу темнее
  ctx.strokeStyle = "rgba(255, 222, 160, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(fx + 8, fy + 3);
  ctx.lineTo(fx + fw - 8, fy + 3);
  ctx.stroke();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.moveTo(fx + 8, fy + fh - 3);
  ctx.lineTo(fx + fw - 8, fy + fh - 3);
  ctx.stroke();
  // золотая внутренняя окантовка
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 1.5;
  roundRect(fx + 6, fy + 6, fw - 12, fh - 12, 5);
  ctx.stroke();
  // заклёпки по углам
  const rivets = [
    [fx + 5, fy + 5], [fx + fw - 5, fy + 5],
    [fx + 5, fy + fh - 5], [fx + fw - 5, fy + fh - 5]
  ];
  for (const [px, py] of rivets) {
    ctx.fillStyle = "#2a180b";
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e6bd72";
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMap() {
  const m = game.map;
  if (!m) return;
  const r = mapScreenRect();
  const e = r.e;
  ctx.save();

  // Затемнение фона (чем выше карта, тем темнее задник)
  ctx.fillStyle = `rgba(6, 12, 8, ${0.45 * e})`;
  ctx.fillRect(0, 0, W, H);

  ctx.imageSmoothingEnabled = false;

  // Руки — позади карты, видны только снаружи её краёв
  drawMapHands(r);

  // Рамка
  drawMapFrame(r);

  // Карта 320x200 целым масштабом поверх рук и рамки
  if (mapBgReady) {
    ctx.drawImage(mapBgImg, r.x, r.y, r.w, r.h);
    ctx.strokeStyle = "rgba(16, 10, 5, 0.85)";
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
  } else {
    ctx.fillStyle = "#2f3b26";
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.textAlign = "center";
    ctx.font = "bold 18px Segoe UI, Arial";
    ctx.fillStyle = "#f4e2bb";
    ctx.fillText("Карта загружается…", r.x + r.w / 2, r.y + r.h / 2);
  }

  // Подсветка зоны озера при наведении
  if (m.hover >= 0 && MAP_LOCS[m.hover] && MAP_LOCS[m.hover].zone && e > 0.5) {
    const z = MAP_LOCS[m.hover].zone;
    ctx.strokeStyle = "rgba(255, 224, 138, 0.95)";
    ctx.lineWidth = 6;
    ctx.shadowColor = "rgba(255, 210, 80, 0.8)";
    ctx.shadowBlur = 16;
    roundRect(r.x + z.x * r.scale, r.y + z.y * r.scale, z.w * r.scale, z.h * r.scale, 16);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Уменьшенные иконки локаций: якорь — низ по центру; при наведении hover-кадр
  if (mapIconsReady) {
    for (let i = 0; i < MAP_LOCS.length; i++) {
      const L = MAP_LOCS[i];
      if (L.zone) continue;
      const fr = m.hover === i ? L.hoverFrame : L.frame;
      const fs = Math.round(MAP_ICON_SIZE * r.scale);
      const dx = Math.round(r.x + (L.x - MAP_ICON_ANCHOR.x) * r.scale);
      const dy = Math.round(r.y + (L.y - MAP_ICON_ANCHOR.y) * r.scale);
      // лёгкая тень под иконкой
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.beginPath();
      ctx.ellipse(dx + fs / 2, dy + fs * 0.94, fs * 0.34, fs * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(mapIconsImg, fr * MAP_ICON_FRAME, 0, MAP_ICON_FRAME, MAP_ICON_FRAME, dx, dy, fs, fs);
    }
  }

  // Подпись локации под курсором
  if (m.hover >= 0 && MAP_LOCS[m.hover]) {
    const L = MAP_LOCS[m.hover];
    let cx, cy;
    if (L.zone) {
      cx = r.x + (L.zone.x + L.zone.w / 2) * r.scale;
      cy = r.y + L.zone.y * r.scale - 12;
    } else {
      cx = r.x + L.x * r.scale;
      cy = r.y + (L.y - MAP_ICON_ANCHOR.y) * r.scale - 14;
    }
    ctx.font = "bold 16px Segoe UI, Arial";
    const tw = ctx.measureText(L.name).width;
    ctx.fillStyle = "rgba(10, 20, 30, 0.86)";
    roundRect(cx - tw / 2 - 12, cy - 22, tw + 24, 28, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 226, 140, 0.85)";
    ctx.lineWidth = 1.4;
    roundRect(cx - tw / 2 - 12, cy - 22, tw + 24, 28, 8);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe8b0";
    ctx.fillText(L.name, cx, cy - 2);
  }

  // Подсказка внизу
  ctx.textAlign = "center";
  ctx.font = "bold 13px Segoe UI, Arial";
  ctx.fillStyle = "rgba(255, 235, 190, 0.9)";
  ctx.fillText("Клик по локации — перейти · ESC — свернуть карту", W / 2, Math.min(H - 12, r.y + r.h + 22));

  ctx.restore();
}
