// Set pieces are tied to track positions so even fast players see each type.
const beats = [
  [null, "tree", "window", "bridge", null, "wreck", null],
  ["roof", "window", null, "bridge", null, "window", null],
  [null, "wreck", "window", null, "bridge", null, null],
  ["tree", null, "bridge", "tree", "roof", null, null],
  ["bridge", null, "window", "roof", null, "window", null],
];
export const scenes = {
  tree: ["Timber line", "Watch both sides of the trunk", -0.33, 15.55],
  window: ["Glasshouse", "Watch the opening shutters", -0.08, 15.92],
  bridge: [
    "Cable raid",
    "Shoot the gold diamond to cut the cable",
    0.005,
    12.65,
  ],
  wreck: [
    "Burning roadblock",
    "Shoot the gold diamond to ignite the tank",
    -0.34,
    12.85,
  ],
  roof: [
    "Rooftop ambush",
    "Rooftop sniper • shoot before he passes",
    -0.07,
    16.15,
  ],
};
export function eventAt(region, slot) {
  return beats[region][slot];
}
const sat = (t) => Math.max(0, Math.min(1, t));
export function motion(kind, t) {
  let lift = sat((t - 0.47) * 3.3),
    lean = 0;
  if (kind === "tree") {
    const cross = sat((t - 1.64) * 1.65);
    lean = lift * (2 * cross - 1);
    lift = Math.abs(lean);
  } else if (kind === "bridge") lift = sat((t - 0.32) * 1.22);
  else if (kind === "wreck")
    lift = Math.min(lift, Math.max(sat((1.83 - t) * 4), sat((t - 1.98) * 4)));
  return { lift, lean, hidden: lift < (kind === "tree" ? 0.76 : 0.66) };
}
// Local origin lies behind the cover. Negative Z faces the player.
export function cover(kind, { box, cyl, metal, rust, black, cream }) {
  const yellow = 0xf5ac35;
  if (kind === "window") {
    box(0, 4.5, 1.15, 10, 9, 1.4, 0x333333);
    box(0, 1.88, 0, 10, 3.76, 0.85, 0x814938);
    box(0, 7.88, 0, 10, 2.35, 0.85, 0x814938);
    box(0, 5.2, 0.32, 3.6, 3, 0.12, 0x101619);
    for (let d of [-1, 1]) {
      box(3.28 * d, 5.22, 0, 3.44, 3, 0.82, 0x733a30);
      for (let y of [1.9, 5.12, 7.9]) {
        box(3.24 * d, y, -0.46, 1.86, 1.65, 0.19, black);
        box(3.24 * d, y, -0.58, 1.59, 1.36, 0.1, 0xdf9c43);
        box(3.24 * d, y, -0.66, 0.12, 1.53, 0.15, metal);
      }
    }
    for (let y of [3.72, 6.7, 9]) box(0, y, -0.45, 10.2, 0.19, 0.54, cream);
    box(0, 3.93, -0.72, 3.28, 0.32, 0.26, metal);
    box(0, 6.49, -0.65, 1.4, 0.105, 0.18, yellow);
  } else if (kind === "tree") {
    cyl(0, 3.65, -0.72, 0.43, 0.81, 7.4, 0x462e22, 0, 9);
    for (let j = 0; j < 4; j++)
      cyl(
        0,
        6.5 + j * 1.7,
        -0.7,
        0.12,
        3.5 - j * 0.6,
        4.8,
        [0x14382d, 0x285343, 0x305640, 0x527053][j],
        0,
        9,
      );
    for (let d of [-1, 1]) {
      box(d * 1.04, 3.94, -0.64, 2.45, 0.28, 0.37, 0x543927, d * 0.46);
      box(d * 2.6, 0.36, -0.5, 1.5, 0.72, 1.3, 0x65635a, d * 0.13);
      for (let j = 0; j < 6; j++)
        box(
          d * (1.6 + j * 0.38),
          0.38,
          -1,
          0.28,
          0.75 + (j % 3) * 0.33,
          0.24,
          0x556333,
          d * 0.25,
        );
    }
  } else if (kind === "bridge") {
    for (let d of [-1, 1]) {
      box(d * 3.36, 4.84, 0.28, 0.38, 9.64, 0.46, rust);
      box(d * 2.38, 8.52, 0.25, 3, 0.28, 0.31, metal, -d * 0.78);
      box(d * 3.36, 9.98, 0, 0.25, 0.48, 0.25, yellow);
    }
    box(0, 9.48, 0.25, 7.38, 0.62, 0.7, rust);
    box(0, 9.22, 0, 2.27, 0.44, 0.67, black);
    for (let j = -2; j <= 2; j++)
      box(j * 0.43, 9.22, -0.35, 0.2, 0.43, 0.04, yellow, 0.36);
    box(0, 9, -0.1, 0.17, 1.1, 0.19, metal);
  } else if (kind === "wreck") {
    box(0, 0.78, -1.16, 4.88, 0.84, 1.74, 0x81341e, -0.065);
    box(0.64, 1.42, -1.13, 2.31, 0.63, 1.56, 0x212728, -0.17);
    box(0.65, 1.78, -1.13, 2.48, 0.12, 1.67, 0x52463e, -0.17);
    box(-1.89, 1.44, -1.27, 1.48, 0.12, 1.64, 0x973b24, -0.58);
    for (let d of [-1, 1]) {
      cyl(d * 1.58, 0.6, -2, 0.54, 0.54, 0.44, black, Math.PI / 2);
      cyl(d * 1.58, 0.6, -2.24, 0.29, 0.29, 0.05, metal, Math.PI / 2);
      box(d * 2.3, 0.97, -2.03, 0.21, 0.17, 0.09, yellow);
    }
    for (let j = 0; j < 8; j++)
      box(
        2.7 * Math.sin(j),
        0.22,
        -2.8 + 0.41 * Math.cos(j),
        0.43,
        0.16,
        0.3,
        metal,
        j * 0.06,
        j,
      );
  }
}
