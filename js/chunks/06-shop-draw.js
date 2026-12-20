// ============================================================
//  ЧАНК: 06-shop-draw — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- ОТРИСОВКА МАГАЗИНА ----------
// Осветление/затемнение hex-цвета для бликов и теней бланка удочки
function shadeColor(hex, k) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return hex || "#b98a4e";
  const n = parseInt(m[1], 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r * k)));
  g = Math.max(0, Math.min(255, Math.round(g * k)));
  b = Math.max(0, Math.min(255, Math.round(b * k)));
  return "rgb(" + r + "," + g + "," + b + ")";
}
function drawShopItemIcon(item, cx, cy, scale, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  const sc = scale == null ? 1 : scale;
  ctx.scale(sc, sc);
  const outline = "#3a2a1c";
  ctx.lineJoin = "round";

  if (item.kind === "bait") {
    ctx.fillStyle = "#d9b87d";
    ctx.strokeStyle = "#6b4a29";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(12, -14);
    ctx.lineTo(17, 15);
    ctx.quadraticCurveTo(0, 20, -17, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8a6338";
    roundRect(-10, -19, 20, 6, 2);
    ctx.fill();
    ctx.strokeStyle="#4d321b"; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(-7,-13); ctx.lineTo(-2,-8); ctx.moveTo(7,-13); ctx.lineTo(2,-8); ctx.stroke();
    ctx.fillStyle="#b88748";
    for (const [gx, gy] of [[-8,6],[4,-2],[8,10],[-3,12],[0,1]]) {
      ctx.beginPath(); ctx.arc(gx, gy, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle="#f2ddb0";
    ctx.beginPath(); ctx.ellipse(0, 3, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle="#8a5a2a";
    ctx.beginPath(); ctx.moveTo(7,3); ctx.lineTo(12,0); ctx.lineTo(12,6); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#5a3a20";
    ctx.beginPath(); ctx.arc(-4, 2.5, 1, 0, Math.PI * 2); ctx.fill();
  } else if (item.kind === "hook") {
    // Маленький металлический крючок без огромной картонной упаковки
    ctx.strokeStyle = "#56606a";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(2, 5);
    ctx.arc(-2.5, 5, 4.5, 0, Math.PI, false);
    ctx.lineTo(-7, 1.5);
    ctx.stroke();
    ctx.strokeStyle = "#d8e2e8";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(1.1, -5.5);
    ctx.lineTo(1.1, 4);
    ctx.arc(-2.5, 5, 3.3, 0.15, 2.4, false);
    ctx.stroke();
    ctx.strokeStyle = "#56606a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 1.5);
    ctx.lineTo(-4.2, -0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(2, -9, 2.2, 0, Math.PI * 2);
    ctx.stroke();
    if (item.n) {
      ctx.fillStyle = "#b2432e";
      ctx.beginPath();
      ctx.arc(8, -8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 5px Segoe UI, Arial";
      ctx.fillText(String(item.n), 8, -7.5);
      ctx.textBaseline = "alphabetic";
    }
  } else if (item.kind === "rod") {
    // Удочка той же формы, что у рыбака в игре: изогнутое удилище-дуга
    // с тёмным контуром, бликом, колечками-секциями и светлым кончиком.
    // Цвет бланка берётся из товара (item.color).
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const body = item.color || "#b98a4e";
    const light = shadeColor(body, 1.45);
    const dark = shadeColor(body, 0.55);
    const grip = "#5f3f22";
    // удилище: квадратичная дуга от рукояти (низ-слева) к кончику (верх-справа),
    // слегка поднято в середине — как удочка при хранении/переноске
    const p0 = { x: -20, y: 18 };   // рукоять
    const p1 = { x: 2, y: -6 };     // контрольная точка изгиба
    const p2 = { x: 20, y: -20 };   // кончик
    const curve = () => {
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
    };
    // тёмный контур
    curve();
    ctx.strokeStyle = "#3a2513";
    ctx.lineWidth = 5.5;
    ctx.stroke();
    // бланк
    curve();
    ctx.strokeStyle = body;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    // светлый блик по верхней стороне (от солнца справа-сверху)
    curve();
    ctx.strokeStyle = light;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    // колечки-секции вдоль удилища
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.4;
    for (const t of [0.2, 0.42, 0.64]) {
      const q = 1 - t;
      const bx = q * q * p0.x + 2 * q * t * p1.x + t * t * p2.x;
      const by = q * q * p0.y + 2 * q * t * p1.y + t * t * p2.y;
      ctx.beginPath();
      ctx.arc(bx, by, 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // кончик со светлой точкой
    ctx.fillStyle = "#f4e3bd";
    ctx.beginPath();
    ctx.arc(p2.x, p2.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6b4524";
    ctx.beginPath();
    ctx.arc(p2.x, p2.y, 0.9, 0, Math.PI * 2);
    ctx.fill();
    // рукоять у основания с катушкой
    ctx.strokeStyle = grip;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-21, 19);
    ctx.lineTo(-12, 10);
    ctx.stroke();
    ctx.fillStyle = "#c9b27a";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-15, 15, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (item.kind === "cap") {
    ctx.fillStyle = item.color || "#647c3d";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 5);
    ctx.quadraticCurveTo(-14, -14, 2, -14);
    ctx.quadraticCurveTo(14, -14, 16, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, 2);
    ctx.quadraticCurveTo(23, 2, 21, 10);
    ctx.quadraticCurveTo(13, 12, 2, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d9b04a";
    ctx.beginPath();
    ctx.arc(1, -14, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,22,12,0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1, -12);
    ctx.lineTo(1, 4);
    ctx.stroke();
  } else if (item.kind === "hat") {
    ctx.fillStyle = item.color || "#e2c277";
    ctx.strokeStyle = "#5a4325";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 8, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-11, 7);
    ctx.quadraticCurveTo(-12, -12, 0, -15);
    ctx.quadraticCurveTo(12, -12, 11, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8a3b2a";
    ctx.fillRect(-11, 2, 22, 4);
    ctx.strokeStyle = "rgba(90,60,25,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-16, 8); ctx.quadraticCurveTo(0, 11, 16, 8);
    ctx.moveTo(-8, -2); ctx.quadraticCurveTo(0, 1, 8, -2);
    ctx.stroke();
  } else if (item.kind === "shirt") {
    ctx.fillStyle = item.color || "#b2432e";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -15); ctx.lineTo(-21, -9); ctx.lineTo(-17, 2); ctx.lineTo(-10, 0);
    ctx.lineTo(-10, 17); ctx.lineTo(10, 17); ctx.lineTo(10, 0);
    ctx.lineTo(17, 2); ctx.lineTo(21, -9); ctx.lineTo(10, -15);
    ctx.quadraticCurveTo(0, -7, -10, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(35,18,10,0.35)";
    ctx.lineWidth = 1.2;
    for (const lx of [-4, 3]) { ctx.beginPath(); ctx.moveTo(lx, -8); ctx.lineTo(lx, 16); ctx.stroke(); }
    for (const ly of [-2, 5, 12]) { ctx.beginPath(); ctx.moveTo(-9, ly); ctx.lineTo(9, ly); ctx.stroke(); }
    ctx.fillStyle = "#efe4ce";
    ctx.beginPath(); ctx.moveTo(-5, -15); ctx.lineTo(0, -8); ctx.lineTo(5, -15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f0dca8";
    for (const by of [-3, 4, 11]) { ctx.beginPath(); ctx.arc(0, by, 1.2, 0, Math.PI * 2); ctx.fill(); }
  } else if (item.kind === "tshirt") {
    ctx.fillStyle = item.color || "#efeae0";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, -15); ctx.lineTo(-21, -7); ctx.lineTo(-17, 0); ctx.lineTo(-10, -3);
    ctx.lineTo(-10, 17); ctx.lineTo(10, 17); ctx.lineTo(10, -3);
    ctx.lineTo(17, 0); ctx.lineTo(21, -7); ctx.lineTo(9, -15);
    ctx.quadraticCurveTo(0, -8, -9, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#6b5f50";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -14);
    ctx.quadraticCurveTo(0, -7, 5, -14);
    ctx.stroke();
    ctx.fillStyle = "#4f7a8c";
    ctx.beginPath();
    ctx.ellipse(0, 4, 5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath(); ctx.moveTo(4,4); ctx.lineTo(7,1); ctx.lineTo(7,7); ctx.closePath(); ctx.fill();
  } else if (item.kind === "raincoat") {
    ctx.fillStyle = item.color || "#e2c03a";
    ctx.strokeStyle = "#5a4a1c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -13);
    ctx.quadraticCurveTo(-12, -22, 0, -22);
    ctx.quadraticCurveTo(12, -22, 8, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -13); ctx.lineTo(-19, -6); ctx.lineTo(-16, 2); ctx.lineTo(-12, 0);
    ctx.lineTo(-16, 18); ctx.lineTo(16, 18); ctx.lineTo(12, 0);
    ctx.lineTo(16, 2); ctx.lineTo(19, -6); ctx.lineTo(8, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(40,35,15,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, -14, 5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5a4a1c";
    for (const by of [-5, 2, 9]) {
      ctx.beginPath(); ctx.arc(0, by, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "rgba(60,50,15,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, 16); ctx.lineTo(8, 16); ctx.stroke();
  } else if (item.kind === "pants") {
    ctx.fillStyle = item.color || "#3f5877";
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -15);
    ctx.lineTo(12, -15);
    ctx.lineTo(13, 2);
    ctx.lineTo(10, 18);
    ctx.lineTo(2, 18);
    ctx.lineTo(0, 2);
    ctx.lineTo(-2, 18);
    ctx.lineTo(-10, 18);
    ctx.lineTo(-13, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#6b4a2c";
    ctx.fillRect(-12, -15, 24, 4);
    ctx.fillStyle = "#d9b04a";
    ctx.fillRect(-2, -15, 4, 4);
    ctx.strokeStyle = "rgba(20,30,40,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, -10); ctx.lineTo(-7, 16);
    ctx.moveTo(7, -10); ctx.lineTo(7, 16);
    ctx.stroke();
  } else if (item.kind === "chair") {
    if (item.style === "folding") {
      ctx.strokeStyle = "#6d747c";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-12, 18); ctx.lineTo(10, -2);
      ctx.moveTo(12, 18); ctx.lineTo(-10, -2);
      ctx.stroke();
      ctx.fillStyle = "#b5563e";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      roundRect(-15, -2, 30, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, -2);
      ctx.quadraticCurveTo(-9, -19, 2, -19);
      ctx.quadraticCurveTo(12, -19, 12, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.lineCap = "round";
      ctx.strokeStyle = "#3f2612";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-11, -19); ctx.lineTo(-11, 18);
      ctx.moveTo(11, -19); ctx.lineTo(11, 18);
      ctx.moveTo(-13, 8); ctx.lineTo(-13, 18);
      ctx.moveTo(13, 8); ctx.lineTo(13, 18);
      ctx.stroke();
      ctx.strokeStyle = "#c99055";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-11, -19); ctx.lineTo(-11, 18);
      ctx.moveTo(11, -19); ctx.lineTo(11, 18);
      ctx.moveTo(-13, 8); ctx.lineTo(-13, 18);
      ctx.moveTo(13, 8); ctx.lineTo(13, 18);
      ctx.stroke();
      ctx.fillStyle = "#cf9a5f";
      ctx.strokeStyle = "#3f2612";
      ctx.lineWidth = 2;
      roundRect(-15, 1, 30, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#3f2612";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-9, -16); ctx.lineTo(9, -16);
      ctx.moveTo(-9, -10); ctx.lineTo(9, -10);
      ctx.stroke();
      ctx.strokeStyle = "#e0af72";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-9, -16); ctx.lineTo(9, -16);
      ctx.moveTo(-9, -10); ctx.lineTo(9, -10);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShopkeeper() {
  const t = game.time || 0;
  const sp = game.shop;
  const bob = Math.sin(t * 1.6) * 1.2;
  const selling = sp && sp.phase === "sell";
  const nod = selling ? Math.sin(Math.min(1, sp.t / 1.6) * Math.PI * 2) * 3 : 0;
  const cx = 1200, cy = 352 + bob, hy = cy + nod;
  ctx.save();
  // туловище за прилавком
  ctx.fillStyle = "#4d6b5b";
  roundRect(cx - 46, cy + 26, 92, 150, 24);
  ctx.fill();
  // фартук
  ctx.fillStyle = "#d8c59c";
  roundRect(cx - 31, cy + 58, 62, 120, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,70,45,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#c3ad7e";
  roundRect(cx - 14, cy + 92, 28, 22, 4);
  ctx.fill();
  // шея
  ctx.fillStyle = "#d99a6c";
  ctx.fillRect(cx - 8, cy + 16, 16, 16);
  // голова
  ctx.fillStyle = "#efbb8b";
  ctx.beginPath();
  ctx.ellipse(cx, hy, 23, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a2a20";
  ctx.lineWidth = 2;
  ctx.stroke();
  // ухо
  ctx.fillStyle = "#efbb8b";
  ctx.beginPath();
  ctx.arc(cx - 23, hy + 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // волосы у виска
  ctx.fillStyle = "#5a3c25";
  ctx.beginPath();
  ctx.arc(cx + 17, hy - 2, 7, Math.PI * 0.5, Math.PI * 1.5);
  ctx.fill();
  // кепка: купол и козырёк
  const capGrad = ctx.createLinearGradient(cx - 24, hy - 30, cx + 20, hy - 8);
  capGrad.addColorStop(0, "#6c8a55");
  capGrad.addColorStop(0.55, "#4f6b3f");
  capGrad.addColorStop(1, "#3d5431");
  ctx.fillStyle = capGrad;
  ctx.strokeStyle = "#28341f";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 25, hy - 14);
  ctx.quadraticCurveTo(cx - 20, hy - 37, cx + 2, hy - 37);
  ctx.quadraticCurveTo(cx + 22, hy - 36, cx + 24, hy - 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#405832";
  ctx.beginPath();
  ctx.ellipse(cx - 20, hy - 12, 17, 5.5, -0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#d8c59c";
  ctx.fillRect(cx - 24, hy - 17, 48, 4);
  ctx.fillStyle = "#6f8d57";
  ctx.beginPath();
  ctx.arc(cx + 1, hy - 37, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // глаза (смотрят влево, иногда моргает)
  const blink = (t % 3.7) < 0.12;
  if (blink) {
    ctx.strokeStyle = "#3a2a20";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 13, hy - 1); ctx.lineTo(cx - 5, hy - 1);
    ctx.moveTo(cx, hy - 1); ctx.lineTo(cx + 7, hy - 1);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.ellipse(cx - 9, hy - 2, 4, 3, 0, 0, Math.PI * 2); ctx.ellipse(cx + 3, hy - 2, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2a2018";
    ctx.beginPath(); ctx.arc(cx - 10.5, hy - 2, 1.7, 0, Math.PI * 2); ctx.arc(cx + 1.5, hy - 2, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  // брови
  ctx.strokeStyle = "#4a3424";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 15, hy - 8); ctx.lineTo(cx - 5, hy - 9);
  ctx.moveTo(cx - 1, hy - 9); ctx.lineTo(cx + 8, hy - 8);
  ctx.stroke();
  // нос
  ctx.fillStyle = "#d99a6c";
  ctx.beginPath();
  ctx.ellipse(cx - 10, hy + 4, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // густая борода
  const beardGrad = ctx.createLinearGradient(0, hy + 4, 0, hy + 52);
  beardGrad.addColorStop(0, "#6b4d35");
  beardGrad.addColorStop(0.6, "#573d2a");
  beardGrad.addColorStop(1, "#3e2b1d");
  ctx.fillStyle = beardGrad;
  ctx.strokeStyle = "#2f2116";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 22, hy + 6);
  ctx.quadraticCurveTo(cx - 27, hy + 28, cx - 12, hy + 43);
  ctx.quadraticCurveTo(cx - 1, hy + 54, cx + 13, hy + 41);
  ctx.quadraticCurveTo(cx + 25, hy + 27, cx + 21, hy + 6);
  ctx.quadraticCurveTo(cx + 11, hy + 20, cx, hy + 18);
  ctx.quadraticCurveTo(cx - 11, hy + 20, cx - 22, hy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // проседь в бороде
  ctx.strokeStyle = "rgba(190, 175, 150, 0.45)";
  ctx.lineWidth = 1.3;
  for (const [bx, by, ex, ey] of [[-14, 18, -13, 34], [-4, 24, -3, 42], [6, 22, 5, 39], [14, 15, 12, 30]]) {
    ctx.beginPath();
    ctx.moveTo(cx + bx, hy + by);
    ctx.quadraticCurveTo(cx + (bx + ex) / 2 - 2, hy + (by + ey) / 2, cx + ex, hy + ey);
    ctx.stroke();
  }
  // усы и улыбка поверх бороды
  ctx.strokeStyle = "#c9bfa9";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 16, hy + 9);
  ctx.quadraticCurveTo(cx - 6, hy + 14, cx + 6, hy + 8);
  ctx.stroke();
  ctx.strokeStyle = "#2f2116";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 8, hy + 16);
  ctx.quadraticCurveTo(cx - 1, hy + 20, cx + 5, hy + 15);
  ctx.stroke();
  ctx.restore();
}

// Прайс-лист на стене: базовая цена за килограмм и множители по размеру
function drawShopPriceBoard() {
  const x = 270, y = 234, w = 594, h = 302;
  ctx.save();
  ctx.fillStyle = "rgba(20, 12, 6, 0.25)";
  roundRect(x + 6, y + 8, w, h, 10);
  ctx.fill();
  ctx.fillStyle = "#3a2614";
  roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(x + 5, y + 5, w - 10, h - 10, 7);
  ctx.fill();
  const paper = ctx.createLinearGradient(0, y + 12, 0, y + h - 12);
  paper.addColorStop(0, "#f3e4c2");
  paper.addColorStop(0.55, "#e5cfa4");
  paper.addColorStop(1, "#d3b787");
  ctx.fillStyle = paper;
  roundRect(x + 12, y + 12, w - 24, h - 24, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 58, 29, 0.45)";
  ctx.lineWidth = 1.5;
  roundRect(x + 12, y + 12, w - 24, h - 24, 4);
  ctx.stroke();
  // шапка доски
  ctx.fillStyle = "#5a3a20";
  roundRect(x + 12, y + 12, w - 24, 36, 4);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 17px Segoe UI, Arial";
  ctx.fillStyle = "#f3dfb2";
  ctx.fillText("СКУПКА РЫБЫ · ЦЕНЫ ЗА КГ", x + w / 2, y + 31);
  ctx.textBaseline = "alphabetic";
  // строки с видами рыб
  const startY = y + 58, rowH = 38;
  C.fish.forEach((f, i) => {
    const ry = startY + i * rowH;
    if (i > 0) {
      ctx.strokeStyle = "rgba(105, 72, 38, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 28, ry);
      ctx.lineTo(x + w - 28, ry);
      ctx.stroke();
    }
    drawFishIcon(x + 48, ry + 15, 54, 30, f.color, 1, 0, 0);
    ctx.textAlign = "left";
    ctx.font = "bold 17px Segoe UI, Arial";
    ctx.fillStyle = "#382415";
    ctx.fillText(f.name, x + 88, ry + 16);
    ctx.font = "11px Segoe UI, Arial";
    ctx.fillStyle = "#7a5a3a";
    ctx.fillText(`${f.minWeight.toFixed(2)}–${f.maxWeight.toFixed(2)} кг`, x + 88, ry + 31);
    ctx.textAlign = "right";
    ctx.font = "bold 17px Segoe UI, Arial";
    ctx.fillStyle = "#6b2d1c";
    ctx.fillText(`${f.price} ₽/кг`, x + w - 26, ry + 21);
  });
  // примечание о размере
  ctx.strokeStyle = "rgba(105, 72, 38, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 254);
  ctx.lineTo(x + w - 28, y + 254);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "bold 11.5px Segoe UI, Arial";
  ctx.fillStyle = "#5c4026";
  ctx.fillText("Размер: мелкая ×0.8 · средняя ×1.0 · крупная ×1.25 · трофейная ×1.6", x + w / 2, y + 276);
  ctx.restore();
}

function drawShopShelves(sp) {
  const categoryNames = ["СНАСТИ", "УДОЧКИ · КЕПКИ", "ШЛЯПЫ · ОДЕЖДА", "ОДЕЖДА · СТУЛЬЯ"];
  for (let u = 0; u < 4; u++) {
    const ur = shopUnitRect(u);
    ctx.fillStyle = "rgba(20, 12, 8, 0.28)";
    roundRect(ur.x + 5, ur.y + 8, ur.w, ur.h, 8);
    ctx.fill();
    ctx.fillStyle = "#3a2614";
    roundRect(ur.x, ur.y, ur.w, ur.h, 8);
    ctx.fill();
    ctx.fillStyle = "#1f140b";
    ctx.fillRect(ur.x + 5, ur.y + 22, ur.w - 10, ur.h - 28);
    ctx.fillStyle = "#7a4d28";
    ctx.fillRect(ur.x + 2, ur.y + 2, ur.w - 4, 18);
    ctx.fillStyle = "#c89557";
    ctx.fillRect(ur.x + 2, ur.y + 2, ur.w - 4, 2);
    ctx.textAlign = "center";
    ctx.font = "bold 9px Segoe UI, Arial";
    ctx.fillStyle = "#f0dcb0";
    ctx.fillText(categoryNames[u], ur.x + ur.w / 2, ur.y + 15);
    for (const shelfY of [ur.y + 134, ur.y + 254]) {
      ctx.fillStyle = "#8f6039";
      ctx.fillRect(ur.x + 4, shelfY, ur.w - 8, 7);
      ctx.fillStyle = "rgba(255, 225, 175, 0.3)";
      ctx.fillRect(ur.x + 4, shelfY, ur.w - 8, 2);
    }
  }
  if (!sp) return;
  for (const it of sp.items) {
    const r = shopSlotRect(it.slot);
    ctx.fillStyle = "#120d08";
    roundRect(r.x, r.y, r.w, r.h, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 225, 175, 0.06)";
    roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 3);
    ctx.fill();
    if (it.taken) {
      ctx.strokeStyle = "rgba(140, 180, 140, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.cx, r.y + 46, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(150, 220, 150, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(r.cx - 7, r.y + 46);
      ctx.lineTo(r.cx - 1, r.y + 52);
      ctx.lineTo(r.cx + 8, r.y + 40);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = "9px Segoe UI, Arial";
      ctx.fillStyle = "rgba(200, 220, 200, 0.45)";
      ctx.fillText("куплено", r.cx, r.y + 86);
    } else {
      const hover = game.hoverItem === it.slot && sp.phase === "idle";
      if (hover) {
        ctx.fillStyle = "rgba(255, 220, 130, 0.12)";
        roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 3);
        ctx.fill();
      }
      drawShopItemIcon(it, r.cx, r.y + 43, shopItemScale(it, "shelf"), 0);
      ctx.textAlign = "center";
      ctx.font = "bold 9.5px Segoe UI, Arial";
      ctx.fillStyle = "#efe4ce";
      ctx.fillText(it.short, r.cx, r.y + 84);
      ctx.font = "9px Segoe UI, Arial";
      ctx.fillStyle = "#c9b078";
      ctx.fillText(`${it.price} ₽`, r.cx, r.y + 99);
      if (hover) {
        ctx.strokeStyle = "rgba(255, 226, 140, 0.95)";
        ctx.lineWidth = 2.5;
        roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4);
        ctx.stroke();
      }
    }
  }
}

function drawShopPlacedItems(sp) {
  if (!sp || !sp.placed) return;
  for (const p of sp.placed) {
    const it = p.item;
    const sc = p.scale;
    if (shopItemIsChair(it)) {
      ctx.save();
      ctx.fillStyle = "rgba(20,14,8,0.28)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 18 * sc, 13 * sc, 3.2 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawShopItemIcon(it, p.x, p.y, sc, p.rot || 0);
  }
}

// Общая дверь магазинов: открывается при выходе, за ней видна улица
const DOOR_OPEN_START_X = -55;
const DOOR_CENTER_X = (108 - C.fisherman.x) / C.fisherman.scale;
function interiorDoorOpenK(offsetX) {
  const raw = (DOOR_OPEN_START_X - offsetX) / (DOOR_OPEN_START_X - DOOR_CENTER_X);
  return easeInOutQuad(Math.max(0, Math.min(1, raw)));
}
function drawInteriorDoor(openK, hover) {
  const k = Math.max(0, Math.min(1, openK || 0));
  ctx.save();
  // проём и коробка
  ctx.fillStyle = "#3b2513";
  roundRect(34, 226, 148, 328, 8);
  ctx.fill();
  // внутренность проёма / улица за дверью
  ctx.save();
  ctx.beginPath();
  roundRect(42, 234, 132, 320, 6);
  ctx.clip();
  if (k > 0.01) {
    const sky = ctx.createLinearGradient(0, 234, 0, 554);
    sky.addColorStop(0, "#c7e6f5");
    sky.addColorStop(0.55, "#e9f3da");
    sky.addColorStop(0.56, "#9bb87d");
    sky.addColorStop(1, "#7b9863");
    ctx.fillStyle = sky;
    ctx.fillRect(42, 234, 132, 320);
    ctx.fillStyle = "rgba(116, 146, 108, 0.65)";
    ctx.beginPath();
    ctx.moveTo(42, 392);
    ctx.quadraticCurveTo(108, 350, 174, 390);
    ctx.lineTo(174, 434);
    ctx.lineTo(42, 434);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d7bf92";
    ctx.beginPath();
    ctx.moveTo(82, 554);
    ctx.lineTo(98, 414);
    ctx.lineTo(122, 414);
    ctx.lineTo(150, 554);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = "#5b3d23";
    ctx.fillRect(42, 234, 132, 320);
  }
  ctx.restore();
  // дверное полотно на петле слева: при открытии поворачивается ребром
  if (k < 0.995) {
    const leafScale = 1 - 0.84 * k;
    ctx.save();
    ctx.translate(42, 0);
    ctx.scale(leafScale, 1);
    ctx.translate(-42, 0);
    ctx.fillStyle = "#7a4d28";
    roundRect(42, 234, 132, 320, 6);
    ctx.fill();
    ctx.fillStyle = "#8f5f36";
    roundRect(54, 248, 108, 132, 4);
    ctx.fill();
    ctx.fillStyle = "#6d4828";
    roundRect(54, 394, 108, 146, 4);
    ctx.fill();
    const doorGlass = ctx.createLinearGradient(0, 256, 0, 372);
    doorGlass.addColorStop(0, "#bfe0f3");
    doorGlass.addColorStop(1, "#7ca6be");
    ctx.fillStyle = doorGlass;
    roundRect(64, 258, 88, 112, 3);
    ctx.fill();
    ctx.strokeStyle = "#3a2614";
    ctx.lineWidth = 3;
    ctx.strokeRect(64, 258, 88, 112);
    ctx.beginPath();
    ctx.moveTo(108, 258);
    ctx.lineTo(108, 370);
    ctx.stroke();
    ctx.fillStyle = "#e0b24a";
    ctx.beginPath();
    ctx.arc(154, 404, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5a371c";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  // наличник поверх полотна
  ctx.fillStyle = "#6b4424";
  ctx.fillRect(34, 226, 10, 328);
  ctx.fillRect(174, 226, 8, 328);
  ctx.fillRect(34, 226, 148, 10);
  ctx.fillStyle = "rgba(255, 232, 190, 0.25)";
  ctx.fillRect(38, 230, 3, 320);
  ctx.strokeStyle = "#28170c";
  ctx.lineWidth = 2;
  roundRect(34, 226, 148, 328, 4);
  ctx.stroke();
  // табличка «ВЫХОД» над дверью
  ctx.save();
  if (hover) {
    ctx.shadowColor = "rgba(255, 222, 130, 0.9)";
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = hover ? "#476b4a" : "#2f4a34";
  roundRect(62, 194, 92, 26, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = hover ? "#ffe08a" : "#c89557";
  ctx.lineWidth = 2;
  roundRect(62, 194, 92, 26, 4);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 13px Segoe UI, Arial";
  ctx.fillStyle = "#f3e3bd";
  ctx.fillText("ВЫХОД", 108, 208);
  ctx.textBaseline = "alphabetic";
  if (hover) {
    ctx.shadowColor = "rgba(255, 222, 130, 0.9)";
    ctx.shadowBlur = 18;
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 4;
    roundRect(34, 226, 148, 328, 8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawShopScene() {
  const sp = game.shop;
  // стены
  const wall = ctx.createLinearGradient(0, 0, 0, 545);
  wall.addColorStop(0, "#cfb083");
  wall.addColorStop(0.55, "#dac39d");
  wall.addColorStop(1, "#b99a6f");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, 545);
  ctx.strokeStyle = "rgba(95, 65, 38, 0.14)";
  ctx.lineWidth = 2;
  for (let x = 24; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 44);
    ctx.lineTo(x, 534);
    ctx.stroke();
  }
  // потолочная балка
  ctx.fillStyle = "#5b3d23";
  ctx.fillRect(0, 0, W, 36);
  ctx.fillStyle = "#7a5330";
  ctx.fillRect(0, 36, W, 10);
  ctx.fillStyle = "rgba(20, 12, 6, 0.35)";
  ctx.fillRect(0, 46, W, 5);

  // вывеска над полками
  ctx.fillStyle = "#2f1d10";
  roundRect(424, 82, 372, 64, 10);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(427, 85, 366, 58, 8);
  ctx.fill();
  ctx.fillStyle = "#3a2614";
  roundRect(433, 91, 354, 46, 6);
  ctx.fill();
  ctx.strokeStyle = "#c89557";
  ctx.lineWidth = 2;
  roundRect(427, 85, 366, 58, 8);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "bold 24px Segoe UI, Arial";
  ctx.fillStyle = "#f0dcb0";
  ctx.fillText("РЫБОЛОВ · СКУПКА РЫБЫ", 610, 122);

  // дверь слева (открывается при выходе)
  drawInteriorDoor(sp ? sp.doorOpen || 0 : 0, shopCanExit() && game.shopDoorHover);
  // придверный коврик
  ctx.fillStyle = "#6d3b2c";
  ctx.beginPath();
  ctx.ellipse(150, 624, 96, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(230,200,150,0.35)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // пол
  const floor = ctx.createLinearGradient(0, 536, 0, H);
  floor.addColorStop(0, "#80603c");
  floor.addColorStop(0.5, "#6f4f2f");
  floor.addColorStop(1, "#573b22");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 536, W, H - 536);
  ctx.fillStyle = "#3f2a17";
  ctx.fillRect(0, 530, W, 8);
  ctx.strokeStyle = "rgba(45, 28, 14, 0.35)";
  ctx.lineWidth = 2;
  for (const py of [570, 612, 656, 700]) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(W, py);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(40, 25, 12, 0.22)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const px = 30 + i * 98;
    ctx.beginPath();
    ctx.moveTo(px, 570);
    ctx.lineTo(px - 16, 612);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + 42, 612);
    ctx.lineTo(px + 24, 656);
    ctx.stroke();
  }
  // ковёр в центре зала
  ctx.fillStyle = "#7d342a";
  ctx.beginPath();
  ctx.ellipse(555, 652, 220, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(235, 205, 150, 0.35)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(555, 652, 192, 27, 0, 0, Math.PI * 2);
  ctx.stroke();

  // стеллажи с товарами
  drawShopShelves(sp);

  // у двери стоит только удочка; ведро рыбак несёт с собой к прилавку
  if (sp && sp.gearPlaced) {
    const img = rigImgs.rod, part = C.fisherman.rigParts.rod;
    if (img && img.naturalWidth && part) {
      ctx.save();
      ctx.translate(SHOP_GEAR.rodX, SHOP_GEAR.rodY);
      ctx.rotate(SHOP_GEAR.rodRot);
      ctx.scale(C.fisherman.scale, C.fisherman.scale);
      ctx.translate(-RIG.grip.x, -RIG.grip.y);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, part.x, part.y, part.w, part.h);
      ctx.restore();
    }
    if (sp.bucketPlaced) drawBucketAt(SHOP_GEAR.bucketX, SHOP_GEAR.bucketBaseY, true);
  }

  // продавец за прилавком
  drawShopkeeper();

  // прилавок
  ctx.fillStyle = "rgba(20, 14, 8, 0.3)";
  ctx.beginPath();
  ctx.ellipse(1110, 650, 180, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const counterWood = ctx.createLinearGradient(0, 486, 0, 650);
  counterWood.addColorStop(0, "#8c5c34");
  counterWood.addColorStop(0.6, "#704726");
  counterWood.addColorStop(1, "#4f3119");
  ctx.fillStyle = counterWood;
  roundRect(942, 486, 338, 164, 4);
  ctx.fill();
  ctx.strokeStyle = "#3b2513";
  ctx.lineWidth = 3;
  roundRect(942, 486, 338, 164, 4);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const px = 952 + i * 110;
    ctx.fillStyle = "rgba(35, 20, 10, 0.35)";
    ctx.fillRect(px, 500, 98, 132);
    ctx.strokeStyle = "rgba(205, 155, 95, 0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(px, 500, 98, 132);
  }
  // столешница
  const topWood = ctx.createLinearGradient(0, 466, 0, 488);
  topWood.addColorStop(0, "#d4a36a");
  topWood.addColorStop(0.45, "#b5804c");
  topWood.addColorStop(1, "#855830");
  ctx.fillStyle = topWood;
  roundRect(934, 466, 346, 22, 4);
  ctx.fill();
  ctx.strokeStyle = "#3b2513";
  ctx.lineWidth = 2;
  roundRect(934, 466, 346, 22, 4);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 232, 190, 0.35)";
  ctx.fillRect(940, 469, 334, 3);

  // Объёмная 3D-касса на столешнице (стоит справа, товары кладутся левее неё)
  const regX = 1076, regY = 442, regW = 112, regH = 30;
  const regSum = sp ? (shopPlacedTotal(sp) || sp.saleTotal || 0) : 0;
  ctx.save();
  // тень на столешнице
  ctx.fillStyle = "rgba(16, 10, 6, 0.35)";
  ctx.beginPath();
  ctx.ellipse(regX + regW / 2 + 7, regY + regH + 2, regW * 0.58, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // правая боковая грань корпуса
  ctx.fillStyle = "#1f262d";
  ctx.strokeStyle = "#11161b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(regX + regW, regY + 4);
  ctx.lineTo(regX + regW + 14, regY - 5);
  ctx.lineTo(regX + regW + 14, regY + regH - 11);
  ctx.lineTo(regX + regW, regY + regH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // верхняя грань корпуса
  ctx.fillStyle = "#4d5863";
  ctx.beginPath();
  ctx.moveTo(regX, regY);
  ctx.lineTo(regX + 14, regY - 9);
  ctx.lineTo(regX + regW + 14, regY - 9);
  ctx.lineTo(regX + regW, regY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // передняя панель с денежным ящиком
  const regGrad = ctx.createLinearGradient(0, regY, 0, regY + regH);
  regGrad.addColorStop(0, "#46525e");
  regGrad.addColorStop(0.45, "#333e48");
  regGrad.addColorStop(1, "#242c33");
  ctx.fillStyle = regGrad;
  roundRect(regX, regY, regW, regH, 4);
  ctx.fill();
  ctx.strokeStyle = "#11161b";
  ctx.lineWidth = 2.2;
  roundRect(regX, regY, regW, regH, 4);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.fillRect(regX + 5, regY + 3, regW - 10, 2);
  // линия денежного ящика
  ctx.strokeStyle = "rgba(10, 14, 18, 0.75)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(regX + 5, regY + 15);
  ctx.lineTo(regX + regW - 5, regY + 15);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(regX + 5, regY + 17, regW - 10, 1);
  // утопленная ручка-выемка ящика
  ctx.fillStyle = "#151b21";
  roundRect(regX + 36, regY + 8, 40, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = "#6c7b88";
  roundRect(regX + 39, regY + 9, 34, 2, 1);
  ctx.fill();
  // замочная скважина
  ctx.fillStyle = "#c7a45a";
  ctx.beginPath();
  ctx.arc(regX + 97, regY + 9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a2014";
  ctx.fillRect(regX + 96, regY + 9, 2, 5);
  // клавиатура на наклонной верхней грани (в перспективе)
  ctx.fillStyle = "#1b2228";
  ctx.beginPath();
  ctx.moveTo(regX + 20, regY - 6);
  ctx.lineTo(regX + 74, regY - 6);
  ctx.lineTo(regX + 82, regY - 1);
  ctx.lineTo(regX + 12, regY - 1);
  ctx.closePath();
  ctx.fill();
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 5; c++) {
      const kx = regX + 17 + c * 11 + r * 1.5;
      const ky = regY - 5.5 + r * 1.7;
      ctx.fillStyle = (c === 4 && r === 0) ? "#c77b4a" : "#8d9aa6";
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.lineTo(kx + 7, ky);
      ctx.lineTo(kx + 9, ky + 1.2);
      ctx.lineTo(kx + 2, ky + 1.2);
      ctx.closePath();
      ctx.fill();
    }
  }
  // поднятый дисплей с суммой (наклонный экран в объёме)
  ctx.fillStyle = "#1a2026";
  ctx.strokeStyle = "#0d1115";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(regX + 6, 412);
  ctx.lineTo(regX + 58, 405);
  ctx.lineTo(regX + 65, 399);
  ctx.lineTo(regX + 13, 406);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2c353e";
  ctx.beginPath();
  ctx.moveTo(regX + 58, 405);
  ctx.lineTo(regX + 65, 399);
  ctx.lineTo(regX + 63, 426);
  ctx.lineTo(regX + 56, 432);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const dispGrad = ctx.createLinearGradient(regX + 8, 411, regX + 58, 431);
  dispGrad.addColorStop(0, "#314145");
  dispGrad.addColorStop(1, "#19242a");
  ctx.fillStyle = dispGrad;
  ctx.beginPath();
  ctx.moveTo(regX + 7, 412);
  ctx.lineTo(regX + 57, 406);
  ctx.lineTo(regX + 56, 431);
  ctx.lineTo(regX + 8, 438);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#9fe08a";
  ctx.beginPath();
  ctx.moveTo(regX + 11, 414.5);
  ctx.lineTo(regX + 53, 409.5);
  ctx.lineTo(regX + 52.5, 427.5);
  ctx.lineTo(regX + 11.5, 433.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.beginPath();
  ctx.moveTo(regX + 12, 415);
  ctx.lineTo(regX + 26, 413.5);
  ctx.lineTo(regX + 16, 432);
  ctx.lineTo(regX + 12, 432.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#1d3a22";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 10px Consolas, monospace";
  ctx.save();
  ctx.translate(regX + 33, 421);
  ctx.rotate(-0.12);
  ctx.fillText(`${regSum} ₽`, 0, 0);
  ctx.restore();
  ctx.font = "bold 5px Segoe UI, Arial";
  ctx.fillText("ИТОГ", regX + 34, 431);
  ctx.textBaseline = "alphabetic";
  // чековый отсек справа сверху
  ctx.fillStyle = "#2a323a";
  roundRect(regX + 76, 427, 28, 15, 2);
  ctx.fill();
  ctx.strokeStyle = "#12171c";
  ctx.lineWidth = 1.5;
  roundRect(regX + 76, 427, 28, 15, 2);
  ctx.stroke();
  ctx.fillStyle = "#e8e2cf";
  ctx.fillRect(regX + 80, 418, 18, 10);
  ctx.fillStyle = "#9b9585";
  ctx.fillRect(regX + 83, 421, 11, 1);
  ctx.fillRect(regX + 83, 424, 8, 1);
  ctx.restore();

  // купленные предметы, поставленные у кассы
  drawShopPlacedItems(sp);
}

function drawShopCarriedItem() {
  const sp = game.shop;
  if (!sp || !sp.carried) return;
  drawShopItemIcon(sp.carried, sp.carryX, sp.carryY, sp.carryScale, sp.carryRot || 0);
}

function drawShopSalePanel(sp) {
  if (!sp || (sp.phase !== "counter" && sp.phase !== "sell" && sp.phase !== "sold")) return;
  const x = 250, y = 164, w = 620, h = 364;
  const sold = sp.phase === "sold";
  const items = sp.saleItems || bucketSaleInfo().items;
  const total = sp.saleItems ? sp.saleTotal : items.reduce((s, it) => s + it.price, 0);
  ctx.save();
  ctx.fillStyle = "rgba(16, 11, 7, 0.35)";
  roundRect(x + 6, y + 8, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#2f1d10";
  roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(x + 4, y + 4, w - 8, h - 8, 9);
  ctx.fill();
  const paper = ctx.createLinearGradient(0, y + 12, 0, y + h - 12);
  paper.addColorStop(0, "#f4e6c8");
  paper.addColorStop(1, "#dcc298");
  ctx.fillStyle = paper;
  roundRect(x + 10, y + 10, w - 20, h - 20, 6);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillStyle = "#382415";
  const title = sold ? "УЛОВ ПРОДАН" : (sp.phase === "sell" ? "РЫБОЛОВ ОЦЕНИВАЕТ УЛОВ" : "ВЕДРО С УЛОВОМ");
  ctx.fillText(title, x + 26, y + 38);
  if (sold) {
    ctx.textAlign = "right";
    ctx.font = "bold 16px Segoe UI, Arial";
    ctx.fillStyle = "#2f6b37";
    ctx.fillText(`+${total} ₽`, x + w - 26, y + 37);
  }
  ctx.strokeStyle = "rgba(105, 72, 38, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 22, y + 50);
  ctx.lineTo(x + w - 22, y + 50);
  ctx.stroke();

  const rowStart = y + 60, rowH = 43;
  if (!items.length) {
    ctx.textAlign = "center";
    ctx.font = "bold 20px Segoe UI, Arial";
    ctx.fillStyle = "#6b4c30";
    ctx.fillText("В ведре пока нет рыбы", x + w / 2, y + 168);
    ctx.font = "16px Segoe UI, Arial";
    ctx.fillStyle = "#7a5a3a";
    ctx.fillText("Налови улов на пирсе и возвращайся к рыболову", x + w / 2, y + 198);
  } else {
    items.slice(0, 5).forEach((it, i) => {
      const ry = rowStart + i * rowH;
      if (i > 0) {
        ctx.strokeStyle = "rgba(105, 72, 38, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 26, ry);
        ctx.lineTo(x + w - 26, ry);
        ctx.stroke();
      }
      drawFishIcon(x + 54, ry + 19, 54, 30, it.color, 1, 0, 0);
      ctx.textAlign = "left";
      ctx.font = "bold 16px Segoe UI, Arial";
      ctx.fillStyle = "#382415";
      ctx.fillText(it.name, x + 92, ry + 18);
      ctx.font = "12px Segoe UI, Arial";
      ctx.fillStyle = "#7a5a3a";
      ctx.fillText(`${it.weight.toFixed(2)} кг · ${it.sizeName} · ×${it.mult}`, x + 92, ry + 34);
      ctx.textAlign = "right";
      ctx.font = "bold 17px Segoe UI, Arial";
      ctx.fillStyle = "#6b2d1c";
      ctx.fillText(`${it.price} ₽`, x + w - 28, ry + 24);
    });
  }
  // итог
  ctx.strokeStyle = "rgba(105, 72, 38, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 22, y + 286);
  ctx.lineTo(x + w - 22, y + 286);
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.font = "16px Segoe UI, Arial";
  ctx.fillStyle = "#5c4026";
  const status = sold ? "Рыба продана, ведро пустое" : (sp.phase === "sell" ? "Считает вес и размер…" : "Клик по рыболову — продать улов");
  ctx.fillText(status, x + 26, y + 316);
  ctx.textAlign = "right";
  ctx.font = "bold 22px Segoe UI, Arial";
  ctx.fillStyle = "#382415";
  ctx.fillText(`Итого: ${total} ₽`, x + w - 26, y + 318);
  ctx.textAlign = "center";
  ctx.font = "14px Segoe UI, Arial";
  ctx.fillStyle = "#5c4026";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽`, x + w / 2, y + 346);
  ctx.restore();
}

function drawShopkeeperPrompt() {
  const sp = game.shop;
  if (!sp || sp.sellerOpen || !game.shopkeeperHover) return;
  if (!(sp.phase === "idle" || sp.phase === "counter" || sp.phase === "sold")) return;
  const total = bucketSaleInfo().total;
  const text = game.bucketFish.length > 0 ? `Продать улов — ${total} ₽` : "Товары продавца";
  ctx.save();
  ctx.font = "bold 16px Segoe UI, Arial";
  const tw = ctx.measureText(text).width;
  const bw = tw + 32, bh = 38;
  const x = Math.min(W - bw - 22, SHOPKEEPER_RECT.x + SHOPKEEPER_RECT.w / 2 - bw / 2);
  const y = 246;
  ctx.fillStyle = "rgba(28, 18, 10, 0.94)";
  roundRect(x, y, bw, bh, 9);
  ctx.fill();
  ctx.strokeStyle = "#ffd98a";
  ctx.lineWidth = 2;
  roundRect(x, y, bw, bh, 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + bw / 2 - 7, y + bh - 1);
  ctx.lineTo(x + bw / 2, y + bh + 9);
  ctx.lineTo(x + bw / 2 + 7, y + bh - 1);
  ctx.closePath();
  ctx.fillStyle = "rgba(28, 18, 10, 0.94)";
  ctx.fill();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffe6ad";
  ctx.fillText(text, x + bw / 2, y + bh / 2 + 1);
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

function drawShopSellerPanel(sp) {
  const p = SELLER_PANEL;
  ctx.save();
  ctx.fillStyle = "rgba(10, 8, 6, 0.42)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(12, 8, 5, 0.4)";
  roundRect(p.x + 6, p.y + 8, p.w, p.h, 14);
  ctx.fill();
  ctx.fillStyle = "#2f1d10";
  roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.fillStyle = "#7a4d28";
  roundRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8, 11);
  ctx.fill();
  const paper = ctx.createLinearGradient(0, p.y + 10, 0, p.y + p.h - 10);
  paper.addColorStop(0, "#f4e6c8");
  paper.addColorStop(1, "#dfc69c");
  ctx.fillStyle = paper;
  roundRect(p.x + 10, p.y + 10, p.w - 20, p.h - 20, 7);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "bold 22px Segoe UI, Arial";
  ctx.fillStyle = "#382415";
  ctx.fillText("ТОВАРЫ ПРОДАВЦА", p.x + 26, p.y + 39);
  ctx.textAlign = "right";
  ctx.font = "bold 15px Segoe UI, Arial";
  ctx.fillStyle = "#6b2d1c";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽`, p.x + p.w - 64, p.y + 38);
  ctx.textAlign = "left";
  ctx.font = "13px Segoe UI, Arial";
  ctx.fillStyle = "#6b4c30";
  ctx.fillText("Клик по товару — продавец отдаст его, а рыбак положит у кассы", p.x + 26, p.y + 59);
  ctx.strokeStyle = "rgba(105, 72, 38, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x + 22, p.y + 68);
  ctx.lineTo(p.x + p.w - 22, p.y + 68);
  ctx.stroke();
  const cb = sellerCloseRect();
  ctx.fillStyle = "rgba(90, 56, 29, 0.16)";
  roundRect(cb.x, cb.y, cb.w, cb.h, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 56, 29, 0.55)";
  ctx.lineWidth = 1.5;
  roundRect(cb.x, cb.y, cb.w, cb.h, 6);
  ctx.stroke();
  ctx.strokeStyle = "#4a2d16";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cb.x + 10, cb.y + 10); ctx.lineTo(cb.x + cb.w - 10, cb.y + cb.h - 10);
  ctx.moveTo(cb.x + cb.w - 10, cb.y + 10); ctx.lineTo(cb.x + 10, cb.y + cb.h - 10);
  ctx.stroke();

  for (let i = 0; i < sp.items.length; i++) {
    const it = sp.items[i];
    const r = sellerItemRect(i);
    const hover = game.sellerHover === i && !it.taken;
    ctx.fillStyle = it.taken ? "rgba(110, 95, 75, 0.12)" : (hover ? "rgba(255, 220, 130, 0.45)" : "rgba(120, 80, 40, 0.09)");
    roundRect(r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    ctx.strokeStyle = hover ? "#b47d2c" : "rgba(120, 85, 45, 0.35)";
    ctx.lineWidth = hover ? 2.2 : 1.3;
    roundRect(r.x, r.y, r.w, r.h, 6);
    ctx.stroke();
    ctx.save();
    ctx.globalAlpha = it.taken ? 0.35 : 1;
    const panelIconScale = it.kind === "hook" ? 0.95 : (it.kind === "bait" ? 0.72 : shopItemScale(it, "shelf") * 0.55);
    drawShopItemIcon(it, r.x + 34, r.y + r.h / 2, panelIconScale, 0);
    ctx.restore();
    ctx.textAlign = "left";
    ctx.font = "bold 14px Segoe UI, Arial";
    ctx.fillStyle = it.taken ? "rgba(60, 45, 30, 0.55)" : "#382415";
    ctx.fillText(it.short, r.x + 64, r.y + 31, r.w - 72);
    ctx.font = "bold 14px Segoe UI, Arial";
    ctx.fillStyle = it.taken ? "rgba(60, 45, 30, 0.55)" : "#7a3d1d";
    ctx.fillText(it.taken ? "куплено" : `${it.price} ₽`, r.x + 64, r.y + 53);
    if (!it.taken && (game.money || 0) < it.price) {
      ctx.font = "11px Segoe UI, Arial";
      ctx.fillStyle = "#9a3d2c";
      ctx.fillText("не хватает денег", r.x + 64, r.y + 69, r.w - 72);
    }
  }
  ctx.restore();
}

function drawShopHud() {
  const sp = game.shop;
  ctx.save();
  drawShopSalePanel(sp);
  if (sp && sp.sellerOpen) drawShopSellerPanel(sp);
  else drawShopkeeperPrompt();
  if (game.message && !(sp && sp.sellerOpen)) {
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
  roundRect(24, 22, 372, 52, 14);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillText("Рыболовная лавка «Рыболов»", 44, 55);

  ctx.fillStyle = "rgba(10, 20, 30, 0.56)";
  roundRect(W - 354, 22, 330, 52, 14);
  ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.textAlign = "right";
  ctx.font = "bold 18px Segoe UI, Arial";
  ctx.fillText(`Кошелёк: ${game.money || 0} ₽ · В ведре: ${game.bucketFish.length}/5`, W - 42, 55);

  let hint = "";
  if (sp) {
    if (sp.phase === "enter") hint = "Входит в рыболовную лавку…";
    else if (sp.phase === "turnLeft" || sp.phase === "placeGear" || sp.phase === "turnRight") hint = game.bucketFish.length ? "Оставляет удочку у двери, ведро с уловом берёт с собой…" : "Оставляет удочку и ведро у двери…";
    else if (sp.phase === "toCounter") hint = "Несёт ведро с уловом к рыболову…";
    else if (sp.phase === "counter") hint = game.bucketFish.length ? "Клик по рыболову — продать улов" : "В ведре пусто — клик по рыболову откроет товары";
    else if (sp.phase === "sell") hint = "Рыболов оценивает улов: вес и размер…";
    else if (sp.phase === "sold") hint = "Улов продан! Нажми «Выйти в деревню» или на дверь";
    else if (sp.phase === "idle") {
      if (sp.sellerOpen) {
        if (game.sellerHover >= 0 && sp.items[game.sellerHover]) {
          const it = sp.items[game.sellerHover];
          hint = it.taken ? "Этот товар уже куплен" : `Купить у продавца: ${it.name} — ${it.price} ₽`;
        } else {
          hint = "Выбери товар у продавца · крестик или клик по продавцу — закрыть";
        }
      } else if (game.hoverItem >= 0 && sp.items[game.hoverItem]) {
        const it = sp.items[game.hoverItem];
        hint = `Купить: ${it.name} — ${it.price} ₽`;
      } else if (game.shopkeeperHover) {
        hint = game.bucketFish.length
          ? `Клик по продавцу — продать улов (${bucketSaleInfo().total} ₽)`
          : "Клик по продавцу — открыть товары";
      } else {
        hint = "Клик по товару на полке или по продавцу — купить · с уловом клик по продавцу — продать";
      }
    }
    else if (sp.phase === "walkToItem") hint = "Идёт к полке…";
    else if (sp.phase === "pickItem") hint = "Берёт предмет с полки…";
    else if (sp.phase === "toPocket") hint = "Кладёт покупку в карман…";
    else if (sp.phase === "carryToCounter") hint = sp.carried && shopItemIsChair(sp.carried) ? "Несёт стул двумя руками к кассе…" : "Несёт покупку к кассе…";
    else if (sp.phase === "placeItem") hint = sp.carried && shopItemIsChair(sp.carried) ? "Ставит стул возле кассы…" : "Кладёт предмет у кассы…";
    else if (sp.phase === "stepBack") hint = "Отходит от прилавка…";
    else if (sp.phase === "leave") hint = "Выходит из лавки в деревню…";
    if (game.shopDoorHover && shopCanExit()) hint = "Клик по двери — выйти в деревню";
  }
  const canExit = shopCanExit();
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
    const b = SHOP_EXIT_BTN;
    ctx.fillStyle = game.shopExitHover ? "#8a5a30" : "#5a3a20";
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = game.shopExitHover ? "#ffe08a" : "#c89557";
    ctx.lineWidth = 2.5;
    roundRect(b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.font = "bold 18px Segoe UI, Arial";
    ctx.fillStyle = "#f6e3bb";
    ctx.fillText("Выйти в деревню", W / 2, b.y + 29);
  }
  ctx.restore();
}
