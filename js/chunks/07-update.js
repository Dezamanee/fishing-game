// ============================================================
//  ЧАНК: 07-update — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- ОБНОВЛЕНИЕ ----------
function update(dt) {
  game.time += dt;
  game.stateTime += dt;
  const prevBob = game.bobber ? { x: game.bobber.x, y: game.bobber.y } : null;

  updateFace(dt);
  if (game.pocketOpen && !pocketActive()) closePocket();

  if (game.message) {
    game.message.left -= dt;
    if (game.message.left <= 0) game.message = null;
  }

  // анимация потерянной рыбы (промах/сход)
  if (game.lostFx) {
    game.lostFx.t += dt;
    if (game.lostFx.t > game.lostFx.dur) game.lostFx = null;
  }

  // эффект прикормки на воде (60 секунд)
  if (game.baitFx) {
    game.baitFx.t += dt;
    if (game.baitFx.t >= game.baitFx.dur) game.baitFx = null;
  }

  // после вываживания рыбак плавно возвращается на исходное место
  if (game.state === "idle" || game.state === "result") {
    game.standX *= Math.exp(-dt * 4);
    if (Math.abs(game.standX) < 0.5) game.standX = 0;
  }
  if (game.hangingFish) game.hangingFish.t += dt;

  // круги на воде
  for (let i = game.ripples.length - 1; i >= 0; i--) {
    const rp = game.ripples[i];
    rp.life -= dt;
    rp.r += (rp.maxR - rp.r) * dt * 4;
    if (rp.life <= 0) game.ripples.splice(i, 1);
  }

  const b = game.bobber;
  if (b && b.inWater) b.waterT = (b.waterT || 0) + dt;

  // Диспетчер состояний: вместо большой лестницы if/else — карта обработчиков.
  // Каждое состояние вызывает свою update-функцию; неизвестное состояние безопасно игнорируется.
  STATE_UPDATERS[game.state]?.(dt);

  if (game.bucketSplash > 0) {
    game.bucketSplash = Math.max(0, game.bucketSplash - dt);
  }
  // Шкафчик с уловом выезжает, когда рыбак подходит к ведру, и закрывается при уходе
  const stCur = game.stow;
  let nearBucket = false;
  if (stCur) {
    if (stCur.mode === "bucket") nearBucket = stCur.phase === "seated" && stCur.invOpen !== false;
    else if (stCur.phase === "drop") nearBucket = true;
    else if ((stCur.phase === "walk" || stCur.phase === "back") && stCur.offsetX < -28) nearBucket = true;
  }
  const cabTarget = nearBucket ? 1 : 0;
  game.cabinetOpen += (cabTarget - game.cabinetOpen) * (1 - Math.exp(-dt * 7.5));
  if (Math.abs(game.cabinetOpen - cabTarget) < 0.004) game.cabinetOpen = cabTarget;

  // Вкладка города выдвигается при наведении
  const cityTarget = (game.scene === "fishing" && game.cityHover && game.state === "idle") ? 1 : 0;
  game.citySlide += (cityTarget - game.citySlide) * (1 - Math.exp(-dt * 10));
  if (Math.abs(game.citySlide - cityTarget) < 0.004) game.citySlide = cityTarget;
  updateLineBend(dt, prevBob);
  updatePocketAnim(dt);
  updateFisherShopWindow(dt);
  updateMap(dt);
  updateFade(dt);
}

// Диспетчер состояний: { состояние: функция }
const STATE_UPDATERS = {
  intro: (dt) => updateIntro(dt),
  casting: (dt) => updateCasting(dt),
  waiting: (dt) => updateWaiting(dt),
  biting: (dt) => updateBiting(dt),
  reel: (dt) => updateReelGame(dt),
  result: (dt) => updateResult(dt),
  bucket: (dt) => { if (game.stow) updateStow(dt); },
  leaving: (dt) => updateLeave(dt),
  arriving: (dt) => updateArrive(dt),
  village: (dt) => updateVillage(dt),
  shop: (dt) => updateShop(dt),
  store: (dt) => updateStore(dt),
  bait: (dt) => updateBait(dt)
};

// Заброс: сначала замах, затем параболический полёт поплавка до воды
function updateCasting(dt) {
  const b = game.bobber;
  if (!b) return; // без поплавка нечего летать — безопасный выход
  if (!b.launched) {
    // замах: ждём, пока рыбак взмахнёт удочкой
    if (game.stateTime >= windupEndTime()) {
      const tip = rodTip(); // в этот момент уже активен кадр «заброс»
      const g = C.fishing.gravity;
      const landY = C.scene.bobberY;
      const up = rand(C.fishing.castUpMin, C.fishing.castUpMax); // скорость вверх, px/с
      const dy = landY - tip.y;
      // Время полёта до воды из уравнения y = y0 + vy*t + g*t^2/2
      const flight = (up + Math.sqrt(up * up + 2 * g * dy)) / g;
      // Куда целимся (в пределах воды) и какая нужна горизонтальная скорость,
      // чтобы попасть туда по параболе
      const targetX = rand(C.scene.bobberMinX, C.scene.bobberMaxX);
      b.startX = tip.x;
      b.startY = tip.y;
      b.vx = (targetX - tip.x) / flight;
      b.vy = -up;
      b.gravity = g;
      b.flightTime = flight;
      b.targetX = targetX;
      b.targetY = landY;
      b.x = tip.x;
      b.y = tip.y;
      b.launched = true;
      b.launchTime = game.stateTime;
      b.angle = 0;
      b.waterT = 0;
      b.inWater = false;
    }
  } else {
    // Реалистичный полёт по параболе: постоянная горизонтальная скорость,
    // вертикальная под гравитацией; место падения — пересечение с уровнем воды.
    // Поплавок за время полёта делает полный оборот 360° и к воде подходит вертикально.
    const ft = game.stateTime - b.launchTime;
    const t = Math.min(ft, b.flightTime);
    b.x = b.startX + b.vx * t;
    b.y = b.startY + b.vy * t + 0.5 * b.gravity * t * t;
    const flyP = Math.min(1, ft / b.flightTime);
    const spinP = Math.min(1, flyP / 0.82);
    b.angle = Math.PI * 2 * easeInOutQuad(spinP);
    if (ft >= b.flightTime) {
      b.x = b.targetX;
      b.y = b.targetY;
      b.angle = 0;
      b.inWater = true;
      b.waterT = 0;
      game.waitFor = rand(C.fishing.minWait, C.fishing.maxWait);
      addRipple(b.x, b.y, 45, 0.6);
      setState("waiting");
    }
  }
}

// Ожидание поклёвки: по истечении таймера начинается окно поклёвки
function updateWaiting(dt) {
  const b = game.bobber;
  if (game.stateTime >= game.waitFor) {
    game.biteLeft = C.fishing.biteWindow;
    if (b) addRipple(b.x, b.y, 55, 0.5);
    setState("biting");
  }
}

// Поклёвка: если не подсекли вовремя — рыба уходит
function updateBiting(dt) {
  game.biteLeft -= dt;
  if (game.biteLeft <= 0) {
    showMessage("Ушла…", "#ffd08a", 1.4);
    const b = game.bobber;
    const bx = b ? b.x : C.scene.pierRightX + 300;
    const by = b ? b.y : C.scene.bobberY;
    addRipple(bx, by, 58, 0.65);
    addRipple(bx - 10, by + 3, 36, 0.5);
    startLostFx("missed", bx, by, pickFish().color);
    game.reaction = { kind: "missed", t: 0, dur: 1.5 };
    game.bobber = null;
    setState("result");
  }
}

// Результат поимки/схода: реакция, возврат на место, снятие рыбки с удочки в ведро
function updateResult(dt) {
  const reacting = updateReaction(dt);
  const walkingBack = reacting ? false : updateReturnWalk(dt);
  // после возврата на место — снять рыбку с удочки и убрать её в ведро
  if (!walkingBack && !game.stow && game.hangingFish && game.state === "result") {
    if (rigReady()) {
      game.stow = {
        phase: "take",
        t: 0,
        taken: false,
        offsetX: 0,
        phaseW: 0,
        stepAmp: 0,
        fishX: 0,
        fishY: 0,
        fishRot: -Math.PI / 2,
        fishScale: 1,
        fishAlpha: 1,
        dropStart: false,
        splashDone: false,
        fishStored: false,
        rodDown: false
      };
    } else {
      game.hangingFish = null;
    }
  }
  if (game.stow) updateStow(dt);
  if (game.state === "result" && game.stateTime > 1.6 && !game.returnWalk && !game.stow && !game.reaction) {
    game.rigPose = null;
    game.rigMatrices = null;
    game.rigTip = null;
    setState("idle");
  }
}

// Изгиб лески: при броске леска отстаёт от летящего поплавка (хлыст),
// на воде — плавно провисает и слегка покачивается
function updateLineBend(dt, prevBob) {
  const b = game.bobber;
  let tx = 0, ty = 0;
  if (b && b.launched) {
    if (game.state === "casting") {
      const vx = (dt > 0 && prevBob) ? (b.x - prevBob.x) / dt : 0;
      const vy = (dt > 0 && prevBob) ? (b.y - prevBob.y) / dt : 0;
      tx = -vx * 0.055;
      ty = -vy * 0.055 + 10;
      const len = Math.hypot(tx, ty);
      if (len > 60) { tx = tx / len * 60; ty = ty / len * 60; }
    } else if (game.state === "reel" && game.reel) {
      const r = game.reel;
      tx = Math.sin(game.time * 6) * (4 + 10 * r.pull);
      ty = 52 - 22 * r.effort + 8 * r.pull;
    } else {
      tx = Math.sin(game.time * 1.7) * 7;
      ty = 52 + Math.sin(game.time * 2.3) * 4;
    }
  }
  const k = 1 - Math.exp(-dt * 10);
  game.lineBend.x += (tx - game.lineBend.x) * k;
  game.lineBend.y += (ty - game.lineBend.y) * k;
}
