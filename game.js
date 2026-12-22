import { scenes } from "./ambush.js";
import { chapters, lessons, training, drill } from "./campaign.js";
import {
  activate,
  cue,
  silence,
  mix,
  ping,
  setLevel,
  status,
  output,
} from "./sound.js";
import { draw, shot } from "./world.js";
import {
  startRun,
  stage,
  shoot,
  reload,
  types,
  guns,
  sectors,
  clamp,
} from "./director.js";
const $ = (id) => document.getElementById(id),
  ui = $("ui"),
  world = $("world"),
  hud = $("fx"),
  c = hud.getContext("2d");
const menuScene = {
  cars: [-1, -2, 1, 9, 14].map((t) => ({ t, hp: 100, max: 100 })),
  crew: [],
  region: 0,
  enemies: [],
};
let g,
  screen = "",
  held = false,
  drag = null,
  fireId = null,
  touch = matchMedia("(pointer:coarse)").matches,
  aim = { x: 0.5, y: 0.5 },
  effects = [],
  last = performance.now(),
  time = 0,
  notice = 0,
  audio,
  sdk,
  playing = false,
  keys = {},
  timer = 0;
function read(key, f) {
  try {
    return JSON.parse(localStorage.getItem("tt4-" + key)) ?? f;
  } catch {
    return f;
  }
}
function write(key, value) {
  if (key === "run" && g?.training) return;
  try {
    localStorage.setItem("tt4-" + key, JSON.stringify(value));
  } catch {}
}
let meta = read("meta", { best: 0, combo: 0, muted: false, auto: true });
function signal(active) {
  if (active === playing) return;
  playing = active;
  try {
    sdk?.game[active ? "gameplayStart" : "gameplayStop"]();
  } catch {}
}
if (
  /^https?:$/.test(location.protocol) &&
  (/(^|\.)crazygames\.(com|net)$/i.test(location.hostname) ||
    /https:\/\/([a-z0-9-]+\.)*crazygames\.com\//i.test(document.referrer) ||
    new URLSearchParams(location.search).get("sdk") === "1")
) {
  let sdkTag = document.createElement("script");
  sdkTag.src = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
  sdkTag.onload = async () => {
    try {
      sdk = window.CrazyGames.SDK;
      await sdk.init();
      if (playing) sdk.game.gameplayStart();
    } catch {
      sdk = null;
    }
  };
  document.head.append(sdkTag);
}
function tone(hz = 240, len = 0.1, kind = "triangle", vol = 0.055) {
  if (meta.muted || !audio) return;
  let a = audio.createOscillator(),
    b = audio.createGain(),
    t = audio.currentTime;
  a.type = kind;
  a.frequency.value = hz;
  a.frequency.exponentialRampToValueAtTime(hz * 0.33, t + len);
  b.gain.value = vol;
  b.gain.exponentialRampToValueAtTime(0.0001, t + len);
  a.connect(b).connect(output());
  a.start();
  a.stop(t + len);
}
meta.volume ??= 90;
setLevel(meta.volume / 100);
function unlock() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!audio || audio.state === "closed")
      audio = new Audio({ latencyHint: "interactive" });
    if (audio.state !== "running") audio.resume()?.catch(() => {});
    activate(audio, meta.muted);
    mix(screen, g, meta.muted);
  } catch {
    msg("Audio unavailable • check browser sound permissions");
  }
}
for (let event of ["pointerdown", "touchend", "keydown"])
  window.addEventListener(
    event,
    () => {
      if (audio?.state !== "running") unlock();
    },
    { capture: true, passive: true },
  );
function audioControls() {
  return (
    '<div class="soundbox">' +
    button("sound", meta.muted ? "Unmute" : "Mute") +
    '<input id="level" type="range" min="0" max="100" aria-label="Volume" value="' +
    (meta.muted ? 0 : meta.volume) +
    '">' +
    button("test", "Test sound") +
    '<div id="meter"></div></div>'
  );
}
function adjust(value) {
  meta.muted = value === 0;
  if (value) meta.volume = value;
  setLevel(meta.volume / 100);
  mix(screen, g, meta.muted);
  write("meta", meta);
  $("level").value = value;
  ui.querySelector("[data-act=sound]").textContent = meta.muted
    ? "Unmute"
    : "Mute";
  if ($("meter")) $("meter").textContent = status();
}
ui.oninput = (e) => {
  if (e.target.id === "level") {
    unlock();
    adjust(Number(e.target.value));
  }
};
let pressedButton = null;
function change(name) {
  pressedButton = null;
  silence();
  screen = name;
  mix(screen, g, meta.muted);
  if (name === "pause") cue("pause");

  held = false;
  drag = null;
  fireId = null;
  keys = {};
  effects = [];
  signal(name === "play");
  document.body.classList.toggle("live", name === "play");
  $("msg").textContent = "";
  c.clearRect(0, 0, innerWidth, innerHeight);
}
function msg(text, duration = 1.2) {
  $("msg").textContent = text;
  notice = time + duration;
}
const button = (id, label, cl = "") =>
  '<button data-act="' + id + '" class="' + cl + '">' + label + "</button>";
const pad = (v) => String(v).padStart(6, "0");
function home() {
  g = null;
  change("home");
  const old = read("run", null);
  ui.innerHTML =
    '<div class="shade"></div><div class="home"><small>◆ &nbsp; NORTHERN RAIL &nbsp; / &nbsp; ARCADE 07</small><h1>THE LAST<span>TRACK</span></h1><div class="sub">CROSSFIRE</div><p>High score &nbsp; ' +
    pad(meta.best) +
    " &nbsp; / &nbsp; Best chain ×" +
    meta.combo +
    "</p>" +
    (old
      ? button(
          "resume",
          "Continue • Wave " + old.wave + " <span>→</span>",
          "primary",
        )
      : "") +
    button("start", "Story campaign <span>→</span>", old ? "" : "primary") +
    button("train", "Basic training <span>06 drills</span>") +
    button("endless", "Endless") +
    button("help", "How to play") +
    audioControls() +
    "</div>";
}
function panel(name, title, content) {
  change(name);
  ui.innerHTML =
    '<div class="scrim"><div class="panel"><small>Crossfire &nbsp; / &nbsp; Northern Rail</small><h2>' +
    title +
    "</h2>" +
    content +
    "</div></div>";
}
function help() {
  panel(
    "help",
    "Clear the line",
    '<p>Outriders drive on the service roads. The Dreadnought is an airborne gunship. Shoot gold diamonds to sever a bridge cable or explode a fuel tank for 250 extra points. Shoot bombs to delay nearby attacks by two seconds. Shoot roof gunners when they pop up. Watch for an ambush as the camera swings away. The camera follows each attack. Move the crosshair with your mouse, then click or hold to shoot. On touchscreens, tap a target or drag to steer the sight. Auto fire shoots under your finger while you drag. Switch it off to use the separate FIRE button.</p><p><b style="color:#51f1cc">Green</b> means time to aim. <b style="color:#ffcd57">Amber</b> means the enemy is lining up a shot. <b style="color:#ff7861">Red</b> means fire is imminent. Shoot the shortest countdown first.</p><p>F switches guns. R reloads. After ten kills, Q triggers six seconds of Fury. Hit the centre for bonus damage. Every third perfect wave and each boss clear restores two life points. Survive 35 waves or choose Endless.</p>' +
      button("back", "Back", "primary"),
  );
}
function pause() {
  if (screen !== "play") return;
  write("run", g);
  panel(
    "pause",
    "Paused",
    "<p>Wave " +
      g.wave +
      " &nbsp; • &nbsp; " +
      pad(g.score) +
      " points &nbsp; • &nbsp; " +
      g.kills +
      ' kills</p><div class="row">' +
      button("resume", "Resume", "primary") +
      button("auto", "Touch auto fire " + (meta.auto ? "on" : "off")) +
      button("home", g.training ? "Leave training" : "Save & exit") +
      "</div>" +
      audioControls(),
  );
}
function radio(i) {
  const [location, title, speaker, line, objective] = chapters[i];
  return (
    '<div class="radio"><small>CH ' +
    String(i + 1).padStart(2, "0") +
    " &nbsp; / &nbsp; " +
    location +
    " &nbsp; • &nbsp; " +
    speaker +
    "</small><p>“" +
    line +
    "”</p></div><p>" +
    objective +
    "</p>"
  );
}
function brief(i) {
  g.briefPending = true;
  write("run", g);
  panel(
    "brief",
    chapters[i][1],
    radio(i) +
      button("deploy", "Enter wave " + g.wave + " →", "primary") +
      button("home", "Main menu"),
  );
  cue("radio_open");
  cue("voice_0" + (i + 1));
}
function advance(n) {
  if (n === 6) {
    panel(
      "graduated",
      "Cleared for duty",
      "<p>All six drills complete. You’re ready to defend the turbine.</p>" +
        button("start", "Story campaign", "primary") +
        button("train", "Train again") +
        button("home", "Main menu"),
    );
    cue("training_complete");
    return;
  }
  if (n === 1) {
    g.ammo = 12;
    g.reload = 0;
  }
  msg("");
  drill(g, n);
  cue("drill_pass");
  update();
}
function openWave() {
  if (g.roof) msg(scenes[g.encounter || "roof"][1], 2.65);
  if (g.roadWave) msg("Shoot the gunner when the hatch opens", 2.3);
  cue(g.boss ? "boss_in" : "wave_start");
}
function begin(endless) {
  g = startRun(endless);
  write("run", g);
  if (!endless) return brief(0);
  openWave();
  play();
  msg(
    touch
      ? "Drag the sight • Shoot red targets first"
      : "Move mouse • Hold to fire • F switches weapon",
    2,
  );
}
function play() {
  if (g.roadWave === undefined && g.enemies.some((e) => e.kind === "bike")) {
    g.roadWave = true;
    g.view.pitch = -0.347;
    g.view.turn =
      (Math.sign(Math.sin(g.view.from + g.view.turn)) * Math.PI) / 2 -
      g.view.from;
    g.enemies
      .filter((e) => e.kind === "bike")
      .forEach((e, i) => (e.lane = i ? 1 : -1));
  }
  change("play");
  world.focus({ preventScroll: true });
  g.aim = aim;
  g.enemies.forEach((e) => (e.screen = null));
  ui.innerHTML =
    '<div id="score"></div><div id="round"></div><div id="life"></div>' +
    button("pause", "Pause", "pauseBtn") +
    '<div id="streak"></div><div id="tools">' +
    button("gun", "Weapon") +
    button("reload", "Reload") +
    button("fury", "Fury") +
    "</div>" +
    button("fire", "FIRE", "fireBtn");
  update();
  write("run", g);
}
function finish(win) {
  let record = g.score > meta.best;
  meta.best = Math.max(meta.best, g.score);
  meta.combo = Math.max(meta.combo, g.best);
  write("meta", meta);
  write("run", null);
  panel(
    "result",
    win ? "Line secured" : "Run over",
    (win ? radio(5) : "") +
      "<h3>" +
      (record ? "New record • " : "Score • ") +
      pad(g.score) +
      "</h3><p>" +
      g.kills +
      " eliminations &nbsp; • &nbsp; " +
      Math.round((g.hits / Math.max(1, g.shots)) * 100) +
      "% accuracy<br>" +
      g.perfect +
      " perfect waves &nbsp; • &nbsp; Best chain ×" +
      g.best +
      '</p><div class="row">' +
      button("again", "Retry", "primary") +
      button("home", "Main menu") +
      "</div>",
  );
}
function swap() {
  if (g.training && g.lesson !== 2) return;
  g.hero.gun = (g.hero.gun + 1) % 3;
  g.cool = 0.13;
  cue("switch") || tone(475);
  if (g.training) advance(3);
  update();
}
function fury() {
  if (g.training && g.lesson !== 4) return;
  if (g.hero.charge < 10) return msg("Charge Fury with 10 eliminations");
  g.hero.boost = 6;
  g.charged = false;
  g.hero.charge = 0;
  g.reload = 0;
  g.ammo = 24;
  g.furyActive = true;
  cue("fury_start") || tone(860, 0.58);
  if (g.training) return advance(5);
  msg("Fury • unlimited ammo");
}
ui.onclick = (e) => {
  const clicked = e.target.closest("button");
  if (e.detail > 0 && clicked !== pressedButton) return;
  pressedButton = null;
  let key = clicked?.dataset.act;
  if (!key || key === "fire") return;
  unlock();
  if (key === "test") {
    adjust(meta.muted ? 90 : meta.volume);
    ping();
    cue("drill_pass");
    return;
  }
  if (key === "sound") {
    adjust(meta.muted ? meta.volume : 0);
    if (!meta.muted) ping();
    return;
  }
  cue("ui_click") || tone(318);
  if (key === "train") {
    g = training();
    play();
    return;
  }
  if (key === "deploy") {
    g.briefPending = false;
    play();
    openWave();
    return;
  }
  if (key === "start" || key === "endless") {
    let endless = key === "endless";
    if (read("run", null))
      return panel(
        "replace",
        "Replace saved run?",
        button(endless ? "yesEnd" : "yes", "Start new", "primary") +
          button("home", "Keep save"),
      );
    return begin(endless);
  }
  if (key === "yes" || key === "yesEnd") begin(key === "yesEnd");
  if (key === "home" || key === "back") home();
  if (key === "again") begin(g.endless);
  if (key === "resume") {
    g = g || read("run", null);
    cue("resume");
    if (g.briefPending) return brief(g.region);
    play();
  }
  if (key === "pause") pause();
  if (key === "help") help();
  if (key === "gun") swap();
  if (key === "reload") manualReload();
  if (key === "fury") fury();
  if (key === "auto") {
    meta.auto = !meta.auto;
    write("meta", meta);
    clicked.textContent = "Touch auto fire " + (meta.auto ? "on" : "off");
  }
};
function update() {
  if (screen !== "play") return;
  const h = g.hero;
  $("score").innerHTML = "<small>Score</small><b>" + pad(g.score) + "</b>";
  $("round").innerHTML =
    "<small>" +
    sectors[g.region] +
    " / " +
    String(g.wave).padStart(2, "0") +
    (g.endless ? "" : " of 35") +
    "</small><b>" +
    g.label +
    "</b>";
  $("life").innerHTML =
    "<small>Life</small><div>" +
    Array.from(
      { length: 8 },
      (_, i) => '<i class="' + (g.life > i ? "lit" : "") + '"></i>',
    ).join("") +
    "</div>";
  $("streak").innerHTML = "<small>Chain</small><b>×" + g.chain + "</b>";
  const [weapon, ammo, power] = $("tools").children;
  weapon.innerHTML = "<small>Switch • F</small>" + guns[h.gun];
  ammo.innerHTML =
    "<small>Reload • R</small>" +
    (g.reload ? "Loading" : h.boost ? "Unlimited" : g.ammo + " / 24");
  power.innerHTML =
    "<small>Fury • Q</small>" +
    (h.boost
      ? Math.ceil(h.boost) + " sec"
      : h.charge === 10
        ? "Ready"
        : h.charge + " / 10");
  if (g.training) {
    const [title, mouse, finger] = lessons[g.lesson];
    $("round").innerHTML =
      "<small>DRILL 0" +
      (g.lesson + 1) +
      " / 06 • " +
      title +
      '</small><div class="tip">' +
      (touch ? finger : mouse) +
      "</div>";
    weapon.classList.toggle("ready", g.lesson === 2);
    ammo.classList.toggle("ready", g.lesson === 1);
  }
  power.classList.toggle("ready", h.charge === 10 || h.boost > 0);
}
function emit(kind, e, points, word) {
  if (kind === "jam") {
    msg("Bomb disrupted " + points + " • +2 sec", 1.1);
    return;
  }
  if (kind === "flank") {
    cue("warning");
    msg("AMBUSH • Watch the turn", 1.3);
    return;
  }
  if (kind === "win" || kind === "loss") {
    finish(kind === "win");
    cue(kind === "win" ? "victory" : "run_over");
    if (kind === "win") cue("voice_06");
    return;
  }
  if (kind === "detonate" || kind === "sever") {
    cue(kind === "detonate" ? "car_down" : "impact");
    msg(kind === "detonate" ? "Fuel blast  +250" : "Cable cut  +250", 1.6);
  }
  if (kind === "priority") return msg("Red first");
  if (["heal", "reload_start", "warning", "launch", "fury_end"].includes(kind))
    cue(kind);
  if (kind === "hit") cue("impact");
  if (kind === "damage") {
    cue("enemy_fire");
    if (g.life === 2) cue("low_life");
    cue("damage") || tone(74, 0.35, "sawtooth");
    shot(e.x, e.z, g.hero.x, g.hero.z, 0xff563a, e.y, 5.6);
  }
  if (kind === "shot") {
    cue(["carbine", "scattergun", "rail_rifle"][g.hero.gun]) ||
      tone(
        [176, 88, 550][g.hero.gun],
        g.hero.gun ? 0.23 : 0.11,
        "sawtooth",
        0.08,
      );
    effects.push({ kind, t: 0, x: aim.x * innerWidth, y: aim.y * innerHeight });
  }
  if (kind === "kill" || kind === "hit") {
    let { x, y } = e.screen;
    effects.push({ kind, x, y, points, word, t: 0 });
    if (kind === "kill") {
      if (word) cue(word.toLowerCase());
      if (g.chain % 4 === 0) cue("chain");
      if (g.hero.charge === 10 && !g.charged) {
        g.charged = true;
        cue("fury_ready");
      }
      if (g.training && !g.enemies.length) advance(g.lesson + 1);
    }
    if (kind === "kill")
      cue(
        e.boss
          ? "boss_down"
          : e.kind === "bike"
            ? "car_down"
            : e.kind === "mine"
              ? "bomb_down"
              : ["runner", "sniper"].includes(e.kind)
                ? "trooper_down"
                : "drone_down",
      ) || tone(560 + (g.chain % 6) * 60, 0.15);
  }
  if (kind === "clear") {
    cue(g.clean ? "perfect" : "clear") || tone(740, 0.34);
    msg(g.clean ? "PERFECT WAVE   +500" : "WAVE CLEAR   +100", 1.1);
  }
  if (kind === "wave") {
    if (!g.endless && g.wave % 7 === 1) return brief(g.region);
    openWave();
    write("run", g);
  }
  if (kind === "launch") msg("Incoming bomb", 0.9);
  if (kind === "loaded") {
    cue("loaded") || tone(415);
    if (g.training && g.lesson === 1) advance(2);
  }
}
function manualReload() {
  if (reload(g)) cue("reload_start");
}
function trigger() {
  shoot(g, aim.x * innerWidth, aim.y * innerHeight, emit, touch);
}
function locate(e) {
  aim.x = clamp(e.clientX / innerWidth, 0, 1);
  aim.y = clamp(e.clientY / innerHeight, 0, 1);
}
world.oncontextmenu = (e) => {
  e.preventDefault();
  if (screen === "play") manualReload();
};
world.onpointerdown = (e) => {
  if (screen !== "play" || e.button !== 0 || drag) return;
  unlock();
  touch = e.pointerType !== "mouse";
  document.body.classList.toggle("touchMode", touch);
  world.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    t: performance.now(),
    moved: false,
  };
  if (!touch) {
    locate(e);
    held = true;
    trigger();
  }
};
world.onpointermove = (e) => {
  if (screen !== "play") return;
  if (e.pointerType === "mouse") {
    locate(e);
    return;
  }
  if (!drag || drag.id !== e.pointerId) return;
  let dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  drag.moved = true;
  aim.x = clamp(aim.x + (dx * 1.24) / innerWidth, 0.01, 0.99);
  aim.y = clamp(aim.y + (dy * 1.24) / innerHeight, 0.01, 0.99);
  drag.x = e.clientX;
  drag.y = e.clientY;
};
ui.onpointerdown = (e) => {
  pressedButton = e.target.closest("button");
  if (e.target.dataset.act === "fire") {
    e.target.setPointerCapture(e.pointerId);
    fireId = e.pointerId;
    trigger();
  }
};
window.onpointerup = window.onpointercancel = (e) => {
  if (fireId === e.pointerId) fireId = null;
  if (drag?.id !== e.pointerId) return;
  if (touch && !drag.moved && e.type === "pointerup" && screen === "play") {
    locate(e);
    trigger();
  }
  held = false;
  drag = null;
};
window.onkeydown = (e) => {
  const k = e.key.toLowerCase();
  if (e.repeat) return;
  if (k === "escape" || k === "p") {
    if (screen === "play") pause();
    else if (screen === "pause") play();
    return;
  }
  if (screen !== "play") return;
  keys[k] = true;
  if (k === " ") {
    e.preventDefault();
    trigger();
  }
  if (k === "f") swap();
  if (k === "q") fury();
  if (k === "r") manualReload();
};
window.onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
window.onpagehide = () => {
  if (screen === "play") write("run", g);
};
const PI = Math.PI;
function circle(x, y, r, start = 0, end = 2 * PI) {
  c.beginPath();
  c.arc(x, y, r, start, end);
  c.stroke();
}
function paint(dt) {
  let w = innerWidth,
    h = innerHeight,
    hero = g.hero;
  c.clearRect(0, 0, w, h);
  if (hero.hurt) {
    let shade = c.createRadialGradient(
      w / 2,
      h / 2,
      0,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.6,
    );
    shade.addColorStop(0.3, "#c4201300");
    shade.addColorStop(1, "rgba(255,45,24," + hero.hurt + ")");
    c.fillStyle = shade;
    c.fillRect(0, 0, w, h);
  }
  c.textAlign = "center";
  c.lineJoin = "round";
  const priority = g.enemies
    .filter((e) => e.screen && e.fireIn > 0)
    .sort((a, b) => a.fireIn - b.fireIn)[0];
  for (let e of g.enemies) {
    if (!e.screen) continue;
    if (e.screen.weak) {
      const spot = e.screen.weak;
      c.save();
      c.translate(spot.x, spot.y);
      c.rotate(Math.PI / 4);
      c.lineWidth = 2;
      c.strokeStyle = "#ffc343";
      c.fillStyle = "#301606cc";
      const d = spot.r * 0.74;
      c.fillRect(-d, -d, 2 * d, 2 * d);
      c.strokeRect(-d, -d, 2 * d, 2 * d);
      c.fillStyle = "#ffcd63";
      c.fillRect(-3, -3, 6, 6);
      c.restore();
    }
    let { x, y, r } = e.screen,
      urgent = e === priority,
      t = e.fireIn,
      remaining = clamp(t / e.duration || 1, 0, 1);
    const col =
      t && t < 0.92 ? "#ff4939" : t && t < 1.95 ? "#ffcb46" : "#51ffbe";
    if (e.kind === "sniper" && t > 0 && t < 1.9) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(w * 0.5, h);
      c.strokeStyle = "rgba(255,45,16,.72)";
      c.lineWidth = 1.6;
      c.stroke();
    }
    c.save();
    c.translate(x, y);
    c.globalAlpha = urgent ? 1 : 0.82;
    let radius = r + 3 + (urgent ? remaining * 10 : 1);
    c.strokeStyle = "#0d1a20b8";
    c.lineWidth = 4;
    circle(0, 0, radius);
    c.strokeStyle = col;
    c.lineWidth = urgent ? 3 : 2;
    circle(0, 0, radius, -PI / 2, remaining * 2 * PI - PI / 2);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2);
      c.fillStyle = col;
      c.fillRect(-1, radius - 4, 2, 8);
    }
    if (e.max > 1) {
      c.fillStyle = "#182023";
      c.fillRect(-r * 0.64, radius + 6, r * 1.28, 4);
      c.fillStyle = col;
      c.fillRect(-r * 0.64, radius + 6, (r * 1.28 * e.hp) / e.max, 4);
    }
    if (urgent || e.boss) {
      let label = urgent
        ? (t < 0.92 ? "! " : "") + t.toFixed(1) + " s"
        : w > 590
          ? "AIR • Dreadnought"
          : "AIR BOSS";
      c.font = "bold 13px monospace";
      let a = c.measureText(label).width / 2 + 6;
      c.fillStyle = "#121d22ed";
      c.fillRect(-a, -radius - 23, a * 2, 18);
      c.fillStyle = col;
      c.fillText(label, 0, -radius - 10);
    }
    c.restore();
  }
  for (let f of effects) {
    f.t += dt;
    let { x, y, t } = f;
    c.save();
    if (f.kind === "shot") {
      c.globalAlpha = clamp(1 - t / 0.11, 0, 1);
      c.strokeStyle = hero.gun === 2 ? "#88ffff" : "#ffdf91";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(w * 0.62, h * 0.72);
      c.lineTo(x, y);
      c.stroke();
    } else {
      c.globalAlpha = clamp(1 - t / 0.62, 0, 1);
      for (let j = 0; j < 12; j++) {
        let a = j * 2.4,
          d = (16 + (j % 5) * 10) * Math.min(1, t * 3);
        c.fillStyle = j % 2 ? "#ffe59a" : "#ff8122";
        c.fillRect(x + d * Math.cos(a), y + d * Math.sin(a) + t * t * 72, 4, 3);
      }
      c.font = "bold 17px monospace";
      c.strokeStyle = "#171b20";
      c.lineWidth = 4;
      c.fillStyle = "#ffecb3";
      let text = (f.word ? f.word + " " : "") + "+" + f.points;
      c.strokeText(text, x, y - 14 - 55 * t);
      c.fillText(text, x, y - 14 - 55 * t);
    }
    c.restore();
  }
  effects = effects.filter((f) => f.t < (f.kind === "shot" ? 0.11 : 0.62));
  c.save();
  c.translate(aim.x * w, aim.y * h);
  c.shadowBlur = 4;
  c.shadowColor = "black";
  c.lineWidth = 2;
  c.strokeStyle = hero.hit ? "#ffbb44" : "white";
  if (hero.hit) c.rotate(PI / 4);
  circle(0, 0, 10);
  for (let i = 0; i < 4; i++) {
    c.rotate(PI / 2);
    c.beginPath();
    c.moveTo(0, 6);
    c.lineTo(0, 17);
    c.stroke();
  }
  c.fillStyle = "#fff";
  c.fillRect(-1.5, -1.5, 3, 3);
  c.restore();
}
function size() {
  let d = Math.min(1.6, devicePixelRatio);
  hud.width = innerWidth * d;
  hud.height = innerHeight * d;
  c.setTransform(d, 0, 0, d, 0, 0);
}
window.addEventListener("resize", size);
size();
let nextMeter = 0,
  prevDraw = -1;
function frame(t) {
  let dt = clamp((t - last) / 1000, 0, 0.1);
  last = t;
  time = t / 1000;
  if ($("meter") && (!nextMeter || time >= nextMeter)) {
    nextMeter = time + 0.13;
    $("meter").textContent = meta.muted
      ? "Muted • tap Unmute"
      : meta.volume + "% • " + status();
  }
  if (time > notice && $("msg").textContent) $("msg").textContent = "";
  if (screen === "play") {
    aim.x = clamp(
      aim.x +
        ((keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0)) * dt * 0.72,
      0,
      1,
    );
    aim.y = clamp(
      aim.y + ((keys.arrowdown ? 1 : 0) - (keys.arrowup ? 1 : 0)) * dt * 0.92,
      0,
      1,
    );
    stage(g, dt, emit);
    mix(screen, g, meta.muted);
    if (screen === "play") {
      draw(g, false, dt, time, false);
      if (
        held ||
        fireId !== null ||
        keys[" "] ||
        (touch &&
          meta.auto &&
          drag?.moved &&
          g.enemies.some(
            (e) =>
              e.screen &&
              ((e.screen.weak &&
                Math.hypot(
                  e.screen.weak.x - aim.x * innerWidth,
                  e.screen.weak.y - aim.y * innerHeight,
                ) <
                  e.screen.weak.r + 5) ||
                Math.hypot(
                  e.screen.x - aim.x * innerWidth,
                  e.screen.y - aim.y * innerHeight,
                ) <
                  e.screen.r + 5),
          ))
      )
        trigger();
      paint(dt);
      if ((timer -= dt) <= 0) {
        timer = 0.09;
        update();
      }
    }
  } else if (time - prevDraw > 0.06) {
    draw(g || menuScene, !g, g ? 0 : dt, time, false);
    prevDraw = time;
  }
  requestAnimationFrame(frame);
}
document.body.classList.toggle("touchMode", touch);
home();
requestAnimationFrame(frame);
