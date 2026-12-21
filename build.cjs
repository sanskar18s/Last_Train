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
const code = es.buildSync({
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
