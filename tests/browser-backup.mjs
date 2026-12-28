// Exercise browser migration against a throwaway workspace and a temporary port.
import { chromium } from "playwright-core";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { decodeBackup } from "../src/store.ts";
process.argv[2] = "0";
const { server } = await import("../server.mjs");
if (!server.listening) await once(server, "listening");
const b = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await b.newPage({ serviceWorkers: "block" });
  const url = "http://127.0.0.1:" + server.address().port;
  await page.goto(url);
  await page.getByRole("button", { name: "Start", exact: true }).press("Enter");
  await page.getByRole("button", { name: "Start focus", exact: true }).click();
  await page
    .getByRole("button", { name: "Pause", exact: true })
    .first()
    .waitFor();
  await page.route(url + "/backup-check.html", (r) =>
    r.fulfill({
      path: "desktop/browser-backup.html",
      contentType: "text/html",
      headers: {
        "content-security-policy":
          "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      },
    }),
  );
  await page.goto(url + "/backup-check.html");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button").click(),
  ]);
  const { data } = await decodeBackup(
    JSON.parse(await readFile(await download.path(), "utf8")),
  );
  assert.equal(data.timer.kind, "Focus");
  assert(data.timer.from > 0);
  console.log(
    "Fresh browser workspace backup passed the restore validator with the timer intact",
  );
} finally {
  await b.close();
  server.close();
}
