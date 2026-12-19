const https = require("https");
const fs = require("fs");
const path = require("path");
const AdmZip = require("adm-zip");
const { URL } = require("url");

const DEFAULTS = {
  repo: "Dezamanee/fishing-game",
  branch: "main",
  intervalMs: 10 * 60 * 1000,
  startupDelayMs: 1500
};

// Какие файлы из репозитория относятся к самой игре (обновляем только их)
const WEB_ENTRY = /^(index\.html|css\/.+|js\/.+|assets\/.+)$/;

function logLine(logFile, msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  if (logFile) {
    try {
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      fs.appendFileSync(logFile, line + "\n");
    } catch (e) { /* ignore */ }
  }
}

function getBuffer(url, redirectsLeft = 4) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        "User-Agent": "fishing-game-updater",
        "Accept": "application/vnd.github+json"
      }
    }, (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
        res.resume();
        resolve(getBuffer(new URL(res.headers.location, url).toString(), redirectsLeft - 1));
        return;
      }
      if (status !== 200) {
        res.resume();
        reject(new Error(`HTTP ${status} для ${url}`));
        return;
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    });
    req.setTimeout(20000, () => req.destroy(new Error("Таймаут запроса")));
    req.on("error", reject);
  });
}

async function fetchLatestSha(opts) {
  const data = await getBuffer(`https://api.github.com/repos/${opts.repo}/commits/${opts.branch}`);
  const json = JSON.parse(data.toString("utf8"));
  if (!json || !json.sha) throw new Error("GitHub API не вернул sha коммита");
  return {
    sha: json.sha,
    date: json.commit && json.commit.committer ? json.commit.committer.date : null,
    message: json.commit && json.commit.message ? json.commit.message.split("\n")[0] : ""
  };
}

function readState(stateFile) {
  try {
    return JSON.parse(fs.readFileSync(stateFile, "utf8"));
  } catch (e) {
    return null;
  }
}

function writeState(stateFile, data) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify(data, null, 2), "utf8");
}

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function extractGame(zipBuffer, destDir) {
  const zip = new AdmZip(zipBuffer);
  const entries = zip.getEntries();
  rmrf(destDir);
  fs.mkdirSync(destDir, { recursive: true });
  let count = 0;
  for (const entry of entries) {
    if (entry.isDirectory) continue;
    const parts = entry.entryName.split("/");
    if (parts.length < 2) continue; // корневая папка архива fishing-game-main/
    const rel = parts.slice(1).join("/");
    if (!WEB_ENTRY.test(rel)) continue;
    const outPath = path.join(destDir, rel);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, entry.getData());
    count++;
  }
  if (!fs.existsSync(path.join(destDir, "index.html"))) {
    throw new Error("В архиве нет index.html");
  }
  return count;
}

// Проверяет GitHub и при новом коммите скачивает zip ветки, распаковывает файлы игры в userData/game
async function checkAndUpdate(options) {
  const opts = { ...DEFAULTS, ...options };
  const userDataDir = opts.userDataDir;
  const gameDir = path.join(userDataDir, "game");
  const stagingDir = path.join(userDataDir, "game-staging");
  const stateFile = path.join(userDataDir, "update-state.json");
  const logFile = path.join(userDataDir, "updater.log");
  const log = (m) => logLine(logFile, m);

  const latest = await fetchLatestSha(opts);
  const state = readState(stateFile);
  if (state && state.sha === latest.sha && fs.existsSync(path.join(gameDir, "index.html"))) {
    log(`Актуальная версия уже установлена (${latest.sha.slice(0, 7)})`);
    return { updated: false, sha: latest.sha };
  }

  log(`Найден новый коммит ${latest.sha.slice(0, 7)}: ${latest.message}`);
  const zipUrl = `https://codeload.github.com/${opts.repo}/zip/refs/heads/${opts.branch}`;
  const zipBuffer = await getBuffer(zipUrl);
  const count = extractGame(zipBuffer, stagingDir);
  rmrf(gameDir);
  fs.renameSync(stagingDir, gameDir);
  writeState(stateFile, { sha: latest.sha, updatedAt: new Date().toISOString(), files: count });
  log(`Обновление установлено: файлов ${count}, коммит ${latest.sha.slice(0, 7)}`);
  return { updated: true, sha: latest.sha, files: count, message: latest.message };
}

function getActiveGameDir(userDataDir, fallbackDir) {
  const updated = path.join(userDataDir, "game");
  if (fs.existsSync(path.join(updated, "index.html"))) return updated;
  return fallbackDir;
}

function startAutoUpdater({ win, userDataDir, fallbackDir, repo, branch, intervalMs, startupDelayMs, onUpdated }) {
  const opts = { userDataDir, repo, branch };
  let busy = false;

  const run = async () => {
    if (busy) return null;
    busy = true;
    try {
      const res = await checkAndUpdate(opts);
      if (res && res.updated && win && !win.isDestroyed()) {
        const entry = path.join(getActiveGameDir(userDataDir, fallbackDir), "index.html");
        logLine(path.join(userDataDir, "updater.log"), `Перезагружаю игру: ${entry}`);
        await win.loadFile(entry);
        if (typeof onUpdated === "function") onUpdated(res);
      }
      return res;
    } catch (e) {
      logLine(path.join(userDataDir, "updater.log"), `Ошибка автообновления: ${e.message}`);
      return null;
    } finally {
      busy = false;
    }
  };

  const timer = setTimeout(run, startupDelayMs || DEFAULTS.startupDelayMs);
  const interval = setInterval(run, intervalMs || DEFAULTS.intervalMs);
  if (win && !win.isDestroyed()) {
    win.on("closed", () => {
      clearTimeout(timer);
      clearInterval(interval);
    });
  }
  return { run };
}

module.exports = {
  checkAndUpdate,
  getActiveGameDir,
  startAutoUpdater,
  fetchLatestSha,
  extractGame,
  DEFAULTS
};
