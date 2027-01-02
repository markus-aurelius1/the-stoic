# The Stoic 2.11.0

A calm study timer, planner and time tracker that keeps your data on your own device. No account, no telemetry, no subscription.

![Focus with a Pomodoro timer and Snowfall](docs/screenshots/focus-studio.jpg)

## What it does

- **[Subject time distribution](docs/PROGRESS.md#subject-time-distribution)** shows exactly where your time went. Filter by exam, paper, subject and date, then select a segment to open the sessions behind it.

- **[Answer writing](docs/PROGRESS.md#answer-writing)** tracks UPSC Mains practice. Open Progress → Analytics → Answer writing and press **+1** beside the paper you finished.
- **Backdrop Studio** brings 30 seasonal landscapes, studies and minimal prints to Focus alongside the original live backdrops. Press B and choose any season. [Explore the controls](docs/USER-GUIDE.md#backdrops).

- **Focus timers:** Pomodoro, stopwatch, countdown, deep work, Flowtime and exam practice. Timers survive reloads and sleep.
- **Focus screen** lets you type a duration, show the local clock, change the backdrop, add ticking and read quotes from nine books. The Windows mini timer follows you into other apps. Browsers that support Picture-in-Picture can open it when you start.
- **Planning:** tasks, subjects, projects, a board, a calendar and recurring events.
- **[Progress](docs/PROGRESS.md)** compares recorded time, tracks targets and shows personal bests. Open a year, month and day to edit sessions. Save analytical views and export CSV or JSON.
- **Goals:** daily, weekly and monthly targets, streaks with rest days, habits and reflections.
- **Study music** blends evolving instrumental pieces, field recordings, noise and mechanical clocks. Save mixes, play local playlists or choose an optional YouTube station. See [Sound Studio](SOUND.md).
- **Windows mini timer** shows the current session, remaining time and next break. Use the headphones for sound controls. Drag anywhere on the clock to move it, or drag the right edge to resize.
- **Daily agenda** opens in a separate Windows companion window. See your goal, study time, next task and due reviews. Open it under Settings → Timer.
- **Your data** stays in IndexedDB, with undo and redo, Trash, rolling snapshots and optional [folder backups](docs/USER-GUIDE.md#scheduled-backups).

![Windows mini timer](docs/screenshots/mini-timer.png)

| Today                                                       | Progress                                             |
| ----------------------------------------------------------- | ---------------------------------------------------- |
| ![Today dashboard](docs/screenshots/today.jpg)              | ![Study dashboard](docs/screenshots/analytics.jpg)   |
| **Sound Studio**                                            | **Backdrop**                                         |
| ![Sound Studio controls](docs/screenshots/sound-studio.jpg) | ![Backdrop choices](docs/screenshots/wallpapers.jpg) |

Screenshots use invented demo data.

## Install

### Windows app

For a one-click installation or update, run **The Stoic Setup.exe**. Close the app first. It installs the launcher per user, refreshes Desktop and Start menu shortcuts, and retains the existing `%LOCALAPPDATA%\The Stoic\Profile` workspace. The next launch replaces the extracted application as a whole, removing obsolete app assets. No administrator access is needed. See [calendar upgrade notes](docs/CALENDAR-UPGRADE.md).

**Upgrading from 1.4.0?** In the old app select **Settings → Data & Storage → Download media archive**. Save the `.stoic` file outside the app folder and close the app. The first launch of 2.0.0 upgrades the same local workspace even if you run the new file from another folder. See [backup and rollback](docs/USER-GUIDE.md#before-upgrading-on-windows).

1. Download `TheStoic-<version>-win-x64.exe` from the repository's Releases page.
2. Check it against `SHA256SUMS.txt`:

   ```powershell
   Get-FileHash .\TheStoic-2.6.0-win-x64.exe -Algorithm SHA256
   ```

3. Run it. It needs the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), which Windows 11 includes.

The executable is **not code-signed**, so Windows SmartScreen will warn you. If you prefer not to run an unsigned program, build it yourself or use the web version. App files and your workspace live in `%LOCALAPPDATA%\The Stoic`.

### Web version (Windows, macOS, Linux)

Download `the-stoic-<version>-web.zip`, unzip it, and with [Node.js](https://nodejs.org) 24 or newer run:

```powershell
node server.mjs
```

Open <http://127.0.0.1:4180>. On Windows you can double-click **Open The Stoic.cmd** instead. The server listens only on your own computer.

### From source

Development needs Node.js 24 or newer.

```powershell
git clone <repository-url> the-stoic
cd the-stoic
npm ci
npm run build
npm start
```

## Privacy

Your timers, tasks, notes and imported files stay on your device. The app sends no usage reports. The web version runs a server on your own computer. It contacts the internet only when you play a YouTube station or a stream address you added. YouTube then applies its own terms, cookies and advertising. Backups and browser storage are not encrypted by the app.

## Status and limits

- Maintained by one person. It has not been through an independent security or accessibility audit.
- The interface is English only and dates use US formatting.
- One device at a time: there is no sync. Move data with a backup file.
- Browser tests run in Microsoft Edge. Other browsers may behave differently, and Picture-in-Picture depends on browser support.

See the [roadmap](docs/ROADMAP.md) for what comes next.

## Contributing

Bug reports, fixes, translations and accessibility feedback are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the [architecture overview](docs/ARCHITECTURE.md). Report security problems privately as described in [SECURITY.md](SECURITY.md).

## Documentation

[User guide](docs/USER-GUIDE.md) · [Sound Studio](SOUND.md) · [Artwork](ARTWORK.md) · [Verification matrix](docs/VERIFICATION.md) · [Design research](docs/RESEARCH.md) · [Changelog](CHANGELOG.md)

## Licence

Code and original designs: [MIT](LICENSE). Audio, fonts and libraries keep their own licences, listed in [ASSETS.md](ASSETS.md). Piano music by Kevin MacLeod (incompetech.com), CC BY 4.0.
