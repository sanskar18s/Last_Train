const files = typeof __BANK__ === "undefined" ? {} : __BANK__;
const samples = {},
  loops = new Map(),
  active = new Set();
let context,
  master,
  limiter,
  meter,
  voice,
  muted = false,
  volume = 0.9;
const data = new Float32Array(1024);
export function setLevel(v) {
  volume = Math.min(1, Math.max(0, v));
  if (master)
    master.gain.setTargetAtTime(muted ? 0 : volume, context.currentTime, 0.012);
}
export function status() {
  if (!context) return "Tap Test sound";
  if (muted || !volume) return "Muted";
  if (context.state !== "running") return "Tap Test sound to enable";
  meter.getFloatTimeDomainData(data);
  let peak = 0;
  for (let n of data) peak = Math.max(peak, Math.abs(n));
  return peak > 0.0002
    ? "Output active · " + Math.round(20 * Math.log10(peak)) + " dBFS"
    : "Audio ready";
}
export function activate(ctx, mute) {
  muted = mute;
  if (!ctx || ctx === context) return;
  context = ctx;
  loops.clear();
  active.clear();
  master = ctx.createGain();
  limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 6;
  limiter.ratio.value = 10;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.18;
  meter = ctx.createAnalyser();
  meter.fftSize = data.length;
  limiter.connect(master).connect(meter).connect(ctx.destination);
  master.gain.value = muted ? 0 : volume;
  for (const [id, b64] of Object.entries(files)) {
    const binary = atob(b64),
      bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
    samples[id] = ctx.decodeAudioData(bytes.buffer).catch(() => null);
  }
}
export function output() {
  return limiter;
}
const levels = {
  menu_loop: 0.75,
  battle_loop: 0.59,
  training_loop: 0.63,
  boss_loop: 0.62,
  engine_loop: 0.24,
  train_loop: 0.39,
  wind_loop: 0.2,
  warning: 0.54,
  fury_start: 0.6,
  damage: 0.66,
};
export function cue(id, loop = false) {
  if (!context || muted || !samples[id]) return false;
  if (id.startsWith("voice")) silence();
  const ctx = context,
    s = ctx.createBufferSource(),
    gain = ctx.createGain();
  gain.gain.value = levels[id] ?? 0.94;
  s.connect(gain).connect(limiter);
  s.loop = loop;
  active.add(s);
  s.onended = () => {
    active.delete(s);
    s.disconnect();
    gain.disconnect();
  };
  if (loop) loops.set(id, s);
  if (id.startsWith("voice")) voice = s;
  samples[id].then((buffer) => {
    if (s.cancel || muted || ctx !== context) return;
    if (!buffer) {
      active.delete(s);
      if (!loop) ping();
      return;
    }
    s.buffer = buffer;
    s.start();
  });
  return true;
}
export function ping() {
  if (!context || muted) return;
  for (const [i, f] of [523, 659, 784].entries()) {
    const o = context.createOscillator(),
      g = context.createGain(),
      t = context.currentTime + i * 0.16;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    o.connect(g).connect(limiter);
    o.start(t);
    o.stop(t + 0.37);
  }
}
function off(s) {
  s.cancel = true;
  active.delete(s);
  if (s.buffer) s.stop();
}
export function silence() {
  if (voice) off(voice);
  voice = null;
}
export function mix(screen, g, mute) {
  if (muted !== mute) {
    muted = mute;
    setLevel(volume);
    if (muted) {
      for (let s of active) off(s);
      loops.clear();
    }
  }
  let want = [];
  if (!mute && screen === "play") {
    want = [
      "train_loop",
      "wind_loop",
      g.training ? "training_loop" : g.boss ? "boss_loop" : "battle_loop",
    ];
    if (g.enemies.some((e) => e.kind === "bike" && e.age >= 0) && !g.pan)
      want.push("engine_loop");
  } else if (!mute && ["home", "help", "replace", "brief"].includes(screen))
    want = ["menu_loop"];
  for (let [key, s] of loops)
    if (!want.includes(key)) {
      off(s);
      loops.delete(key);
    }
  for (let key of want) if (!loops.has(key)) cue(key, true);
}
