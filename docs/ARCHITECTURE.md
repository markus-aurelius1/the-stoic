# Architecture

One React and TypeScript web app, built by Vite, served in two ways.

```
Browser ── http://127.0.0.1:4180 ── server.mjs ── dist/
Windows ── WebView2 (desktop/*.cs) ── virtual host app.thestoic.local ── dist/ embedded in the .exe
                         │
                  React app (src/) ── IndexedDB "the-stoic": state · backups · media
```

## Data flow

`model.ts` defines the schema (Zod), timer transitions and date arithmetic as plain functions. Every edit goes through `change()` in `store.ts`, which in one IndexedDB transaction checks the revision, applies the change, validates the result, records an inverse for undo, and writes snapshots. A second tab with stale data is rejected and reloads.

## Where things live

| Area                                        | Files                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| App shell, navigation, timer reconciliation | `src/main.tsx`                                                                           |
| Schema and rules                            | `src/model.ts`, `src/management.ts`, `src/edits.ts`                                      |
| Storage, backup, recovery                   | `src/store.ts`, `src/Storage.tsx`                                                        |
| Screens                                     | `src/today.tsx`, `focus.tsx`, `planner.tsx`, `history.tsx`, `reports.tsx`, `Manager.tsx` |
| Sound and radio                             | `src/SoundStudio.tsx`, `sound.ts`, `library.ts`, `radio.tsx`, `usePlaylist.ts`           |
| Mini timer and floating windows             | `src/mini.tsx`, `useStudyWindow.ts`, `desktopRadio.ts`                                   |
| Windows host                                | `desktop/Workspace.cs`, `MiniWindow.cs`, `Launcher.cs`                                   |
| Generated art                               | `walls/illustrate.mjs`                                                                   |

## Trust boundaries

- **Imported backups are untrusted.** They are schema-validated and checksummed before anything is written.
- **Desktop messages** are accepted only from the app's own origin. External links open in the system browser, HTTPS only.
- **Third-party script** is limited by the Content Security Policy to YouTube's player API, loaded when you choose a station.

## Build

`npm run build` type-checks, bundles, then `offline.mjs` writes a service worker listing the built files. `desktop/build.ps1` zips `dist/` into the executable and compiles with the .NET Framework compiler included in Windows.
