/* serve.mjs: preview the website on this computer only.  Run: node serve.mjs  → http://localhost:3000
 * Serves the public/ folder and nothing else, and answers only this computer, never the Wi-Fi. */
import { createServer } from "http";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
import { extname, join, resolve, sep } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "public");

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

const PORT = process.env.PORT || 3000;

const server = createServer(async (req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent(req.url.split("?")[0]);
  } catch {
    urlPath = "/404"; // a broken address, e.g. /%zz
  }
  if (urlPath === "/") urlPath = "/index.html";
  // Cloudflare Pages serves /gallery from gallery.html; mirror that locally.
  if (!extname(urlPath) && existsSync(join(ROOT, urlPath + ".html"))) urlPath += ".html";

  const filePath = resolve(join(ROOT, urlPath));

  try {
    // "/../secrets" and friends must never leave the public folder
    if (!filePath.startsWith(ROOT + sep)) throw new Error("outside the site");
    const data = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 Not found");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Aura Films dev server running at http://localhost:${PORT}`);
});
