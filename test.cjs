const requireOffset = (x, k) => (k * x * x) / (1 + 0.022 * Math.abs(x));
const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
let exports4 = {};
new Function(
  "module",
  buildSync({
    entryPoints: ["director.js"],
    bundle: true,
    format: "cjs",
    write: false,
  }).outputFiles[0].text,
)(exports4);
const { stage, shoot, frameTargets, layout, startRun, next, types, reload } =
  exports4.exports;
let g = startRun(false, 411),
  events = [];
const emit = (type) => events.push(type);
for (let i = 0; i < 8; i++) stage(g, 0.1, emit);
let e = g.enemies[0];
e.screen = { x: 140, y: 160, r: 22 };
shoot(g, 140, 160, emit);
assert.equal(g.kills, 1);
assert.equal(g.ammo, 23);
reload(g);
for (let i = 0; i < 10; i++) stage(g, 0.1, emit);
assert.equal(g.ammo, 24);
next(g);
for (let i = 0; i < 6; i++) stage(g, 0.1, emit);
assert(g.enemies.every((e) => !e.fireIn));
for (let i = 0; i < 60; i++) stage(g, 0.1, emit);
assert(g.life < 8);
for (let f of [390 / 844, 844 / 390, 16 / 9]) {
  let g = startRun(false, 1302),
    kinds = new Set(),
    max = 0,
    min = 100;
  for (let n = 0; n < 30000; n++) {
    stage(g, 0.05, emit);
    if (events.at(-1) === "win") break;
    g.fov = 64;
    if (g.pan > 0) continue;
    frameTargets(g, 844 * f, 844);
    for (let e of g.enemies) {
      kinds.add(e.kind);
      if (e.age < 0) continue;
      assert(e.dv >= 0.25 && e.dv <= 0.72);
      if (e.kind === "bike") {
        const { ROAD, TYRE, AXLE, LANE } = exports4.exports;
        assert(
          Math.abs(e.bodyY - ((AXLE + TYRE) * e.size) / 3.4 - ROAD) < 1e-6,
        );
        assert(
          Math.abs(
            Math.abs(e.z - requireOffset(e.x - g.hero.x, g.curve)) - LANE,
          ) < 2,
        );
        assert(e.du > 0.08 && e.du < 0.92);
      }
      min = Math.min(
        min,
        Math.hypot(g.hero.x - e.x, g.hero.z - e.z, 5.72 - e.y),
      );
      max = Math.max(max, e.width);
      assert(e.width <= 0.21);
      assert(Number.isFinite(e.x + e.y + e.z));
      e.screen = { x: e.u * 1000, y: e.v * 600, r: 30 };
    }
    let a = g.enemies.find((e) => e.age >= 0.7);
    if (a) shoot(g, a.screen.x, a.screen.y, emit);
    assert(g.life > 0);
  }
  assert.equal(events.at(-1), "win");
  assert.equal(g.wave, 35);
  assert.equal(kinds.size, Object.keys(types).length);
  assert(min > 6);
  console.log({
    aspect: f,
    kills: g.kills,
    score: g.score,
    minDistance: min,
    maxWidth: max,
  });
  events.length = 0;
}
const trainer = {};
new Function(
  "module",
  buildSync({
    entryPoints: ["campaign.js"],
    bundle: true,
    format: "cjs",
    write: false,
  }).outputFiles[0].text,
)(trainer);
const { training, drill, chapters } = trainer.exports;
let practice = training();
assert.equal(chapters.length, 6);
drill(practice, 3);
for (let n = 0; n < 240; n++) stage(practice, 0.1, emit);
assert.equal(practice.life, 8);
practice.enemies.forEach(
  (e, i) => (e.screen = { x: 100 + i * 300, y: 160, r: 30 }),
);
shoot(practice, 400, 160, emit);
assert.equal(events.at(-1), "priority");
assert.equal(practice.kills, 0);
shoot(practice, 100, 160, emit);
assert.equal(practice.kills, 1);
const fs = require("node:fs");
const names = fs
  .readFileSync("Crossfire-V5-Sound-Checklist.csv", "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((s) => s.split('","')[2]);
assert.equal(new Set(names).size, 49);
console.log("Training and sound manifest passed");
// Cover cannot be shot through, and the officer has a clear firing window.
const check = startRun(false, 98);
while (!check.roadWave) next(check);
check.pan = 0;
stage(check, 0.1, emit);
const guard = check.enemies.find((e) => e.hatch);
guard.screen = { x: 22, y: 12, r: 16 };
shoot(check, 22, 12, emit);
assert.equal(check.kills, 0);
assert.equal(guard.hp, guard.max);
for (let i = 0; i < 10; i++) stage(check, 0.1, emit);
shoot(check, 22, 12, emit);
assert(guard.hp < guard.max);
const route = startRun(false, 111);
const places = new Set();
for (let n = 0; n < 35; n++) {
  places.add(route.district);
  if (route.roof) {
    route.pan = 0;
    route.fov = 58;
    for (let j = 0; j < 48; j++) {
      stage(route, 0.1, emit);
      frameTargets(route, 390, 844);
      let sniper = route.enemies.find((e) => e.roof);
      if (sniper && !sniper.hidden)
        assert(Math.min(sniper.du, 1 - sniper.du) * 390 > sniper.radius + 14);
    }
    route.life = 8;
  }
  next(route);
}
assert.equal(places.size, 5);
console.log("Cover and terrain passed");
const amb = startRun(false, 44);
for (const [wave, id] of [
  [2, "tree"],
  [3, "window"],
  [4, "bridge"],
  [6, "wreck"],
]) {
  while (amb.wave < wave) next(amb);
  assert.equal(amb.encounter, id);
  amb.pan = 0;
  stage(amb, 0.1, emit);
  const shooter = amb.enemies[0];
  shooter.screen = { x: 80, y: 80, r: 22 };
  assert(shooter.hidden);
  shoot(amb, 80, 80, emit);
  assert.equal(shooter.hp, shooter.max);
  for (let t = 0; t < 12; t++) stage(amb, 0.1, emit);
  assert(!shooter.hidden);
  if (id === "bridge" || id === "wreck") {
    const before = amb.score;
    shooter.screen.weak = { x: 240, y: 66, r: 14 };
    shoot(amb, 240, 66, emit);
    assert(!amb.enemies.includes(shooter));
    assert(amb.score >= before + 250);
    assert(events.includes(id === "bridge" ? "sever" : "detonate"));
  }
}
console.log("Window, bridge, wreck and tree encounters passed");
