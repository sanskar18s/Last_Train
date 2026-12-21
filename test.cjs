const fs = require("fs"),
  vm = require("vm"),
  assert = require("node:assert/strict");
const state = {},
  stub = { classList: { toggle() { } } };
let ctx = {
  console,
  assert,
  window: {},
  location: { protocol: "file:" },
  requestAnimationFrame() { },
  performance,
  document: {
    getElementById: () => stub,
    querySelector: () => stub,
    querySelectorAll: () => [],
  },
  shot() { },
  localStorage: { getItem: (k) => state[k], setItem: (k, v) => (state[k] = v) },
};
vm.runInNewContext(
  fs.readFileSync("data.js", "utf8").replaceAll("export ", "") +
  fs.readFileSync("game.js", "utf8").replace(/^import [^;]+;/gm, "") +
  `
start();g.seed=199
assert.equal(g.round,1);assert.equal(g.enemies.length,3)
quick();held=true;fire(.02);assert(g.hero.hit>0)
held=false;let yaw=g.hero.yaw;look(38,0);assert(g.hero.yaw>yaw)
ads=true;fire(.1);assert(g.hero.zoom>.6);ads=false
keys.w=true;let x=g.hero.x;fire(.1);assert(g.hero.x>x);keys={}
for(let i=0;i<8;i++){
 if(i)launch()
 now+=2
 fire(.1);assert(Number.isFinite(g.hero.yaw))
 quick();let a=g.hero.yaw;held=true;fire(.1);assert.equal(g.hero.yaw,a)
 held=false;g.pending=[];g.enemies=[];waves(.02)
}
assert.equal(g.hero.missions,8)
g.hero.charge=10;surge();assert.equal(g.hero.boost,6)
rebuild();assert.equal(screen,'build');play()
save();assert.equal(read('save').round,8)
for(let i=0;i<26;i++){g.cars.push(car(i));systems(.02);defend(.02);g.cars.pop()}
for(let i=0;i<10;i++){g.region=i;checkpoint();strike(g.enemies.find(e=>e.boss),1e6,0,0);tick(.02);if(screen==='capture')actions[1]();if(screen==='level')actions[0]()}
assert.equal(screen,'end');assert.equal(meta.best,1000)
start();g.seed=873
for(let i=0;i<7000&&g.region===0;i++){
 assert.equal(screen,'play')
 if(g.enemies.length)quick()
 held=true;tick(.032)
}
console.log('First region',g.km,'km',g.kills,'kills',g.hero.missions,'waves',screen)
assert.equal(g.region,1)
`, ctx)
