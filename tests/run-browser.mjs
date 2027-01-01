// Runs the browser suites that need no internet. Build first.
import { spawnSync } from "node:child_process";

const suites = [
  "calendar-browser.mjs",
  "revision-browser.mjs",
  "tick-browser.mjs",
  "listening-browser.mjs",
  "accessibility-browser.mjs",
  "black-browser.mjs",
  "workspace-browser.mjs",
  "progress-browser.mjs",
  "writing-browser.mjs",
  "mocks-browser.mjs",
  "management-browser.mjs",
  "recovery-browser.mjs",
  "playlist-browser.mjs",
  "wallpapers-browser.mjs",
  "seasons-browser.mjs",
  "studio-browser.mjs",
  "browser-backup.mjs",
  "fullscreen.mjs",
  "dialogs-browser.mjs",
  "journeys-browser.mjs",
  "motion-browser.mjs",
];
const failed = suites.filter((name) => {
  console.log("\n== " + name);
  const run = spawnSync(process.execPath, ["tests/" + name], {
    stdio: "inherit",
    timeout: 300_000,
  });
  return run.status !== 0;
});
if (failed.length) {
  console.error("\nFailed: " + failed.join(", "));
  process.exit(1);
}
console.log("\nAll browser suites passed.");
