const fs = require("fs"),
  es = require("esbuild");
const font = (name) =>
  "data:font/woff2;base64," +
  fs.readFileSync(
    "node_modules/@fontsource/" +
      name +
      "/files/" +
      name +
      "-latin-" +
      (name.startsWith("bar") ? 700 : 400) +
      "-normal.woff2",
    "base64",
  );
const bank = {};
for (const file of fs.readdirSync("audio")) {
  if (!/^[a-z0-9_]+\.(wav|mp3|ogg)$/i.test(file)) continue;
  const id = file.split(".")[0].toLowerCase();
  if (bank[id]) throw Error("Duplicate sound " + id);
  bank[id] = fs.readFileSync("audio/" + file, "base64");
}
const code = es.buildSync({
  define: { __BANK__: JSON.stringify(bank) },
  entryPoints: ["game.js"],
  bundle: true,
  write: false,
  minify: true,
}).outputFiles[0].text;
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync(
  "dist/index.html",
  fs
    .readFileSync("index.html", "utf8")
    .replace("BAR", font("barlow-condensed"))
    .replace("MONO", font("ibm-plex-mono"))
    .replace("/*GAME*/", () => code.replaceAll("</script", "<\\/script")),
);
fs.appendFileSync(
  "dist/index.html",
  "\n<!--\n" +
    fs
      .readdirSync("licenses")
      .map((name) => name + "\n" + fs.readFileSync("licenses/" + name, "utf8"))
      .join("\n") +
    "\n-->",
);
// Fallback for clients that explicitly request the conventional icon path.
const ico = Buffer.alloc(22 + 40 + 32 * 32 * 4 + 128);
ico.writeUInt16LE(1, 2);
ico.writeUInt16LE(1, 4);
ico[6] = ico[7] = 32;
ico.writeUInt16LE(1, 10);
ico.writeUInt16LE(32, 12);
ico.writeUInt32LE(ico.length - 22, 14);
ico.writeUInt32LE(22, 18);
ico.writeUInt32LE(40, 22);
ico.writeUInt32LE(32, 26);
ico.writeUInt32LE(64, 30);
ico.writeUInt16LE(1, 34);
ico.writeUInt16LE(32, 36);
for (let y = 0; y < 32; y++)
  for (let x = 0; x < 32; x++) {
    let body = x >= 7 && x < 25 && y >= 5 && y < 22;
    let rail = y >= 23 && y <= 28 && Math.abs(x - 16) <= 6 + (y - 23);
    let glass = x >= 10 && x < 22 && y >= 8 && y < 14;
    let lamp =
      y >= 17 && y < 20 && ((x >= 10 && x < 13) || (x >= 19 && x < 22));
    ico.writeUInt32LE(
      (body && !glass && !lamp) || rail ? 0xffffbb54 : 0xff111c20,
      62 + 4 * ((31 - y) * 32 + x),
    );
  }
fs.writeFileSync("dist/favicon.ico", ico);
