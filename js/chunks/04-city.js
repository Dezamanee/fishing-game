// ============================================================
//  ЧАНК: 04-city — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- ВКЛАДКА ГОРОДА У ЛЕВОГО КРАЯ ----------
const CITY_TAB = { w: 132, h: 104, y: 238, collapsedX: -94, openX: 4 };

function cityTabX() {
  const s = Math.max(0, Math.min(1, game.citySlide || 0));
  const e = easeOutCubic(s);
  return CITY_TAB.collapsedX + (CITY_TAB.openX - CITY_TAB.collapsedX) * e;
}

function cityHitRect() {
  const x = cityTabX();
  return { x1: Math.max(0, x), x2: x + CITY_TAB.w, y1: CITY_TAB.y, y2: CITY_TAB.y + CITY_TAB.h };
}

function pointInCityTab(pt) {
  const r = cityHitRect();
  return pt.x >= r.x1 && pt.x <= r.x2 && pt.y >= r.y1 && pt.y <= r.y2;
}

function drawCityIcon(cx, cy) {
  ctx.save();
  ctx.fillStyle = "#10232b";
  roundRect(cx - 17, cy - 21, 34, 42, 6);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2;
  roundRect(cx - 17, cy - 21, 34, 42, 6);
  ctx.stroke();
  ctx.fillStyle = "#2c4a3a";
  ctx.fillRect(cx - 14, cy + 13, 28, 4);
  // домики по бокам
  ctx.fillStyle = "#d8c08e";
  ctx.fillRect(cx - 13, cy + 5, 8, 9);
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 5);
  ctx.lineTo(cx - 9, cy + 0);
  ctx.lineTo(cx - 3, cy + 5);
  ctx.closePath();
  ctx.fillStyle = "#b5563e";
  ctx.fill();
  ctx.fillStyle = "#d8c08e";
  ctx.fillRect(cx + 5, cy + 6, 9, 8);
  ctx.beginPath();
  ctx.moveTo(cx + 3, cy + 6);
  ctx.lineTo(cx + 9.5, cy + 2);
  ctx.lineTo(cx + 16, cy + 6);
  ctx.closePath();
  ctx.fillStyle = "#b5563e";
  ctx.fill();
  // церковь с золотым куполом
  ctx.fillStyle = "#efe6cf";
  ctx.fillRect(cx - 4, cy - 2, 8, 16);
  ctx.fillStyle = "#e0b24a";
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx, cy - 14);
  ctx.moveTo(cx - 2.5, cy - 12);
  ctx.lineTo(cx + 2.5, cy - 12);
  ctx.stroke();
  ctx.fillStyle = "#ffd86b";
  ctx.fillRect(cx - 1.5, cy + 3, 3, 5);
  ctx.fillStyle = "#1c2f3a";
  ctx.fillRect(cx - 11, cy + 9, 2, 3);
  ctx.fillRect(cx + 8, cy + 9, 2, 3);
  ctx.restore();
}

function drawCityTab() {
  const x = cityTabX(), y = CITY_TAB.y, w = CITY_TAB.w, h = CITY_TAB.h;
  const hover = game.cityHover && game.state === "idle";
  ctx.save();
  ctx.fillStyle = "rgba(5, 14, 20, 0.35)";
  roundRect(x + 5, y + 6, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#2f1d10";
  roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(x + 3, y + 3, w - 6, h - 6, 10);
  ctx.fill();
  ctx.fillStyle = "#3a2614";
  roundRect(x + 7, y + 7, w - 14, h - 14, 8);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hover ? "rgba(255, 226, 140, 0.95)" : "rgba(200, 149, 87, 0.55)";
  roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 11);
  ctx.stroke();

  const labelA = Math.max(0, Math.min(1, ((game.citySlide || 0) - 0.35) / 0.45));
  if (labelA > 0.02) {
    ctx.globalAlpha = labelA;
    ctx.textAlign = "center";
    ctx.fillStyle = "#f0dcb0";
    ctx.font = "bold 15px Segoe UI, Arial";
    ctx.fillText("ГОРОД", x + 48, y + 49);
    ctx.fillStyle = "#c9e2d2";
    ctx.font = "11px Segoe UI, Arial";
    ctx.fillText("клик — уйти", x + 47, y + 70);
    ctx.globalAlpha = 1;
  }
  const cx = x + w - 24, cy = y + h / 2;
  drawCityIcon(cx, cy);
  ctx.restore();
}
