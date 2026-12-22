import { eventAt, scenes, motion } from "./ambush.js";
import { offset, districts } from "./route.js";
// Formation coordinates are fractions of the visible camera plane.
export const ROAD = 0.14,
  LANE = 10.6,
  TYRE = 0.59,
  AXLE = 0.74;
export const types = {
  drone: ["Hornet", 2, 120],
  bike: ["Outrider", 3, 180],
  runner: ["Boarder", 2, 150],
  wing: ["Kite", 1, 110],
  heavy: ["Bulwark", 5, 280],
  sniper: ["Sharpshooter", 2, 210],
  mine: ["Bomb", 1, 180],
  carrier: ["Carrier", 9, 500],
  boss: ["Dreadnought", 22, 1600],
};
export const sectors = [
  "Copper Pass",
  "Blackwater",
  "Cinder Flats",
  "Frostline",
  "The Citadel",
];
export const guns = ["Carbine", "Scattergun", "Rail rifle"];
const flanks = [
  ["First contact", 0, 0, "drone wing drone runner"],
  ["Highway pursuit", 90, -12, "bike sniper bike mine"],
  ["Rooftop breach", 180, -3, "runner runner wing heavy"],
  ["Dive attack", -48, 16, "wing mine drone wing carrier"],
  ["Crossfire", -90, -8, "sniper bike mine sniper heavy"],
  ["Siege flight", 15, 5, "heavy carrier drone mine wing"],
  ["Last defence", -24, 6, "boss drone wing mine"],
];
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const rad = Math.PI / 180;
const formations = [
  [
    [0.5, 0.44],
    [0.25, 0.35],
    [0.76, 0.52],
    [0.37, 0.62],
    [0.7, 0.29],
  ],
  [
    [0.2, 0.54],
    [0.54, 0.33],
    [0.8, 0.56],
    [0.4, 0.59],
    [0.78, 0.31],
  ],
  [
    [0.28, 0.37],
    [0.65, 0.57],
    [0.46, 0.52],
    [0.72, 0.31],
    [0.22, 0.62],
  ],
];
function random(g) {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
export function next(g) {
  const h = g.hero,
    sector = Math.floor(g.wave / 7),
    slot = g.wave % 7;
  g.region = sector % 5;
  if (!slot) {
    g.order = [1, 2, 3, 4, 5];
    for (let i = 4; i > 0; i--) {
      let j = Math.floor(random(g) * (i + 1));
      [g.order[i], g.order[j]] = [g.order[j], g.order[i]];
    }
  }
  const index = slot === 0 ? 0 : slot === 6 ? 6 : g.order[slot - 1];
  const [name, yaw, pitch, pack] = flanks[index],
    mirror = random(g) < 0.5 ? -1 : 1;
  const turn = mirror * yaw * rad + (g.wave > 0 ? (random(g) - 0.5) * 0.28 : 0);
  g.view = {
    from: h.yaw,
    turn: Math.atan2(Math.sin(turn - h.yaw), Math.cos(turn - h.yaw)),
    fromPitch: h.pitch,
    pitch: pitch * rad,
  };
  g.encounter = eventAt(g.region, slot);
  g.roadWave =
    !g.encounter &&
    (index === 1 || index === 4 || (slot === 4 && g.region === 0));
  if (g.roadWave) {
    g.view.pitch = -0.347;
    g.view.turn = Math.atan2(
      Math.sin((mirror * Math.PI) / 2 - h.yaw),
      Math.cos((mirror * Math.PI) / 2 - h.yaw),
    );
  }
  g.boss = index === 6;
  g.wave++;
  g.district = districts[g.region][slot];
  g.pattern =
    g.wave === 1 ? 0 : (slot + sector + Math.floor(random(g) * 3)) % 4;
  g.flank = !g.boss && [2, 5].includes(slot);
  g.label = g.boss
    ? [
        "Last defence",
        "Storm carrier",
        "Mine storm",
        "Ice escort",
        "Final siege",
      ][g.region]
    : g.roadWave
      ? "Convoy ambush"
      : g.pattern === 1
        ? "Pincer attack"
        : g.pattern === 2
          ? "Low sweep"
          : name;
  g.distance ??= 0;

  g.sectorTime = 0;
  g.wait = 0;
  g.clean = true;
  g.pan = g.wave === 1 ? 0 : 0.83;
  g.velocity = 5 + (index % 3) * 1.5;
  g.roof = !!g.encounter;
  if (g.roof) {
    g.label = scenes[g.encounter][0];
    g.velocity = g.encounter === "roof" ? 0.46 : 0.295;
    g.view.turn = Math.atan2(
      Math.sin((mirror * Math.PI) / 2 - h.yaw),
      Math.cos((mirror * Math.PI) / 2 - h.yaw),
    );
    g.view.pitch = scenes[g.encounter][2];
  }
  let kinds = pack.split(" ");
  if (sector && kinds.length < 5)
    kinds.push(["sniper", "mine", "wing", "runner"][sector % 4]);
  if (sector && !g.boss)
    kinds[Math.floor(random(g) * kinds.length)] = [
      "carrier",
      "heavy",
      "mine",
      "sniper",
      "wing",
    ][Math.floor(random(g) * 5)];
  if (g.roadWave) {
    kinds[0] = "bike";
    kinds[2] = "bike";
    for (let i = 0; i < kinds.length; i++)
      if (i !== 0 && i !== 2 && kinds[i] === "bike") kinds[i] = "wing";
  }
  if (g.boss && g.region)
    kinds = [
      [],
      ["boss", "carrier", "wing", "wing"],
      ["boss", "mine", "mine", "mine", "drone"],
      ["boss", "heavy", "sniper", "wing"],
      ["boss", "carrier", "heavy", "wing", "mine"],
    ][g.region];
  if (g.roof) {
    kinds = kinds.map((k) => (k === "bike" ? "wing" : k));
    kinds[0] = ["tree", "wreck", "bridge"].includes(g.encounter)
      ? "runner"
      : "sniper";
  }
  const layout = formations[g.wave === 1 ? 0 : Math.floor(random(g) * 3)];
  g.enemies = kinds.map((kind, i) => {
    const [u, v] = layout[i],
      max = types[kind][1] + (kind === "boss" ? sector * 4 : 0);
    return {
      id: ++g.uid,
      kind,
      u: mirror < 0 ? 1 - u : u,
      v,
      age:
        (g.roof && i > 0 ? -0.48 : 0) - i * [0.29, 0.42, 0.17, 0.55][g.pattern],
      path: g.pattern,
      roof: g.roof && i === 0,
      hatch: kind === "bike" && (i === 0 || sector % 2 === 1),
      hp: max,
      max,
      seed: random(g) * 6.28,
      blink: 0,
      fireIn: 0,
      boss: kind === "boss",
      fired: 0,
    };
  });
  const cars = g.enemies.filter((e) => e.kind === "bike");
  cars.forEach((e, i) => (e.lane = cars.length === 1 ? 0 : i === 0 ? -1 : 1));
  g.nextFire = 3.7;
}
export function startRun(endless = false, seed = Date.now() >>> 0) {
  let g = {
    seed,
    endless,
    wave: 0,
    uid: 0,
    region: 0,
    clock: 0,
    velocity: 6,
    score: 0,
    life: 8,
    kills: 0,
    chain: 0,
    best: 0,
    comboTime: 0,
    shots: 0,
    hits: 0,
    ammo: 24,
    reload: 0,
    cool: 0,
    heat: 0,
    perfect: 0,
    hero: {
      x: -6.2,
      z: 0,
      yaw: 0,
      pitch: 0,
      kick: 0,
      hurt: 0,
      gun: 0,
      flash: 0,
      hit: 0,
      boost: 0,
      charge: 0,
      zoom: 0,
      dash: 0,
    },
    cars: [-1, -2, 0, 1, 14].map((t) => ({ t, hp: 100, max: 100 })),
    crew: [],
    enemies: [],
  };
  next(g);
  return g;
}
export function stage(g, dt, emit) {
  let h = g.hero;
  g.clock += dt;
  g.distance = (g.distance || 0) + dt * g.velocity * 2.35;
  g.curve =
    0.014 * Math.sin(g.distance * 0.019 + 0.7) +
    0.004 * Math.sin(g.distance * 0.032);

  g.cool = Math.max(0, g.cool - dt);
  h.kick *= Math.exp(-19 * dt);
  for (let key of ["flash", "boost", "hit", "hurt"])
    h[key] = Math.max(0, h[key] - dt);
  if (h.boost === 0 && g.furyActive) {
    g.furyActive = false;
    emit("fury_end");
  }
  if ((g.comboTime -= dt) <= 0) g.chain = 0;
  if (g.reload > 0 && (g.reload -= dt) <= 0) {
    g.reload = 0;
    g.ammo = 24;
    emit("loaded");
  }
  if (g.wait > 0) {
    if ((g.wait -= dt) <= 0) {
      if (!g.endless && g.wave === 35) return emit("win");
      next(g);
      emit("wave");
    }
    return;
  }
  let v = g.view;
  g.pan = Math.max(0, g.pan - dt);
  let t = 1 - g.pan / 0.83,
    k = t * t * (3 - 2 * t);
  h.yaw = v.from + v.turn * k;
  h.pitch = v.fromPitch * (1 - k) + v.pitch * k + Math.sin(t * Math.PI) * 0.045;
  if (g.pan > 0) return;
  g.sectorTime += dt;
  if (g.training) {
    for (let e of g.enemies) {
      e.age += dt;
      e.blink = Math.max(0, e.blink - dt);
    }
    return;
  }
  h.yaw += Math.sin(g.sectorTime * 0.69) * 0.022;
  for (let e of [...g.enemies]) {
    e.age += dt;
    e.blink = Math.max(0, e.blink - dt);
    if (e.roof) {
      Object.assign(e, motion(g.encounter, e.age));
      if (e.age > 4.95) {
        g.enemies.splice(g.enemies.indexOf(e), 1);
        continue;
      }
      if (e.hidden) continue;
    }
    if (e.hatch) {
      const phase = (e.age + 0.12) % 2.8;
      e.lift =
        e.fireIn && e.fireIn < 1.5
          ? 1
          : clamp(Math.min((phase - 0.55) * 4, (2.62 - phase) * 4), 0, 1);
      e.hidden = e.lift < 0.55;
      if (e.hidden) continue;
    }
    if (e.age < 0.53) continue;
    if (!e.fireIn) {
      e.duration = Math.max(1.9, 3.3 - g.region * 0.21) + (e.boss ? 1.7 : 0);
      e.fireIn = Math.max(e.duration, g.nextFire - g.sectorTime);
      g.nextFire =
        g.sectorTime + e.fireIn + Math.max(0.8, 1.25 - g.region * 0.09);
    }
    e.fireIn -= dt;
    if (e.fireIn < 0.92 && !e.warn) {
      e.warn = true;
      emit("warning", e);
    }

    if (e.fireIn <= 0) {
      e.fired++;
      e.warn = false;
      g.clean = false;
      g.chain = 0;
      g.life--;
      h.hurt = 0.5;
      emit("damage", e);
      if (!g.life) return emit("loss");
      e.fireIn = Math.max(2.8, g.nextFire - g.sectorTime);
      g.nextFire = g.sectorTime + e.fireIn + 1;
      if (e.kind === "mine" || (!e.boss && e.fired >= 2))
        g.enemies.splice(g.enemies.indexOf(e), 1);
    }
  }
  // Reinforcements enter only after a slot opens, never on top of their carrier.
  for (const e of [...g.enemies]) {
    if (
      !(e.kind === "carrier" || e.boss) ||
      e.age < 2.2 ||
      e.sent ||
      g.enemies.length > 3
    )
      continue;
    const free = [
      [0.21, 0.33],
      [0.77, 0.56],
      [0.25, 0.58],
      [0.75, 0.34],
    ].find(([x, y]) =>
      g.enemies.every((a) => Math.hypot(a.u - x, a.v - y) > 0.28),
    );
    if (!free) continue;
    e.sent = true;
    g.enemies.push({
      id: ++g.uid,
      kind: "mine",
      u: free[0],
      v: free[1],
      age: 0,
      hp: 1,
      max: 1,
      seed: random(g) * 6,
      blink: 0,
      fireIn: 0,
      boss: false,
      fired: 0,
    });
    emit("launch");
  }
  if (!g.enemies.length && g.flank) {
    g.flank = false;
    g.roadWave = false;
    g.roof = false;
    g.encounter = null;
    g.velocity = 6;
    g.label = "Rear ambush";
    g.pan = 0.83;
    g.sectorTime = 0;
    g.nextFire = 3.25;
    const yaw = h.yaw + (Math.sin(h.yaw) > 0 ? -1 : 1) * 2.22;
    g.view = {
      from: h.yaw,
      turn: yaw - h.yaw,
      fromPitch: h.pitch,
      pitch: 0.02,
    };
    g.enemies = (
      g.region >= 2 ? ["wing", "drone", "mine"] : ["wing", "drone"]
    ).map((kind, i) => ({
      kind,
      id: ++g.uid,
      hp: types[kind][1],
      max: types[kind][1],
      age: -i * 0.39,
      seed: random(g) * 6,
      fireIn: 0,
      blink: 0,
      fired: 0,
      u: [0.25, 0.72, 0.46][i],
      v: [0.42, 0.51, 0.32][i],
      path: 1,
    }));
    emit("flank");
    return;
  }
  if (!g.enemies.length) {
    g.wait = 1.35;
    g.score += g.clean ? 500 : 100;
    if (g.clean) g.perfect++;
    const before = g.life;
    if (g.boss || (g.perfect && g.clean && g.perfect % 3 === 0))
      g.life = Math.min(8, g.life + 2);
    if (g.life > before) emit("heal");
    emit("clear");
  }
}
// Bound projected spans for both aspect ratios. Every attacker owns a separate lane.
export function layout(g, e, aspect) {
  const h = g.hero,
    t = Math.max(0, e.age),
    p = e.seed,
    fly = 1 - Math.pow(1 - clamp(t / 0.65, 0, 1), 3);
  const a = Math.sin(t * 2 + p),
    b = Math.cos(t * 1.4 + p),
    enter = 1 - fly;
  let u = e.u,
    v = e.v,
    depth = 16,
    span = 0.12;
  if (e.roof) {
    const site = roofSite(g),
      factor = clamp(aspect * 1.26, 0.76, 1.36);
    e.x = site.x;
    e.z = site.z;
    e.y = 5.92 + factor * (1.18 * (e.lift || 0) - 0.27);
    e.size = factor * 2.14;
    if (g.encounter && g.encounter !== "roof") {
      const t = e.lift || 0;
      if (g.encounter === "tree") {
        e.x += 1.42 * (e.lean || 0);
        e.y = 0.14 + 0.86 * 1.32;
        e.size = 1.32 * 1.6;
      }
      if (g.encounter === "window") {
        e.y = 3.14 + 1.84 * t;
        e.size = 1.32 * 2.14;
      }
      if (g.encounter === "bridge") {
        e.y = 8.14 - t * (2.8 + 0.43 * Math.sin(2.8 * e.age));
        e.size = 1.29 * 1.6;
      }
      if (g.encounter === "wreck") {
        e.y = 0.82 + 1.34 * t;
        e.size = 1.36 * 1.6;
      }
      e.bodySpan = e.size;
      e.size = Math.min(e.size, aspect * site.depth * 0.211);
    }
    projectGround(g, e, aspect);
    return;
  }
  switch (e.kind) {
    case "bike":
      return groundCar(g, e, aspect);
    case "runner":
    case "sniper":
      u += a * 0.034;
      v += enter * 0.105 - 0.19 * Math.sin(fly * Math.PI);
      depth = 13 - 3 * fly + 1.6 * b;
      span = 0.088;
      break;
    case "wing":
      u += 0.076 * Math.sin(t * 3 + p) - 0.26 * enter;
      v += 0.054 * a - 0.23 * enter;
      span = 0.115;
      break;
    case "heavy":
      u += 0.036 * b;
      v += 0.04 * a - 0.26 * enter;
      span = 0.151;
      break;
    case "mine":
      u += 0.032 * a;
      v += 0.03 * b;
      depth = 18 - 8 * clamp(t / 5, 0, 1);
      span = 0.073 + 0.023 * clamp(t / 4, 0, 1);
      break;
    case "boss":
      u +=
        (e.hp <= e.max / 2 ? 0.076 : 0.035) *
        Math.sin(t * (1.3 + 0.3 * g.region));
      v += 0.032 * b - 0.22 * enter;
      span = 0.192;
      depth = 23;
      break;
    case "carrier":
      u += 0.047 * b;
      v += 0.032 * a - 0.27 * enter;
      span = 0.163;
      break;
    default:
      u += 0.048 * a;
      v += 0.036 * b - 0.19 * enter;
  }
  if (e.path === 1) {
    u += (u < 0.5 ? -1 : 1) * (0.4 * enter + 0.09 * Math.sin(t * 2));
    v += 0.05 * b;
  }
  if (e.path === 2) {
    v += 0.44 * enter + 0.075 * Math.sin(2 * t + p);
    u += 0.115 * b;
  }
  if (e.path === 3) {
    u += 0.12 * Math.sin(2.5 * t + p);
    v += 0.095 * Math.cos(t * 2 + p);
  }
  const D = depth + enter * 7;
  e.width = span * (0.6 + 0.4 * fly) * Math.min(1, 1.48 / aspect);
  e.du = clamp(u, 0.13, 0.87);
  e.dv = clamp(v, 0.275, 0.6);
  e.depth = D;
  project(g, e, aspect);
}
function project(g, e, aspect) {
  const h = g.hero,
    D = e.depth,
    half = Math.tan((g.fov * Math.PI) / 360) * D;
  const side = (e.du - 0.5) * 2 * aspect * half,
    vertical = (0.5 - e.dv) * 2 * half;
  const front = D * Math.cos(h.pitch) - vertical * Math.sin(h.pitch);
  e.x = h.x + front * Math.cos(h.yaw) - side * Math.sin(h.yaw);
  e.z = h.z + front * Math.sin(h.yaw) + side * Math.cos(h.yaw);
  e.y = 5.72 + D * Math.sin(h.pitch) + vertical * Math.cos(h.pitch);
  e.size = e.width * 2 * half * aspect;
}
// Tyre radius and axle height are shared with the mesh. The road is horizontal.
function groundCar(g, e, aspect) {
  const h = g.hero,
    side = Math.sin(h.yaw) > 0 ? 1 : -1;
  const t = Math.max(0, e.age),
    lane = e.lane || 0,
    portrait = aspect < 0.85;
  let road = LANE + (portrait ? 1.55 : 0) + 0.32 * Math.sin(t * 0.72 + e.seed);
  let scale = clamp(aspect * 0.79, 0.26, 1.04);
  const travelWidth = road * Math.tan((g.fov * Math.PI) / 360) * aspect;
  const spacing = clamp(0.46 * travelWidth, 1.57, 6.7);
  e.z = side * road;
  e.y = ROAD + (AXLE + TYRE) * scale;
  e.x =
    h.x +
    (road * Math.cos(h.yaw)) / Math.abs(Math.sin(h.yaw)) +
    lane * spacing +
    Math.sin(t * 1.1 + e.seed) * Math.min(0.2 * spacing, 0.84) -
    Math.exp(-t * 2) * Math.min(spacing * 0.39, 1.8);
  e.z += offset(e.x - h.x, g.curve || 0);
  e.bodyY = e.y;
  if (e.hatch) e.y += scale * (0.16 + 1.25 * (e.lift || 0));
  e.size = scale * 3.4;
  projectGround(g, e, aspect);
}
export function roofSite(g) {
  const depth = scenes[g.encounter || "roof"][3];
  const dx = g.velocity * 2.35 * (2.81 - g.sectorTime);
  return {
    x: g.hero.x + dx,
    z: Math.sign(Math.sin(g.hero.yaw)) * depth + offset(dx, g.curve || 0),
    dx,
    depth,
  };
}
function projectGround(g, e, aspect) {
  const h = g.hero;
  let front = (e.x - h.x) * Math.cos(h.yaw) + e.z * Math.sin(h.yaw);
  let rise = e.y - 5.72;
  e.depth = front * Math.cos(h.pitch) + rise * Math.sin(h.pitch);
  let span = 2 * e.depth * Math.tan((g.fov * Math.PI) / 360);
  e.du =
    0.5 +
    (-(e.x - h.x) * Math.sin(h.yaw) + e.z * Math.cos(h.yaw)) / (span * aspect);
  e.dv = 0.5 - (rise * Math.cos(h.pitch) - front * Math.sin(h.pitch)) / span;
  e.width = e.size / (span * aspect);
}
// Keep moving sights apart without pushing them into the score panel or gun.
export function frameTargets(g, w, h) {
  const ar = w / h,
    group = g.enemies.filter((e) => e.age >= 0);
  for (let e of group) {
    layout(g, e, ar);
    e.radius = Math.max(Math.min(26, w * 0.052), w * e.width * 0.5);
    if (e.hatch) e.radius = Math.max(Math.min(21, w * 0.05), e.radius * 0.55);
    if (e.roof || e.kind === "bike") continue;
    e.lower = Math.max(0.26, ((h < 560 ? 55 : 84) + e.radius + 25) / h);
    e.upper = Math.max(e.lower, 0.72 - e.radius / h);
    e.dv = clamp(e.dv, e.lower, e.upper);
  }
  function push(e, x, y) {
    if (e.roof || e.kind === "bike") return;
    e.du = clamp(e.du + x / w, 0.115, 0.885);
    e.dv = clamp(e.dv + y / h, e.lower, e.upper);
  }
  for (let n = 0; n < 7; n++)
    for (let i = 1; i < group.length; i++)
      for (let j = 0; j < i; j++) {
        const a = group[i],
          b = group[j],
          dx = w * (a.du - b.du),
          dy = h * (a.dv - b.dv);
        const d = Math.hypot(dx, dy) || 0.01,
          gap = a.radius + b.radius + 17 - d;
        if (gap <= 0) continue;
        let sx = (dx / d) * gap * 0.51,
          sy = (dy / d) * gap * 0.51;
        if (Math.abs(dx) < 4 && Math.abs(dy) < 1) sx = gap * 0.5;
        push(a, sx, sy);
        push(b, -sx, -sy);
      }
  for (let e of group) if (!e.roof && e.kind !== "bike") project(g, e, ar);
}
export function reload(g) {
  if (g.training && g.lesson !== 1 && g.ammo) return;
  if (!g.reload && g.ammo < 24) {
    g.reload = 0.88;
    return true;
  }
}
export function shoot(g, x, y, emit, mobile = false) {
  const h = g.hero;
  if (g.cool > 0 || g.reload || g.wait || g.pan || !g.ammo || !g.enemies.length)
    return;
  let gun = h.gun,
    targets = [];
  for (let e of g.enemies) {
    if (e.hidden || e.age < 0.06 || !e.screen) continue;
    const spot = e.screen.weak;
    if (
      spot &&
      Math.hypot(spot.x - x, spot.y - y) < spot.r + (mobile ? 9 : 3)
    ) {
      targets.push({ e, d: -1 });
      continue;
    }
    let d = Math.hypot(e.screen.x - x, e.screen.y - y);
    if (d < e.screen.r * (gun === 1 ? 1.85 : 1.0) + (mobile ? 8 : 1))
      targets.push({ e, d });
  }
  targets.sort((a, b) => a.d - b.d);
  if (
    g.training &&
    g.lesson === 3 &&
    g.enemies.length === 2 &&
    targets[0]?.e.id === 34
  )
    return emit("priority");
  g.shots++;
  if (!h.boost) g.ammo = Math.max(0, g.ammo - [1, 3, 3][gun]);
  g.cool = [0.124, 0.49, 0.56][gun] * (h.boost ? 0.62 : 1);
  h.kick = 1;
  h.flash = 0.055;
  emit("shot", targets[0]?.e);
  if (targets.length) g.hits++;
  for (let { e, d } of targets.slice(0, gun === 1 ? 4 : 1)) {
    if (d === -1) {
      const wreck = g.encounter === "wreck";
      g.score += 250;
      e.hp = 1;
      if (wreck) {
        g.blast = {
          time: g.clock,
          x: e.x,
          y: e.y,
          z: e.z - Math.sign(e.z) * 2,
        };
        for (let v of g.enemies)
          if (v !== e && v.fireIn > 0 && !v.hidden) {
            v.fireIn += 2;
            v.warn = false;
            v.blink = 0.35;
          }
      }
      emit(wreck ? "detonate" : "sever", e);
    }
    let bull = d >= 0 && d < e.screen.r * 0.38,
      critical = e.fireIn > 0 && e.fireIn < 0.85;
    e.hp -= [1, 3, 4][gun] + (bull ? 1 : 0) + (h.boost ? 1 : 0);
    e.blink = 0.12;
    h.hit = 0.13;
    if (e.hp > 0) {
      g.score += 20;
      emit("hit", e, 20);
      continue;
    }
    g.enemies.splice(g.enemies.indexOf(e), 1);
    if (e.kind === "mine" && !g.training) {
      let stopped = 0;
      for (const enemy of g.enemies) {
        if (!enemy.screen || !enemy.fireIn || enemy.hidden) continue;
        const distance = Math.hypot(
          enemy.screen.x - e.screen.x,
          enemy.screen.y - e.screen.y,
        );
        if (distance < Math.max(e.screen.r * 6, enemy.screen.r * 3)) {
          enemy.fireIn += 2;
          enemy.warn = false;
          enemy.blink = 0.32;
          stopped++;
        }
      }
      if (stopped) emit("jam", e, stopped);
    }
    g.kills++;
    g.chain++;
    g.comboTime = 3.4;
    g.best = Math.max(g.chain, g.best);
    if (!h.boost) h.charge = Math.min(10, h.charge + 1);
    const points =
      (types[e.kind][2] + (critical ? 150 : 0) + (bull ? 50 : 0)) *
      Math.min(5, 1 + Math.floor(g.chain / 4));
    g.score += points;
    emit("kill", e, points, critical ? "SAVE" : bull ? "BULLSEYE" : "");
  }
  if (!g.ammo && reload(g)) emit("reload_start");
}
