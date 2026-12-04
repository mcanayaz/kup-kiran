// Basit yerel sunucu: node serve.js  →  http://localhost:8080
// PWA özellikleri (service worker, kurulum) yalnızca https veya localhost üzerinde çalışır.
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const PORT = +process.env.PORT || 8080;
// Varsayılan yalnızca bu bilgisayar. Aynı Wi-Fi'deki telefondan denemek için: HOST=0.0.0.0 node serve.js
const HOST = process.env.HOST || "127.0.0.1";
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ogg": "audio/ogg", ".md": "text/plain; charset=utf-8",
};

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Bulunamadı"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(data);
  });
}).listen(PORT, HOST, () => console.log(`Küp Kıran: http://${HOST === "127.0.0.1" ? "localhost" : HOST}:${PORT}`));
