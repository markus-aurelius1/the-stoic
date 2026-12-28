# Architecture

One React and TypeScript web app, built by Vite, served in two ways.

```
Browser ── http://127.0.0.1:4180 ── server.mjs ── dist/
Windows ── WebView2 (desktop/*.cs) ── virtual host app.thestoic.local ── dist/ embedded in the .exe
                         │
                  React app (src/) ── IndexedDB "the-stoic": state · backups · media
```

## Data flow

`model.ts` defines the schema (Zod), timer transitions and date arithmetic as plain functions. Each workspace edit goes through `change()` in `store.ts`, which in one IndexedDB transaction checks the revision, applies the change, validates the result, records an inverse for undoable edits and takes snapshots when due. A second tab with stale data is rejected and reloads.

The release version and data schema have separate numbers. On load and import, `restoreData` fills in missing preferences and maps older scenes, including nested settings. Media stays in IndexedDB. A workspace export includes saved files and Trash. Undo history and rolling snapshots remain on the device.

## Focus and companion windows

- In 2.1, `Entry.quality` is optional and `settings.away` defaults to an empty list. The intention uses the existing draft title. `Recap.tsx` rates all segments of a session. Merging weights ratings by duration. Chart view switches remain local to the page.
- `DayRibbon.tsx` clips blocks to local dates. `Schedule.tsx` edits plans on a quarter-hour grid. `pace.ts` derives the usual band, projections and estimate ratios and parses quick add. `tones.ts` maps saved colours at display time. `WeekReview.tsx` draws the export on a local canvas.
- The Windows host validates progress messages from the app origin and calls `ITaskbarList3`. A missing taskbar leaves the timer running. The verifier uses its own WebView2 profiles and checks running, paused and cleared states.

- The five navigation labels are Today, Focus, Tasks, Calendar and Progress. `ProgressPage.tsx` holds five sections: Dashboard, Sessions (the time log), Analytics, Goals and Achievements. Their page keys are Analytics, Time log, Reports, Goals and Achievements. The internal Focus Studio key still routes to Focus. `Settings.tsx` groups preferences into seven searchable sections.
- `FocusScreen.tsx` renders the timer and local clock. Flip cards keep one plain number in the document and paint the folding halves from data attributes. `FocusToday.tsx` shows the streak, daily goal and sessions below the clock. `settle.ts` handles snow on the digits and cards. The backdrop reads theme tokens and session progress. Reduced motion selects a still frame. Hidden pages stop drawing.
- `progress.ts` works out the streak path, monthly and weekday figures, levels and achievements from saved sessions. Nothing it returns is stored, so edits, restores and deletions update every chart. `Charts.tsx` draws the charts and `Marks.tsx` the flame, medals and rings as vectors.
- `FocusQuote.tsx` uses a seeded shuffle and elapsed time. The smaller focus selection loads first. The full library loads on demand and ships in the offline build. Manual advances use a saved counter.
- `tick.ts` synthesizes repeating Web Audio buffers. `sound.ts` coordinates playback across tabs. Ticking follows the timer separately from the ambience mix.
- `miniState.ts` projects timing, subject, appearance and revision into a read-only view. `TimerFace.tsx` sends commands back to the workspace. On Windows the host tracks foreground changes and distinguishes automatic from manual windows. Browser Picture-in-Picture needs a user gesture. The radio footer shares the timer, so a floating radio takes the place of the automatic mini window.

## Where things live

| Area                                        | Files                                                                                                       |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| App shell, navigation, timer reconciliation | `src/main.tsx`                                                                                              |
| Schema and rules                            | `src/model.ts`, `src/management.ts`, `src/edits.ts`                                                         |
| Storage, backup, recovery                   | `src/store.ts`, `src/Storage.tsx`                                                                           |
| Screens                                     | `src/today.tsx`, `FocusScreen.tsx`, `focus.tsx`, `planner.tsx`, `history.tsx`, `reports.tsx`, `Manager.tsx` |
| Sound and radio                             | `src/SoundStudio.tsx`, `sound.ts`, `library.ts`, `radio.tsx`, `usePlaylist.ts`                              |
| Mini timer and floating windows             | `src/mini.tsx`, `useStudyWindow.ts`, `desktopRadio.ts`                                                      |
| Windows host                                | `desktop/Workspace.cs`, `MiniWindow.cs`, `Launcher.cs`                                                      |
| Backdrops and imports                       | `src/Backdrop.tsx`, `snow.ts`, `Wallpapers.tsx`, `wallpaper.ts`                                             |

## Trust boundaries

- **Imported backups are untrusted.** Validate the schema before import and verify checksums for backup formats that carry them. Older plain JSON has no checksum.
- **Desktop messages** are accepted only from the app's own origin. External links open in the system browser, HTTPS only.
- **Third-party script** is limited by the Content Security Policy to YouTube's player API, loaded when you choose a station.

## Build

`npm run build` type-checks, bundles, then `offline.mjs` writes a service worker listing the built files. `desktop/build.ps1` zips `dist/` into the executable and compiles with the .NET Framework compiler included in Windows. `-Verify` writes `tmp/Verify.exe` and selects test folders under `tmp/`. Only that build redirects the data path. The release uses `%LOCALAPPDATA%\The Stoic` regardless of its filename. `desktop/verify-package.ps1` reads the assembly and compares every embedded file with its build input without launching it.
