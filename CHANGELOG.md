# Changelog

## 2.11.0 — Focus and analytics

- Follow daily progress on the Focus landscape. Updated navigation, typography, controls and reduced-motion transitions extend through the planner, reports and companion views.
- Explore study time by exam, paper and subject. Paper is optional in subject settings. Older backups keep their history and open with no paper assigned.
- See session windows, changes against your usual pace, study patterns by weekday and hour, and comparisons across periods. Saved report layouts still work.
- Only finished tasks enter the revision queue.

- Record GS and CSAT results in Progress → Analytics → Prelims mocks or use **Ctrl K → Add mock**. Enter either the correct or incorrect count to see your marks immediately.
- Explore the Score map, compare subjects, check the CSAT margin and try different routes to a GS goal. The app remembers the last Analytics view on this device.
- Edit or delete a mock from the list and undo a change. Existing workspaces and backups open with no mocks and no GS goal.

## 2.10.0 — UPSC Mains answer writing

- Record a Sociology, GS or Essay entry with one click in Analytics. Correct, delete, undo or add earlier entries from the same view.
- Set a cumulative target and optional date. See the pace needed, projected finish, trajectory and milestones.
- Review volume by paper, rolling averages, consistency, coverage, personal records and an independent essay journal.
- Include writing events and target settings in existing workspace snapshots and backups. Older backups open with an empty writing history and a 500-answer target.

## 2.9.0 — Daily agenda and recovery

- Pause music and ambience with the timer, and bring them back when it resumes.
- List each sound once in Sound Studio: one card per clock, piano and generated music together under Deep Focus, and stations under Radio.
- Open a private daily agenda on Windows with goal progress, planned work and the review queue.
- Schedule verified folder backups with retention and preview workspace contents before restoring.
- Plan reviews and exam preparation, save Focus rituals, capture thoughts privately and replay study days.
- Full screen now stays on when you move from Focus to Today, Tasks or another tab. Press Esc to leave it from any tab.
- Line up the contents of opened sections under their labels, use one chevron for them everywhere, and give crowded Progress, Settings and Revision rows more room.
- Keep Focus lettering readable over bright or busy backdrops: each block switches between light and dark ink, with soft shade only where needed.

## 2.3.0 — Study music and floating timer

- Add five evolving offline pieces with sampled piano, harp and cello, seven recorded clocks, and an illustrated music library.
- Restore the last local mix paused. Adjust each layer, solo or mute it, and save the environment alongside existing playlists.
- Add expanded and compact Windows timer layouts with shared transport, volume, progress, break cues, pinning and remembered placement.
- Retain the single-click installer and earlier workspace, preferences and backup formats.

## 2.2.0 — Calendar and identity

- Correct midnight and sub-minute calendar positioning while preserving saved sessions and pause groups.
- Handle 23/25-hour days, half-hour timezone transitions and overnight plans.
- Refresh day/week/month layouts, collision lanes, zoom, summaries and month previews.
- Add the graphite hourglass identity and multi-resolution Windows icon.
- Add an embedded per-user installer and staged app replacement that retain the existing workspace.

## 2.1.0 - 2026-12-28

- Focus now carries an intention into a finish recap. Capture a task, extend a countdown, rate a session or continue on a stopwatch. Windows shows progress on the taskbar.
- The Day Ribbon connects plans and recorded sessions across Today, Calendar, Sessions and the recap. Quick add reads dates, times, estimates, priorities and tags.
- Dashboard compares today with your usual pace. Analytics groups time, subjects, timing and quality into four chapters. Zero columns now show a baseline mark.
- Goals adds time off, exam pacing and a weekly review you can save as an image. Subject colours adapt to each theme without rewriting saved choices.

## 2.0.0 - 2026-12-28

Before opening this version on Windows, use **Settings → Data & Storage → Download media archive** in 1.4.0. Keep the file if you may need to return to that version. Both executables use the same workspace.

### Changed

- The whole app has a new look: a charcoal default, large numerals, soft cards and pill controls across Today, Tasks, Calendar, Progress, Settings, Sound Studio and dialogs. All six appearances follow it. Your saved appearance stays as it is.

- Focus has split-flap cards with snow settling on top, a textured snowbank that rises as you work, and your streak, daily goal and sessions below the clock. New workspaces start with Dark and flip cards. Change the numerals in Backdrop.

- Progress is a dashboard with an animated streak card, study activity, months, best days and a year of focus. Analytics stacks study by subject, shows each week in ten-minute dots and compares periods. Achievements adds levels and 32 medals worked out from your saved sessions.

- Time log moved into Progress as Sessions, with a visual summary, subject bars for each day and new project, task and tag filters. Every editing, merging and bulk action is still there.

- Focus can tick like a wristwatch, pocket watch or mantel clock. Choose the volume and whether it ticks through breaks. Ticking starts off.

- Focus keeps the start and pause buttons in place. Selected sections are clearer, task cards fit narrow screens, and Sessions and Progress open faster with years of history. Snow stops drawing when the page is hidden.

- Search across seven settings sections, choose an appearance on first use and open shortcuts from About. Phone dialogs fill the screen. Recovery now explains how to restore a backup when there are no snapshots.

- Today now opens Focus when you start a task. Tasks has saved project and tag filters, Calendar distinguishes planned and recorded time, and Time log groups sessions by day. Analytics shows 90 days of focus in This season.

- The radio always shows the timer below the video. Start or pause your session there and use More for YouTube controls.

- The mini timer follows running and paused sessions across Windows apps. In supported browsers, Start opens Picture-in-Picture. You can turn this off in Settings.

- Focus now offers 185 quotes matched to the timer or all 1,000 sourced quotes, with a shared shuffle order and adjustable timing.

- Focus now has editable numerals, snow that settles above the minutes and hours, a clock display, and in-place completion choices. The tools fade while you work.

- Focus now opens with Snowfall in new workspaces. Backdrop offers seven drawn scenes and imported images, with a progress bank behind the timer. Older workspaces and backups now use the new backdrops. Imported images, videos, adjustments and saved environments carry over.
- Sound Studio and radio use text lists. The app has a new icon.

- Six appearances now cover the workspace, controls and dialogs. Each preview shows the clock and accent. Custom colours adjust for contrast.
- On phones, More opens Calendar. The Focus link shows the running timer on other pages.
- Snow stays on Focus. The app remembers its background colour for startup.

### Fixed

- A paused and resumed session now shows as one session with its active time and pause count, instead of one row per segment.
- A running or paused timer stays out of the Time log and session lists until you stop it. Its time still counts live in Today, goals and charts.
- The Time log can group sessions by subject and shows each subject's cumulative time.
- Opening a paused session shows a Session dialog that lists its segments, so each one can be edited.
- "Longest" sorts by session, and Progress printouts list one line per session.

## 1.4.0 - 2026-12-23

First public open-source release.

### Added

- MIT licence, asset licence inventory, contributor, security and conduct policies.
- CI, draft release, code scanning and dependency update workflows.
- Accessibility, local server and version consistency tests; screenshot and packaging scripts.

### Security

- Content Security Policy now travels inside the built pages, so the Windows app enforces it too.
- Developer tools are disabled in the released Windows app.
- The WebView2 SDK download is verified against a pinned SHA-256.
- The local server accepts only GET and HEAD, and explains a busy port.

### Fixed

- Spoken names of the Wallpapers button, full screen button and chart columns now include their visible text.
- A backup error message named a settings section that does not exist.
- Third-party notices now include Manrope and the WebView2 SDK.

### Changed

- Removed embedded album artwork from the three piano files and replaced it with a text credit.
