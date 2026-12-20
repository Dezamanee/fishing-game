// ============================================================
//  ЧАНК: 05-village-draw — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- ОТРИСОВКА ДЕРЕВНИ: ГЛАВНАЯ УЛИЦА ----------
function drawVillageFence(x1, x2, y) {
  ctx.save();
  const top = y - 24;
  ctx.strokeStyle = "#8a6a45";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y - 15);
  ctx.lineTo(x2, y - 15);
  ctx.moveTo(x1, y - 6);
  ctx.lineTo(x2, y - 6);
  ctx.stroke();
  for (let x = x1 + 4; x <= x2; x += 15) {
    const pg = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
    pg.addColorStop(0, "#9a7a52");
    pg.addColorStop(0.55, "#d6be97");
    pg.addColorStop(1, "#8f6c45");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x - 4, top + 3);
    ctx.lineTo(x, top);
    ctx.lineTo(x + 4, top + 3);
    ctx.lineTo(x + 4, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Указатель уменьшен и перенесён на задний план — на лужайку за дорогой
const VILLAGE_SIGN_XFORM = { x: 930, y: 580, scale: 0.68, poleX: 910, baseY: 616 };
const SHOP_SIGN_RAW = { x: 798, y: 372, w: 204, h: 66, tip: 32 };
const LAKE_SIGN_RAW = { x: 798, y: 448, w: 204, h: 66, tip: 32 };

function drawVillageSignBoard(raw, label, dir, hover) {
  // dir: +1 — стрелка вправо (лавка), -1 — стрелка влево (озеро)
  const x = raw.x, y = raw.y, w = raw.w, h = raw.h, tip = raw.tip;
  ctx.save();
  if (hover) {
    ctx.shadowColor = "rgba(255, 222, 130, 0.95)";
    ctx.shadowBlur = 20;
  }
  ctx.beginPath();
  if (dir > 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w + tip, y + h / 2);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x - tip, y + h / 2);
  }
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, hover ? "#fff0c2" : "#f3d9a4");
  bg.addColorStop(0.5, hover ? "#eccf8c" : "#e1bf80");
  bg.addColorStop(1, hover ? "#cfa566" : "#bd935a");
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = hover ? 5 : 4;
  ctx.strokeStyle = hover ? "#ffe08a" : "#5a381d";
  ctx.stroke();
  // прожилки и гвозди
  ctx.strokeStyle = "rgba(90, 56, 29, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 10); ctx.lineTo(x + w - 8, y + 10);
  ctx.moveTo(x + 8, y + h - 10); ctx.lineTo(x + w - 8, y + h - 10);
  ctx.stroke();
  for (const nx of [x + 15, x + w - 15]) {
    ctx.fillStyle = "#52341b";
    ctx.beginPath();
    ctx.arc(nx, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // надпись (можно в две строки через \n), всегда вписываем в прямоугольную часть доски
  const lines = label.split("\n");
  let fontSize = lines.length > 1 ? 24 : 32;
  const maxTextW = w - 28;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const setFont = (size) => { ctx.font = `bold ${size}px Segoe UI, Arial`; };
  setFont(fontSize);
  while (fontSize > 12 && lines.some((ln) => ctx.measureText(ln).width > maxTextW)) {
    fontSize -= 1;
    setFont(fontSize);
  }
  const lineH = lines.length > 1 ? fontSize + 2 : 0;
  const firstY = y + h / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((ln, i) => {
    const ty = firstY + i * lineH;
    if (hover) {
      ctx.fillStyle = "rgba(255, 245, 205, 0.7)";
      ctx.fillText(ln, x + w / 2 + 2, ty + 2);
    }
    ctx.fillStyle = "#3a2212";
    ctx.fillText(ln, x + w / 2, ty);
  });
  // засечки-стрелка
  ctx.strokeStyle = "rgba(90, 56, 29, 0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (dir > 0) {
    ctx.moveTo(x + w + 8, y + h / 2);
    ctx.lineTo(x + w + tip - 8, y + h / 2);
  } else {
    ctx.moveTo(x - tip + 8, y + h / 2);
    ctx.lineTo(x - 8, y + h / 2);
  }
  ctx.stroke();
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

function drawVillageSign() {
  const tr = VILLAGE_SIGN_XFORM;
  const poleX = tr.poleX, baseY = tr.baseY, topY = 342;
  ctx.save();
  ctx.translate(tr.x, tr.y);
  ctx.scale(tr.scale, tr.scale);
  ctx.translate(-tr.poleX, -tr.baseY);
  ctx.globalAlpha = 0.94;
  // тень от столба
  ctx.fillStyle = "rgba(20, 30, 18, 0.28)";
  ctx.beginPath();
  ctx.ellipse(poleX - 16, baseY + 2, 40, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // столб
  const pg = ctx.createLinearGradient(poleX - 7, 0, poleX + 7, 0);
  pg.addColorStop(0, "#4f341d");
  pg.addColorStop(0.4, "#8f6035");
  pg.addColorStop(0.72, "#c18a4f");
  pg.addColorStop(1, "#60401f");
  ctx.fillStyle = pg;
  roundRect(poleX - 6, topY, 12, baseY - topY, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(60, 38, 18, 0.4)";
  ctx.lineWidth = 1;
  for (const gx of [-2, 2]) {
    ctx.beginPath();
    ctx.moveTo(poleX + gx, topY + 8);
    ctx.lineTo(poleX + gx, baseY - 6);
    ctx.stroke();
  }
  // травка и камешек у основания
  ctx.fillStyle = "rgba(70, 100, 55, 0.8)";
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(poleX + i * 5, baseY + 1);
    ctx.quadraticCurveTo(poleX + i * 5 - 2, baseY - 7, poleX + i * 5 + 1, baseY - 13 - Math.abs(i));
    ctx.lineTo(poleX + i * 5 + 3, baseY + 1);
    ctx.closePath();
    ctx.fill();
  }
  // навершие столба
  ctx.fillStyle = "#4a2f18";
  ctx.beginPath();
  ctx.arc(poleX, topY - 4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c89557";
  ctx.beginPath();
  ctx.arc(poleX - 2, topY - 6, 4, 0, Math.PI * 2);
  ctx.fill();

  // две доски-стрелки: «РЫБОЛОВ» направо и «ОЗЕРО» налево
  const idle = game.village && game.village.phase === "idle";
  drawVillageSignBoard(SHOP_SIGN_RAW, "РЫБОЛОВНЫЙ\nМАГАЗИН", 1, idle && game.signHover);
  drawVillageSignBoard(LAKE_SIGN_RAW, "ОЗЕРО", -1, idle && game.lakeSignHover);
  ctx.restore();
}

// Вход в обычный (не рыболовный) магазин — вывеска «ПРОДУКТЫ» и дверь на доме справа
function drawVillageStorefront() {
  const hov = game.storeHover && game.village && game.village.phase === "idle";
  ctx.save();
  // вывеска
  const sx = 1074, sy = 496, sw = 108, sh = 26;
  ctx.fillStyle = "rgba(20, 12, 6, 0.3)";
  roundRect(sx + 3, sy + 4, sw, sh, 4);
  ctx.fill();
  ctx.fillStyle = hov ? "#3f6845" : "#2f5238";
  roundRect(sx, sy, sw, sh, 4);
  ctx.fill();
  ctx.strokeStyle = hov ? "#ffe08a" : "#c9a36a";
  ctx.lineWidth = hov ? 2.4 : 1.6;
  roundRect(sx, sy, sw, sh, 4);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 15px Segoe UI, Arial";
  ctx.fillStyle = "#fff3cf";
  ctx.fillText("ПРОДУКТЫ", sx + sw / 2, sy + sh / 2 + 1);
  ctx.textBaseline = "alphabetic";
  // полосатый навес
  const ay = 525, ah = 16, ax = 1072, aw = 114;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? "#f0e4c8" : "#4f7d51";
    ctx.beginPath();
    ctx.moveTo(ax + i * aw / 8, ay);
    ctx.lineTo(ax + (i + 1) * aw / 8, ay);
    ctx.lineTo(ax + (i + 1) * aw / 8 - 3, ay + ah);
    ctx.lineTo(ax + i * aw / 8 - 3, ay + ah);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(20, 12, 6, 0.28)";
  ctx.fillRect(ax - 4, ay + ah, aw + 2, 3);
  // витрина и дверь
  ctx.fillStyle = "#6b4a2c";
  roundRect(1078, 546, 24, 24, 2);
  ctx.fill();
  ctx.fillStyle = "#9ec5cf";
  roundRect(1080, 548, 20, 17, 1);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.fillRect(1083, 550, 4, 12);
  ctx.fillStyle = "#5a3a1e";
  roundRect(1108, 543, 42, 34, 2);
  ctx.fill();
  ctx.fillStyle = hov ? "#f0d27d" : "#c9a561";
  roundRect(1112, 547, 34, 26, 1);
  ctx.fill();
  ctx.fillStyle = "#6f4b28";
  ctx.fillRect(1113, 561, 32, 2);
  ctx.fillStyle = "#e6c06b";
  ctx.beginPath();
  ctx.arc(1138, 563, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (hov) {
    ctx.strokeStyle = "#ffe08a";
    ctx.shadowColor = "rgba(255, 224, 138, 0.85)";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.5;
    roundRect(VILLAGE_STORE_RECT.x, VILLAGE_STORE_RECT.y, VILLAGE_STORE_RECT.w, VILLAGE_STORE_RECT.h, 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVillageScene() {
  // небо
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, "#78b9e6");
  sky.addColorStop(0.62, "#bfe1f4");
  sky.addColorStop(1, "#eef5e6");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // солнце
  ctx.fillStyle = "rgba(255, 244, 190, 0.22)";
  ctx.beginPath();
  ctx.arc(1082, 98, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 244, 190, 0.92)";
  ctx.beginPath();
  ctx.arc(1082, 98, 44, 0, Math.PI * 2);
  ctx.fill();
  drawClouds();

  // дальние холмы
  const far = ctx.createLinearGradient(0, 340, 0, 560);
  far.addColorStop(0, "rgba(178, 206, 218, 0.86)");
  far.addColorStop(0.6, "rgba(142, 176, 164, 0.9)");
  far.addColorStop(1, "rgba(120, 154, 120, 0.92)");
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, 565);
  ctx.lineTo(0, 440);
  ctx.quadraticCurveTo(160, 352, 350, 410);
  ctx.quadraticCurveTo(540, 466, 720, 392);
  ctx.quadraticCurveTo(900, 332, 1080, 420);
  ctx.quadraticCurveTo(1190, 466, 1280, 410);
  ctx.lineTo(W, 565);
  ctx.closePath();
  ctx.fill();
  // средние холмы
  ctx.fillStyle = "#709468";
  ctx.beginPath();
  ctx.moveTo(0, 575);
  ctx.lineTo(0, 480);
  ctx.quadraticCurveTo(220, 424, 450, 486);
  ctx.quadraticCurveTo(650, 530, 860, 466);
  ctx.quadraticCurveTo(1040, 416, 1280, 482);
  ctx.lineTo(W, 575);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(206, 226, 160, 0.22)";
  ctx.beginPath();
  ctx.ellipse(1020, 500, 210, 24, -0.06, 0, Math.PI * 2);
  ctx.fill();
  // дальние деревья на гребне
  for (let i = 0; i < 34; i++) {
    const x = 10 + i * (W - 20) / 33 + (bgHash(i + 4) - 0.5) * 14;
    const h = 18 + bgHash(i * 2.3 + 7) * 22;
    const base = 506 + bgHash(i + 13) * 10;
    if (bgHash(i * 1.7) > 0.4) drawFarPine(ctx, x, base, h, "#3b5c4c", "#547a60");
    else {
      ctx.fillStyle = "#4a6e55";
      ctx.beginPath();
      ctx.ellipse(x, base - h * 0.55, h * 0.36, h * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // трава / лужайка вдоль улицы
  const lawn = ctx.createLinearGradient(0, 512, 0, 650);
  lawn.addColorStop(0, "#85a66d");
  lawn.addColorStop(0.55, "#71955d");
  lawn.addColorStop(1, "#5f8550");
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 512, W, H - 512);
  // светлые пятна травы
  ctx.fillStyle = "rgba(196, 220, 146, 0.2)";
  for (const [ex, ey, rx, ry] of [[170, 545, 140, 16], [520, 552, 190, 18], [930, 540, 170, 16], [1210, 555, 130, 14]]) {
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // деревья только по краям и в промежутках между домами — не за крышами
  drawSpruce(ctx, 14, 580, 150);
  drawOak(ctx, 234, 579, 106, 0.35, false);
  drawBirch(ctx, 434, 579, 94, 0.55);
  drawBirch(ctx, 1034, 579, 92, 0.72);

  // большая церковь на заднем плане, за домами
  ctx.save();
  ctx.translate(704, 566);
  ctx.scale(2.8, 2.8);
  drawChurch(ctx, 0, 0, false);
  ctx.restore();

  // разные бревенчатые избы вдоль главной улицы
  const houses = [
    { x: 30, y: 577, w: 126, h: 82, variant: 0, wall: "#b88652", roof: "#7a4b33", roofPitch: 0.58, seed: 0.12 },
    { x: 262, y: 575, w: 108, h: 70, variant: 1, wall: "#a57a52", roof: "#62694f", roofPitch: 0.63, seed: 0.34 },
    { x: 462, y: 578, w: 126, h: 90, variant: 2, wall: "#c49a63", roof: "#8a5138", roofPitch: 0.56, seed: 0.56 },
    { x: 800, y: 576, w: 112, h: 76, variant: 3, wall: "#9c7550", roof: "#6f5a45", roofPitch: 0.64, seed: 0.78 },
    { x: 1060, y: 577, w: 138, h: 88, variant: 4, wall: "#b88a5c", roof: "#7b4e36", roofPitch: 0.55, seed: 0.91 }
  ];
  for (const hs of houses) drawHouse(ctx, hs);
  drawVillageStorefront();

  // заборчики вдоль дворов
  drawVillageFence(22, 202, 585);
  drawVillageFence(254, 412, 584);
  drawVillageFence(454, 638, 585);
  drawVillageFence(644, 790, 584);
  drawVillageFence(792, 962, 585);
  drawVillageFence(1052, 1254, 585);

  // главная улица (дорога)
  const roadTopL = 590, roadTopR = 584;
  const road = ctx.createLinearGradient(0, 584, 0, H);
  road.addColorStop(0, "#d7bc8b");
  road.addColorStop(0.45, "#c4a374");
  road.addColorStop(1, "#a9885a");
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(0, roadTopL);
  ctx.lineTo(W, roadTopR);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  // кромка дороги
  ctx.strokeStyle = "rgba(88, 66, 38, 0.35)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, roadTopL);
  ctx.lineTo(W, roadTopR);
  ctx.stroke();
  // колеи и полосы дороги
  ctx.strokeStyle = "rgba(105, 78, 46, 0.18)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 642);
  ctx.quadraticCurveTo(640, 630, 1280, 646);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 690);
  ctx.quadraticCurveTo(640, 678, 1280, 694);
  ctx.stroke();
  // камешки и пятна на дороге
  for (let i = 0; i < 92; i++) {
    const px = bgHash(i * 3.1 + 1) * W;
    const py = 596 + bgHash(i * 5.7 + 2) * (H - 604);
    const rx = 1.6 + bgHash(i * 2.3 + 3) * 3.6;
    const ry = rx * (0.35 + bgHash(i + 8) * 0.25);
    ctx.fillStyle = bgHash(i * 1.9 + 5) > 0.5
      ? "rgba(108, 84, 52, 0.22)"
      : "rgba(248, 232, 196, 0.28)";
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // травинки на обочине
  for (let i = 0; i < 70; i++) {
    const px = 6 + i * (W - 12) / 69 + (bgHash(i + 31) - 0.5) * 8;
    const edgeY = roadTopL + (roadTopR - roadTopL) * (px / W);
    const hh = 4 + bgHash(i * 2.7 + 4) * 7;
    ctx.strokeStyle = bgHash(i + 7) > 0.5 ? "rgba(48, 82, 42, 0.75)" : "rgba(82, 120, 60, 0.75)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, edgeY + 1);
    ctx.quadraticCurveTo(px + (bgHash(i * 3.3) - 0.5) * 4, edgeY - hh * 0.5, px + (bgHash(i * 4.1) - 0.5) * 6, edgeY - hh);
    ctx.stroke();
  }

  // указатель «МАГАЗИН»
  drawVillageSign();
}

function drawVillageHud() {
  ctx.save();
  ctx.fillStyle = "rgba(10, 20, 30, 0.52)";
  roundRect(24, 22, 292, 52, 14);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.font = "bold 20px Segoe UI, Arial";
  ctx.fillText("Деревня — главная улица", 44, 55);

  let hint = "";
  if (game.village && game.village.phase === "idle") {
    if (game.signHover) hint = "РЫБОЛОВНЫЙ МАГАЗИН — продать улов и купить снасти";
    else if (game.lakeSignHover) hint = "ОЗЕРО — вернуться на причал";
    else if (game.storeHover) hint = "ОБЫЧНЫЙ МАГАЗИН «ПРОДУКТЫ» — зайти";
    else hint = "Указатель: «РЫБОЛОВНЫЙ МАГАЗИН» — лавка · «ОЗЕРО» — причал · дом справа — «ПРОДУКТЫ»";
  }
  else if (game.village && game.village.phase === "leave") hint = "Идёт в рыболовную лавку…";
  else if (game.village && game.village.phase === "toPier") hint = "Возвращается к озеру, на причал…";
  else if (game.village && game.village.phase === "toStore") hint = "Идёт в обычный магазин «Продукты»…";
  else if (game.village && game.village.phase === "fromStore") hint = "Выходит из магазина на улицу…";
  else if (game.village && game.village.phase === "after") hint = "Он ушёл в магазин";
  if (hint) {
    ctx.textAlign = "center";
    ctx.font = "20px Segoe UI, Arial";
    const tw = ctx.measureText(hint).width;
    ctx.fillStyle = "rgba(10, 20, 30, 0.5)";
    roundRect(W / 2 - tw / 2 - 18, H - 56, tw + 36, 38, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(hint, W / 2, H - 30);
  }
  ctx.restore();
}
