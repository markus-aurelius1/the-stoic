import { spawn } from "node:child_process";
const url = "http://127.0.0.1:4180/";
async function ready() {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(1200),
      redirect: "error",
    });
    return res.ok && (await res.text()).includes("<title>The Stoic");
  } catch {
    return false;
  }
}
if (!(await ready())) {
  await import("./server.mjs");
  if (!(await ready()))
    throw Error(
      "Unable to open the local app. Check the dist folder and port 4180.",
    );
  console.log(
    "Keep this window open while using The Stoic. Close it to stop the server.",
  );
}
spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url], {
  windowsHide: true,
  detached: true,
  stdio: "ignore",
}).unref();
