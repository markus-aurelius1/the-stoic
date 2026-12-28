# Changelog

## Unreleased

### Changed

- Focus keeps the start and pause buttons in place. Selected sections are clearer, task cards fit narrow screens, and Time log and Progress open faster with years of history. Snow stops drawing when the page is hidden.

- Search across seven settings sections, choose an appearance on first use and open shortcuts from About. Phone dialogs fill the screen. Recovery now explains how to restore a backup when there are no snapshots.

- Today now opens Focus when you start a task. Tasks has saved project and tag filters, Calendar distinguishes planned and recorded time, and Time log groups sessions by day. Progress brings reports and goals together and shows 90 days of focus in This season.

- The radio always shows the timer below the video. Start or pause your session there and use More for YouTube controls.

- The mini timer follows running and paused sessions across Windows apps. In supported browsers, Start opens Picture-in-Picture. You can turn this off in Settings.

- Focus now offers 185 quotes matched to the timer or all 1,000 sourced quotes, with a shared shuffle order and adjustable timing.

- Focus now has editable numerals, snow that settles above the minutes and hours, a clock display, and in-place completion choices. The tools fade while you work.

- Focus now opens with Snowfall in new workspaces. Backdrop offers seven drawn scenes and imported images, with a progress bank behind the timer. Older workspaces and backups now use the new backdrops. Imported images, videos, adjustments and saved environments carry over.
- Sound Studio and radio use text lists. The app has a new icon.

- Six appearances now cover the workspace, controls and dialogs. Each preview shows the clock and accent. Custom colours adjust for contrast.
- Progress brings Reports and Goals together. On phones, More opens Calendar and Time log. The Focus link shows the running timer on other pages.
- Snow stays on Focus. The app remembers its background colour for startup.

### Fixed

- A paused and resumed session now shows as one session with its active time and pause count, instead of one row per segment.
- A running or paused timer stays out of the Time log and session lists until you stop it. Its time still counts live in Today, goals and charts.
- The Time log groups sessions by subject and shows each subject's cumulative time.
- Opening a paused session shows a Session dialog that lists its segments, so each one can be edited.
- "Longest" sorts by session, and Reports printouts list one line per session.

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
