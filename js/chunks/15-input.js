// ============================================================
//  ЧАНК: 15-input — модуль «Рыбалка» (вынесен из монолита game.js)
//  Подключается в index.html в порядке номеров.
//  Глобальные функции/переменные сохранены — см. game.js.bak
// ============================================================
// ---------- ИГРОВОЙ ЦИКЛ ----------
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  // Один сбой в update/render не должен замораживать игру чёрным экраном:
  // логируем ошибку, но всегда планируем следующий кадр.
  try {
    update(dt);
  } catch (err) {
    console.error("Ошибка в update():", err);
  }
  try {
    render();
  } catch (err) {
    console.error("Ошибка в render():", err);
  }
  requestAnimationFrame(loop);
}

// ---------- ВВОД ----------
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height)
  };
}

function updateHover(pt) {
  const overBucket = game.scene === "fishing" && !game.bucketTaken && pointInBucket(pt) && (game.state === "idle" || bucketSeated());
  const overCity = game.scene === "fishing" && game.state === "idle" && pointInCityTab(pt);
  const overPocket = pointInPocket(pt);
  const pocketSlot = pocketSlotAtPoint(pt);
  const overPocketSlot = pocketSlot >= 0;
  const overPocketMap = pointInPocketMap(pt);
  const overSign = game.scene === "village" && game.state === "village" && game.village &&
    game.village.phase === "idle" && pointInShopSign(pt);
  const overLakeSign = game.scene === "village" && game.state === "village" && game.village &&
    game.village.phase === "idle" && pointInLakeSign(pt);
  const overStore = pointInVillageStore(pt);
  const overShopExit = pointInShopExit(pt) || pointInStoreExit(pt);
  const overShopDoor = pointInShopDoor(pt) || pointInStoreDoor(pt);
  const spNow = game.shop;
  const sellerOpen = !!(spNow && spNow.sellerOpen);
  const shopIdx = sellerOpen ? -1 : shopItemAtPoint(pt);
  const overShopItem = shopIdx >= 0;
  const overShopkeeper = pointInShopkeeper(pt);
  const sellerIdx = sellerOpen ? sellerItemAtPoint(pt) : -1;
  const overSellerClose = sellerOpen && pointInSellerClose(pt);
  const stNow = game.store;
  const storePanelOpen = !!(stNow && stNow.sellerOpen);
  const storeIdx = storePanelOpen ? storeItemAtPoint(pt) : -1;
  const overStoreClose = storePanelOpen && pointInStoreClose(pt);
  const overStoreSeller = pointInStoreSeller(pt);
  const overStoreShelf = !storePanelOpen && pointInStoreShelf(pt);
  const st = game.stow;
  const invOpen = st && st.invOpen !== false;
  const clickClose = bucketSeated() && (bucketFull()
    ? (invOpen && !pointInCabinet(pt))
    : !pointInCabinet(pt));
  game.hoverBucket = overBucket;
  game.cityHover = overCity;
  game.hoverBait = false;
  game.hoverPocket = overPocket;
  game.pocketSlotHover = pocketSlot;
  game.pocketMapHover = pointInPocketMap(pt);
  if (game.map) game.map.hover = mapLocIdAt(pt);
  game.signHover = overSign;
  game.lakeSignHover = overLakeSign;
  game.storeHover = overStore;
  game.hoverItem = overShopItem ? shopIdx : -1;
  game.shopkeeperHover = overShopkeeper;
  game.sellerHover = sellerIdx;
  game.storeSellerHover = overStoreSeller;
  game.storeShelfHover = overStoreShelf;
  game.storeItemHover = storeIdx;
  game.shopExitHover = overShopExit;
  game.shopDoorHover = overShopDoor;
  canvas.style.cursor = (overBucket || overCity || clickClose || overPocket || overPocketSlot || overPocketMap || overSign || overLakeSign || overStore || overShopExit || overShopDoor || overShopItem || overShopkeeper || sellerIdx >= 0 || overSellerClose || overStoreSeller || overStoreShelf || storeIdx >= 0 || overStoreClose) ? "pointer" : "default";
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") {
    if (game.map) { closeMap(); game.map.hover = -1; }
    else if (game.store && game.store.sellerOpen) { game.store.sellerOpen = false; game.storeItemHover = -1; }
    else if (game.state === "store" && storeCanExit()) startStoreExit();
    else if (game.shop && game.shop.sellerOpen) { game.shop.sellerOpen = false; game.sellerHover = -1; }
    else if (game.pocketOpen) closePocket();
    else if (shopCanExit()) startShopExit();
    else closeBucketVisit();
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat) return;
    if (game.state === "bucket") {
      if (bucketSeated()) closeBucketVisit();
      return;
    }
    if (game.state === "reel") game.zoneHold = true;
    else handleAction();
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") game.zoneHold = false;
});
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  const pt = canvasPoint(e);
  // Карта локаций открыта — перехватываем клики
  if (game.map) {
    const loc = mapLocIdAt(pt);
    if (loc >= 0) {
      mapGoTo(loc);
    } else if (!pointInMap(pt)) {
      closeMap();
    }
    updateHover(pt);
    return;
  }
  if (game.state === "reel") {
    game.zoneHold = true;
    return;
  }
  if (game.state === "village") {
    if (game.village && game.village.phase === "idle") {
      if (pointInShopSign(pt)) startVillageLeave();
      else if (pointInLakeSign(pt)) startVillageToLake();
      else if (pointInVillageStore(pt)) startVillageToStore();
    }
    updateHover(pt);
    return;
  }
  if (game.state === "store") {
    const st = game.store;
    if (pointInStoreExit(pt) || pointInStoreDoor(pt)) {
      if (st) st.sellerOpen = false;
      startStoreExit();
    } else if (st) {
      if (st.sellerOpen) {
        const idx = storeItemAtPoint(pt);
        if (idx >= 0) storeBuyItem(idx);
        else if (pointInStoreClose(pt) || pointInStoreSeller(pt) || !pointInStorePanel(pt)) {
          st.sellerOpen = false;
          st.sellerHover = -1;
          game.storeItemHover = -1;
        }
      } else if (st.phase === "idle" && (pointInStoreSeller(pt) || pointInStoreShelf(pt))) {
        st.sellerOpen = true;
        st.sellerHover = -1;
      }
    }
    updateHover(pt);
    return;
  }
  if (game.state === "shop") {
    const sp = game.shop;
    if (pointInShopExit(pt) || pointInShopDoor(pt)) {
      if (sp) sp.sellerOpen = false;
      startShopExit();
    } else if (sp) {
      if (sp.sellerOpen) {
        const idx = sellerItemAtPoint(pt);
        if (idx >= 0) {
          if (!sp.items[idx].taken && sp.phase === "idle") startShopPick(idx);
        } else if (pointInSellerClose(pt) || pointInShopkeeper(pt) || !pointInSellerPanel(pt)) {
          sp.sellerOpen = false;
          sp.sellerHover = -1;
        }
      } else if (pointInShopkeeper(pt)) {
        if (game.bucketFish.length > 0) {
          if (sp.phase === "counter") {
            startShopSell(sp);
          } else if (sp.phase === "idle") {
            sp.pendingSell = true;
            sp.sellerOpen = false;
            sp.phase = "toCounter";
            sp.t = 0;
            sp.phaseW = 0;
          }
        } else if (sp.phase === "idle" || sp.phase === "counter" || sp.phase === "sold") {
          if (sp.phase !== "idle") { sp.phase = "idle"; sp.t = 0; sp.phaseW = 0; }
          sp.sellerOpen = true;
          sp.sellerHover = -1;
          sp.pendingSell = false;
        }
      } else if (sp.phase === "idle") {
        const idx = shopItemAtPoint(pt);
        if (idx >= 0) startShopPick(idx);
      }
    }
    updateHover(pt);
    return;
  }
  if (game.state === "idle" && game.scene === "fishing" && (game.cabinetOpen || 0) <= 0.05) {
    if (game.pocketOpen) {
      const slot = pocketSlotAtPoint(pt);
      if (slot >= 0) {
        usePocketSlot(slot);
        updateHover(pt);
        return;
      }
      if (pointInPocketMap(pt)) {
        openMap();
        updateHover(pt);
        return;
      }
      if (pointInPocket(pt)) {
        closePocket();
        updateHover(pt);
        return;
      }
      if (!pointInPocketPanel(pt)) {
        closePocket();
        updateHover(pt);
        return;
      }
      updateHover(pt);
      return;
    }
    if (pointInPocket(pt)) {
      game.pocketOpen = true;
      game.pocketSlotHover = -1;
      updateHover(pt);
      return;
    }
  }
  if (game.state === "idle" && pointInCityTab(pt)) {
    startCityLeave();
    updateHover(pt);
    return;
  }
  if (game.state === "bucket") {
    if (bucketSeated()) {
      if (pointInBucket(pt)) {
        if (bucketFull()) {
          const st = game.stow;
          st.invOpen = !(st.invOpen !== false);
        } else {
          closeBucketVisit();
        }
      } else if (!pointInCabinet(pt)) {
        closeBucketVisit();
      }
    }
    updateHover(pt);
    return;
  }
  if (game.state === "idle" && pointInBucket(pt)) {
    startBucketVisit();
    updateHover(pt);
    return;
  }
  handleAction();
});
canvas.addEventListener("pointermove", (e) => updateHover(canvasPoint(e)));
canvas.addEventListener("pointerleave", () => {
  game.hoverBucket = false;
  game.cityHover = false;
  game.signHover = false;
  game.lakeSignHover = false;
  game.hoverItem = -1;
  game.shopExitHover = false;
  game.shopDoorHover = false;
  game.hoverBait = false;
  game.hoverPocket = false;
  game.pocketSlotHover = -1;
  game.pocketMapHover = false;
  canvas.style.cursor = "default";
});
window.addEventListener("pointerup", () => { game.zoneHold = false; });
window.addEventListener("pointercancel", () => { game.zoneHold = false; });
window.addEventListener("blur", () => { game.zoneHold = false; });

requestAnimationFrame(loop);
