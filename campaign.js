import { startRun } from "./director.js";
export const chapters = [
  [
    "Copper Pass",
    "The last turbine",
    "Mara • Engineer",
    "At 03:12, the Citadel pumps stopped. Sixty thousand people are climbing to higher floors. We have the only turbine that fits.",
    "The old defence network flags our cargo as stolen. Keep the train moving through Copper Pass.",
  ],
  [
    "Blackwater",
    "A voice on channel nine",
    "Ira • Dispatcher",
    "My name is Ira. I’m eleven. My dad went downstairs to move the patients and he left me the radio. I can see your lights across the water.",
    "The highway patrol has joined the drones. Follow the rails past the flooded district.",
  ],
  [
    "Cinder Flats",
    "The broken switch",
    "Mara • Engineer",
    "Ira just read me the track diagram. The main line ends at a washed-out bridge. She’s holding the freight switch open from the tower.",
    "Protect the cab until the last carriage clears the switch.",
  ],
  [
    "Frostline",
    "Six minutes of power",
    "Ira • Dispatcher",
    "Dad’s back. We’ve moved everybody up. The backup battery has six minutes left, so I’m turning off the lights to keep the gate alive.",
    "Follow the emergency beacons. The Dreadnought is between us and the gate.",
  ],
  [
    "The Citadel",
    "Track seven",
    "Mara • Engineer",
    "The gate is open. The crane is waiting on track seven. I need both hands on the brakes now. The roof is yours.",
    "Destroy the final Dreadnought before it reaches the cargo.",
  ],
  [
    "The Citadel",
    "The water falls",
    "Ira • Dispatcher",
    "The pumps are turning. I put a chalk mark on the wall and the water is below it now. Can you hear everyone? They’re cheering for you.",
    "Delivery confirmed • 60,000 residents safe",
  ],
];
export const lessons = [
  [
    "First shot",
    "Move the sight and fire at the green ring.",
    "Tap the target or drag the sight over it.",
  ],
  [
    "Reload",
    "Press R to refill your magazine.",
    "Tap Reload to refill your magazine.",
  ],
  [
    "Change weapon",
    "Press F to equip the scattergun.",
    "Tap Switch to equip the scattergun.",
  ],
  [
    "Priority fire",
    "Shoot the red target first, then the green one.",
    "Shoot the red target first, then the green one.",
  ],
  [
    "Fury",
    "Press Q for six seconds of unlimited ammo.",
    "Tap Fury for six seconds of unlimited ammo.",
  ],
  [
    "Road test",
    "Clear both cars on the service road.",
    "Drag to aim and clear both cars.",
  ],
];
export function training() {
  let g = startRun(false, 42);
  g.training = true;
  g.lesson = 0;
  g.ammo = 12;
  g.enemies = g.enemies.slice(0, 1);
  Object.assign(g.enemies[0], { u: 0.5, v: 0.43, age: 1, hp: 1, max: 1 });
  return g;
}
export function drill(g, index) {
  g.lesson = index;
  g.cool = 0;
  g.enemies = [];
  const target = (kind, u, id) => ({
    id,
    kind,
    u,
    v: 0.43,
    age: 0.9,
    hp: 1,
    max: 1,
    seed: id,
    blink: 0,
    fireIn: 0,
    fired: 0,
    duration: 3.2,
  });
  if (index === 3)
    g.enemies = [
      { ...target("drone", 0.28, 33), fireIn: 0.7 },
      { ...target("wing", 0.72, 34), fireIn: 3.1 },
    ];
  if (index === 4) g.hero.charge = 10;
  if (index === 5) {
    g.view = { from: 0, turn: Math.PI / 2, fromPitch: 0, pitch: -0.347 };
    g.pan = 0.83;
    g.sectorTime = 0;
    g.enemies = [
      { ...target("bike", 0.24, 35), lane: -1, hp: 3, max: 3 },
      { ...target("bike", 0.76, 36), lane: 1, hp: 3, max: 3 },
    ];
  }
}
