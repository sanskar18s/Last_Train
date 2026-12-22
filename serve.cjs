const fs = require("node:fs");
require("node:http")
  .createServer((req, res) => {
    const icon = req.url.split("?")[0] === "/favicon.ico";
    res.setHeader(
      "Content-Type",
      icon ? "image/x-icon" : "text/html; charset=utf-8",
    );
    res.end(fs.readFileSync(icon ? "dist/favicon.ico" : "dist/index.html"));
  })
  .listen(8080, "127.0.0.1", () => console.log("http://127.0.0.1:8080"));
