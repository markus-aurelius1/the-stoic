# The Stoic 2.8.0

Close The Stoic and run **The Stoic Setup.exe** to upgrade the installed Windows app and its shortcuts. **The Stoic.exe** in the project folder launches the same build directly. This release builds on the local 2.7 workspace and retains the existing data format, backup path and installer.

## Focus on a 1080p display

At 125% Windows scaling, a maximized WebView2 window on the test machine had 1536 × 842 CSS pixels. The previous layout needed 904 pixels in height. Its 92-pixel footer, timer, text and spacing set a combined minimum, and compact rules only applied up to 820 pixels.

Focus now reserves space for navigation, controls, quotes and the daily summary. The clock fits the remaining width and height. Short windows can place sections side by side. Session history and reports retain their own scrolling behavior.

| Windows mode at 125% | WebView2 client | Horizontal overflow | Vertical overflow | Controls outside |
| -------------------- | --------------- | ------------------- | ----------------- | ---------------- |
| Windowed             | 826 × 539       | 0                   | 0                 | 0                |
| Maximized            | 1536 × 842      | 0                   | 0                 | 0                |
| Fullscreen           | 1536 × 864      | 0                   | 0                 | 0                |

## Interaction and graphics

- Timer digits change in place. Progress, the subject and the daily goal guide the transition from a session to its recap.
- Navigation and timer modes share a moving selection highlight. Task rows move on edits, and the calendar previews changes during a drag. Charts and nested session history reveal detail progressively.
- The mini timer keeps its compact footprint and reveals controls on interaction. Mixer playback, revision, settings and dialogs share motion and accessibility behaviors.
- Winter, Spring, Summer, Autumn and Monsoon use layered light and weather. Rendering adapts to available frame time and pauses when the host is hidden. System and app motion preferences both apply.

## Verification

- TypeScript, formatting, 186 unit tests and contrast checks across 12 appearance combinations passed.
- The 19 offline browser suites passed across the main run and targeted reruns in Chrome. Edge automation could not start in the sandbox. Dialog checks used a narrower Vite file scan and covered 73 cases per theme. Offline picture-in-picture and player handoff checks passed across targeted runs.
- Run `node tests/focus-fit.mjs` after a production build to reproduce the 482 browser checks. The matrix includes 1366 × 768, 1536 × 864, 1920 × 1080, 2560 × 1440, 3440 × 1440 and 3840 × 2160 with windowed, maximized and fullscreen sizes at 100%, 125% and 150%. It checks scrolling, boundaries, collisions and access to controls. A separate 72-case run exercised all six timer modes with long quotes at 1080p.
- Windows verification covered native fullscreen restoration, mini-timer pinning and audio, pause grouping, simulated sleep, 4K scene rendering and suspension while minimized. Both launchers matched 151 app files and 11 dependencies and notices. The final installer upgraded an isolated 2.7 copy, preserved a sample profile file and installed the expected launcher byte for byte.
- A 2.7-second sample per size measured 58, 61 and 58 Monsoon canvas draws per second at 1920 × 1053, 2560 × 1440 and 3840 × 2160. These samples do not establish sustained display frame rates or battery use. Other physical monitors, other native scaling factors and live radio services were outside this run. The production build reports a 520 kB main JavaScript chunk before gzip.

All checks used test profiles and sample data. No installation was performed on the user's profile.
