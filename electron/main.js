const { app, BrowserWindow, Menu, Notification } = require("electron");
const path = require("path");
const { startAutoUpdater, getActiveGameDir } = require("./updater");

const FALLBACK_DIR = path.join(__dirname, "..");
const REPO = "Dezamanee/fishing-game";
const BRANCH = "main";

function createWindow() {
  const userDataDir = app.getPath("userData");
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 450,
    useContentSize: true,
    frame: false,          // без рамки и заголовка окна
    fullscreen: true,      // сразу в полный экран
    fullscreenable: true,
    backgroundColor: "#10151c",
    title: "Рыбалка",
    autoHideMenuBar: true,
    icon: path.join(FALLBACK_DIR, "assets", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.setMenuBarVisibility(false);
  win.setFullScreen(true);

  // F11 — переключить полный экран / окно без рамки, Esc — выйти из полного экрана
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    if (input.key === "F11") {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    } else if (input.key === "Escape" && win.isFullScreen()) {
      event.preventDefault();
      win.setFullScreen(false);
    }
  });

  const gameDir = getActiveGameDir(userDataDir, FALLBACK_DIR);
  win.loadFile(path.join(gameDir, "index.html"));

  // Автообновление: проверка при запуске и раз в 10 минут,
  // при новом коммите в GitHub файлы игры скачиваются и окно перезагружается.
  startAutoUpdater({
    win,
    userDataDir,
    fallbackDir: FALLBACK_DIR,
    repo: REPO,
    branch: BRANCH,
    onUpdated: (res) => {
      if (Notification.isSupported()) {
        new Notification({
          title: "Рыбалка",
          body: `Игра обновлена до последнего коммита (${res.sha.slice(0, 7)})`
        }).show();
      }
    }
  });
}

Menu.setApplicationMenu(null);

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
