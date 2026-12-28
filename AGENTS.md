# The Stoic 2.1

Work from Source, the Git repository. This is an offline-first study timer and planner.
React 19, strict TypeScript, Vite and plain CSS power the web app and Windows WebView2 host.
Use Node 24 or later and npm scripts. The parent path contains an ampersand.

## Data safety

- Use invented data and temporary profiles. Never launch a release build for testing.
- Keep the real workspace, browser profile and LocalAppData untouched.
- Write through save or change. Keep revision checks, undo history, snapshots and recovery intact.
- Default new fields or make them optional. Test restoreData with older backups in tests/upgrade.test.mjs.
- Preserve timer identity and local date boundaries. Keep paused segments grouped.
- Keep backups, temporary work and executables out of Git. Do not push without authorization.

## Product

- main.tsx owns routing and timer reconciliation. FocusScreen and Recap share the same draft title.
- DayRibbon connects Today, Calendar, Sessions and the recap. Schedule edits plans only.
- ProgressPage routes Dashboard, Sessions, Analytics, Goals and Achievements.
- Keep figures derived in analysis.ts, progress.ts and pace.ts. Keep chart options local.
- Use tones.ts for subjects, ice for time, ember for now and streaks, pine for reached goals.
- Respect reduced motion, keyboard input, forced colours and narrow windows.

## Checks and release

- Run npm run typecheck, npm run format:check and npm test, then npm run build.
- Run npm run test:browser and node tests/pip-browser.mjs --offline using isolated profiles.
- Test contrast with the reference script beside a temporary copy of src/tokens.css.
- Regenerate demo images with npm run screenshots. Review phone and desktop layouts.
- desktop/build.ps1 -Verify creates tmp/Verify.exe. Use --management, --fullscreen and --mini.
- Before replacement, confirm the app is closed and back up both executables separately.
- Build with desktop/build.ps1 and validate both copies with desktop/verify-package.ps1.
