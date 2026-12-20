// ============================================================
//  ЗВУКОВОЙ МОДУЛЬ «РЫБАЛКА»
//  Все звуки синтезируются через Web Audio API — внешних файлов нет.
//  Работает и в браузере, и в Electron. Доступен как `SFX`.
//  Включение/выключение звука — через SFX.muted + кнопка M.
// ============================================================
const SFX = (() => {
  let ctx = null;
  let master = null;
  let envNode = null;      // узел фонового окружения
  let muted = false;
  let envScene = null;     // текущая сцена окружения
  let enabled = false;     // была ли инициализация (после жеста)
  let noiseBuf = null;

  // --- инициализация ---
  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.0;
      master.connect(ctx.destination);
      envNode = ctx.createGain();
      envNode.gain.value = 0.0;
      envNode.connect(master);
      noiseBuf = makeNoise();
      enabled = true;
      // с переходом из muted-состояния
      master.gain.value = muted ? 0 : 0.9;
      return true;
    } catch (e) {
      return false;
    }
  }

  function makeNoise() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function resume() {
    if (!ctx && !ensure()) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  // --- базовые генераторы ---
  function tone(freq, dur, { type = "sine", vol = 0.2, attack = 0.01, release = 0.08, freqEnd = null } = {}) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.01, dur - release));
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, { vol = 0.2, type = "lowpass", cutoff = 1200, attack = 0.01, release = 0.08, q = 1 } = {}) {
    if (!ctx || muted || !noiseBuf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = cutoff;
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.01, dur - release));
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function sweep(f0, f1, dur, { type = "sine", vol = 0.2 } = {}) {
    tone(f0, dur, { type, vol, freqEnd: f1, attack: 0.02, release: 0.06 });
  }

  // пресеты высоты (для писключих «природных» звуков)
  function bird(freq, dur, vol) {
    sweep(freq, freq * 1.4, dur, { type: "sine", vol });
    sweep(freq * 0.9, freq, dur * 0.6, { type: "sine", vol: vol * 0.7 });
  }

  // --- окружение: запуск/смена/остановка ---
  function setEnv(scene) {
    if (envScene === scene) return;
    envScene = scene;
    if (!ctx) return;
    // плавное затухание текущего
    const now = ctx.currentTime;
    envNode.gain.cancelScheduledValues(now);
    envNode.gain.setTargetAtTime(0, now, 0.2);
    // очистить старые источники
    window.clearInterval(SFX.__envTimer);
    if (!scene) return;
    startEnvSources(scene);
  }

  function startEnvSources(scene) {
    // подъём громкости фона
    const now = ctx.currentTime;
    envNode.gain.cancelScheduledValues(now);
    envNode.gain.setTargetAtTime(scene === "shop" ? 0.18 : 0.30, now, 0.6);

    // шумовой «подушка» — вода/ветер, приглушённый
    if (scene === "fishing") {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 420;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      src.connect(f); f.connect(g); g.connect(envNode);
      src.start();
      // плескание волн — редкие всплески
      SFX.__envTimer = window.setInterval(() => {
        waveSplash();
      }, randRange(2600, 5200));
    } else if (scene === "village") {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 300;
      const g = ctx.createGain();
      g.gain.value = 0.035;
      src.connect(f); f.connect(g); g.connect(envNode);
      src.start();
      // случайные птицы
      SFX.__envTimer = window.setInterval(() => {
        bird(randRange(1800, 3400), randRange(0.08, 0.16), randRange(0.02, 0.045));
      }, randRange(1800, 4200));
    } else if (scene === "shop" || scene === "store") {
      // тихий «комнатный» шум
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 250;
      const g = ctx.createGain();
      g.gain.value = 0.025;
      src.connect(f); f.connect(g); g.connect(envNode);
      src.start();
    }
  }

  // редкие всплески волн на озере (слышимые, не только фон)
  SFX.__envTimer = null;

  // --- публичные эффекты ---
  function click() {
    tone(880, 0.05, { type: "square", vol: 0.05 });
    tone(1300, 0.04, { type: "sine", vol: 0.04 });
  }
  function hover() {
    tone(620, 0.03, { type: "sine", vol: 0.02 });
  }
  function buy() {
    tone(660, 0.09, { type: "square", vol: 0.07 });
    setTimeout(() => tone(990, 0.12, { type: "square", vol: 0.07 }), 70);
  }
  function sell() {
    tone(520, 0.1, { type: "square", vol: 0.07 });
    setTimeout(() => tone(780, 0.14, { type: "square", vol: 0.07 }), 80);
  }
  function notEnough() {
    tone(180, 0.12, { type: "sawtooth", vol: 0.08 });
    tone(140, 0.16, { type: "sawtooth", vol: 0.08 });
  }
  function castSwing() {
    sweep(300, 140, 0.16, { type: "sine", vol: 0.10 });
  }
  function splash() {
    noise(0.28, { type: "bandpass", cutoff: 700, vol: 0.22, q: 1.2, attack: 0.005, release: 0.2 });
    sweep(1400, 300, 0.12, { type: "sine", vol: 0.05 });
  }
  function bite() {
    // трель — резкая поклёвка
    tone(1200, 0.05, { type: "square", vol: 0.08 });
    setTimeout(() => tone(1200, 0.05, { type: "square", vol: 0.08 }), 90);
    setTimeout(() => tone(900, 0.09, { type: "square", vol: 0.07 }), 190);
  }
  function reelStart() {
    sweep(900, 500, 0.14, { type: "square", vol: 0.07 });
  }
  function reelTick() {
    // равномерный стук катушки
    tone(700, 0.02, { type: "square", vol: 0.03 });
  }
  function grab() {
    sweep(500, 900, 0.12, { type: "square", vol: 0.07 });
  }
  function fishCaught() {
    tone(700, 0.1, { type: "triangle", vol: 0.08 });
    setTimeout(() => tone(950, 0.1, { type: "triangle", vol: 0.08 }), 110);
    setTimeout(() => tone(1250, 0.16, { type: "triangle", vol: 0.08 }), 230);
  }
  function fishEscape() {
    sweep(700, 200, 0.28, { type: "sawtooth", vol: 0.08 });
  }
  function fishMiss() {
    sweep(400, 150, 0.22, { type: "sawtooth", vol: 0.06 });
  }
  function bucketSplash() {
    splash();
    sweep(160, 60, 0.2, { type: "sine", vol: 0.08 });
  }
  function door() {
    noise(0.16, { type: "lowpass", cutoff: 500, vol: 0.07, attack: 0.04, release: 0.1 });
    tone(120, 0.14, { type: "sine", vol: 0.05 });
  }
  function footstep() {
    noise(0.05, { type: "lowpass", cutoff: 400, vol: 0.025, attack: 0.005, release: 0.04 });
    tone(90, 0.05, { type: "sine", vol: 0.015 });
  }
  function coin() {
    tone(1300, 0.07, { type: "square", vol: 0.07 });
    setTimeout(() => tone(1800, 0.1, { type: "square", vol: 0.05 }), 60);
  }
  function pickup() {
    sweep(600, 900, 0.08, { type: "sine", vol: 0.06 });
  }
  function bait() {
    noise(0.2, { type: "highpass", cutoff: 900, vol: 0.06 });
    sweep(300, 120, 0.2, { type: "sine", vol: 0.05 });
  }
  function pocketIn() {
    tone(500, 0.06, { type: "square", vol: 0.05 });
    setTimeout(() => tone(800, 0.06, { type: "square", vol: 0.05 }), 60);
  }

  // волновой всплеск (служебный, для фоновых волн)
  function waveSplash() {
    noise(0.1, { type: "bandpass", cutoff: 500, vol: 0.05, attack: 0.08, release: 0.06 });
  }

  function randRange(a, b) { return a + Math.random() * (b - a); }

  // --- переключение звука ---
  function toggleMute() {
    muted = !muted;
    if (ctx && master) {
      master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
    }
    return muted;
  }

  function init() { resume(); }

  // Подписка на клик для разблокировки аудио в браузере
  const unlock = () => { resume(); };
  if (typeof window !== "undefined") {
    window.addEventListener("pointerdown", unlock, { once: false });
    window.addEventListener("keydown", unlock, { once: false });
  }

  return {
    init, resume, ensure, setEnv, toggleMute,
    get muted() { return muted; },
    click, hover, buy, sell, notEnough, castSwing, splash, bite, reelStart, reelTick,
    grab, fishCaught, fishEscape, fishMiss, bucketSplash, door, footstep, coin, pickup, bait, pocketIn
  };
})();