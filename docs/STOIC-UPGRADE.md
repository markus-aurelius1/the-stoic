# The Stoic · Upgrade notes

## Run 1 · Planning and revision

## Shared records

- `model.ts` and `revision.ts` keep the workspace revision (`rev`) separate from learning. Saved segments share a timer group and a task ID. Old `auto` and unclassified history seed an estimated start. Plain `study` adds time. Explicit `revision` and manual reviews advance at most once per local day. `entry.again` is independent of quality. Manual actions in `task.review.actions` create no time entries. See [scheduling rules](REVISION.md).
- `syncKnowledge` rebuilds from validated rows and reuses unchanged histories. `indexFor(d, today)` exposes the queue and task lookup. `suggested` is the milestone, `next` controls visibility, and `queueDate` keeps the original due date after deferral. `RevisionControls.tsx` and `RevisionPage.tsx` handle activation, corrections and review actions.
- `planning.ts` exports `topicsFor`, `examSummary`, `outlineTasks`, `effort`, `dayPlan` and `applyPlan`. `Preparation.tsx` uses existing project and task links. Count mapped leaves once per series. Exam workload covers unseen topics and one next review per eligible leaf through the exam.
- `today.tsx` previews the local day. `store.ts` refreshes opted-in plans in the same transaction. `main.tsx` checks missed blocks and date changes when idle. `task.flex` holds one generated block independently of the deadline. `calendarTasks` projects it for Calendar, Schedule, DayRibbon and Today. Editors resolve the original ID. Manual time changes lock a block. Removing one excludes it for today. Duplicates and recurring successors omit generated blocks. Automatic planning defaults off.

## Checks

- `npm run build` includes TypeScript, Vite and offline assets. The main chunk is about 534 kB minified and triggers the existing 500 kB warning.
- `node --test --test-reporter=spec tests/revision.test.mjs tests/upgrade.test.mjs tests/planning.test.mjs tests/calendar.test.mjs` and affected reruns passed 51 distinct cases, including 5,000 topics and 30,000 sessions. A missing optional property in the JSON round trip was fixed.
- `node tests/planning-browser.mjs` passed in isolated offline Chrome with synthetic legacy data, keyboard creation, preview and undo, pause/resume, timed and manual review, syllabus paste, reload and Calendar. Focus bounds and controls were checked at 1920 × 1053, 1536 × 842 and 1280 × 702 CSS pixels. Today and exam prep also fit 375 × 812. The pass preceded the final queue-date and overlap-label refinements.
- `npm run format:check` and `git diff --check` cover formatting.

## Integration limits

Capacity uses the remaining goal and free time through local midnight. No external calendar or background service is involved. Incomplete mapping is inferred from missing links and split families. Unknown syllabus items cannot be detected. The native WebView2 host, installer, full browser matrix and installed profile were outside this run. No release binaries were changed.

## Run 2 · Focus and study insights

- In Focus, use the star or **R** for rituals, **C** then Enter for a private thought, and **Notes → Distraction journal** to edit or move it to Tasks. Ctrl/Cmd K searches these actions, subjects, tasks and due reviews. `FocusScreen.tsx`, `focus.tsx`, `FocusTools.tsx`, `focusTools.ts`, `SoundStudio.tsx` and `main.tsx` extend the existing preset and command flows. Rituals stage playback silently and never start timers. Missing images keep the current backdrop. Missing subjects fall back to General.
- `Wallpapers.tsx`, `Landscape.tsx`, `weather.ts` and `seasons.ts` blend the four existing grades for an hour from each selected local time. Choose **Adjust → Lighting → Local time** on seasonal artwork. Rotation and this cycle are separate choices. Still and battery-saving views step between grades. Black backgrounds and imported media do not cycle.
- `analysis.ts` supplies `focusWindow`, `reportData` and its inclusive date wrapper `studyRange` to `progress.ts`, `reports.tsx`, `StudyDecisions.tsx` and `WeekReview.tsx`. Open replay from **Progress**, a filtered report or **Recap**. Short periods reuse `DayRibbon`. Longer timelines use the existing columns. Date cuts use local midnight and totals deduplicate timer groups. Active Focus intervals include manual entries and the current timer. Verification rejects overlapping logs. Plans sum the current timed calendar blocks, including flexible projections, so overlapping commitments add and later replanning changes the comparison. There is no historical plan snapshot.
- `model.ts` records original timer bounds, part count, target and stop time. Only intact finished timer groups contribute pause gaps, median and longest uninterrupted blocks. The pause rate uses measured active hours. A partial range omits incomplete countdown targets. Logged Distraction groups count separately from Break time. Review completions use Run 1 events and the queue is current. Records use saved history, the existing streak rules and complete weeks with every scheduled day studied for at least a minute. Fully excused weeks are neutral.
- Volume needs three active dates and a 10% lead. Quality uses one rating per start, at least five ratings over three dates per compared slot and a 0.4 point lead. These are descriptive thresholds. `history.tsx` defaults to collapsed branches while respecting saved choices. `store.ts`, `management.ts` and `edits.ts` include ritual media and private thoughts in backup and undo. PNGs omit task names and notes, with subject names hidden by default.
- **Run 3** can call `widgetSummary(d, rows, today)` in `progress.ts` with the same saved plus live rows as Today. It returns only `{date, activeMs, sessions, goalMs, dueReviews}`. A rest or away day has a null goal. Refresh on revision, local date change or live time update. Use `miniState` for clock reconciliation. No new host bridge was added.

### Run 2 verification

- `npm run build` covers TypeScript, Vite and offline assets. The main bundle still exceeds the 500 kB warning threshold.
- `node --test --test-reporter=spec tests/study.test.mjs tests/upgrade.test.mjs tests/ledger.test.mjs tests/sessions.test.mjs tests/engine.test.mjs tests/planning.test.mjs tests/revision.test.mjs` passed 86 cases. The affected study, ledger and upgrade rerun passed 45, including one additional reset test. Shared fixtures cover midnight, a 60-minute timer with a 10-minute pause, older and deleted data. The large case uses 30,000 intervals.
- `node tests/study-browser.mjs` uses isolated offline Chrome and an invented backup. It checks the keyboard journeys, lighting, timer continuity, replay, download and collapsed history. Focus and recap fit 1920 × 1053, 1536 × 842 and 1280 × 702. Native WebView2, live streams, physical sleep and GPU/power behaviour remain unverified. No release or installed files changed.

## Run 3 · Windows and recovery

- The existing Win32 installer hosts a frameless WebView2 companion. `Agenda.cs` owns placement and pinning. `useAgenda.ts` projects the current plan, goal, live study time and review count. The widget accepts a bounded display model and passes only fixed commands. Task identity remains in the workspace. Closing or hiding stops the subscription.
- `folderBackup.ts` uses an origin-wide Web Lock. The schedule and directory capability stay outside portable exports. Windows uses a native picker, bounded chunks and a temporary file in the destination. The host rereads and compares the file before moving it. Browser builds use permissioned directory handles and writable streams. Rotation checks this schedule’s receipts and each file before removal. Manually copied, modified and unknown files are left alone.
- Run `node tests/folder-browser.mjs` for the origin-private browser folder, `node tests/planning-browser.mjs` and `node tests/study-browser.mjs` for the earlier journeys, and `node tests/focus-fit.mjs` for browser dimensions. After the verification build use `tmp/Verify.exe --agenda` with a fresh GUID in STOIC_VERIFY_RUN. Its folder picker is redirected into the test profile. For upgrades run `./desktop/verify-upgrade.ps1 -PackageDir release/2.9.0` with both 2.8.0 packages still in release. The verifier loads the previous web bundle in an isolated WebView2 profile and runs setup only in verification mode.
