import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";

test("local server is read-only, loopback-only and blocks traversal", async (t) => {
  const argument = process.argv[2];
  process.argv[2] = "0";
  const { server } = await import("../server.mjs");
  process.argv[2] = argument;
  t.after(() => server.close());
  if (!server.listening) await once(server, "listening");
  assert.equal(server.address().address, "127.0.0.1");
  const url = "http://127.0.0.1:" + server.address().port;
  assert.equal((await fetch(url + "/", { method: "POST" })).status, 405);
  for (const path of ["/%2e%2e/package.json", "/assets/..%2fserver.mjs"])
    assert.equal((await fetch(url + path)).status, 404, path);
});

test("desktop assembly and package versions match", async () => {
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  const launcher = await readFile("desktop/Launcher.cs", "utf8");
  assert.ok(launcher.includes(`AssemblyVersion("${version}.0")`));
});
