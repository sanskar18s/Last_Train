require("./leaderboard.cjs");
require("node:http")
  .createServer((req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(require("node:fs").readFileSync("dist/index.html"));
  })
  .listen(8080, "127.0.0.1", () => console.log("http://127.0.0.1:8080"));
