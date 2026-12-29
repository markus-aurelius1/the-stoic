# Calendar and Windows upgrade, 2.2.0

The root cause was `minute(entry.end) || 1440`: an endpoint in the first minute of a date became the end of that day, with second-level precision discarded. Daily analytics already projected sessions across local midnight correctly. The grid now consumes clipped timestamp intervals rather than guessing dates from clock values.

Saved records are not migrated, split, duplicated or rewritten. Calendar slices retain entry IDs and session groups. Paused segments retain their gaps. Calendar cards open the full original record; the existing edit, revision, undo and recovery mechanisms remain in use. Reports, daily goals and streaks continue using `inRange` and `daily`, the same local boundaries as the calendar.

Day and week grids scale the actual elapsed length of each local day into its column. On DST transition dates, a 23/25-hour day label and per-column clock/offset ticks distinguish missing and repeated hours. Ordinary days use the familiar 24-hour scale. Dates follow the computer's current timezone, as elsewhere in the app; changing timezone reprojects timestamps without altering history. Planned durations are elapsed minutes, including across clock changes.

The calendar retains Year, Timesheet, filtering, manual records, recurring tasks and mobile timelines. Month cells open a day, with subject-coloured previews and an overflow count. Page Up and Page Down navigate periods. Grid zoom offers compact and expanded hours. Very short sessions have a minimum visible card size; overlap lanes reserve that visual space without increasing recorded time. Drag operations change plans through existing revision checks; recorded sessions are edited explicitly.

## Design references

Research informed the date hierarchy, view switcher, quiet event surfaces, detail editing, and density controls:

- [Apple Calendar: navigation and views](https://support.apple.com/en-asia/guide/calendar/icl1010/mac)
- [Apple Calendar: visible hours](https://support.apple.com/en-ie/guide/calendar/icl28064/mac)
- [Fantastical: calendar views and summaries](https://flexibits.com/fantastical/help/calendar-views)
- [Notion Calendar: settings and hour zoom](https://www.notion.com/help/notion-calendar-settings)
- [Toggl Track: calendar entries and editing](https://toggl.com/blog/calendar-view-feature)

## Identity assets

`public/icon.svg` is the editable geometry master. `assets/identity/hourglass-master-2048.png` is the high-resolution raster master. `public/stoic.ico` contains 16, 20, 24, 32, 40, 48, 64, 128 and 256 pixel images. `node scripts/build-identity.mjs` regenerates all resources consistently. The mark uses a graphite enclosure, warm silver frame and muted amber sand. This is original vector artwork inspired by the hourglass concept supplied by the user.

## One-click install/update

Close The Stoic and double-click `The Stoic Setup.exe`. It installs to `%LOCALAPPDATA%\The Stoic\The Stoic.exe` and creates or refreshes Desktop and Start menu shortcuts with the new icon. It uses the same existing WebView profile and origin. The installer refuses to replace a running application. The executable is installed atomically with a temporary rollback copy. Staged package extraction replaces only the app directory; an interrupted directory swap is recovered at next launch. Old extracted binaries and assets disappear with the replaced app directory. Superseded version-named launchers in the install directory are removed only after successful executable replacement. Unrelated files, archives, profiles, snapshots and user media are retained.

This release is unsigned. The existing WebView2 Runtime requirement remains. Windows can cache an older taskbar pin; unpin the old shortcut and pin the refreshed Desktop or Start menu shortcut if necessary.

Build: `npm run build`, `desktop/build.ps1`, then `desktop/build-installer.ps1`. `scripts/package.ps1` also creates the web archive and checksums. Installer verification accepts `--verify-install <Source/tmp/isolated-directory>` and skips real user paths, shortcuts and app launch.
