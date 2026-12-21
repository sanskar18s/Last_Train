import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const canvas = document.querySelector("#world"),
  r = new T.WebGLRenderer({ canvas, antialias: true }),
  s = new T.Scene(),
  cam = new T.PerspectiveCamera(41, 1, 0.1, 450),
  V = T.Vector3,
  C = T.Color;
function resize() {
  r.setPixelRatio(Math.min(1.4, devicePixelRatio, 1450 / innerWidth));
  r.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
onresize = resize;
resize();
let rng = 805;
const rand = () => (rng = Math.imul(rng, 16807) >>> 0) / 4294967296;
function texture(size, glow = false) {
  const a = document.createElement("canvas");
  a.width = a.height = size;
  let g = a.getContext("2d");
  if (glow) {
    let h = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    h.addColorStop(0, "#fff");
    h.addColorStop(0.18, "#ffffff99");
    h.addColorStop(1, "#ffffff00");
    g.fillStyle = h;
    g.fillRect(0, 0, 128, 128);
  } else {
    let pixels = g.createImageData(size, size);
    for (let i = 0; i < pixels.data.length; i += 4) {
      let v = rand() * 255;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
      pixels.data[i + 3] = 255;
    }
    g.putImageData(pixels, 0, 0);
    document.querySelector("#dust").style.backgroundImage =
      "url(" + a.toDataURL() + ")";
  }
  return new T.CanvasTexture(a);
}
texture(180);
const soft = texture(128, true);
const sky = new T.Mesh(
  new T.SphereGeometry(340, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: {
      top: { value: new C(0x587480) },
      bottom: { value: new C(0xffce92) },
      sun: { value: 1 },
    },
    vertexShader:
      "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 dir;uniform vec3 top,bottom;uniform float sun;
void main(){vec3 d=normalize(dir);float f=distance(d,normalize(vec3(-.24,.17,-1.)));vec3 col=mix(bottom,top,smoothstep(.0,.48,d.y));col+=vec3(1.,.55,.21)*sun*(.33*exp(-5.*f)+2.*(1.-smoothstep(.056,.059,f)));gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`,
  }),
);
s.add(sky);
s.fog = new T.FogExp2(0xfbd19f, 0.021);
const hemi = new T.HemisphereLight(0xfff6e5, 0x9ba3ad, 1.65),
  sun = new T.DirectionalLight(0xffda9c, 2.35);
sun.position.set(5, 10, -6);
s.add(hemi, sun);
const material = new T.MeshLambertMaterial({
  vertexColors: true,
  flatShading: true,
});
material.onBeforeCompile = (p) => {
  p.vertexShader =
    "varying vec3 localP;\n" +
    p.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n localP=position;",
    );
  p.fragmentShader =
    "varying vec3 localP;\n" +
    p.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
vec3 k=floor(localP*34.);
float dirt=fract(sin(dot(k,vec3(17.13,22.31,44.56)))*434.33);
diffuseColor.rgb*=.78+.31*dirt;
`,
    );
};
let shapes = [],
  flatPos = [],
  flatNormals = [],
  flatUV = [],
  flatColors = [];
const black = 0x22292b,
  metal = 0x475256,
  rust = 0x9f4326,
  cream = 0xf3cd89;
function part(geo, x, y, z, c, rx = 0, ry = 0, rz = 0) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.rotateX(rx);
  geo.rotateY(ry);
  geo.rotateZ(rz);
  geo.translate(x, y, z);
  let cols = [],
    color = new C(c);
  for (let i = 0; i < geo.attributes.position.count; i += 3) {
    let shade = 0.955 + rand() * 0.07;
    for (let j = 0; j < 3; j++)
      cols.push(color.r * shade, color.g * shade, color.b * shade);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  shapes.push(geo);
}
const unitBox = new T.BoxGeometry().toNonIndexed().attributes;
const tempColor = new C();
function box(x, y, z, w, h, d, c, rz = 0, ry = 0, rx = 0) {
  let cos = Math.cos,
    sin = Math.sin,
    az = cos(rz),
    bz = sin(rz),
    ay = cos(ry),
    by = sin(ry),
    ax = cos(rx),
    bx = sin(rx),
    col = tempColor.set(c);
  for (let i = 0; i < 36; i++) {
    let a = unitBox.position,
      b = unitBox.normal,
      u = a.getX(i) * w,
      v = a.getY(i) * h,
      l = a.getZ(i) * d;
    let Y = ax * v - bx * l,
      Z = bx * v + ax * l,
      X = ay * u + by * Z;
    flatPos.push(x + az * X - bz * Y, y + bz * X + az * Y, z + ay * Z - by * u);
    u = b.getX(i);
    v = b.getY(i);
    l = b.getZ(i);
    Y = ax * v - bx * l;
    Z = bx * v + ax * l;
    X = ay * u + by * Z;
    flatNormals.push(az * X - bz * Y, bz * X + az * Y, ay * Z - by * u);
    flatColors.push(col.r, col.g, col.b);
    flatUV.push(0, 0);
  }
}
function cyl(x, y, z, a, b, h, c, rx = 0, n = 12) {
  part(new T.CylinderGeometry(a, b, h, n), x, y, z, c, rx);
}
function bake() {
  if (flatPos.length) {
    let geo = new T.BufferGeometry();
    for (let [key, data, n] of [
      ["position", flatPos, 3],
      ["normal", flatNormals, 3],
      ["color", flatColors, 3],
      ["uv", flatUV, 2],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(data, n));
    shapes.push(geo);
    flatPos = [];
    flatNormals = [];
    flatColors = [];
    flatUV = [];
  }
  let m = new T.Mesh(mergeGeometries(shapes), material);
  shapes = [];
  return m;
}
function put(o, x, y, z, parent = s) {
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
function sprite(x, y, z, color, size, parent, alpha = 1, add = true) {
  let o = new T.Sprite(
    new T.SpriteMaterial({
      map: soft,
      color,
      transparent: true,
      depthWrite: false,
      opacity: alpha,
      blending: add ? T.AdditiveBlending : T.NormalBlending,
    }),
  );
  o.scale.setScalar(size);
  return put(o, x, y, z, parent);
}
function label(txt, x, y, z, w, h, parent, color = "#ffda94") {
  let a = document.createElement("canvas");
  a.width = 512;
  a.height = 128;
  let g = a.getContext("2d");
  g.font = "bold 98px monospace";
  g.fillStyle = color;
  g.textAlign = "center";
  g.fillText(txt, 256, 99, 508);
  let m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(a),
      transparent: true,
      depthWrite: false,
    }),
  );
  return put(m, x, y, z, parent);
}
const cache = new Map();
function coach(t, paint = rust) {
  const key = t + ":" + paint;
  if (cache.has(key)) return cache.get(key).clone();
  let loco = t === -1,
    base = loco ? paint : [0x485856, 0x79654e, 0x874d34, 0x536969][(t + 1) % 4];
  box(0, 0.78, 0, 6.4, 0.42, 2.38, black);
  box(0, 1.03, 0, 6, 0.16, 2.47, metal);
  for (let side of [-1, 1]) {
    for (let j of [-2.3, -1.35, 1.35, 2.3]) {
      cyl(j, 0.51, side * 0.86, 0.46, 0.46, 0.3, black, Math.PI / 2);
      cyl(j, 0.51, side * 1.03, 0.29, 0.29, 0.07, metal, Math.PI / 2);
      cyl(j, 0.51, side * 1.08, 0.14, 0.14, 0.1, black, Math.PI / 2);
    }
    for (let x of [-1.83, 1.83])
      box(x, 0.55, side * 1.14, 1.8, 0.15, 0.1, 0x615446);
    box(0, 1.13, side * 1.23, 5.96, 0.09, 0.07, cream);
    for (let x = -2.8; x < 3; x += 0.35)
      box(x, 0.82, side * 1.2, 0.055, 0.055, 0.04, metal);
  }
  if (loco) {
    box(-0.82, 2.12, 0, 4.25, 2, 2.23, base);
    box(-1.25, 3.12, 0, 3.45, 0.3, 2.04, metal);
    box(1.33, 2.35, 0, 2.14, 2.46, 2.32, base);
    box(1.33, 3.62, 0, 2.42, 0.16, 2.58, black);
    box(1.33, 3.73, 0, 2.25, 0.09, 2.47, metal);
    box(2.62, 1.84, 0, 0.8, 1.44, 2.27, base);
    box(2.84, 0.78, 0, 0.21, 1.02, 2.68, metal, -0.32);
    for (let i = -4; i <= 4; i++)
      box(
        3.026,
        0.8,
        i * 0.28,
        0.045,
        0.85,
        0.145,
        i % 2 ? black : cream,
        -0.32,
      );
    for (let d of [-1, 1]) {
      let z = d * 1.18;
      box(2.413, 2.99, d * 0.545, 0.06, 0.74, 0.94, 0x182b31);
      box(2.45, 3.16, d * 0.545, 0.025, 0.09, 0.87, 0x739294);
      box(1.34, 3, z, 1.74, 0.82, 0.055, black);
      for (let i of [1, 1.81]) {
        box(i, 3, z * 1.03, 0.68, 0.64, 0.04, 0x739094);
        box(i, 2.93, z * 1.04, 0.68, 0.49, 0.04, 0x192e34);
      }
      box(0, 1.67, z, 5.96, 0.23, 0.05, cream);
      box(0, 1.39, z, 5.96, 0.065, 0.06, cream);
      for (let i = 0; i < 12; i++)
        box(-2.65 + 0.133 * i, 2.45, z, 0.084, 0.86, 0.09, black);
      for (let i = 0; i < 4; i++)
        box(-2.9 + i * 0.97, 2.12, z, 0.06, 1.92, 0.1, metal);
      for (let i = 0; i < 6; i++)
        box(0.34, 1.11 + i * 0.32, d * 1.32, 0.54, 0.045, 0.05, metal);
      for (let i of [0.08, 0.6]) box(i, 1.93, d * 1.33, 0.04, 1.8, 0.05, black);
      box(3.04, 2.19, d * 0.84, 0.12, 0.32, 0.4, cream);
      for (let i = 0; i < 6; i++)
        box(3.04, 1.36 + i * 0.15, 0, 0.06, 0.09, 1.06, black);
      for (let i = -2.9; i < -0.1; i += 0.7)
        box(i, 1.59, d * 1.32, 0.04, 0.93, 0.04, black);
      box(-1.5, 2.04, d * 1.32, 2.85, 0.05, 0.05, metal);
    }
    for (let x of [-2.15, -1.36]) {
      cyl(x, 3.48, 0, 0.27, 0.24, 0.56, black);
      cyl(x, 3.76, 0, 0.33, 0.31, 0.1, metal);
    }
    for (let j = 0; j < 7; j++)
      box(-0.9 + j * 0.16, 3.33, 0, 0.08, 0.09, 1.65, black);
    box(2.46, 3.59, 0, 0.19, 0.29, 0.72, cream);
    box(1.2, 4.28, -0.88, 0.04, 1.24, 0.04, black);
  } else {
    let roof = t >= 0 && t < 8 ? 1.73 : 2.76;
    box(0, (roof + 1.1) / 2, 0, 5.85, roof - 1.1, 2.22, base);
    box(0, roof, 0, 5.94, 0.18, 2.36, metal);
    for (let d of [-1, 1]) {
      for (let i = -2.8; i <= 2.81; i += 0.7)
        box(i, (roof + 1.1) / 2, d * 1.14, 0.072, roof - 1.1, 0.09, black);
      if (roof > 2)
        for (let i = -2.45; i < 2.8; i += 0.7)
          box(i, 2.14, d * 1.14, 0.49, 0.54, 0.05, t < 0 ? black : cream);
      box(0, 1.42, d * 1.19, 5.85, 0.12, 0.05, t === 14 ? 0xf2e9d5 : cream);
    }
    for (let i = -2.8; i < 3; i += 0.7)
      box(i, roof + 0.11, 0, 0.07, 0.09, 2.29, black);
    if (t === 17 || t === 19 || t === 18) {
      for (let x of [-2, 2]) cyl(x, 3.28, 0, 0.22, 0.22, 0.84, black);
    }
    if (t === 20 || t === 25) {
      for (let x of [-2, 2]) cyl(x, 3.37, 0, 0.46, 0.46, 1.08, 0x78ad9a);
    }
    if (t === 10 || t === 11 || t === 8) {
      for (let x of [-2, 2]) box(x, 3.22, 0, 0.8, 0.77, 1.63, rust);
    }
    if (t === 7 || t === 21 || t === 23 || t === 4) {
      cyl(0, roof + 0.6, 0, 0.54, 0.67, 1, metal);
      cyl(0, roof + 1.2, 0, 1, 0.19, 0.55, 0x89c6c4);
    } else if ([9, 13, 24].includes(t)) {
      for (let i of [-1.6, 0, 1.6]) {
        cyl(i, 3.43, 0, 0.68, 0.68, 1.26, cream);
        cyl(i, 3.5, 0, 0.7, 0.7, 0.3, rust);
      }
    } else if (t === 12 || t === 15) {
      for (let i = -2; i <= 2; i++)
        box(
          i,
          3.07,
          0,
          0.92,
          0.1,
          2,
          t === 15 ? 0x79945d : 0x294969,
          0,
          0,
          0.22,
        );
    } else if (t >= 8) {
      box(0, 3.13, 0, 2, 0.5, 1.38, base);
      for (let i = -0.8; i < 1; i += 0.18)
        box(i, 3.41, 0, 0.09, 0.05, 1.1, black);
    }
  }
  // A narrow steel catwalk keeps the gunner above the equipment.
  if (!loco) {
    for (let side of [-1, 1]) {
      box(0, 3.94, side * 0.64, 6.38, 0.09, 0.12, metal);
      for (let i of [-2.48, 2.48])
        box(i, 3.08, side * 0.64, 0.077, 1.75, 0.077, black);
    }
    for (let x = -3.06; x < 3.2; x += 0.29)
      box(x, 3.99, 0, 0.145, 0.065, 1.31, 0x62655c);
  }
  let m = bake();
  if (loco) {
    label("NR 07", 1.46, 2.17, 1.22, 1.48, 0.44, m);
    for (let d of [-1, 1]) sprite(3.2, 2.2, d * 0.84, 0xffad45, 1.9, m);
    sprite(2.66, 3.64, 0, 0xffbb65, 2.9, m);
    sprite(1.2, 4.9, -0.88, 0xff3800, 0.6, m);
  } else if (t >= 0 && t !== 14) {
    label(
      [
        "MG",
        "HE",
        "FIRE",
        "RKT",
        "ARC",
        "SR",
        "UAV",
        "Aegis",
        "TOOLS",
        "OIL",
        "REC",
        "AMMO",
        "SUN",
        "GEN",
        "MED",
        "FARM",
        "H2O",
        "HAB",
        "FOOD",
        "REST",
        "LAB",
        "SCAN",
        "MAG",
        "DRN",
        "ATOM",
        "X",
      ][t],
      0,
      1.41,
      1.24,
      1.21,
      0.37,
      m,
      "#fff3d1",
    );
  }
  if (t === 14) {
    label("+", 0, 2.19, 1.25, 1.5, 1.3, m, "#ff5630");
  }
  if (t < 7 && t !== -1 && t !== 4) {
    cyl(0, 0.16, 0, 0.72, 0.85, 0.32, black);
    box(0, 0.52, 0, 1.12, 0.57, 1.16, metal);
    for (let d of [-1, 1]) {
      box(0, 0.62, d * 0.56, 1.27, 0.54, 0.22, rust);
      box(1.03, 0.57, d * 0.29, t === 5 ? 3.1 : 2, 0.18, 0.17, black);
    }
    let gun = put(bake(), 0, t === -2 ? 2.95 : 1.84, 0, m);
    gun.name = "gun";
  }
  cache.set(key, m);
  return m.clone();
}
function pine(x, z, h) {
  box(x, h * 0.32, z, 0.17, h * 0.65, 0.17, 0x433e34);
  for (let i = 0; i < 3; i++)
    cyl(
      x,
      h * (0.43 + i * 0.198),
      z,
      0,
      h * (0.24 - i * 0.044),
      h * 0.54,
      [0x263938, 0x334842, 0x415748][i],
      0,
      7,
    );
}
function tower(x, z) {
  for (let d of [-1, 1])
    for (let a of [-1, 1])
      box(x + d * 1.4, 3.5, z + a * 1.4, 0.23, 7, 0.23, metal);
  for (let d of [-1, 1])
    for (let a of [-1, 1])
      box(x, 3.6, z + a * 1.4, 0.14, 7.24, 0.14, black, d * 0.4);
  box(x, 7, z, 4, 0.3, 4, black);
  cyl(x, 8.7, z, 2, 2, 3.2, rust);
  cyl(x, 10.7, z, 0, 2.3, 1, metal);
  for (let i of [7.4, 9.8]) cyl(x, i, z, 2.05, 2.05, 0.12, black);
}
function ruin(x, z, h) {
  box(x, h / 2, z, 5, h, 4, 0x655c51);
  for (let i = 1; i < h; i += 2.4)
    for (let j = -1.8; j < 2; j += 1.2)
      box(x + j, i, z + 2, 0.75, 1.12, 0.08, black);
  for (let j = -2; j < 3; j++) box(x + j, h, z, 0.11, rand() * 3, 0.11, black);
}
for (let i = 0; i < 38; i++) {
  let x = rand() * 175 - 95;
  part(
    new T.ConeGeometry(11 + rand() * 18, 14 + rand() * 41, 6),
    x,
    0,
    -48 - rand() * 32,
    0x4b525c,
    0,
    rand(),
    rand() * 0.6 - 0.3,
  );
}
let hills = put(bake(), 0, 0, 0);
let blocks = [];
for (let i = 0; i < 8; i++) {
  for (let j = -8; j < 8; j += 0.65) {
    box(j, 0.025, 0, 0.28, 0.15, 2.75, 0x51433b);
  }
  for (let d of [-1, 1]) {
    box(0, 0.13, d * 0.84, 16.02, 0.16, 0.12, 0x848588);
    box(0, -0.12, d * 1.4, 16, 0.2, 1, 0x514d42);
  }
  box(0, -0.09, 0, 16, 0.17, 3.1, 0x59564d);
  for (let j = 0; j < 98; j++) {
    let z = (rand() - 0.5) * 30,
      x = rand() * 16 - 8,
      h = rand() * 0.24;
    if (Math.abs(z) > 1.45)
      box(
        x,
        0.02,
        z,
        h * 1.85,
        h,
        h * 1.4,
        [0x484943, 0x776d5c, 0xafa088][j % 3],
        0,
        rand() * 3,
      );
    if (Math.abs(z) > 2.5 && j % 2)
      for (let a of [-1, 1])
        box(
          x + a * 0.085,
          h,
          z,
          0.065,
          h * 3,
          0.08,
          j % 3 ? 0xb59156 : 0x726645,
          a * 0.39,
        );
  }
  for (let j = 0; j < 7; j++)
    pine(rand() * 16 - 8, -14 - rand() * 21, 4 + rand() * 12);
  if (i % 2 === 0) tower(-4, -22);
  else ruin(0, -20, 6 + rand() * 9);
  if (i % 3 === 0) pine(4, -8, 7);
  box(-6, 3.7, -5.4, 0.19, 7.4, 0.19, 0x45362e);
  for (let j of [5.9, 6.9]) box(-6, j, -5.4, 0.14, 0.15, 2.8, black);
  for (let a of [-1, 1])
    for (let j = 0; j < 4; j++)
      box(
        -4 + 4 * j,
        6.2 + 0.18 * (j - 1.5) ** 2,
        -5.4 + a,
        4.04,
        0.037,
        0.037,
        black,
        (j - 1.5) * 0.09,
      );
  for (let j = 0; j < 5; j++)
    pine(rand() * 16 - 8, 16 + rand() * 15, 4 + rand() * 8);
  if (i % 2) ruin(-5, 24, 7 + rand() * 8);
  else tower(3, 27);
  blocks.push(put(bake(), 0, 0, 0));
}
const ground = put(
  new T.Mesh(
    new T.PlaneGeometry(440, 400),
    new T.MeshLambertMaterial({ color: 0x807553 }),
  ),
  0,
  -0.04,
  0,
);
ground.rotation.x = -Math.PI / 2;
const southern = put(hills.clone(), 0, 0, 0);
southern.rotation.y = Math.PI;
for (let j = 0; j < 2; j++) {
  let ridge = put(hills.clone(), 0, 0, 0);
  ridge.rotation.y = ((j ? 1 : -1) * Math.PI) / 2;
  ridge.scale.set(1, 0.52, 1.55);
}
for (let i = -46; i <= 46; i += 10) {
  box(i, 3.2, -7, 0.5, 6.4, 0.5, metal);
  box(i, 5.5, -7, 9, 0.3, 0.3, metal);
  box(i, 4.8, -6.5, 1.65, 0.6, 0.25, cream);
}
box(0, 2, -8, 106, 7, 1, black);
let tunnels = put(bake(), 0, 0, 0);
for (let z of [-9.84, -8.16]) box(0, 0.16, z, 88, 0.18, 0.14, metal);
for (let x = -43; x <= 43; x += 0.77) box(x, 0.04, -9, 0.3, 0.16, 2.68, black);
let rival = put(bake(), 0, 0, 18);
let actors = new Map(),
  models = {},
  frame,
  smoke = [],
  traces = [],
  zoom = 1,
  travel = 0;
function model(id, fn) {
  if (!models[id]) {
    fn();
    models[id] = bake();
  }
  return models[id].clone();
}
function actor(id, type, fn, x, y, z) {
  let m = actors.get(id);
  if (!m || m.key !== type) {
    if (m) s.remove(m);
    m = fn();
    m.key = type;
    actors.set(id, m);
  }
  m.position.set(x, y, z);
  s.add(m);
  m.tick = frame;
  return m;
}
function human(k) {
  let good = k < 0,
    c = good
      ? k === -1
        ? 0xffb32e
        : 0x73abab
      : [
          0x843727, 0x644039, 0x71843d, 0x582c21, 0xe45923, 0x403941, 0x674237,
          0x277677, 0xb98555, 0x493e4e,
        ][k % 10];
  return model("p" + k, () => {
    for (let a of [-1, 1]) {
      box(a * 0.15, 0.27, 0, 0.19, 0.54, 0.23, black, a * 0.13);
      box(0.16, 0.82, a * 0.3, 0.65, 0.18, 0.16, c, good ? 0.15 : -0.29);
    }
    box(0, 0.82, 0, 0.47, 0.67, 0.52, c, good ? 0 : -0.35);
    box(0.15, 1.27, 0, 0.39, 0.41, 0.4, good ? 0xc98956 : 0x988374);
    box(0.33, 1.29, 0, 0.09, 0.1, 0.39, good ? black : 0xff4228);
    if (good) {
      box(0.14, 1.48, 0, 0.46, 0.16, 0.46, black);
      box(0.6, 0.92, 0, 0.88, 0.12, 0.14, black);
      box(-0.29, 0.83, 0, 0.24, 0.51, 0.46, metal);
    } else {
      for (let i = -1; i <= 1; i++)
        cyl(-0.19, 1.22, i * 0.17, 0, 0.13, 0.54, black, 0, 4);
      if (k % 10 === 5)
        for (let d of [-1, 1])
          box(0, 1, d * 0.75, 0.6, 0.11, 1.3, c, 0, 0, d * 0.5);
    }
  });
}
const rings = {};
function ring(col) {
  if (rings[col]) return rings[col].clone();
  let m = new T.Mesh(
    new T.RingGeometry(0.82, 0.92, 36),
    new T.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.88,
      side: T.DoubleSide,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  rings[col] = m;
  return m;
}
const shadeGeo = new T.PlaneGeometry(1, 1),
  shadeMat = new T.MeshBasicMaterial({
    map: soft,
    color: 0x070907,
    transparent: true,
    opacity: 0.99,
    depthWrite: false,
  });
function shade(id, x, z, a, b) {
  let sh = actor(
    "s" + id,
    "shadow",
    () => {
      let q = new T.Mesh(shadeGeo, shadeMat);
      q.rotation.x = -Math.PI / 2;
      return q;
    },
    x - 0.24,
    0.17,
    z + 0.22,
  );
  sh.scale.set(a, b, 1);
}
for (let i = 0; i < 19; i++)
  smoke.push(sprite(0, 0, 0, 0x292d2e, 3, s, 0.5, false));
const weather = new T.BufferGeometry(),
  drops = new Float32Array(900);
for (let i = 0; i < 900; i++) drops[i] = rand() * 60 - 30;
weather.setAttribute("position", new T.BufferAttribute(drops, 3));
let snow = put(
  new T.Points(weather, new T.PointsMaterial({ color: 0xffffff, size: 0.085 })),
  0,
  0,
  0,
);
export function shot(x, z, X, Z, col = 0xffbe49, y = 3.4, Y = 1) {
  let a = new V(x, y, z),
    b = new V(X, Y, Z),
    v = b.clone().sub(a),
    m = new T.Mesh(
      new T.BoxGeometry(0.055, 0.055, v.length()),
      new T.MeshBasicMaterial({ color: col }),
    );
  m.position.lerpVectors(a, b, 0.5);
  m.lookAt(b);
  s.add(m);
  traces.push({ m, flare: sprite(X, Y, Z, col, 1.7, s), life: 0.13 });
}
// First-person view model with its own depth pass.
const arms = new T.Scene(),
  eye = new T.PerspectiveCamera(56, 1, 0.015, 6);
arms.add(new T.HemisphereLight(0xfff1d7, 0x91aac0, 1.7));
const key = new T.DirectionalLight(0xffd79a, 2.4);
key.position.set(-4, 6, 1);
arms.add(key);
function rifle(i) {
  const graphite = 0x24282b,
    steel = 0x50595c,
    accent = [0xb6572b, 0xb99a52, 0x3b949b][i];
  box(0, 0, -0.44, 0.148, 0.157, 0.54, graphite);
  box(0, 0.033, -0.46, 0.158, 0.071, 0.48, steel);
  box(0, 0.08, -0.49, 0.11, 0.026, 0.62, black);
  for (let z = -0.78; z < -0.18; z += 0.031)
    box(0, 0.098, z, 0.105, 0.013, 0.014, metal);
  box(0, -0.11, -0.54, 0.09, 0.18, 0.114, black, 0, 0, -0.24);
  for (let sign of [-1, 1]) {
    box(sign * 0.079, 0.002, -0.4, 0.013, 0.034, 0.29, accent);
    for (let j = 0; j < 4; j++)
      box(
        sign * 0.088,
        0.037,
        -0.43 + j * 0.042,
        0.009,
        0.017,
        0.019,
        graphite,
      );
    box(sign * 0.077, -0.012, -0.7, 0.015, 0.08, 0.24, accent);
  }
  box(0, 0.009, -0.82, 0.14, 0.135, 0.29, black);
  for (let j = 0; j < 8; j++)
    box(0, 0.01, -0.72 - j * 0.031, 0.148, 0.14, 0.015, steel);
  for (let x of i === 1 ? [-0.043, 0.043] : [0]) {
    cyl(
      x,
      0.015,
      -1.04,
      0.032,
      0.032,
      i === 2 ? 0.57 : 0.36,
      metal,
      Math.PI / 2,
    );
    cyl(
      x,
      0.015,
      i === 2 ? -1.32 : -1.21,
      0.047,
      0.047,
      0.12,
      black,
      Math.PI / 2,
    );
  }
  if (i === 2) {
    cyl(0, 0.148, -0.49, 0.087, 0.087, 0.37, black, Math.PI / 2);
    cyl(0, 0.148, -0.3, 0.07, 0.07, 0.012, 0x265767, Math.PI / 2);
  } else {
    for (let d of [-1, 1])
      box(d * 0.063, 0.154, -0.39, 0.017, 0.122, 0.057, graphite);
    box(0, 0.214, -0.39, 0.14, 0.018, 0.057, graphite);
    box(0, 0.115, -0.39, 0.137, 0.035, 0.068, black);
    box(0, 0.119, -0.871, 0.016, 0.054, 0.02, cream);
  }
  box(-0.081, 0.01, -0.485, 0.017, 0.036, 0.09, black);
  box(-0.089, 0.01, -0.488, 0.007, 0.014, 0.057, 0x77d6be);
  // Gloved support hand and folded jacket cuff.
  box(-0.206, -0.215, -0.502, 0.134, 0.14, 0.456, 0x625340, 0, 0.42, -0.43);
  box(-0.145, -0.14, -0.65, 0.153, 0.137, 0.105, graphite, 0, 0.42, -0.43);
  box(-0.085, -0.083, -0.735, 0.146, 0.126, 0.143, 0x383735, 0, 0.15, -0.24);
  for (let j = 0; j < 4; j++)
    box(
      -0.089,
      -0.015,
      -0.69 - j * 0.034,
      0.054,
      0.087,
      0.031,
      0x4e483d,
      -0.16,
    );
  box(0.032, -0.146, -0.288, 0.166, 0.15, 0.16, 0x3c3831);
  let m = bake();
  arms.add(m);
  let flash = sprite(0, 0.02, -1.39, i === 2 ? 0x62faff : 0xff9227, 0.82, m);
  m.userData.flash = flash;
  return m;
}
const weapons = [0, 1, 2].map(rifle);
function renderGun(g, time) {
  const h = g.hero,
    z = h.zoom;
  eye.aspect = cam.aspect;
  eye.updateProjectionMatrix();
  weapons.forEach((m, i) => {
    m.visible = i === h.gun;
    if (!m.visible) return;
    let reload = g.reload
      ? Math.sin(Math.min(1, g.reload / 1.55) * Math.PI)
      : 0;
    m.position.set(
      Math.min(0.248, 0.2 * cam.aspect) * (1 - z) + 0.001 * z,
      -0.252 + (i === 2 ? -0.056 : 0.048) * z - 0.18 * reload + 0.009 * Math.sin(time * 5),
      -0.19 + 0.086 * h.kick - 0.07 * z,
    );
    m.rotation.set(
      0.085 + 0.055 * h.kick * (1 - 0.8 * z) - 0.36 * reload,
      0.17 * (1 - z),
      -0.038 + 0.55 * reload,
    );
    m.userData.flash.visible = h.flash > 0;
  });
  r.autoClear = false;
  r.clearDepth();
  r.render(arms, eye);
  r.autoClear = true;
}
function drone(kind) {
  return model("hunter" + kind, () => {
    let heavy = kind === "heavy";
    box(0, 0, 0, 1.45, 0.63, 1.05, black);
    box(0.1, 0.32, 0, 1.1, 0.18, 0.86, rust);
    box(0.74, 0, 0, 0.11, 0.28, 0.84, 0xc0411e);
    for (let d of [-1, 1]) {
      box(0, 0.06, d * 0.93, 0.59, 0.18, 1.15, metal, 0, 0, d * 0.2);
      cyl(0, 0.14, d * 1.29, 0.53, 0.48, 0.21, black);
      cyl(0, 0.26, d * 1.29, 0.41, 0.41, 0.04, metal);
      box(0.16, -0.31, d * 0.51, 1.45, 0.16, 0.17, heavy ? rust : metal);
      box(-0.49, 0.48, d * 0.39, 0.31, 0.57, 0.09, black, 0.32);
      if (heavy) box(0, -0.65, d * 0.85, 1.38, 0.44, 0.57, rust);
    }
  });
}
function bike() {
  return model("skimmer", () => {
    box(0, -0.38, 0, 3.2, 0.68, 1.33, metal);
    box(0.82, 0.06, 0, 1.39, 0.39, 1.4, rust, -0.24);
    box(-0.44, 0.29, 0, 1.08, 0.76, 0.97, black);
    box(0.12, 0.33, 0, 0.05, 0.38, 0.91, 0xe1a053);
    box(-0.42, 0.72, 0, 1.44, 0.14, 1.33, metal);
    for (let d of [-1, 1])
      for (let x of [-1.06, 1.06]) {
        cyl(x, -0.74, d * 0.76, 0.59, 0.59, 0.31, black, Math.PI / 2);
        cyl(x, -0.74, d * 0.94, 0.3, 0.3, 0.08, metal, Math.PI / 2);
      }
  });
}
function markers(g) {
  let layer = document.getElementById("marks");
  if (!layer) return;
  cam.updateMatrixWorld();
  let html = "";
  for (let e of g.enemies) {
    let v = new V(e.x, e.y, e.z).project(cam);
    if (v.z < 1 && v.z > 0 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) {
      let lift = Math.min(
        14,
        (e.boss ? 285 : 113) /
          Math.max(1, cam.position.distanceTo(new V(e.x, e.y, e.z))),
      );
      html +=
        '<div class="foe" style="left:' +
        (1 + v.x) * 50 +
        "%;top:" +
        ((1 - v.y) * 50 - lift) +
        '%">' +
        (e.mark ? "⚠ FIRE" : "") +
        '<div><i style="width:' +
        Math.max(1, (e.hp / e.max) * 100) +
        '%"></i></div></div>';
    } else {
      let d = Math.atan2(e.z - g.hero.z, e.x - g.hero.x) - g.hero.yaw;
      html +=
        '<div class="edge" style="left:' +
        (50 + 45 * Math.sin(d)) +
        "%;top:" +
        (50 - 36 * Math.cos(d)) +
        "%;transform:rotate(" +
        d +
        'rad)">▲</div>';
    }
  }
  layer.innerHTML = html;
  document.getElementById("damage").style.opacity = g.hero.hurt * 2;
  document.getElementById("scope").style.opacity = g.hero.zoom * 0.75;
  document.getElementById("ret").className = g.hero.hit ? "hit" : "";
}
const colors = [
  0x807550, 0x686057, 0xbc804d, 0xb1c5cd, 0x546846, 0x735545, 0x403e43,
  0x797746, 0x524947, 0x7a8268,
];
export function draw(g, menu, dt, time, build) {
  frame = time;
  let n = g.cars.length,
    mid = -3.2 * (n - 1),
    area = g.region % 10,
    night = !menu && (area === 6 || g.clock % 100 > 71),
    f = cam.aspect;
  let fog = night
    ? 0x354560
    : menu
      ? 0xffc38c
      : [0xcabda0, 0xc6a68b, 0xe8ac70, 0xc9dce0, 0xabc49d][area % 5];
  s.fog.color.setHex(fog);
  s.fog.density = menu ? 0.023 : night ? 0.029 : 0.016;
  sky.material.uniforms.bottom.value.setHex(fog);
  sky.material.uniforms.top.value.setHex(night ? 0x101824 : 0x516f80);
  sky.material.uniforms.sun.value = night ? 0 : 1;
  sun.intensity = night ? 1.48 : 2.35;
  hemi.intensity = night ? 1.65 : 1.72;
  ground.material.color.setHex(colors[area]);
  snow.visible = !menu && (g.storm > 0 || area === 3);
  snow.position.y = 15 - ((time * 5) % 30);
  travel += dt * (menu ? 3 : g.velocity * 2.35);
  blocks.forEach(
    (m, i) =>
      (m.position.x =
        ((((i * 16 - travel - (g.hero?.x || 0)) % 128) + 128) % 128) -
        64 +
        (g.hero?.x || 0)),
  );
  hills.position.x = Math.sin(travel * 0.008) * 6;

  tunnels.visible = !menu && area === 6;
  rival.visible = g.boss && [4, 8].includes(area);
  if (rival.visible)
    for (let j = 1; j <= 2; j++)
      actor("rival" + j, "rival", () => coach(j, 0x473936), -6.4 * j, 0.1, 9);

  let fp = !menu && !build && g.hero;
  if (menu) {
    cam.position.set(10, 5.1, 12);
    cam.lookAt(f < 1 ? 0 : -4, 2.64, 0);
    cam.fov = 41;
  } else if (fp) {
    let h = g.hero,
      bob = Math.sin(travel * 1.55) * 0.029 + Math.sin(travel * 0.51) * 0.025;
    cam.position.set(h.x, 5.72 + bob, h.z);
    cam.lookAt(
      h.x + Math.cos(h.yaw) * Math.cos(h.pitch),
      cam.position.y + Math.sin(h.pitch),
      h.z + Math.sin(h.yaw) * Math.cos(h.pitch),
    );
    cam.rotateZ(
      (Math.sin(travel * 0.089) * 0.008 + Math.cos(travel * 0.41) * 0.003) *
        (1 - h.zoom),
    );
    cam.fov =
      69 +
      Math.min(9, g.velocity * 0.7) -
      h.zoom * (h.gun === 2 ? 42 : 24) +
      h.kick * 1.3 +
      h.dash * 25;
  } else {
    let height = Math.max(27, (n * 6.4 + 12) / (0.84 * f));
    cam.position.set(mid, height * 0.88, height * 0.63);
    cam.lookAt(mid, 0, 0);
    cam.fov = 41;
  }
  cam.updateProjectionMatrix();
  s.fog.density = menu ? 0.023 : fp ? 0.021 : 0.004;
  sun.color.setHex(night ? 0xa2cdff : 0xffda9c);
  hemi.color.setHex(night ? 0xbbdaff : 0xfff6e5);
  sky.position.copy(cam.position);
  let shift = 0;
  g.cars.forEach((c, i) => {
    let x = shift - i * 6.4,
      paint = g.paint || rust;
    let m = actor(
      "c" + i,
      c.t + "_" + paint,
      () => coach(c.t, paint),
      x,
      0.08 + Math.sin(time * 16 + i) * 0.014,
      0,
    );
    shade("c" + i, x, 0, 12, 6);
    let gun = m.getObjectByName("gun");
    if (gun) gun.rotation.y = c.angle || -0.55;
    if (c.hp < c.max * 0.6 || build) {
      let h = actor(
        "hp" + i,
        "hp",
        () =>
          new T.Mesh(
            new T.BoxGeometry(4, 0.16, 0.18),
            new T.MeshBasicMaterial({ color: 0xf0ad47 }),
          ),
        x,
        4.7,
        0,
      );
      h.scale.x = Math.max(0.02, c.hp / c.max);
    }
    if (c.fire > 0 || c.hp < 15)
      spriteFx("f" + i, x, 2, 0, 0xff5312, 4 + Math.sin(time * 27));
    if (g.shield > 0 || c.t === 7) {
      let b = actor(
        "shield" + i,
        "shield",
        () =>
          new T.Mesh(
            new T.SphereGeometry(3.7, 16, 10),
            new T.MeshBasicMaterial({
              color: 0x79faff,
              transparent: true,
              opacity: 0.15,
            }),
          ),
        x,
        1,
        0,
      );
    }
    if (c.t === 6 || c.t === 23)
      for (let j of [-1, 1])
        actor(
          "dr" + i + j,
          "dr",
          () =>
            model("dr", () => {
              box(0, 0, 0, 0.78, 0.24, 0.44, metal);
              for (let a of [-1, 1])
                cyl(a * 0.4, 0.15, 0, 0.36, 0.36, 0.06, black);
            }),
          x + Math.cos(time * 2) * 2,
          4.6 + Math.sin(time * 3) * 0.4,
          j * 3,
        );
  });
  function spriteFx(id, x, y, z, col, size) {
    let a = actor(
      id,
      "glow" + col,
      () => sprite(x, y, z, col, size, s),
      x,
      y,
      z,
    );
    a.scale.setScalar(size);
  }
  smoke.forEach((p, i) => {
    let u = (i / 19 + time * 0.3) % 1;
    p.position.set(shift - 1.55 - u * 9, 3.93 + u * 4, Math.sin(9 * u + i) * u);
    p.scale.setScalar(1.35 + u * 6);
    p.material.opacity = (menu ? 0.61 : 0.045) * (1 - u);
  });
  g.crew.forEach((p, i) => {
    if (i === 0) return;
    let x =
      shift - 6.4 * Math.min(n - 1, p.post) + Math.sin(time * 0.85 + i * 2) * 2;
    let a = actor(
      "man" + i,
      "man",
      () => human(-2),
      x,
      1.06,
      i % 2 ? 1.25 : -1.25,
    );
    a.scale.setScalar(0.78);
    a.rotation.y = Math.cos(time * 0.85 + i * 2) > 0 ? 0 : Math.PI;
  });
  g.enemies.forEach((e) => {
    let train = e.boss && [4, 8].includes(area);
    let a = actor(
      "hostile" + e.id,
      train ? "train" : e.kind,
      () =>
        train
          ? coach(-1, 0x413930)
          : e.kind === "runner"
            ? human(3)
            : e.kind === "bike"
              ? bike()
              : drone(e.kind),
      e.x,
      train ? 0.1 : e.y - (e.kind === "runner" ? 1 : 0),
      e.z,
    );
    a.rotation.y =
      train || e.kind === "bike"
        ? 0
        : Math.atan2(e.z - g.hero.z, g.hero.x - e.x);
    a.rotation.z = e.kind === "drone" ? Math.sin(time * 4 + e.id) * 0.08 : 0;
    a.scale.setScalar(
      train
        ? 1
        : e.boss
          ? 2.25
          : e.kind === "runner"
            ? 1.32
            : e.kind === "heavy"
              ? 1.28
              : 1,
    );
    spriteFx(
      "eye" + e.id,
      e.x + 0.78 * Math.cos(a.rotation.y),
      e.y,
      e.z - 0.78 * Math.sin(a.rotation.y),
      e.blink > 0 ? 0xffe8ab : 0xff3110,
      e.blink > 0 ? 3.8 : e.mark ? 2.85 : 1.12,
    );
    shade("foe" + e.id, e.x, e.z, 5, 3);
  });
  actors.forEach((m, k) => {
    if (m.tick !== frame) {
      s.remove(m);
      if (m.isSprite) m.material.dispose();
      if (["hp", "shield"].includes(m.key)) {
        m.material.dispose();
        m.geometry.dispose();
      }
      actors.delete(k);
    }
  });
  traces = traces.filter((q) => {
    if ((q.life -= dt) > 0) return true;
    s.remove(q.m, q.flare);
    q.m.geometry.dispose();
    q.m.material.dispose();
    q.flare.material.dispose();
    return false;
  });
  r.render(s, cam);
  if (fp) {
    renderGun(g, time);
    markers(g);
  }
}
