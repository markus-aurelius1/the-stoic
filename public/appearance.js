// A paint hint only. IndexedDB remains the source of workspace preferences.
try {
  const bg = localStorage.getItem("stoic.background");
  if (/^#[0-9a-f]{6}$/i.test(bg)) {
    document.documentElement.style.setProperty("--startup", bg);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", bg);
  } else document.documentElement.dataset.theme = "Light";
} catch {
  // Storage can be disabled.
}
