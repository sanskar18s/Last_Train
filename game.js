import { draw, shot } from "./world.js";
const ui = document.querySelector("#ui"),
  msg = document.querySelector("#msg"),
  $ = (id) => document.getElementById(id);
import {
  coaches,
  names,
  jobs,
  traits,
  engines,
  regions,
  bosses,
  foes,
  sites,
  perks,
} from "./data.js";
const list = (arr, f) => arr.map(f).join(""),
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const titleScene = {
  cars: [-1, -2, 1, 9, 14].map((t) => ({ t, hp: 100, max: 100 })),
  crew: [],
  region: 0,
  enemies: [],
  loot: [],
};
const read = (key, fallback) => {
  try {
    return (
      JSON.parse(localStorage.getItem("line5" + key)) ||
      (key === "depot" && JSON.parse(localStorage.getItem("line4depot"))) ||
      fallback
    );
  } catch {
    return fallback;
  }
};
const write = (key, val) => {
  try {
    localStorage.setItem("line5" + key, JSON.stringify(val));
  } catch {
    notify("Browser storage unavailable • progress is temporary");
  }
};
let meta = read("depot", {
  tokens: 0,
  engine: 0,
  unlocked: [0],
  paint: 0,
  bonus: 0,
  best: 0,
  seen: [],
  archive: [],
  records: [],
  awards: [],
  mode: 0,
  mute: false,
});
let g = null,
  screen = "",
  actions = [],
  last = performance.now(),
  now = 0,
  notice = 0,
  mouse = null,
  held = false,
  keys = {},
  stick = [0, 0],
  audio,
  sel = 0,
  tab = 0;
let sdk = null,
  playing = false;
function signal(active) {
  if (active === playing) return;
  playing = active;
  try {
    sdk?.game[active ? "gameplayStart" : "gameplayStop"]();
  } catch {}
}
if (
  /^https?:$/.test(location.protocol) &&
  location.hostname !== "localhost" &&
  location.hostname !== "127.0.0.1"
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
// Activate only for a monetized build after portal QA.
const FULL_LAUNCH = false;
let showingAd = false,
  loanPaint = null;
function available() {
  return FULL_LAUNCH && sdk?.environment === "crazygames" && !showingAd;
}
function ad(kind, success, failure) {
  if (!available()) return failure();
  showingAd = true;
  ui.inert = true;
  audio?.suspend();
  let finished = false;
  function finish(ok) {
    if (finished) return;
    finished = true;
    showingAd = false;
    ui.inert = false;
    audio?.resume();
    if (ok) success();
    else {
      failure();
      notify("Video unavailable • expedition unchanged");
    }
  }
  try {
    sdk.ad.requestAd(kind, {
      adStarted: () => {},
      adFinished: () => finish(true),
      adError: () => finish(false),
    });
  } catch {
    finish(false);
  }
}
function reward(label, fn) {
  return available()
    ? btn("Watch ad • " + label, () => ad("rewarded", fn, () => {}))
    : "";
}
function tone(hz = 240, len = 0.09, kind = "triangle", vol = 0.05) {
  if (showingAd || meta.mute || !audio) return;
  let a = audio.createOscillator(),
    b = audio.createGain(),
    t = audio.currentTime;
  a.type = kind;
  a.frequency.value = hz;
  a.frequency.exponentialRampToValueAtTime(hz * 0.45, t + len);
  b.gain.value = vol;
  b.gain.exponentialRampToValueAtTime(0.0001, t + len);
  a.connect(b).connect(audio.destination);
  a.start();
  a.stop(t + len);
}
function notify(txt) {
  msg.textContent = txt;
  notice = now + 3.3;
}
function save() {
  if (g && !g.done) write("save", g);
  write("depot", meta);
}
let ads = false,
  lookTime = -100,
  fireId = null,
  drag = null;
function clear(name) {
  if (name !== "play" && document.pointerLockElement)
    document.exitPointerLock();
  ads = false;
  drag = null;
  fireId = null;
  screen = name;
  actions = [];
  held = false;
  stick = [0, 0];
  keys = {};
  msg.textContent = "";
  signal(name === "play");
}
function btn(label, fn, cls = "", desc = "", disabled = false) {
  return (
    '<button data-n="' +
    (actions.push(fn) - 1) +
    '" class="' +
    cls +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    label +
    (desc ? "<em>" + desc + "</em>" : "") +
    "</button>"
  );
}
ui.onclick = (e) => {
  let b = e.target.closest("button");
  if (!b || b.disabled) return;
  if (!audio && window.AudioContext) audio = new AudioContext();
  audio?.resume();
  tone(360);
  actions[+b.dataset.n]?.();
};
const grid = (html) => '<div class="grid">' + html + "</div>",
  row = (html) => '<div class="row">' + html + "</div>";
function modal(
  name,
  title,
  body,
  back,
  tag = "Northern rail  /  expedition control",
) {
  clear(name);
  ui.innerHTML =
    '<div class="scrim"><section class="panel">' +
    (back ? btn("× Close", back, "right") : "") +
    "<small>" +
    tag +
    "</small><h2>" +
    title +
    "</h2>" +
    body() +
    "</section></div>";
}
function home() {
  g = null;
  clear("home");
  let resume = read("save", null);
  ui.innerHTML =
    '<div class="shade"></div><div class="home"><small>◆ &nbsp; Northern Rail &nbsp; / &nbsp; V3 / Iron Run</small><h1>The Last<span>Train</span></h1><div class="sub">END OF THE LINE</div><p>1,000 km to Sanctuary.<br>Hold the line from the roof.</p>' +
    (resume
      ? btn(
          "Continue • " + Math.floor(resume.km) + " km <span>→</span>",
          () => {
            g = resume;
            play();
          },
          "primary",
        )
      : "") +
    btn(
      "Start expedition <span>→</span>",
      () =>
        resume
          ? modal(
              "confirm",
              "Replace expedition?",
              () => btn("Start new run", start, "primary"),
              home,
            )
          : start(),
      resume ? "" : "primary",
    ) +
    btn("Railway depot <span>◇ " + meta.tokens + "</span>", depot) +
    btn("Field manual <span>?</span>", () => manual(home)) +
    "</div><footer>" +
    engines[meta.engine][0].toUpperCase() +
    " &nbsp; / &nbsp; " +
    modes[meta.mode].toUpperCase() +
    "</footer>";
}
const modes = ["Campaign", "Endless", "Daily", "Weekly"],
  paints = [0, 0x315962, 0x69734b, 0xd3aa65];
function depot() {
  modal(
    "depot",
    "Railway depot",
    () =>
      "<p>◇ " +
      meta.tokens +
      " tokens &nbsp; • &nbsp; Record " +
      meta.best +
      " km &nbsp; • &nbsp; " +
      meta.awards.length +
      " distinctions</p>" +
      row(
        list(modes, (m, i) =>
          btn(
            m,
            () => {
              meta.mode = i;
              save();
              depot();
            },
            meta.mode === i ? "selected" : "",
          ),
        ),
      ) +
      "<p>" +
      [
        "Reach Sanctuary across ten regions.",
        "Survive beyond 1,000 km against growing hordes.",
        "Shared daily route • scarce starting fuel • reach 100 km.",
        "Shared weekly route • double hordes • reach 300 km.",
      ][meta.mode] +
      "</p>" +
      grid(
        list(engines, ([m, d], i) => {
          let own = meta.unlocked.includes(i),
            cost = i * 12;
          return btn(
            m + (own ? "" : " • ◇ " + cost),
            () => {
              if (!own) {
                meta.tokens -= cost;
                meta.unlocked.push(i);
              }
              meta.engine = i;
              save();
              depot();
            },
            meta.engine === i ? "selected" : "",
            d,
            !own && meta.tokens < cost,
          );
        }),
      ) +
      row(
        btn(
          "Hull +5% • ◇ 12",
          () => {
            meta.tokens -= 12;
            meta.bonus++;
            save();
            depot();
          },
          "",
          "Level " + meta.bonus + " / 8",
          meta.tokens < 12 || meta.bonus >= 8,
        ) +
          btn(
            "Paint • " + ["Oxide", "Marine", "Olive", "Dune"][meta.paint],
            () => {
              meta.paint = (meta.paint + 1) % 4;
              save();
              depot();
            },
          ) +
          btn("Records & codex", codex) +
          (scoreService ? btn("Standings", () => scoreboard()) : "") +
          reward("Silver paint for one run", () => {
            loanPaint = 0xb6b9bc;
            notify("Silver paint ready for the next run");
          }),
      ),
    home,
  );
}
const scoreService =
  location.hostname === "127.0.0.1" && location.port === "8080"
    ? "http://127.0.0.1:8081/scores"
    : "";
async function scoreboard(post = false) {
  let back = post ? home : depot;
  modal("scores", "Railway standings", () => "<p>Contacting depot…</p>", back);
  try {
    let result = await fetch(
      scoreService,
      post
        ? {
            method: "POST",
            body: JSON.stringify({
              number: meta.number,
              km: Math.floor(g.km),
              kills: g.kills,
              mode: g.mode,
            }),
          }
        : {},
    );
    if (!result.ok) throw Error();
    let rows = await result.json();
    if (screen !== "scores") return;
    modal(
      "scores",
      "Railway standings",
      () =>
        "<p>Train " +
        meta.number +
        " • Top 50 by distance</p>" +
        list(
          rows,
          (q, i) =>
            "<p>#" +
            (i + 1) +
            " / Train " +
            Number(q.number) +
            " • " +
            modes[Number(q.mode)] +
            " • " +
            Number(q.km) +
            " km • " +
            Number(q.kills) +
            " eliminations</p>",
        ),
      back,
    );
  } catch {
    if (screen === "scores")
      modal(
        "scores",
        "Offline",
        () =>
          "<p>Score service unavailable. Your local records are still saved.</p>",
        back,
      );
  }
}
meta.number ||= 1 + Math.floor(Math.random() * 99999);
function codex() {
  modal(
    "codex",
    "Expedition log",
    () =>
      "<h3>Local records</h3>" +
      list(meta.records, (r) => "<p>" + r + "</p>") +
      "<h3>Honours</h3>" +
      (meta.awards.join(" • ") || "None yet") +
      "<h3>Survivors rescued</h3>" +
      (meta.archive.join(" • ") || "No rescues yet") +
      "<h3>Hostiles identified</h3>" +
      meta.seen.join(" • ") +
      "<h3>Armament catalogue</h3>" +
      list(coaches.slice(0, 8), (c) => "<p>" + c[0] + " — " + c[3] + "</p>"),
    depot,
  );
}
function manual(back) {
  modal(
    "manual",
    "Field manual",
    () =>
      `<p>A radio signal promises shelter at Sanctuary. Keep the engine and at least one survivor alive. Every 100 km a guardian blocks the route. A fallen expedition may leave a wreck for the next crew.</p>
<h3>Iron Run • first person</h3><p>Click the scene to capture your mouse. Aim freely, hold left click to shoot, and hold right click to zoom. Move along the roof with WASD. Space dashes. F changes gun. R reloads. Press Q after ten direct kills for six seconds of Fury.</p><h3>Incoming</h3><p>Watch the direction banner. The camera turns towards new groups when idle. E faces an active threat. C switches automatic turning on or off. Arrows also aim. Destroy the red warning units before they fire. Supplies arrive with cleared waves.</p><h3>Convoy</h3><p>1–4 sets speed. B opens the workshop, T opens tactical orders, U spends a banked upgrade and P pauses. Esc releases the mouse. Click again to recapture it.</p>
<h3>Keep the train alive</h3><p>Spend scrap on repairs and coaches. Adjacent coaches share bonuses. Negative power disables powered equipment. Assign specialists, heal injuries and detach doomed sections. The train saves automatically on this device. Campaign, endless and challenge routes are in the depot.</p>` +
      btn(meta.mute ? "Enable sound" : "Mute sound", () => {
        meta.mute = !meta.mute;
        save();
        manual(back);
      }),
    back,
  );
}
function random() {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
const roll = (n) => Math.floor(random() * n),
  pick = (a) => a[roll(a.length)],
  uid = () => ++g.id;
function person(i) {
  return {
    name: names[i] + (g.crew.some((p) => p.job === i) ? " " + uid() : ""),
    job: i,
    trait: roll(12),
    xp: 0,
    hp: 100,
    post: i % 2,
  };
}
function car(t) {
  let max = Math.round(
    (t === -1 ? 230 : 112) *
      (1 + meta.bonus * 0.05) *
      (g.engine === 1 ? 1.5 : 1),
  );
  return { t, max, hp: max, cd: 0, fire: 0, jam: 0 };
}
function start() {
  let day = Math.floor(Date.now() / 86400000);
  g = {
    engine: meta.engine,
    mode: meta.mode,
    paint: loanPaint || paints[meta.paint],
    seed:
      meta.mode === 2
        ? day
        : meta.mode === 3
          ? Math.floor((day + 3) / 7)
          : Date.now() >>> 0,
    region: 0,
    km: 0,
    clock: 0,
    velocity: 5,
    speed: 1,
    heat: 0,
    storm: 0,
    id: 0,
    crew: [],
    cars: [],
    enemies: [],
    loot: [],
    fuel: meta.mode === 2 ? 55 : 100,
    scrap: 65,
    food: meta.engine === 6 ? 120 : 75,
    med: 4,
    morale: 90,
    xp: 0,
    level: 1,
    perks: {},
    ammo: 30,
    reload: 0,
    manual: 0,
    fired: 0,
    wave: 2,
    salvage: 3,
    route: 0,
    step: 0,
    boss: false,
    kills: 0,
    rescues: 0,
    rare: 0,
    shield: 0,
    drones: 0,
    ability: 0,
    freeze: 0,
    research: 0,
    craft: 0,
    lost: [],
    event: 0,
    score: 0,
    pulse: 0,
    rockets: 0,
    boost: 0,
    radar: 0,
  };
  loanPaint = null;
  g.cars = [car(-1), car(-2)];
  for (let j = 0; j < 5; j++) g.crew.push(person(j));
  sel = tab = 0;
  equip();
  g.round = 0;
  g.bank = 0;
  g.wave = 0;
  g.pending = [];
  g.salvo = 0;
  g.sector = 0;
  launch();
  play();
  notify("Click to fire  /  Right click to aim  /  E to turn");
  tone(142, 0.8, "sawtooth");
}
const count = (t) =>
    g.cars.filter((c) => c.t === t && c.hp > 0 && c.jam <= 0).length,
  job = (j) => g.crew.some((p) => p.job === j && p.hp > 15),
  trait = (i) => g.crew.filter((p) => p.trait === i).length,
  perk = (i) => g.perks[i] || 0;
const capacity = () => 6 + count(17) * 4 + (g.engine === 6 ? 4 : 0),
  limit = () => 9 + (g.engine === 7 ? 4 : 0),
  power = () =>
    6 +
    (g.engine === 8 ? 8 : 0) -
    g.cars.reduce(
      (sum, c) =>
        sum +
        (c.t < 0 || c.hp <= 0 || c.jam > 0 || (c.t === 12 && dark())
          ? 0
          : coaches[c.t][2]),
      0,
    ),
  dark = () => g.region % 10 === 6 || g.clock % 100 > 71,
  near = (i, t) =>
    [i - 1, i + 1].some((j) => g.cars[j]?.t === t && g.cars[j].hp > 0);
const carName = (c) =>
  c.t === -1
    ? engines[g.engine][0]
    : c.t === -2
      ? "Storage & gun"
      : coaches[c.t][0];
function heal(c, n) {
  c.hp = Math.min(c.max, c.hp + n);
}
function rebuild() {
  sel = clamp(sel, 0, g.cars.length - 1);
  modal(
    "build",
    "Train workshop",
    () => {
      let c = g.cars[sel],
        powerLeft = power();
      return (
        "<p>" +
        Math.floor(g.scrap) +
        " scrap • " +
        powerLeft +
        " spare power • " +
        g.cars.length +
        "/" +
        limit() +
        " cars • " +
        g.crew.length +
        "/" +
        capacity() +
        " berths • " +
        Math.floor(g.morale) +
        " morale</p>" +
        row(
          list(g.cars, (q, i) =>
            btn(
              i + 1 + " " + carName(q),
              () => {
                sel = i;
                rebuild();
              },
              sel === i ? "selected" : "",
              Math.ceil(q.hp) + " / " + q.max + (q.fire ? " • FIRE" : ""),
            ),
          ),
        ) +
        "<h3>" +
        carName(c) +
        "</h3>" +
        row(
          btn(
            "Repair • 10",
            () => {
              heal(c, job(0) ? 70 : 50);
              c.fire = 0;
              g.scrap -= 10;
              rebuild();
            },
            "",
            "",
            g.scrap < 10 || (c.hp >= c.max && !c.fire),
          ) +
            btn(
              "Armour • 22",
              () => {
                g.scrap -= 22;
                c.max += 35;
                heal(c, 35);
                rebuild();
              },
              "",
              "",
              g.scrap < 22,
            ) +
            list([-1, 1], (d) =>
              btn(
                d < 0 ? "← Move" : "Move →",
                () => {
                  let j = sel + d;
                  g.cars[sel] = g.cars[j];
                  g.cars[j] = c;
                  for (let p of g.crew) {
                    if (p.post === j) p.post = sel;
                    else if (p.post === sel) p.post = j;
                  }
                  sel = j;
                  rebuild();
                },
                "",
                "",
                sel === 0 || sel + d < 1 || sel + d >= g.cars.length,
              ),
            ) +
            btn(
              "Detach tail",
              () =>
                modal(
                  "detach",
                  "Cut loose " + (g.cars.length - sel) + " cars?",
                  () =>
                    "<p>All crew stationed here and farther back will be lost with the cars.</p>" +
                    btn(
                      "Release coupling",
                      () => {
                        g.cars.splice(sel);
                        g.crew = g.crew.filter((p) => p.post < sel);
                        if (!g.crew.length) return end("No crew remaining");
                        sel = 0;
                        rebuild();
                      },
                      "danger",
                    ),
                  rebuild,
                ),
              "danger",
              "",
              !sel,
            ),
        ) +
        "<h3>Operations</h3>" +
        row(
          list(["Defence", "Industry", "Survival", "Special", "Crew"], (x, i) =>
            btn(
              x,
              () => {
                tab = i;
                rebuild();
              },
              tab === i ? "selected" : "",
            ),
          ),
        ) +
        (tab === 4
          ? grid(
              list(
                g.crew,
                (p, i) =>
                  "<div><b>" +
                  p.name +
                  " • L" +
                  (1 + Math.floor(p.xp / 10)) +
                  "</b><em>" +
                  jobs[p.job] +
                  " / " +
                  traits[p.trait] +
                  "<br>" +
                  Math.ceil(p.hp) +
                  " HP • car " +
                  (p.post + 1) +
                  "</em>" +
                  row(
                    btn("Assign", () => {
                      p.post = sel;
                      rebuild();
                    }) +
                      btn(
                        "Heal",
                        () => {
                          g.med--;
                          p.hp = Math.min(100, p.hp + (job(1) ? 70 : 50));
                          rebuild();
                        },
                        "",
                        "",
                        g.med < 1 || p.hp >= 100,
                      ) +
                      btn(
                        "Lead",
                        () => {
                          g.crew.splice(i, 1);
                          g.crew.unshift(p);
                          rebuild();
                        },
                        i === 0 ? "selected" : "",
                      ),
                  ) +
                  "</div>",
              ),
            )
          : grid(
              list(coaches, ([name, cost, w, info], i) => {
                if ((i < 8 ? 0 : i < 14 ? 1 : i < 20 ? 2 : 3) !== tab)
                  return "";
                let lock = i === 24 && g.research < 1;
                return btn(
                  name + " • " + cost,
                  () => {
                    g.scrap -= cost;
                    g.cars.push(car(i));
                    sel = g.cars.length - 1;
                    tone(166, 0.36);
                    rebuild();
                  },
                  "",
                  info +
                    " • " +
                    (w < 0 ? "+" : "−") +
                    Math.abs(w) +
                    " power" +
                    (lock ? " • Research first" : ""),
                  lock || g.scrap < cost || g.cars.length >= limit(),
                );
              }),
            )) +
        row(
          btn(
            "Craft ammo +10% • 18",
            () => {
              g.craft++;
              g.scrap -= 18;
              rebuild();
            },
            "",
            "Needs workshop",
            !count(8) || g.scrap < 18,
          ) +
            btn(
              "Research +15% • 24",
              () => {
                g.research++;
                g.scrap -= 24;
                rebuild();
              },
              "",
              "Needs laboratory",
              !count(20) || g.scrap < 24,
            ) +
            btn("Back to rails", play, "primary"),
        )
      );
    },
    play,
  );
}
function pause() {
  save();
  modal(
    "pause",
    "Expedition paused",
    () =>
      "<p>" +
      regions[g.region % 10] +
      " • " +
      Math.floor(g.km) +
      " km • " +
      g.kills +
      " kills • " +
      g.hero.kills +
      " direct • best streak " +
      g.hero.best +
      " • " +
      g.hero.missions +
      " waves • " +
      g.rescues +
      " rescued</p>" +
      row(
        btn("Resume", play, "primary") +
          btn("Field manual", () => manual(pause)) +
          btn("Save & exit", () => {
            save();
            home();
          }) +
          btn("End expedition", () =>
            modal(
              "abandon",
              "Retire this train?",
              () =>
                btn(
                  "Bank tokens and retire",
                  () => end("Retired from service"),
                  "danger",
                ),
              pause,
            ),
          ),
      ),
    play,
  );
}
const speeds = ["Slow", "Cruise", "Fast", "Overdrive"];
function speed(i) {
  g.speed = i;
  refresh();
}
const guns = ["Carbine", "Scattergun", "Rail rifle"];
function equip() {
  g.hero ??= {
    x: -6.2,
    z: 0,
    yaw: 0,
    pitch: 0.015,
    auto: true,
    kick: 0,
    zoom: 0,
    hurt: 0,
    hit: 0,
    turn: 0,
    angle: -1,
    gun: 0,
    chain: 0,
    best: 0,
    ttl: 0,
    charge: 0,
    kills: 0,
    missions: 0,
    boost: 0,
    dash: 0,
    lock: 0,
  };
}
function swap() {
  let h = g.hero;
  h.gun = (h.gun + 1) % 3;
  g.manual = 0.16;
  tone(510);
  refresh();
}
function dash() {
  let h = g.hero;
  if (h.lock <= 0) {
    h.dash = 0.23;
    h.lock = 1.4;
    g.shield = Math.max(0.25, g.shield);
    tone(320);
  }
}
function surge() {
  let h = g.hero;
  if (h.charge < 10) return notify("Score 10 direct kills to charge Fury");
  h.charge = 0;
  h.boost = 6;
  g.ammo = 30;
  g.reload = 0;
  tone(820, 0.6);
  notify("FURY • unlimited ammo + double damage");
}
function play() {
  equip();
  clear("play");
  save();
  ui.innerHTML =
    `<div id="damage"></div><div id="scope"></div><div id="ret"><i></i></div><div id="marks"></div><div id="stats"></div><div id="task"></div><div id="combat"></div><div id="keys"></div><div id="stick">MOVE</div><div class="tray">` +
    btn("Pause", pause) +
    '</div><div class="touch">' +
    btn("Turn", quick) +
    btn("Gun", swap) +
    btn("Fury", surge) +
    btn("Build", rebuild) +
    btn("Skill", upgrade) +
    btn("Orders", abilities) +
    "</div>";
  {
    let pad = $("stick");
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId);
      pad.onpointermove(e);
    };
    pad.onpointermove = (e) => {
      if (pad.hasPointerCapture(e.pointerId)) {
        let a = pad.getBoundingClientRect();
        stick = [(e.clientX - a.x) / 47 - 1, (e.clientY - a.y) / 47 - 1];
      }
    };
    pad.onlostpointercapture = () => (stick = [0, 0]);
  }
  refresh();
}
function board() {
  let boss = g.enemies.find((e) => e.boss);
  if (
    !boss ||
    ![4, 8].includes(boss.k) ||
    g.boarded === g.region ||
    g.crew.length < 2
  )
    return;
  g.boarded = g.region;
  g.crew[1].hp -= 22;
  g.scrap += 25;
  strike(boss, boss.max * 0.27, 0, 0);
  play();
  notify("Boarding squad • battery damaged • 25 scrap recovered");
}
function abilities() {
  modal(
    "ability",
    "Tactical orders",
    () =>
      grid(
        list(
          [
            "Launch missiles",
            "Raise shield",
            "Deploy drones",
            "Emergency boost",
          ],
          (x, i) =>
            btn(
              x,
              () => {
                if (i === 0)
                  g.enemies
                    .slice()
                    .forEach((e) => strike(e, 55, -2, 0, 0xff683b));
                if (i === 1) g.shield = 7;
                if (i === 2) g.drones = 12;
                if (i === 3) {
                  g.boost = 8;
                  g.heat = 0;
                }
                g.ability = 23;
                play();
              },
              "",
              [
                "Hit all hostiles",
                "7 seconds of protection",
                "12 seconds of covering fire",
                "8 seconds at full speed",
              ][i],
              g.ability > 0,
            ),
        ),
      ) +
      (g.boss && [4, 8].includes(g.region % 10)
        ? btn(
            "Send boarding squad",
            board,
            "",
            "Second crew member takes 22 damage",
            g.boarded === g.region || g.crew.length < 2,
          )
        : "") +
      (g.fuel < 20 && g.clock > 60
        ? reward("Emergency fuel", () => {
            g.fuel += 35;
            play();
          })
        : "") +
      "<p>Shared cooldown • " +
      Math.ceil(g.ability) +
      " s</p>",
    play,
  );
}
function upgrade() {
  if (!g.bank) return notify("Earn an upgrade by eliminating attackers");
  g.bank--;
  level();
}
const headings = ["FRONT", "RIGHT", "REAR", "LEFT", "OVERHEAD"];
function refresh() {
  if (screen !== "play") return;
  const h = g.hero,
    c = g.cars[0],
    b = g.enemies.find((e) => e.boss),
    d = direction(),
    delta = wrap(d.yaw - h.yaw),
    arrow = Math.abs(delta) < 0.48 ? "◆" : delta > 0 ? "▶" : "◀";
  $("stats").innerHTML =
    "<small>" +
    regions[g.region % 10] +
    " / " +
    Math.floor(g.km) +
    " km</small><b>Hull " +
    Math.ceil((c.hp / c.max) * 100) +
    "% &nbsp; • &nbsp; " +
    Math.floor(g.fuel) +
    ' fuel</b><div class="railbar"><i style="width:' +
    (100 * c.hp) / c.max +
    '%"></i></div><small>' +
    Math.floor(g.scrap) +
    " scrap / " +
    speeds[g.speed] +
    "</small>";
  $("task").innerHTML =
    "<small>" +
    (g.boss
      ? "BLOCKADE"
      : "WAVE " +
        g.round +
        " / " +
        (g.enemies.length + g.pending.length) +
        " HOSTILES") +
    "</small><b>" +
    arrow +
    " " +
    (b ? bosses[g.region % 10] : g.label) +
    "</b><small>" +
    (b
      ? Math.ceil((b.hp / b.max) * 100) + "% armour"
      : g.enemies.length
        ? headings[g.sector] + " • E to face threat"
        : "Sector secured") +
    "</small>";
  $("combat").innerHTML =
    "<small>" +
    guns[h.gun] +
    " &nbsp; / &nbsp; " +
    h.kills +
    " kills</small><b>" +
    (g.reload ? "Reloading" : h.boost ? "∞" : g.ammo + " / 30") +
    " &nbsp; ×" +
    h.chain +
    '</b><div class="railbar"><i style="width:' +
    h.charge * 10 +
    '%"></i></div><small>' +
    (h.boost
      ? "FURY " + Math.ceil(h.boost) + " s"
      : h.charge >= 10
        ? "Q • Fury ready"
        : "Fury " + h.charge + "/10") +
    "</small>";
  $("keys").innerHTML =
    "F Weapon &nbsp; Q Fury &nbsp; T Orders &nbsp; B Workshop &nbsp; C Auto " +
    (h.auto ? "on" : "off") +
    (g.bank ? " &nbsp; <strong>U Upgrade ×" + g.bank + "</strong>" : "");
}
function grant(i) {
  g.perks[i] = perk(i) + 1;
  if (i === 0)
    g.cars.forEach((c) => {
      c.max = Math.ceil(c.max * 1.15);
      heal(c, c.max * 0.15);
    });
  if (i === 6) {
    heal(g.cars[0], 45);
    g.med += 2;
  }
  if (i === 9) {
    g.fuel = 100;
    g.food += 20;
  }
  tone(850, 0.28);
  notify(perks[i][0]);
}
function level(rare = false) {
  let choices = [];
  while (choices.length < 3) {
    let n = random(),
      tier = rare
        ? n < 0.22
          ? 4
          : n < 0.64
            ? 3
            : 2
        : n < 0.5
          ? 0
          : n < 0.78
            ? 1
            : n < 0.93
              ? 2
              : n < 0.99
                ? 3
                : 4;
    let i = pick(perks.map((x, i) => i).filter((i) => perks[i][2] === tier));
    if (!choices.includes(i)) choices.push(i);
  }
  modal(
    "level",
    "Choose an upgrade",
    () =>
      grid(
        list(choices, (i) => {
          let [x, d, t] = perks[i];
          return btn(
            '<span style="color:' +
              ["#eee", "#8edba5", "#7fbbef", "#d9a4ff", "#ffbe52"][t] +
              '">' +
              ["Common", "Uncommon", "Rare", "Epic", "Legendary"][t] +
              "</span><br>" +
              x,
            () => {
              play();
              grant(i);
              save();
            },
            "",
            d,
          );
        }),
      ) +
      (g.clock > 60
        ? reward("Reroll", () => level(rare)) +
          reward("Supply crate", () => {
            g.scrap += 32;
            play();
          })
        : ""),
    null,
    "Level " + g.level + " / Signal received",
  );
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const plans = [
  [0, "Interceptor rush", "drone"],
  [1, "Flank gunners", "bike"],
  [2, "Roof breach", "runner"],
  [4, "Dive squad", "drone"],
  [3, "Rocket patrol", "bike"],
  [0, "Heavy vanguard", "heavy"],
  [2, "Pursuit flight", "drone"],
  [1, "Boarding party", "runner"],
];
function launch() {
  const plan = plans[(g.round + g.region * 3) % plans.length];
  g.sector = plan[0];
  g.label = plan[1];
  g.round++;
  g.hero.turn = 1.5;
  g.pending = [];
  g.salvo = 0;
  g.wave = 0;
  g.clean = true;
  let n = 5 + Math.min(5, Math.floor(g.round / 3)) + (g.mode === 3 ? 2 : 0);
  for (let i = 0; i < n; i++)
    g.pending.push({
      kind: plan[2] === "heavy" && i > 1 ? "drone" : plan[2],
      lane: (i % 5) - 2,
    });
  for (let j = 0; j < 3; j++) {
    let q = g.pending.shift();
    spawn(q.kind, q.lane);
  }
  g.salvo = 0.85;
  tone(580, 0.24);
}
function spawn(kind, lane = 0, boss = false) {
  const h = g.hero,
    i = g.sector === 4 ? 0 : g.sector,
    angle = (i * Math.PI) / 2;
  let life = boss
    ? 740 + g.region * 210
    : (kind === "heavy"
        ? 138
        : kind === "bike"
          ? 62
          : kind === "runner"
            ? 44
            : 52) *
      (1 + 0.115 * g.region);
  let e = {
    kind,
    id: uid(),
    k: boss
      ? g.region % 10
      : kind === "drone"
        ? 5
        : kind === "heavy"
          ? 3
          : kind === "bike"
            ? 2
            : 1,
    boss,
    lane,
    age: 0,
    hp: life,
    max: life,
    cd: 3.5 + random() * 1.5,
    baseX: h.x,
    angle,
    post: roll(g.cars.length),
    x: 0,
    y: 0,
    z: 0,
  };
  place(e);
  g.enemies.push(e);
  let label = boss ? bosses[e.k] : kind;
  if (!meta.seen.includes(label)) meta.seen.push(label);
  return e;
}
function place(e) {
  let a = e.angle,
    t = e.age,
    i = e.id,
    f = Math.min(1, t / 4),
    w = e.lane * 3.25;
  let range = (e.boss ? 24 : 19) - f * 7 + Math.cos(t + i) * 1.6;
  if (e.kind === "runner") {
    range = Math.max(2.6, 17 - t * 3.8);
    w *= 1 - f * 0.95;
  }
  e.x = e.baseX + Math.cos(a) * range - Math.sin(a) * w;
  e.z = Math.sin(a) * range + Math.cos(a) * w;
  e.y =
    e.kind === "bike"
      ? 1.35
      : e.kind === "runner"
        ? 5.02
        : (g.sector === 4 ? 14 : 6.45) +
          Math.sin(t * 1.6 + i) * 1.1 +
          (e.boss ? 1.8 : 0);
  if (e.kind === "bike") {
    e.x += Math.sin(i + t * 0.8) * 4;
    e.z = Math.sign(e.z) * 8.4;
  }
  if (e.kind === "runner") {
    let u = clamp((t - 0.35) / 2, 0, 1);
    e.y = 1.2 + 3.82 * u + Math.sin(u * Math.PI) * 3.1;
    e.z = e.z * (1 - u) + clamp(w, -0.78, 0.78) * u;
    e.x = e.x * (1 - u) + clamp(e.x, -6.4 * (g.cars.length - 1) - 2.3, 2.4) * u;
  }
  if (e.kind === "runner" && t > 4) {
    e.x += (g.hero.x - e.x) * 0.68;
    e.z *= 0.4;
  }
  if (e.boss && [4, 8].includes(e.k)) {
    e.z = 9;
    e.y = 2.7;
    e.x = e.baseX + Math.sin(t * 0.75) * 7;
  }
}
function direction() {
  let h = g.hero,
    arr = g.enemies;
  let e =
    arr.find((q) => q.boss) ||
    arr.reduce(
      (best, q) => (!best || Math.abs(q.lane) < Math.abs(best.lane) ? q : best),
      null,
    );
  if (!e) return { yaw: h.yaw, pitch: h.pitch };
  return {
    yaw: Math.atan2(e.z - h.z, e.x - h.x),
    pitch: Math.atan2(e.y - 5.72, Math.hypot(e.x - h.x, e.z - h.z)),
  };
}
function quick() {
  let h = g.hero,
    d = direction();
  h.yaw = d.yaw;
  h.pitch = d.pitch;
  h.turn = 0;
  lookTime = now;
}
function strike(e, damage, x, z, col = 0xffba41, high = 3.2) {
  if (e.hp <= 0) return;
  e.hp -= damage;
  shot(x, z, e.x, e.z, col, high, e.y);
  e.blink = 0.085;
  if (e.hp <= 0) {
    g.enemies.splice(g.enemies.indexOf(e), 1);
    g.kills++;
    g.xp++;
    g.scrap += 1 + count(10);
    if (perk(13)) g.fuel = Math.min(100, g.fuel + 0.85);
    if (e.boss) {
      g.victory = true;
      g.scrap += 50;
    }
    g.crew.forEach(
      (p) => (p.xp += p.trait === 0 ? 1.5 : p.trait === 9 ? 0.6 : 1),
    );
    tone(90, 0.16, "sawtooth", 0.025);
  }
}
function hit(i, d) {
  let c = g.cars[i];
  if (!c || g.shield > 0) return;
  let guard = g.crew.filter((p) => p.post === i);
  if (power() >= 0 && (near(i, 7) || c.t === 7 || count(7) > 1)) d *= 0.5;
  d *= Math.pow(0.8, perk(7)) / (1 + guard.length * 0.1);
  c.hp -= d;
  if (random() < 0.075) c.fire = 5;
  if (guard.length && random() < 0.21) {
    let p = pick(guard);
    p.hp -= d * (p.trait === 10 ? 1.5 : 0.8);
  }
  if (c.hp > 0) return;
  if (i === 0) {
    if (perk(15)) {
      g.perks[15]--;
      c.hp = c.max;
      notify("Second life • engine recovered");
    }
    return;
  }
  if (perk(17)) {
    g.perks[17]--;
    c.hp = c.max;
    return;
  }
  if (c.t === 24 && near(i, 9)) g.cars[0].hp -= 45;
  g.cars.splice(i, 1);
  g.crew.forEach((p) => {
    if (p.post === i) p.hp -= 25;
    if (p.post >= i) p.post--;
  });
  notify(carName(c) + " destroyed");
}
function reload() {
  if (!g.reload && g.ammo < 30) g.reload = count(11) ? 0.55 : 1.55;
}
function fire(dt) {
  let h = g.hero;
  for (let k of ["turn", "ttl", "lock", "dash", "boost", "hurt", "hit"])
    h[k] = Math.max(0, h[k] - dt);
  if (h.ttl === 0) h.chain = 0;
  h.kick *= Math.exp(-dt * 17);
  h.zoom += ((ads ? 1 : 0) - h.zoom) * (1 - Math.exp(-16 * dt));
  let ax = (keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0),
    ay = (keys.arrowup ? 1 : 0) - (keys.arrowdown ? 1 : 0);
  if (ax || ay) look(ax * dt * 760, -ay * dt * 550);
  if (h.auto && h.turn > 0 && !held && !ads && now - lookTime > 0.55) {
    let d = direction(),
      k = 1 - Math.exp(-dt * 4.6);
    h.yaw += wrap(d.yaw - h.yaw) * k;
    h.pitch += (d.pitch - h.pitch) * k;
  }
  let forward = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) - stick[1],
    right = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + stick[0];
  let rate = dt * (h.dash ? 17 : keys.shift ? 7 : 4.6);
  h.x = clamp(
    h.x + rate * (forward * Math.cos(h.yaw) - right * Math.sin(h.yaw)),
    -6.4 * (g.cars.length - 1) - 2.45,
    2.4,
  );
  h.z = clamp(
    h.z + rate * (forward * Math.sin(h.yaw) + right * Math.cos(h.yaw)),
    -0.93,
    0.93,
  );
  if (g.reload > 0 && (g.reload -= dt) <= 0) {
    g.ammo = 30;
    g.reload = 0;
  }
  if (g.ammo <= 0) reload();
  g.manual -= dt;
  if (!held || g.reload > 0 || g.manual > 0) return;
  let gun = h.gun,
    dx = Math.cos(h.yaw) * Math.cos(h.pitch),
    dz = Math.sin(h.yaw) * Math.cos(h.pitch),
    dy = Math.sin(h.pitch);
  let hits = g.enemies
    .filter((e) => {
      let x = e.x - h.x,
        z = e.z - h.z,
        y = e.y - 5.72,
        t = dx * x + dy * y + dz * z;
      let r = e.boss
        ? 2.65
        : e.kind === "runner"
          ? 0.83
          : e.kind === "heavy"
            ? 1.6
            : 1.16;
      return (
        t > 0 &&
        t < (gun === 1 ? 18 : 75) &&
        Math.hypot(x - t * dx, y - t * dy, z - t * dz) <
          r + t * (gun === 1 ? 0.23 : 0.014)
      );
    })
    .sort((a, b) => dist(a, h) - dist(b, h))
    .slice(0, gun === 0 ? 1 : 12);
  g.manual = [0.098, 0.52, 0.73][gun] * (h.boost ? 0.66 : 1);
  h.flash = 0.059;
  h.kick = gun === 0 ? 0.55 : 1;
  if (!h.boost && (!perk(12) || ++g.fired % 5))
    g.ammo = Math.max(0, g.ammo - [1, 3, 3][gun]);
  let color = [0xffbd55, 0xff7130, 0x55ebff][gun];
  let X = h.x + dx * 1.35 - 0.19 * Math.sin(h.yaw),
    Z = h.z + dz * 1.35 + 0.19 * Math.cos(h.yaw),
    Y = 5.55 + dy * 1.35;
  if (!hits.length || gun === 2)
    shot(X, Z, h.x + dx * 50, h.z + dz * 50, color, Y, 5.72 + dy * 50);
  for (let e of hits) {
    h.hit = 0.14;
    strike(
      e,
      [30, 99, 163][gun] *
        (h.boost ? 2 : 1) *
        (1 +
          g.craft * 0.1 +
          perk(1) * 0.18 +
          perk(8) * 0.35 +
          g.research * 0.1),
      X,
      Z,
      color,
      Y,
    );
    if (e.hp <= 0) {
      h.kills++;
      h.chain++;
      h.best = Math.max(h.best, h.chain);
      h.ttl = 4;
      if (!h.boost) h.charge = Math.min(10, h.charge + 1);
      if (h.chain % 5 === 0) {
        g.scrap += 5;
        notify(h.chain + " kill streak • +5 scrap");
        tone(820);
      }
      if (
        [10, 25, 50].includes(h.chain) &&
        !meta.awards.includes("Gunner ×" + h.chain)
      )
        meta.awards.push("Gunner ×" + h.chain);
    }
  }
  tone([140, 75, 470][gun], gun ? 0.24 : 0.09, "sawtooth", 0.09);
}
function defend(dt) {
  let powered = power() >= 0;
  g.cars.forEach((c, i) => {
    c.jam = Math.max(0, c.jam - dt);
    if (c.fire > 0) {
      c.fire = Math.max(0, c.fire - dt);
      c.hp = Math.max(i > 0 ? 1 : 0, c.hp - dt * 1.8);
      if (random() < 0.015 * dt && g.cars[i + 1]) g.cars[i + 1].fire = 4;
    }
    if (
      c.t === -1 ||
      c.t > 6 ||
      c.jam > 0 ||
      (!powered && c.t >= 0) ||
      !g.enemies.length
    )
      return;
    let t = Math.max(0, c.t),
      o = { x: -6.4 * i, z: 0 },
      range = [15, 17, 7, near(i, 21) ? 36 : 23, 13, 38, 23][t];
    let targets = g.enemies
      .filter((e) => dist(e, o) < range)
      .sort((a, b) =>
        t === 5
          ? (Number(b.boss) - Number(a.boss)) * 20 + b.k - a.k
          : dist(a, o) - dist(b, o),
      );
    if (!targets.length) return;
    let e = targets[0];
    c.angle = -Math.atan2(e.z, e.x - o.x);
    if ((c.cd -= dt) > 0) return;
    c.cd =
      ([c.t === -2 ? 0.91 : 0.37, 1.7, 0.24, 2.6, 0.82, 1.5, 0.48][t] *
        (g.freeze > 0 ? 2 : 1)) /
      (1 + 0.15 * perk(4) + (near(i, 8) ? 0.2 : 0) + (job(6) ? 0.13 : 0));
    let score = g.crew
      .filter((p) => p.post === i)
      .reduce(
        (a, p) => a + Math.min(0.24, p.xp * 0.003) + (p.trait === 1 ? 0.14 : 0),
        0,
      );
    let dmg =
      [14, 58, 12, 115, 29, 88, 21][t] *
      (1 +
        Math.min(0.48, score) +
        perk(1) * 0.18 +
        perk(8) * 0.35 +
        Math.min(0.65, g.craft * 0.1) +
        Math.min(0.75, g.research * 0.15) +
        (job(2) ? 0.12 : 0)) *
      (0.68 + g.morale * 0.0036) *
      (t === 4 && near(i, 13) ? 1.3 : 1);
    strike(e, dmg, o.x, 0, t === 4 ? 0x85ebff : 0xffbc4a);
    let chain = t === 4 || perk(10) || g.engine === 5;
    targets
      .slice(1)
      .filter(
        (a) =>
          chain ||
          t === 6 ||
          dist(a, e) < ([1, 2, 3].includes(t) ? 4 : g.engine === 4 ? 3 : 0),
      )
      .slice(0, chain ? 2 : t === 6 ? 1 : 5)
      .forEach((a) =>
        strike(a, dmg * 0.66, e.x, e.z, chain ? 0x79eafe : 0xff7342, 1),
      );
    tone(82, 0.1, "square", 0.018);
  });
  if (
    g.enemies.length &&
    ((g.drones > 0 && g.clock % 1 < dt) ||
      (perk(16) && g.clock % 12 < dt) ||
      (perk(18) && g.clock % 6 < dt))
  )
    g.enemies.slice(0, 5).forEach((e) => strike(e, 42, e.x, 0, 0xa6f1ff, 12));
}
function hostiles(dt) {
  for (let e of g.enemies) {
    e.age += dt;
    e.blink = Math.max(0, (e.blink || 0) - dt);
    place(e);
    e.cd -= dt;
    if (e.cd < (count(21) ? 1.9 : 1.15) && !e.mark)
      e.mark = { x: g.hero.x, z: g.hero.z };
    if (e.cd > 0) continue;
    let p = e.mark,
      i = Math.min(e.post, g.cars.length - 1);
    let avoided = dist(g.hero, p) > 1.5 || g.hero.dash > 0;
    shot(e.x, e.z, p.x, p.z, 0xff4620, e.y, 5.25);
    if (!avoided && g.shield <= 0) {
      hit(i, e.boss ? 13 : e.kind === "heavy" ? 8 : 4);
      g.hero.hurt = 0.36;
      g.clean = false;
    }
    e.mark = null;
    e.cd = e.boss ? 2.2 : 3.7;
  }
}
function waves(dt) {
  if (g.boss) return;
  if (g.pending.length && (g.salvo -= dt) <= 0) {
    let q = g.pending.shift();
    spawn(q.kind, q.lane);
    g.salvo = 0.74;
  }
  if (g.pending.length || g.enemies.length) return;
  if (!g.wave) {
    g.hero.missions++;
    const payout = Math.ceil(
      ((g.clean ? 17 : 9) + count(22) * 6) *
        (g.engine === 3 ? 2 : 1) *
        (1 + 0.25 * perk(5)),
    );
    g.scrap += payout;
    g.fuel = Math.min(100, g.fuel + 7 + count(23) * 4);
    g.med += count(23);
    if (count(25) && g.round % 4 === 0) grant(roll(perks.length));
    g.food = Math.min(200, g.food + 5);
    if (g.round % 4 === 0) {
      g.med++;
      if (g.crew.length < capacity()) rescue();
    }
    if (g.clean && !meta.awards.includes("Perfect defence"))
      meta.awards.push("Perfect defence");
    notify(
      (g.clean ? "Perfect defence" : "Sector cleared") +
        " • +" +
        payout +
        " scrap",
    );
    g.wave = 2.1;
  }
  if ((g.wave -= dt) <= 0) launch();
}
function rescue() {
  if (g.crew.length >= capacity()) return notify("No spare berths");
  let p = g.lost.pop() || person(roll(8));
  p.hp = 100;
  p.post = 0;
  g.crew.push(p);
  g.rescues++;
  if (!meta.archive.includes(p.name)) meta.archive.push(p.name);
}
function checkpoint() {
  g.enemies = [];
  g.pending = [];
  g.boss = true;
  g.sector = [4, 8].includes(g.region % 10) ? 1 : 0;
  g.hero.turn = 1.5;
  g.label = "Blockade";
  spawn("heavy", 0, true);
  notify(bosses[g.region % 10]);
  tone(140, 1.3, "sawtooth");
}
function cleared() {
  g.victory = false;
  g.boss = false;
  g.km = ++g.region * 100;
  g.step = 0;
  g.wave = 2;
  g.route = 0;
  g.enemies = [];
  g.food += 18;
  g.fuel = Math.min(100, g.fuel + 38);
  if (g.region === [10, Infinity, 1, 3][g.mode])
    return end(
      g.mode === 0
        ? g.rescues >= 6
          ? "Sanctuary rebuilt • a new civilization"
          : "Sanctuary reached • the gates open"
        : "Challenge complete",
      true,
    );
  if ([5, 9].includes(g.region % 10))
    return modal("capture", "Convoy disabled", () =>
      grid(
        btn(
          "Capture battery",
          () => {
            g.cars.push(car(3));
            level(true);
          },
          "",
          "Attach their missile car",
          g.cars.length >= limit(),
        ) +
          btn("Strip the engine", () => {
            g.scrap += 80;
            level(true);
          }),
      ),
    );
  level(true);
}
function end(reason, win = false) {
  if (
    reason === "Engine destroyed" &&
    available() &&
    !g.revived &&
    g.clock > 60
  ) {
    g.revived = true;
    return modal("revival", "Engine disabled", () =>
      row(
        reward("Restart engine", () => {
          g.cars[0].hp = g.cars[0].max * 0.6;
          g.shield = 8;
          play();
        }) + btn("Finish run", () => end(reason)),
      ),
    );
  }
  g.done = true;
  let km = Math.floor(g.km),
    score = Math.floor(
      km / 6 +
        g.kills / 16 +
        g.hero.missions * 5 +
        Math.floor(g.hero.best / 5) +
        g.rescues * 3 +
        g.region * 8 +
        g.rare * 2 +
        (win ? 25 : 0),
    );
  meta.tokens += score;
  meta.best = Math.max(meta.best, km);
  for (let [test, name] of [
    [g.kills >= 10, "First defence"],
    [g.rescues, "Lifeline"],
    [g.region, "Blockade runner"],
    [g.cars.length >= 6, "Rolling fortress"],
    [win, "Homebound"],
  ])
    if (test && !meta.awards.includes(name)) meta.awards.push(name);
  meta.records.unshift(km + " km • " + modes[g.mode] + " • " + reason);
  meta.records = meta.records.slice(0, 12);
  if (!win && g.mode < 2)
    meta.wreck = {
      km,
      scrap: Math.min(95, Math.ceil(g.scrap * 0.45)),
      crew: g.crew.length,
      name: engines[g.engine][0],
    };
  write("save", null);
  save();
  modal(
    "end",
    reason,
    () =>
      "<p>" +
      km +
      " km • " +
      g.kills +
      " kills • " +
      g.hero.kills +
      " direct • best streak " +
      g.hero.best +
      " • " +
      g.hero.missions +
      " waves • " +
      g.rescues +
      " rescues • " +
      g.rare +
      " rare finds</p><h3>◇ " +
      score +
      " Railway tokens earned</h3>" +
      row(
        btn(
          "Run again",
          () =>
            available() && g.clock > 180
              ? ad("midgame", start, start)
              : start(),
          "primary",
        ) +
          btn("Main menu", home) +
          (scoreService ? btn("Post score", () => scoreboard(true)) : "") +
          (g.clock > 60 && score
            ? reward("Double tokens", () => {
                meta.tokens += score;
                save();
                home();
              })
            : ""),
      ),
    null,
    win ? "Signal confirmed" : "Expedition over",
  );
}
function systems(dt) {
  let area = g.region % 10,
    p = power() >= 0,
    fast = g.boost > 0 || g.speed === 3,
    free = g.boost > 0 || (perk(11) && g.clock % 60 < 10);
  g.heat = clamp(
    g.heat + dt * (fast ? 6 + Number(area === 2) * 3 : -4),
    0,
    100,
  );
  if (g.heat >= 100) {
    g.speed = 1;
    g.boost = 0;
    g.heat = 85;
    hit(0, 12);
    notify("Overheat • returned to cruise");
  }
  g.velocity =
    ((g.fuel > 0 ? [3.6, 5.6, 8.6, 12][fast ? 3 : g.speed] : 1.8) *
      (g.engine === 2 ? 1.25 : 1)) /
    (1 + 0.035 * (g.cars.length - 2));
  let use =
    [0.31, 0.47, 0.83, 1.66][fast ? 3 : g.speed] *
    (job(3) ? 0.85 : 1) *
    (area === 3 ? 1.35 : 1) *
    Math.pow(0.88, perk(2)) *
    (near(0, 9) ? 0.8 : 1);
  g.fuel = clamp(
    g.fuel + dt * ((p ? count(9) * 0.26 : 0) - (free ? 0 : use)),
    0,
    100,
  );
  if (!g.fuel) g.cars[0].hp -= dt * 1.35;
  let demand =
    (g.crew.length + trait(7) * 0.65) *
    0.048 *
    (count(16) && p ? 0.78 : 1) *
    (count(18) && p ? 0.75 : 1);
  g.food = clamp(
    g.food +
      dt *
        ((p ? count(15) * 0.32 : 0) *
          (g.cars.some((c, i) => c.t === 15 && near(i, 18)) ? 1.4 : 1) -
          demand),
    0,
    200,
  );
  let noisy = g.cars.some((c, i) => c.t === 17 && (near(i, 13) || near(i, 9)));
  g.morale = clamp(
    g.morale +
      dt *
        (count(19) * 0.6 +
          trait(2) * 0.02 -
          (noisy ? 0.4 : 0) -
          (dark() ? trait(6) * 0.12 : 0) -
          (g.food ? 0 : 1) -
          trait(11) * 0.03),
    10,
    100,
  );
  g.crew.forEach(
    (q) =>
      (q.hp = Math.min(
        100,
        q.hp +
          dt *
            ((p ? count(14) : 0) *
              (g.cars.some((car, i) => car.t === 14 && near(i, 17))
                ? 1.1
                : 0.52) -
              (g.food ? 0 : 0.65) -
              (area === 4 ? 0.09 : 0)),
      )),
  );
  g.crew = g.crew.filter((q) => q.hp > 0);
  if (!g.crew.length) return;
  if (job(0) && g.scrap > 1 && g.clock % 3 < dt) {
    let c = g.cars.find((c) => c.hp < c.max - 8);
    if (c) {
      heal(c, 4);
      g.scrap--;
    }
  }
  if (job(4) && count(20) && g.clock % 60 < dt) g.research++;
  if (area === 7 && g.storm > 0) g.cars[0].hp -= dt * 0.55;
  if (g.clock % 47 < dt) {
    g.storm = 12;
    notify(
      area === 7 ? "Radiation storm • hull taking damage" : "Storm approaching",
    );
  }
  if (g.clock % 1 < dt) tone(64, 0.15, "triangle", 0.035);
}
function tick(dt) {
  g.clock += dt;
  for (let k of [
    "pulse",
    "shield",
    "drones",
    "ability",
    "freeze",
    "storm",
    "boost",
  ])
    g[k] = Math.max(0, g[k] - dt);
  g.hero.flash = Math.max(0, (g.hero.flash || 0) - dt);

  systems(dt);
  if (g.cars[0].hp <= 0 && perk(15)) {
    g.perks[15]--;
    g.cars[0].hp = g.cars[0].max;
  }
  if (g.cars[0].hp <= 0 || !g.crew.length)
    return end(!g.crew.length ? "The train falls silent" : "Engine destroyed");
  if (g.victory) return cleared();
  if (!g.boss) {
    g.km += dt * g.velocity * 0.135 * (g.route === 1 ? 1.24 : 1);
    if (g.km >= 100 * (g.region + 1)) return checkpoint();
  }
  waves(dt);
  fire(dt);
  defend(dt);
  hostiles(dt);
  if (g.cars[0].hp <= 0) return end("Engine destroyed");
  if (g.xp >= 22 + g.level * 6 && !g.boss) {
    g.xp = 0;
    g.level++;
    g.bank++;
    notify("Upgrade ready • press U");
  }
}
const canvas = $("world");
function look(x, y) {
  if (screen !== "play" || !(x || y)) return;
  let h = g.hero,
    v = 0.0024 * (ads ? 0.48 : 1);
  h.yaw += x * v;
  h.pitch = clamp(h.pitch - y * v, -1.35, 1.28);
  h.turn = 0;
  lookTime = now;
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (screen !== "play") return;
  if (e.button === 2) {
    ads = true;
    return;
  }
  if (e.button !== 0) return;
  if (e.pointerType === "mouse" && !document.pointerLockElement) {
    try {
      canvas.requestPointerLock?.()?.catch(() => {});
    } catch {}
  }
  held = true;
  g.hero.turn = 0;
  fireId = e.pointerId;
  drag = [e.clientX, e.clientY];
};
document.onmousemove = (e) => {
  if (document.pointerLockElement === canvas) look(e.movementX, e.movementY);
};
canvas.onpointermove = (e) => {
  if (!document.pointerLockElement && drag && e.pointerId === fireId) {
    look((e.clientX - drag[0]) * 2, (e.clientY - drag[1]) * 2);
    drag = [e.clientX, e.clientY];
  }
};
window.onpointerup = window.onpointercancel = (e) => {
  if (e.button === 2) ads = false;
  else if (e.pointerId === fireId) {
    held = false;
    drag = null;
  }
};
document.onmouseup = (e) => {
  if (e.button === 2) ads = false;
  else if (e.button === 0) held = false;
};
document.onmousedown = (e) => {
  if (screen === "play" && document.pointerLockElement === canvas) {
    if (e.button === 2) ads = true;
    if (e.button === 0) {
      held = true;
      g.hero.turn = 0;
    }
  }
};
document.onpointerlockchange = () => {
  if (!document.pointerLockElement) {
    held = false;
    ads = false;
    drag = null;
    if (screen === "play") pause();
  }
};
window.onkeydown = (e) => {
  if (showingAd || e.repeat) return;
  let k = e.key.toLowerCase();
  if (k === "escape" || k === "p") {
    if (screen === "play") pause();
    else if (["pause", "build", "ability"].includes(screen)) play();
    return;
  }
  if (screen !== "play") return;
  keys[k] = true;
  if (k === "f") swap();
  if (k === "e") quick();
  if (k === "c") {
    g.hero.auto = !g.hero.auto;
    notify(g.hero.auto ? "Automatic turns enabled" : "Manual camera");
  }
  if (k === "q") surge();
  if (k === "r") reload();
  if (k === " ") {
    e.preventDefault();
    dash();
  }
  if (k === "b") rebuild();
  if (k === "t") abilities();
  if (k === "u") upgrade();
  if (["1", "2", "3", "4"].includes(k)) speed(+k - 1);
};
window.onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
document.onvisibilitychange = () => {
  if (document.hidden && screen === "play") pause();
};
window.onpagehide = () => {
  if (screen === "play") save();
};
let lastHud = 0,
  lastSave = 0,
  drawAt = -1;
function loop(t) {
  let dt = Math.min(0.12, (t - last) / 1000);
  let delta = dt;
  last = t;
  now = t / 1000;
  if (screen === "play") {
    while (dt > 0.00001 && screen === "play") {
      let step = Math.min(dt, 0.032);
      tick(step);
      dt -= step;
    }
    if (now - lastHud > 0.12) {
      refresh();
      lastHud = now;
    }
    if (now - lastSave > 5 && screen === "play") {
      save();
      lastSave = now;
    }
  }
  if (now > notice) msg.textContent = "";
  if (screen === "play" || now - drawAt > (g ? 0.2 : 0.04)) {
    drawAt = now;
    draw(
      g || titleScene,
      !g,
      screen === "play" ? delta : !g ? 0.04 : 0,
      now,
      screen === "build",
    );
  }
  requestAnimationFrame(loop);
}
home();
requestAnimationFrame(loop);
