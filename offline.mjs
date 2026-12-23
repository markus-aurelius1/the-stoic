import catalog from "./src/wallpapers.json" with { type: "json" };
import { readdir, writeFile, copyFile } from "node:fs/promises";
for (const file of ["recordings.json", "stations.json"])
  await copyFile("src/" + file, "dist/" + file);
const paths = (await readdir("dist", { recursive: true }))
  .filter((p) => p.includes(".") && p !== "sw.js")
  .map((p) => "/" + p.replaceAll("\\", "/"))
  .filter((p) => !p.startsWith("/audio/"))
  .filter(
    (p) =>
      !p.startsWith("/walls/") ||
      p.endsWith(".svg") ||
      p.endsWith("-t.webp") ||
      catalog.items.some((w) => w.starter && p.startsWith("/walls/" + w.id)),
  );
await writeFile(
  "dist/sw.js",
  `const key='stoic-${Date.now()}'
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(${JSON.stringify(paths)})).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith('stoic-')&&x!==key).map(x=>caches.delete(x)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(url.origin!==self.location.origin||event.request.method!=='GET')return
 event.respondWith(caches.open(key).then(async cache=>await cache.match(url.pathname==='/'?'/index.html':url.pathname)||fetch(event.request)))
})`,
);
