import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { themes, initial, begin, MIN } from "../src/model.ts";
import { miniState } from "../src/miniState.ts";
import { seed, cases, backup } from "../tests/dialog-fixtures.mjs";
import { mockPlayer } from "../tests/pip-state.mjs";

export async function matrix(args) {
  const option = (name, fallback) =>
    args.find((x) => x.startsWith("--" + name + "="))?.split("=")[1] ??
    fallback;
  const pass = option("pass", "1");
  if (!/^\d+$/.test(pass)) throw Error("Invalid pass");
  const dir = "tmp/matrix-" + pass;
  await mkdir(dir, { recursive: true });
  seed.settings.follow = false;
  const server = await createServer({
    server: { host: "127.0.0.1", port: 0, hmr: false },
    plugins: [
      {
        name: "capture",
        enforce: "pre",
        transform(code, id) {
          if (id.endsWith("/src/store.ts"))
            return code.replace(
              "data = initial();",
              "data = " + JSON.stringify(seed) + ";",
            );
          if (id.endsWith("/src/main.tsx"))
            return code
              .replace(
                /<Navigation\b[^>]*\/>/,
                (navigation) =>
                  navigation +
                  '<button hidden id="fixture" onClick={e=>open(JSON.parse(e.currentTarget.dataset.dialog))}/>',
              )
              .replace(
                "load(() => {",
                "if(location.search==='?recover')root.render(<Recovery/>);else load(() => {",
              );
        },
      },
    ],
  });
  await server.listen();
  const url = server.resolvedUrls.local[0],
    browser = await chromium.launch({ channel: "msedge" });
  try {
    for (const theme of option("themes", themes.join(",")).split(",")) {
      if (!themes.includes(theme)) throw Error(theme);
      await Promise.all(
        option("widths", "1440,390")
          .split(",")
          .map(async (size) => {
            const width = Number(size),
              phone = width === 390,
              viewport = { width, height: phone ? 844 : 900 };
            const p = await browser.newPage({
              viewport,
              reducedMotion: "reduce",
              serviceWorkers: "block",
            });
            const root = dir + "/" + theme + "-" + width;
            await mkdir(root, { recursive: true });
            const report = [];
            p.setDefaultTimeout(16000);
            p.setDefaultNavigationTimeout(90000);
            p.on("pageerror", (e) => console.log(e.message));
            await p.context().route("**/*", (r) => {
              const u = new URL(r.request().url());
              if (
                u.origin === "https://www.youtube.com" &&
                u.pathname.startsWith("/embed/")
              )
                return r.fulfill({
                  contentType: "text/html",
                  body: "<body style='background:black'></body>",
                });
              return u.href.startsWith(url) ? r.continue() : r.abort();
            });
            await mockPlayer(p.context(), new URL(url).origin);
            const btn = (name, host = p) =>
              host
                .getByRole("button", { name, exact: true })
                .filter({ visible: true })
                .first();
            const click = (name, host) => btn(name, host).click();
            const escape = () => p.keyboard.press("Escape");
            const dialog = p.locator("dialog[open]"),
              main = p.locator("main");
            const shot = async (name, page = p) => {
              const file =
                String(report.length).padStart(3, "0") +
                "-" +
                name.replace(/[^\w-]+/g, "-") +
                ".jpg";
              const issues = await page.evaluate(async () => {
                await document.fonts.ready;
                const root =
                  document.querySelector("dialog[open],.backdrop-panel") ||
                  document.body;
                const problems = [];
                if (
                  document.documentElement.scrollWidth > innerWidth + 1 ||
                  root.scrollWidth > root.clientWidth + 1
                )
                  problems.push("Horizontal overflow");
                for (const el of root.querySelectorAll(
                  "button,input,select,summary,a[href]",
                )) {
                  const r = el.getBoundingClientRect();
                  if (
                    !r.width ||
                    !r.height ||
                    r.top >= innerHeight ||
                    r.bottom <= 0
                  )
                    continue;
                  const label = (
                    el.ariaLabel ||
                    el.innerText ||
                    el.placeholder ||
                    el.tagName
                  )
                    .trim()
                    .slice(0, 36);
                  if (innerWidth === 390 && Math.min(r.width, r.height) < 39.9)
                    problems.push(
                      label +
                        " target " +
                        Math.round(r.width) +
                        "×" +
                        Math.round(r.height),
                    );
                  if (r.x < -1 || r.right > innerWidth + 1)
                    problems.push(label + " outside viewport");
                }
                return problems;
              });
              await page.screenshot({ path: root + "/" + file, quality: 90 });
              report.push({ file, issues });
            };
            try {
              await p.goto(url);
              await click(theme);
              await p.locator('.app[data-theme="' + theme + '"]').waitFor();
              await shot("first-run");
              await click("Start");
              await btn("Start focus").waitFor();
              await shot("Focus");
              for (const tool of [
                "Sound",
                "Backdrop",
                "Quote options",
                "Edit time 25:00",
              ]) {
                await click(tool);
                await shot(tool);
                await escape();
              }
              await click("Clock");
              await shot("Clock");
              await click("Pomodoro");

              const nav = p.locator("nav");
              for (const name of ["Tasks", "Calendar", "Progress", "Today"]) {
                if (phone && name === "Calendar") {
                  await click("More", nav);
                  await click(name, dialog);
                } else await click(name, nav);
                await shot(name);
                for (const panel of ["Filter", "More", "All time", "New"]) {
                  const target = btn(panel, main);
                  if (await target.isVisible()) {
                    await target.click();
                    await shot(name + "-" + panel);
                    if (name === "Today") await escape();
                    else await target.click();
                  }
                }
                if (name === "Progress")
                  for (const tab of [
                    "Sessions",
                    "Analytics",
                    "Goals",
                    "Achievements",
                  ]) {
                    await click(tab, main);
                    await shot(name + "-" + tab);
                  }
                if (name === "Tasks")
                  for (const tab of ["Board", "Calendar", "Projects"]) {
                    await click("More", main);
                    await click(tab, main);
                    await shot("Tasks-" + tab);
                  }
                if (name === "Calendar")
                  for (const tab of [
                    "Day",
                    "Week",
                    "Month",
                    "Year",
                    "Timesheet",
                  ]) {
                    if (!(await btn(tab, main).isVisible()))
                      await click("More", main);
                    await click(tab, main);
                    await shot("Calendar-" + tab);
                  }
              }
              for (const m of cases) {
                await p.locator("#fixture").evaluate((el, m) => {
                  el.dataset.dialog = JSON.stringify(m);
                  el.click();
                }, m);
                await dialog.waitFor();
                if (m.type === "sounds" && m.text === "Settings")
                  await dialog.locator(".sound-settings").waitFor();
                else if (m.type === "sounds" && m.text)
                  await click(m.text, dialog);
                if (m.id === "restore") {
                  await dialog
                    .locator("input[type=file]")
                    .setInputFiles(backup);
                  await btn("Restore backup").waitFor();
                }
                if (m.id === "purge") await click("Empty Trash", dialog);
                await shot(
                  [
                    m.type,
                    m.collection,
                    m.reset,
                    m.text,
                    m.id === seed.subjects[0].id ? "subject" : m.id,
                  ]
                    .filter(Boolean)
                    .join("-")
                    .slice(0, 60),
                );
                if (m.type === "settings")
                  for (const section of [
                    "Appearance",
                    "Focus screen",
                    "Timer",
                    "Sound",
                    "Goals and days off",
                    "Your data",
                    "About",
                  ]) {
                    await click(section, dialog);
                    await shot("settings-" + section);
                    if (phone) await click("Back", dialog);
                  }
                await escape();
                await dialog.waitFor({ state: "hidden" });
              }
              await nav.getByRole("button", { name: /^Focus/ }).click();
              await click("Start focus");
              await btn("Pause").waitFor();
              await shot("Running");
              await click("Pause");
              await btn("Resume").waitFor();
              await shot("Paused");
              await click("Sound");
              await click("Open Sound Studio");
              await click("Ambience", dialog);
              await click("Mixer", dialog);
              await shot("Mixer");
              await dialog.locator(".add-sound summary").click();
              await shot("Mixer-add");
              await click("Radio", dialog);
              await click("Listen to Lofi Girl");
              await p.locator(".yt-foot").waitFor();
              await shot("Radio");
              await click("More radio options");
              await shot("Radio-options");
              await click("More radio options");
              await click("Stations");
              await dialog.waitFor();
              await shot("Radio-docked");
              await p.goto(url + "?recover");
              await p.locator(".recovery").waitFor();
              await shot("recovery");
              await p.locator("input[type=file]").setInputFiles(backup);
              await dialog.waitFor();
              await shot("recover-confirm");
              const mini = await browser.newPage({
                viewport,
                reducedMotion: "reduce",
              });
              await mini.route("**/*", (r) => {
                const u = new URL(r.request().url());
                return u.hostname === "app.thestoic.local" &&
                  /^\/(assets\/[\w.-]+|mini.html|appearance.js)$/.test(
                    u.pathname,
                  )
                  ? r.fulfill({ path: "dist" + u.pathname })
                  : r.abort();
              });
              await mini.addInitScript(() => {
                const bridge = (window.chrome.webview = new EventTarget());
                bridge.postMessage = () => {};
              });
              await mini.goto("https://app.thestoic.local/mini.html");
              const data = initial();
              data.settings.theme = theme;
              data.draft.subject = data.subjects[0].id;
              begin(data, Date.now() - 9 * MIN);
              await mini.evaluate(
                (state) =>
                  window.chrome.webview.dispatchEvent(
                    new MessageEvent("message", {
                      data: "state " + JSON.stringify(state),
                    }),
                  ),
                miniState(data, {}),
              );
              await mini.locator(".mini-face").waitFor();
              await mini.mouse.move(-1, -1);
              await shot("mini", mini);
              await mini.keyboard.press("Tab");
              await shot("mini-controls", mini);
              await click("Options", mini);
              await shot("mini-options", mini);
              await mini.setViewportSize({ width: 264, height: 212 });
              await shot("mini-native-options", mini);
              await mini.keyboard.press("Escape");
              await mini.setViewportSize({ width: 264, height: 72 });
              await mini.mouse.move(-1, -1);
              await mini.evaluate(() => document.activeElement.blur());
              await shot("mini-native", mini);
              await mini.close();
              console.log(root, report.length);
            } finally {
              await writeFile(
                root + "/audit.json",
                JSON.stringify(report, null, 2),
              );
              console.log(root, report.at(-1)?.file);
              await p.close();
            }
          }),
      );
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
