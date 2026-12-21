// Optional score service for private playtests. Scores are client-reported.
const fs = require("node:fs"),
  http = require("node:http");
const file = process.env.SCORES_FILE || "scores.json";
let scores = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : [];
const origin = process.env.GAME_ORIGIN || "http://127.0.0.1:8080";
http
  .createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Content-Type", "application/json");
    if (req.url != "/scores") return res.writeHead(404).end();
    if (req.method === "GET") return res.end(JSON.stringify(scores));
    if (req.method !== "POST" || req.headers.origin !== origin)
      return res.writeHead(403).end();
    let data = "";
    req.on("data", (chunk) => {
      if (data.length < 400) data += chunk.toString();
    });
    req.on("end", () => {
      try {
        let { mode, number, km, kills } = JSON.parse(data);
        if (
          ![mode, number, km, kills].every(Number.isSafeInteger) ||
          mode < 0 ||
          mode > 3 ||
          number < 1 ||
          number > 99999 ||
          km < 0 ||
          km > 50000 ||
          kills < 0 ||
          kills > 500000
        )
          throw Error();
        let next = [...scores, { mode, number, km, kills }]
          .sort((a, b) => b.km - a.km || b.kills - a.kills)
          .slice(0, 50);
        fs.writeFileSync(file + ".tmp", JSON.stringify(next));
        fs.renameSync(file + ".tmp", file);
        scores = next;
        res.end(JSON.stringify(scores));
      } catch {
        res.writeHead(400).end();
      }
    });
  })
  .listen(8081, "127.0.0.1");
