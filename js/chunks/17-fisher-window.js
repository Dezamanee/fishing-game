// ============================================================
//  ЧАНК: 17-fisher-window — окно «Магазин рыбака» (рыболовная лавка)
//  Ассеты: assets/ui/shop_fisher/ (холст окна 320×180 → ×4 = 1280×720,
//  nearest-neighbor, целочисленный масштаб). Цифр в PNG нет — цены,
//  количество «XN» и монеты рисует игра пиксельным шрифтом 5×7.
//  Подключается в index.html после 16-map.js.
// ============================================================
const FISHER_WIN_SCALE = 4; // холст игры 1280×720 = 320×180 × 4

// ---------- АССЕТЫ ОКНА ----------
function fwLoadImg(src) {
  const img = new Image();
  const holder = { img, ready: false };
  img.onload = () => { holder.ready = true; };
  img.onerror = () => { holder.ready = false; };
  img.src = src;
  return holder;
}
const FW_IMG = {
  buy: fwLoadImg("assets/ui/shop_fisher/odero-fisher-shop-buy-empty-320x180.png"),
  sell: fwLoadImg("assets/ui/shop_fisher/odero-fisher-shop-sell-empty-320x180.png"),
  icons: fwLoadImg("assets/ui/shop_fisher/odero-fisher-shop-icons-14x14.png"),
  thumb: fwLoadImg("assets/ui/shop_fisher/odero-shop-scroll-thumb-5x19.png"),
  thumbHover: fwLoadImg("assets/ui/shop_fisher/odero-shop-scroll-thumb-hover-5x19.png"),
  rowPlain: fwLoadImg("assets/ui/shop_fisher/odero-shop-row-plain-198x16.png"),
  rowHover: fwLoadImg("assets/ui/shop_fisher/odero-shop-row-hover-198x16.png"),
  rowSel: fwLoadImg("assets/ui/shop_fisher/odero-shop-row-selected-198x16.png"),
  coin: fwLoadImg("assets/ui/shop_fisher/odero-shop-coin-7x7.png")
};

// ---------- КООРДИНАТЫ (нативный холст 320×180, как в ТЗ) ----------
const FW = {
  win: { x: 20, y: 14, w: 280, h: 152 },
  close: { x: 276, y: 23, w: 13, h: 13 },
  tabBuy: { x: 32, y: 40, w: 58, h: 13 },
  tabSell: { x: 91, y: 40, w: 93, h: 13 },
  rows: { x: 86, y: 55, w: 198, h: 16, step: 18, count: 5 },
  track: { x: 285, y: 55, w: 5, h: 88 },
  thumb: { w: 5, h: 19, travel: 69 },
  action: { x: 224, y: 146, w: 63, h: 13 },
  moneyX: 88, moneyY: 149
};
// Смещения внутри строки (нативные px от её левого верхнего угла)
const FW_ROW = { iconX: 4, iconY: 1, nameX: 21, nameY: 4, qtyX: 150, priceRight: 184, priceY: 4, coinX: 188, coinY: 4 };
const FW_COLOR = {
  ink: "#462e20",      // 70,46,32 — название
  inkSoft: "#70543c",  // 112,84,60 — количество «X4»
  redInk: "#9e3e30",   // 158,62,48 — цена
  cream: "#faf0d6",    // 250,240,214 — монеты
  creamShadow: "#180e08" // 24,14,8 — тень цифр
};

// ---------- ПИКСЕЛЬНЫЙ ШРИФТ 5×7 (как в генераторе окна) ----------
const FW_FONT = {
  'А': [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  'Б': ["#####", "#....", "#....", "####.", "#...#", "#...#", "####."],
  'В': ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  'Г': ["#####", "#....", "#....", "#....", "#....", "#....", "#...."],
  'Д': ["..##.", ".#.#.", ".#.#.", ".#.#.", ".#.#.", "#####", "#...#"],
  'Е': ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  'Ж': ["#.#.#", "#.#.#", "#.#.#", "#####", "#.#.#", "#.#.#", "#.#.#"],
  'З': ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  'И': ["#...#", "#...#", "#..##", "#.#.#", "##..#", "#...#", "#...#"],
  'Й': [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", "#...#"],
  'К': ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  'Л': ["..###", ".#..#", ".#..#", ".#..#", ".#..#", ".#..#", "#...#"],
  'М': ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  'Н': ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  'О': [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  'П': ["#####", "#...#", "#...#", "#...#", "#...#", "#...#", "#...#"],
  'Р': ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  'С': [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  'Т': ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  'У': ["#...#", "#...#", "#...#", ".###.", "..#..", "..#..", "..#.."],
  'Ф': ["..#..", ".###.", "#.#.#", "#.#.#", "#.#.#", ".###.", "..#.."],
  'Х': ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  'Ц': ["#...#", "#...#", "#...#", "#...#", "#...#", "#####", "....#"],
  'Ч': ["#...#", "#...#", "#...#", ".####", "....#", "....#", "....#"],
  'Ш': ["#.#.#", "#.#.#", "#.#.#", "#.#.#", "#.#.#", "#.#.#", "#####"],
  'Щ': ["#.#.#", "#.#.#", "#.#.#", "#.#.#", "#.#.#", "#####", "....#"],
  'Ъ': ["###..", "..#..", "..#..", "..##.", "..#.#", "..#.#", "..##."],
  'Ы': ["#...#", "#...#", "#...#", "##..#", "#.#.#", "#.#.#", "##..#"],
  'Ь': ["#....", "#....", "#....", "####.", "#...#", "#...#", "####."],
  'Э': ["####.", "....#", "....#", ".####", "....#", "....#", "####."],
  'Ю': ["#..#.", "#.#.#", "#.#.#", "###.#", "#.#.#", "#.#.#", "#..#."],
  'Я': [".####", "#...#", "#...#", ".####", "..#.#", ".#..#", "#...#"],
  '0': [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  '1': ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  '2': [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  '3': ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  '4': ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  '5': ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  '6': ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  '7': ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  '8': [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  '9': [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  ':': [".....", "..#..", ".....", ".....", "..#..", ".....", "....."],
  '.': [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  ',': [".....", ".....", ".....", ".....", ".....", "..#..", ".#..."],
  '-': [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  '!': ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  '?': [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  'X': ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  ' ': [".....", ".....", ".....", ".....", ".....", ".....", "....."]
};

// ---------- ДАННЫЕ: ПОКУПКА (8) И ПРОДАЖА (6) ----------
// Иконки — с листа odero-fisher-shop-icons-14x14.png (ячейка 22×22, иконка 14×14)
const FW_BUY_ITEMS = [
  { id: "boots",    name: "САПОГИ РЕЗИНОВЫЕ", price: 45, kind: "boots",    icon: { x: 4,   y: 4 } },
  { id: "raincoat", name: "ДОЖДЕВИК",         price: 70, kind: "raincoat", icon: { x: 26,  y: 4 } },
  { id: "hat",      name: "ШЛЯПА СОЛОМЕННАЯ", price: 30, kind: "hat",      icon: { x: 48,  y: 4 } },
  { id: "beanie",   name: "ШАПКА ВЯЗАНАЯ",    price: 35, kind: "cap",      icon: { x: 70,  y: 4 } },
  { id: "shirt",    name: "ТЕЛЬНЯШКА",        price: 40, kind: "shirt",    icon: { x: 92,  y: 4 } },
  { id: "rod",      name: "УДОЧКА",           price: 90, kind: "rod",      icon: { x: 114, y: 4 } },
  { id: "bait",     name: "НАЖИВКА",          price: 5,  kind: "bait",     icon: { x: 136, y: 4 } },
  { id: "hooks",    name: "КРЮЧКИ",           price: 8,  kind: "hook",     icon: { x: 158, y: 4 } }
];
const FW_SELL_ITEMS = [
  { id: "crucian", name: "КАРАСЬ", gameName: "Карась", price: 8,  icon: { x: 4,   y: 26 } },
  { id: "roach",   name: "ПЛОТВА", gameName: "Плотва", price: 5,  icon: { x: 26,  y: 26 } },
  { id: "perch",   name: "ОКУНЬ",  gameName: "Окунь",  price: 14, icon: { x: 48,  y: 26 } },
  { id: "bream",   name: "ЛЕЩ",    gameName: "Лещ",    price: 22, icon: { x: 70,  y: 26 } },
  { id: "pike",    name: "ЩУКА",   gameName: "Щука",   price: 35, icon: { x: 92,  y: 26 } },
  { id: "catfish", name: "СОМ",    gameName: "Сом",    price: 48, icon: { x: 114, y: 26 } }
];

// ---------- ГЕОМЕТРИЯ (экранные координаты = нативные × 4) ----------
function fwRect(r) {
  const S = FISHER_WIN_SCALE;
  return { x: r.x * S, y: r.y * S, w: r.w * S, h: r.h * S };
}
function fwInRect(pt, r) {
  const q = fwRect(r);
  return pt.x >= q.x && pt.x <= q.x + q.w && pt.y >= q.y && pt.y <= q.y + q.h;
}
function fwRowRect(i) {
  return { x: FW.rows.x, y: FW.rows.y + i * FW.rows.step, w: FW.rows.w, h: FW.rows.h };
}
function fwRowAt(pt) {
  for (let i = 0; i < FW.rows.count; i++) {
    if (fwInRect(pt, fwRowRect(i))) return i;
  }
  return -1;
}

// ---------- СОСТОЯНИЕ И ЛОГИКА ----------
function fisherShopList(tab) {
  return tab === "sell" ? FW_SELL_ITEMS : FW_BUY_ITEMS;
}
function fisherShopMaxOffset(w) {
  const total = fisherShopList(w.tab).length;
  return Math.max(0, total - FW.rows.count);
}
function fisherShopQty(item, tab) {
  if (tab !== "sell") return 1;
  const want = (item.gameName || "").toLowerCase();
  let n = 0;
  for (const f of game.bucketFish) {
    if (f && String(f.name || "").toLowerCase() === want) n++;
  }
  return n;
}
function fisherShopThumbY(w) {
  const maxOff = fisherShopMaxOffset(w);
  const progress = maxOff > 0 ? w.offset / maxOff : 0;
  return FW.track.y + Math.round(progress * FW.thumb.travel);
}
function fisherShopThumbRect(w) {
  return { x: FW.track.x, y: fisherShopThumbY(w), w: FW.thumb.w, h: FW.thumb.h };
}

function openFisherShopWindow(tab) {
  game.shopWin = {
    tab: tab === "sell" ? "sell" : "buy",
    selected: 0,
    offset: 0,
    hoverRow: -1,
    hoverThumb: false,
    hoverTab: -1,
    hoverBtn: false,
    hoverClose: false,
    dragging: false,
    msg: "",
    msgT: 0
  };
  if (game.shop) { game.shop.sellerOpen = false; game.shop.sellerHover = -1; game.shop.pendingSell = false; }
  game.sellerHover = -1;
  game.shopkeeperHover = false;
  game.hoverItem = -1;
  game.shopExitHover = false;
  game.shopDoorHover = false;
}
function closeFisherShopWindow() {
  game.shopWin = null;
}
function fisherShopSetTab(tab) {
  const w = game.shopWin;
  if (!w) return;
  w.tab = tab === "sell" ? "sell" : "buy";
  w.selected = 0;
  w.offset = 0;
  w.hoverRow = -1;
  w.msg = "";
  w.msgT = 0;
}
function fisherShopScroll(delta) {
  const w = game.shopWin;
  if (!w) return;
  const maxOff = fisherShopMaxOffset(w);
  w.offset = Math.max(0, Math.min(maxOff, w.offset + delta));
}
function fisherShopMsg(text) {
  const w = game.shopWin;
  if (!w) return;
  w.msg = text;
  w.msgT = 2.2;
}
function fisherShopDoAction() {
  const w = game.shopWin;
  if (!w) return;
  const list = fisherShopList(w.tab);
  const item = list[w.selected];
  if (!item) return;
  if (w.tab === "buy") {
    if ((game.money || 0) < item.price) {
      fisherShopMsg("НЕ ХВАТАЕТ МОНЕТ");
      return;
    }
    const pocketItem = { kind: item.kind, name: item.name, qty: 1 };
    if (!canAddPocketItem(pocketItem)) {
      fisherShopMsg("РЮКЗАК ПОЛОН");
      return;
    }
    game.money = (game.money || 0) - item.price;
    addPocketItem(pocketItem);
    fisherShopMsg(`КУПЛЕНО: ${item.name}`);
  } else {
    const qty = fisherShopQty(item, w.tab);
    if (qty <= 0) {
      fisherShopMsg("НЕТ ТАКОЙ РЫБЫ В УЛОВЕ");
      return;
    }
    const want = (item.gameName || "").toLowerCase();
    game.bucketFish = game.bucketFish.filter((f) => String((f && f.name) || "").toLowerCase() !== want);
    game.money = (game.money || 0) + item.price * qty;
    fisherShopMsg(`ПРОДАНО: ${item.name} X${qty}`);
  }
}

// ---------- ВВОД ----------
function updateFisherShopHover(pt) {
  const w = game.shopWin;
  if (!w) return;
  w.hoverClose = fwInRect(pt, FW.close);
  w.hoverTab = fwInRect(pt, FW.tabBuy) ? 0 : (fwInRect(pt, FW.tabSell) ? 1 : -1);
  w.hoverBtn = fwInRect(pt, FW.action);
  w.hoverThumb = fwInRect(pt, fisherShopThumbRect(w));
  if (w.dragging) {
    // Перетаскивание ползунка: позиция курсора → offset
    const ny = pt.y / FISHER_WIN_SCALE;
    const maxOff = fisherShopMaxOffset(w);
    const prog = Math.max(0, Math.min(1, (ny - (FW.track.y + FW.thumb.h / 2)) / FW.thumb.travel));
    w.offset = Math.round(prog * maxOff);
    w.hoverRow = -1;
  } else {
    w.hoverRow = fwRowAt(pt);
  }
  canvas.style.cursor = (w.hoverClose || w.hoverTab >= 0 || w.hoverBtn || w.hoverThumb || w.hoverRow >= 0 || w.dragging) ? "pointer" : "default";
}

function fisherShopClick(pt) {
  const w = game.shopWin;
  if (!w) return;
  // Крестик
  if (fwInRect(pt, FW.close)) { closeFisherShopWindow(); return; }
  // Вкладки
  if (fwInRect(pt, FW.tabBuy)) { if (w.tab !== "buy") fisherShopSetTab("buy"); return; }
  if (fwInRect(pt, FW.tabSell)) { if (w.tab !== "sell") fisherShopSetTab("sell"); return; }
  // Строки списка
  const ri = fwRowAt(pt);
  if (ri >= 0) {
    const abs = w.offset + ri;
    const list = fisherShopList(w.tab);
    if (abs < list.length) {
      if (w.selected === abs) fisherShopDoAction(); // повторный клик по выбранной строке — действие
      else w.selected = abs;
    }
    return;
  }
  // Ползунок и желоб прокрутки
  const thumb = fisherShopThumbRect(w);
  if (fwInRect(pt, FW.track) && fisherShopMaxOffset(w) > 0) {
    if (fwInRect(pt, thumb)) {
      w.dragging = true;
    } else {
      const ny = pt.y / FISHER_WIN_SCALE;
      fisherShopScroll(ny < thumb.y ? -1 : 1);
    }
    return;
  }
  // Кнопка действия «КУПИТЬ» / «ПРОДАТЬ»
  if (fwInRect(pt, FW.action)) { fisherShopDoAction(); return; }
  // Клик мимо окна — не закрываем (по ТЗ)
}

// Колесо мыши над окном прокручивает список
canvas.addEventListener("wheel", (e) => {
  if (!game.shopWin) return;
  e.preventDefault();
  fisherShopScroll(e.deltaY > 0 ? 1 : -1);
  updateHover(canvasPoint(e));
}, { passive: false });

// ---------- ОТРИСОВКА ----------
// Текст пиксельным шрифтом 5×7: nx,ny — нативные координаты (320×180)
function fwText(text, nx, ny, color, shadow) {
  const S = FISHER_WIN_SCALE;
  const step = 6 * S;
  const x0 = Math.round(nx * S), y0 = Math.round(ny * S);
  const pass = (col, ox, oy) => {
    ctx.fillStyle = col;
    for (let ci = 0; ci < text.length; ci++) {
      const g = FW_FONT[text[ci]] || FW_FONT[" "];
      const gx = x0 + ci * step + ox, gy = y0 + oy;
      for (let r = 0; r < 7; r++) {
        const row = g[r];
        for (let c = 0; c < 5; c++) {
          if (row[c] === "#") ctx.fillRect(gx + c * S, gy + r * S, S, S);
        }
      }
    }
  };
  if (shadow) pass(shadow, S, S);
  pass(color, 0, 0);
}
function fwTextWidth(text) {
  return text.length * 6 - 1; // нативные px
}

function fwDrawImg(holder, sx, sy, sw, sh, nx, ny, nw, nh) {
  if (!holder.ready) return;
  const S = FISHER_WIN_SCALE;
  ctx.drawImage(holder.img, sx, sy, sw, sh, nx * S, ny * S, nw * S, nh * S);
}

function drawFisherShopWindow() {
  const w = game.shopWin;
  if (!w) return;
  const S = FISHER_WIN_SCALE;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1) затемнение мира под окном
  ctx.fillStyle = "rgba(8, 6, 4, 0.42)";
  ctx.fillRect(0, 0, W, H);

  // 2) окно нужной вкладки (PNG 320×180 → ×4 = 1280×720)
  const winHolder = w.tab === "sell" ? FW_IMG.sell : FW_IMG.buy;
  if (winHolder.ready) {
    ctx.drawImage(winHolder.img, 0, 0, 320, 180, 0, 0, W, H);
  }

  // 3) строки списка: фон (обычная / hover / выбранная) + иконка + название + монета
  const list = fisherShopList(w.tab);
  for (let i = 0; i < FW.rows.count; i++) {
    const idx = w.offset + i;
    const item = list[idx];
    if (!item) continue;
    const rr = fwRowRect(i);
    const isSel = idx === w.selected;
    const isHover = i === w.hoverRow && !isSel;
    const rowHolder = isSel ? FW_IMG.rowSel : (isHover ? FW_IMG.rowHover : FW_IMG.rowPlain);
    if (rowHolder.ready) {
      fwDrawImg(rowHolder, 0, 0, 198, 16, rr.x, rr.y, 198, 16);
    } else {
      ctx.fillStyle = "#e2d4ae";
      ctx.fillRect(rr.x * S, rr.y * S, rr.w * S, rr.h * S);
    }
    // иконка 14×14 из листа
    fwDrawImg(FW_IMG.icons, item.icon.x, item.icon.y, 14, 14, rr.x + FW_ROW.iconX, rr.y + FW_ROW.iconY, 14, 14);
    // название
    fwText(item.name, rr.x + FW_ROW.nameX, rr.y + FW_ROW.nameY, FW_COLOR.ink);
    // монета-ценник
    fwDrawImg(FW_IMG.coin, 0, 0, 7, 7, rr.x + FW_ROW.coinX, rr.y + FW_ROW.coinY, 7, 7);
    // 4) цифры: количество (вкладка продажи) и цена
    if (w.tab === "sell") {
      const qty = fisherShopQty(item, w.tab);
      fwText(`X${qty}`, rr.x + FW_ROW.qtyX, rr.y + FW_ROW.nameY, FW_COLOR.inkSoft);
    }
    const priceStr = String(item.price);
    const px = rr.x + FW_ROW.priceRight - fwTextWidth(priceStr) + 1;
    fwText(priceStr, px, rr.y + FW_ROW.priceY, FW_COLOR.redInk);
  }

  // 5) ползунок прокрутки поверх желоба (если элементов больше 5)
  if (fisherShopMaxOffset(w) > 0) {
    const th = fisherShopThumbRect(w);
    const hold = (w.hoverThumb || w.dragging) ? FW_IMG.thumbHover : FW_IMG.thumb;
    if (hold.ready) fwDrawImg(hold, 0, 0, FW.thumb.w, FW.thumb.h, th.x, th.y, FW.thumb.w, FW.thumb.h);
  }

  // 6) число монет в кошельке
  fwText(String(game.money || 0), FW.moneyX, FW.moneyY, FW_COLOR.cream, FW_COLOR.creamShadow);

  // подсветка активных зон (вкладки, крестик, кнопка) — как в превью
  const hoverFill = (r, col) => { const q = fwRect(r); ctx.fillStyle = col; ctx.fillRect(q.x, q.y, q.w, q.h); };
  if (w.hoverClose) hoverFill(FW.close, "rgba(255,255,255,0.18)");
  if (w.hoverTab === 0 && w.tab !== "buy") hoverFill(FW.tabBuy, "rgba(255,240,200,0.10)");
  if (w.hoverTab === 1 && w.tab !== "sell") hoverFill(FW.tabSell, "rgba(255,240,200,0.10)");
  if (w.hoverBtn) hoverFill(FW.action, "rgba(255,255,255,0.12)");

  // 7) сообщение о покупке/продаже (под окном, на затемнённом фоне)
  if (w.msgT > 0 && w.msg) {
    const a = Math.min(1, w.msgT / 0.4);
    ctx.globalAlpha = a;
    const tw = fwTextWidth(w.msg);
    fwText(w.msg, 160 - tw / 2, 170, FW_COLOR.cream, FW_COLOR.creamShadow);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// Таймер сообщения окна (вызывается из update-цикла)
function updateFisherShopWindow(dt) {
  const w = game.shopWin;
  if (!w) return;
  if (w.msgT > 0) w.msgT = Math.max(0, w.msgT - dt);
}
