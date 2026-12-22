// Shared local track frame. Zero slope under the player, with the lead car
// and the tail following different tangents as the train enters a turn.
export function offset(x, k) {
  return (k * x * x) / (1 + 0.022 * Math.abs(x));
}
export function bearing(x, k) {
  return -Math.atan((offset(x + 0.05, k) - offset(x - 0.05, k)) * 10);
}
export const districts = [
  ["pines", "pines", "city", "bridge", "bridge", "rock", "rock"],
  ["city", "city", "bridge", "bridge", "city", "city", "bridge"],
  ["rock", "rock", "city", "rock", "bridge", "bridge", "rock"],
  ["ice", "ice", "bridge", "ice", "city", "ice", "ice"],
  ["bridge", "bridge", "city", "city", "bridge", "city", "city"],
];
export function landscape(
  { box, pine, rand, metal, cream, rust, black },
  kind,
  i,
) {
  for (const side of [-1, 1]) {
    const z = side * 16;
    if (kind === "pines" || kind === "ice") {
      for (let j = 0; j < 9; j++) {
        const x = rand() * 16 - 8,
          y = side * (17 + rand() * 17),
          height = 5 + rand() * 11;
        pine(x, y, height);
        if (kind === "ice")
          box(x, 0.6, y, 3.4, 1.45, 3.7, 0xe1eff4, 0.14, rand(), 0.18);
      }
      if (kind === "pines") continue;
    }
    if (kind === "rock" || kind === "ice") {
      const ice = kind === "ice";
      for (let j = 0; j < 4; j++) {
        const h = 6 + rand() * 19,
          x = j * 4 - 6,
          d = side * (ice ? 31 : 22 + rand() * 4);
        for (let l = 0; l < 4; l++)
          box(
            x,
            h * (l + 0.5) * 0.25,
            d,
            7 - l * 0.85,
            h * 0.26,
            9 - l,
            ice
              ? l === 3
                ? 0xf0fbfa
                : 0x65829a
              : [0x66372b, 0xad5330, 0xc97746, 0x854739][l],
            0,
            0.13,
            0.046,
          );
      }
    }
    if (kind === "city") {
      for (let j = 0; j < 2; j++) {
        const x = j * 8 - 4,
          d = side * (20 + rand() * 4),
          h = 7 + Math.floor(rand() * 8) * 3;
        box(
          x,
          h / 2,
          d,
          7.75,
          h,
          7,
          [0x534d4b, 0x524439, 0x415261, 0x34404b][(i + j) % 4],
        );
        box(x, h, d, 8, 0.48, 7.4, metal);
        box(x - 1, h + 1, d, 3, 2, 3, black);
        for (let y = 3; y < h - 1; y += 2.8) {
          box(x, y - 0.74, d - side * 3.55, 7.8, 0.25, 0.34, black);
          for (let b = -2; b <= 2; b += 2)
            box(
              x + b,
              y,
              d - side * 3.56,
              1.42,
              1.16,
              0.12,
              rand() < 0.34 ? 0xffbd65 : 0x162534,
            );
        }
        box(x, 1.24, d - side * 3.54, 4.4, 2.48, 0.18, black);
        box(x, 2.56, d - side * 3.82, 5, 0.34, 0.64, j ? rust : 0x2f9997);
      }
      box(0, 0, z, 16, 0.25, 3.4, 0x64615c);
    }
    if (kind === "bridge") {
      for (let j of [3.5, 14.55]) {
        const d = j * side;
        box(0, -0.64, d, 16.1, 1, 0.45, 0x552a23);
        box(0, 1, d, 16.02, 0.13, 0.16, rust);
        for (let x = -8; x < 8; x += 2) box(x, 0.48, d, 0.1, 1.15, 0.14, metal);
      }
      const d = side * 14.75;
      box(-7, 4, d, 0.59, 11, 0.65, rust);
      box(0, 9, d, 16.04, 0.53, 0.62, rust);
      for (let j of [-1, 1])
        box(j * 4, 4.55, d, 12, 0.39, 0.45, 0xab4329, j * 0.834);
      box(-7, 9.7, d, 0.28, 0.74, 0.31, 0xffad43);
      for (let x = -7; x < 8; x += 4)
        box(x, -0.32, side * 3.45, 4.05, 0.55, 7, 0x4e5053);
      box(0, -0.55, side * 10.6, 16.05, 1, 7.22, metal);
      box(-7, -3, side * 11, 2, 6, 4, black);
      for (let j = 0; j < 12; j++)
        box(
          rand() * 16 - 8,
          -3.44,
          side * (16 + rand() * 22),
          0.6 + rand() * 4,
          0.02,
          0.22,
          0x77baca,
        );
    }
  }
  if (kind === "bridge") {
    box(-7, 9, 0, 0.58, 0.66, 30, rust);
    box(-7, 8.6, 0, 0.65, 0.12, 4, cream);
  }
}
