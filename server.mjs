import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const types = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".webmanifest": "application/manifest+json",
};
const port = process.argv[2] === "0" ? 0 : Number(process.argv[2]) || 4180;
export const server = http
  .createServer(async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      return res.end();
    }
    try {
      const path = req.url.split("?")[0];
      if (
        !/^\/(?:(?:assets|audio|scenery)\/)?[a-zA-Z0-9_.-]*$/.test(path) ||
        path.includes("..")
      )
        throw Error();
      const file = path === "/" ? "/index.html" : path,
        content = await readFile(new URL("./dist" + file, import.meta.url));
      res.writeHead(200, {
        "Content-Type": types[extname(file)] || "application/octet-stream",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; frame-src 'self' https://www.youtube.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: https:; object-src 'none'; base-uri 'none'; frame-ancestors " +
          (path === "/radio-window.html" ? "'self'" : "'none'"),
      });
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log(
      "The Stoic is ready at http://127.0.0.1:" + server.address().port,
    ),
  );
server.on("error", (error) => {
  if (error.code !== "EADDRINUSE") throw error;
  console.error(
    `Port ${port} is already in use. Close the other program or run: node server.mjs <port>`,
  );
  process.exitCode = 1;
});
