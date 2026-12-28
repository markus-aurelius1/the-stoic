# Verification matrix for 2.0.0

## Motion, layout and performance

Build first. Use temporary profiles and run these commands from the project directory.

- `node scripts/screenshots.mjs --matrix --pass=1` captures the six appearances at 1440 × 900 and 390 × 844. Add `--themes=Light,OLED --widths=390` for a subset. The script uses a local Vite fixture to reach dialogs and recovery. Check the images and layout flags in each folder under `tmp/matrix-1`. Check the effective click area for small inputs, including the surrounding label. Short timeline blocks extend their tap area with `::before`. Inspect off-screen columns within the scrollable task schedule, year and timesheet views separately from page overflow.
- `node scripts/screenshots.mjs --windows --pass=1` adds browser picture-in-picture and simulated desktop radio windows. External video is blank by design. Repeat both commands with `--pass=2` for the second review.
- `npm run test:browser` includes keyboard navigation, emulated forced colours, double-scale layout, motion timing, simulated time changes and restoring a 1.4.0 export. Run `npm run test:radio`, `npm run test:player` and `npm run test:pip` with internet access for real playback checks.
- `node scripts/performance.mjs --window` seeds four sessions per day for five years and relaunches Edge with the saved database. It measures from navigation to paint and enabled clock controls, draw calls per second and click to next frame. Leave the window unobstructed while it runs. This excludes Windows host startup.
- `node scripts/performance.mjs --soak` samples retained JavaScript heap after garbage collection and DOM counts once per minute for 30 minutes. This excludes native and GPU memory.

The source audit keeps theme colours in tokens. Black and white in accent calculations select readable text. Starter subjects and the planner use editable colour data. The video surface and picture tint use black. The volume track uses a solid gradient sized to the filled percentage. Randomness in sound playback varies samples, rate, offset and overlap. Small relative units are for dimensions, tracking and motion. The smallest text is 12 px at the default scale.

The desktop application and web app share the React workspace. Verification uses temporary Edge profiles, test IndexedDB databases and a separate WebView2 verification build. Never point reset tests at a personal profile.

| Area                         | Issue found                                                                                                               | Implemented behavior                                                                                                                                                        | Verification                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Today and Focus              | Historical drill-downs required extra navigation. Discard had no record recovery.                                         | Timeline blocks open originals. Discarded intervals stay together in Trash. An elapsed interval never includes a pause.                                                     | Engine, management and Edge management checks                                                                                                      |
| Timer recovery               | Stale controls could start a second run or discard a different timer. A sleeping stopwatch could run overnight.           | Compare timer identity and state before transitions, check database revision, cap countdown, review gaps and pause on backward clock changes.                               | Engine tests and Edge reload of a running timer                                                                                                    |
| Library                      | No subject deletion, transfer or project appearance controls                                                              | Three subject dispositions, independent projects, relationship checks, details, ordering, archiving and inline rename                                                       | Management tests for each disposition and Edge transfer, restore and rename                                                                        |
| Planner and events           | Recurrence could leave a dangling successor. No batch management.                                                         | Task hierarchy and recurrence validation, event scheduling, selection, bulk assignment, priority, date and status changes                                                   | Engine recurrence and cycle tests, Edge task archive, restore and calendar event                                                                   |
| Time log                     | Full durations inflated date-filter totals. Batch edits broke paused session groups.                                      | Clip displayed intervals, edit underlying records, preserve group IDs, suggest a free interval, merge only contiguous compatible entries                                    | Engine midnight, DST and overlap tests and Edge split, merge, undo and redo                                                                        |
| Calendar, reports and goals  | Planned rows could include archived work. Streaks, goals and analytics could not be reset separately.                     | Apply common visibility rules. Recalculate from timestamped activity and independent reporting and streak start points. Store named goals and milestones.                   | Engine aggregation, ten-year synthetic history, reset tests, Edge goal creation and navigation                                                     |
| Labels and saved items       | Topics and tags were free text only. Saved items often had a remove button only.                                          | Shared library uses the original underlying records. Tag and topic changes update existing uses. Named presets, views, habits, profiles and saved media support management. | Management label tests, Edge preset creation and inline edit                                                                                       |
| Sound and wallpapers         | Custom files could disappear between a metadata write and a media write. Removing a station could leave stale references. | Commit files and metadata together, retain media in Trash and snapshots, repair playlist and favourite references and preserve built-in assets.                             | Media and station tests, recovery, wallpapers, audio, radio, player, fullscreen and PiP browser suites                                             |
| Backup and reset             | Older exports omitted files. Recovery and imports used different paths. No scoped resets.                                 | Checked JSON envelope, legacy migration, snapshots, optional Trash expiry, scoped cleanup, CSV exports and confirmed factory reset                                          | Fake IndexedDB rollback, malformed data, media checksum, recovery screen with damaged main record, both reset types in Edge                        |
| Cross-window changes         | A stale editor or undo stack could overwrite a later revision.                                                            | Serialized commits, revision check in transaction, close stale editors and load the committed history cursor                                                                | IndexedDB stale revision check                                                                                                                     |
| Undo and redo                | Restart, starting a timer or replacing media erased history.                                                              | Store inverse record changes, edited media and a revision-checked cursor with the workspace. Preserve later timer intervals when replaying edits.                           | Branching, depth limit, coalescing, file rollback, timing, stale revisions, Edge and native process restarts                                       |
| Playlists                    | Playback required choosing every track.                                                                                   | Drag to order local tracks, piano, streams and embeddable stations. Auto-advance, skip failures, time live stations, pause, repeat and resume the last track.               | Edge playback of WAV files, controlled stream failure, pause, previous, next, timeout, repeat, stop, export and phone layout                       |
| Large libraries and recovery | JSON required base64 in memory. Interrupted cleanup could leave cached data. Restore rejected some saved timers.          | Binary archives use checksums for the manifest and each 4 MiB media chunk. Resume pending cleanup at startup. Check the current timer before importing.                     | Damaged and truncated archives, extra bytes, pending cleanup, hourly snapshots, Windows browser import of media with a running timer and re-export |
| Partial recovery             | Separately deleted parents could lose links to their children.                                                            | Retain pending assignments, preserve newer edits, restore individual rows from compound deletions.                                                                          | Four order permutations, selective restore, modified assignments and full group recovery                                                           |
| Planning and follow-up       | Reminder offset was lost. Earlier reflections and check-ins were inaccessible.                                            | Weekday and monthly repeats with end dates, bulk complete, reopen, duplicate nested tasks, and browse history.                                                              | Month-end, leap year, cycle, weekend, reflection undo, habit dates and bulk completion checks                                                      |
| Reporting                    | Days before an analytics reset still depressed averages.                                                                  | Clip the report calendar, filter by tag, project and task, edit tags in batches.                                                                                            | Cutoff, reversed dates, effective project merge, filtered total, CSV and JSON checks                                                               |

## Focus checks

- `tests/upgrade.test.mjs` covers defaults, old scene mappings and stored preferences. The browser backup suite imports the historical 1.4.0 fixture. Keep its original version label.
- Check the still scenes and previews in the screenshot passes separately from animation, clock changes and audio. The offline runner includes ticking across tabs, keyboard and contrast modes, dialogs, journeys, motion and full screen. Run `npm run screenshots` for the eight guide and README images using invented history.
- In Windows verification, check automatic and manual Mini, dismissal, return to the workspace and radio handoff. The video fixture uses borderless full screen. Exclusive full-screen games can hide the timer.

## Session view

A paused session is stored as several active segments that share a session ID (`group`). Grouping these segments for display requires no change to their stored shape. Lists combine segments through `sessions()` in `src/analysis.ts`, which counts pauses and sums active time, and `completed()` leaves a running or paused timer out of the lists. `tests/sessions.test.mjs` checks properties 1 to 6 with a seeded generator. The paused-session case in `tests/workspace-browser.mjs` covers the grouped Time log, the Session dialog and the Progress Sessions tab in Edge.

## Workflow references

The time log follows the selection and editable-entry patterns described by [Toggl Track](https://support.toggl.com/en-us/article/tracking-time-in-list-view-1pt3xo2/) and [TrackingTime](https://support.trackingtime.co/en/articles/8503594-delete-time-entries). Task selection and hierarchy were compared with [Todoist](https://www.todoist.com/help/todoist/features/add-or-manage-multiple-tasks-in-todoist-PcPoskdUp) and [Apple Reminders](https://support.apple.com/en-gb/guide/iphone/iph82596cb20/ios).

## Reproduce the checks

Run `npm run typecheck`, `npm run format:check`, `npm run build` and `npm test`. `node --test tests/server.test.mjs` checks the server and Windows version against the package. `npm run test:browser` covers the offline suites. The full set is below. Live radio and pop-out tests require working external playback providers.

```powershell
node tests/playlist-browser.mjs
node tests/workspace-browser.mjs
node tests/management-browser.mjs
node tests/recovery-browser.mjs
node tests/browser-backup.mjs
node tests/wallpapers-browser.mjs
node tests/studio-browser.mjs
node tests/studio-browser.mjs --radio
node tests/player-browser.mjs
node tests/pip-browser.mjs
node tests/fullscreen.mjs
& .\desktop\build.ps1 -Verify
foreach ($stage in @('--edit','--undo','--redo')) {
    $run = Start-Process -FilePath .\tmp\Verify.exe -ArgumentList @('--management',$stage) -WindowStyle Hidden -Wait -PassThru
    if ($run.ExitCode -ne 0) { throw 'Verification failed. See tmp/native.log' }
    Get-Content -LiteralPath tmp/management-smoke.log
}
```

Run the native Mini and radio checks below before packaging. Check that the old executable is backed up and The Stoic is closed. The following commands replace the executable in the repository and verify the embedded files without opening the app. Run them only for an authorized release build.

```powershell
& .\desktop\build.ps1
& .\desktop\verify-package.ps1
```

## Boundaries

- Recorded times use absolute timestamps. Changing device timezone changes local day groupings. Planned events use local calendar dates and times. The tests simulate elapsed time and DST, without physically hibernating or interrupting power to the computer.
- Trash groups restore together or individually. Station, mix and shared label groups stay together to preserve changes to shared lists. A restore that would create an overlap, cycle or duplicate unique key is rejected. If the parent was permanently purged, restored children remain independent.
- The most recent 100 edits persist on the device. Import, reset, explicit history clearing, Trash expiry and permanent deletion clear undo and redo. Playback, automatic rotation and clock transitions stay outside the stack. Completed time, previously saved notes and discarded timer intervals can be managed in Time log and Trash.
- Workspace backups include saved files, Trash and preferences. Local snapshots and the edit history stay on the originating device. The JSON exporter still materializes base64. Use the binary archive for larger libraries. Both formats need adequate free storage.
- App-owned records and media commit together in IndexedDB. Browser cache and player-placement cleanup run separately with a retry marker. The installed shell and built-in assets are retained. Third-party sign-ins and independent files are outside workspace reset.
- Built-in media remains read-only. Save a temporary queue as a playlist to keep its files. The app remembers the last playing playlist track and starts quietly on launch. Provider availability, autoplay permission and YouTube visibility rules can affect playback. Live tests check embed readiness, not every second of a broadcast.

## Native windows and live radio

The verifier completes first use in fresh profiles, including after each Mini reset. Management follows **Settings → Your data → Data and storage**. Radio opens **Sound → Open Sound Studio → Radio**. Run `tmp\Verify.exe --fullscreen` to check the frame, idle controls during a running timer and restoration from normal and maximized windows.

From the repository root, after the verification build, run `tmp\Verify.exe --mini` on an interactive Windows desktop. It uses a temporary Edge profile, a maximized window and a local video in borderless full screen. Add `--notepad` with Notepad closed to include the text editor. Leave the desktop idle until `tmp/native.log` says `PASS mini`. Run `node tests/pip-browser.mjs --offline` for browser and radio handoff checks without YouTube.

The native radio run (`tmp\Verify.exe` with no arguments) depends on live YouTube and on window focus. It sometimes stops with "YouTube is taking too long" or "Not docked". Rerun it, and do not use the desktop while it runs. The `--management` stages do not use the network.
