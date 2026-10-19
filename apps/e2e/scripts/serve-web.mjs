// Expo web çıktısını (apps/mobile/dist) sunar; bilinmeyen adresler index.html'e düşer (SPA).
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve(process.argv[2] ?? ".");
const port = Number(process.argv[3] ?? 8081);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
};

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname));
  for (const file of [join(root, path), join(root, `${path}.html`), join(root, "index.html")]) {
    if (!file.startsWith(root)) continue;
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
      res.end(body);
      return;
    } catch {
      // Sıradaki adayı dene.
    }
  }
  res.writeHead(404).end();
}).listen(port, () => console.log(`Web: http://localhost:${port}`));
