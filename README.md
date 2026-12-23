# The Stoic

A calm study timer, planner and time tracker that keeps your data on your own device. No account, no telemetry, no subscription.

![Focus Studio with a Pomodoro timer over an illustrated evening study](docs/screenshots/focus-studio.jpg)

## What it does

- **Focus timers:** Pomodoro, stopwatch, countdown, deep work, Flowtime and exam practice. Timers survive reloads and sleep.
- **Planning:** tasks, subjects, projects, a board, a calendar and recurring events.
- **Time log and analytics:** edit any session, filter, chart, and export CSV or JSON.
- **Goals:** daily, weekly and monthly targets, streaks with rest days, habits and reflections.
- **Sound Studio:** layered field recordings, generated noise, piano, your own files, and an optional YouTube radio.
- **Your data:** stored in your browser's IndexedDB, with undo and redo, Trash, rolling snapshots and full backups.

| Today                                                               | Analytics                                                      |
| ------------------------------------------------------------------- | -------------------------------------------------------------- |
| ![Today dashboard](docs/screenshots/today.jpg)                      | ![Weekly focus analytics](docs/screenshots/analytics.jpg)      |
| **Sound Studio**                                                    | **Wallpapers**                                                 |
| ![Eight illustrated soundscapes](docs/screenshots/sound-studio.jpg) | ![Animated wallpaper gallery](docs/screenshots/wallpapers.jpg) |

Screenshots use invented demo data.

## Install

### Windows app

1. Download `TheStoic-<version>-win-x64.exe` from the repository's Releases page.
2. Check it against `SHA256SUMS.txt`:

   ```powershell
   Get-FileHash .\TheStoic-1.4.0-win-x64.exe -Algorithm SHA256
   ```

3. Run it. It needs the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), which Windows 11 includes.

The executable is **not code-signed**, so Windows SmartScreen will warn you. If you prefer not to run an unsigned program, build it yourself or use the web version. App files and your workspace live in `%LOCALAPPDATA%\The Stoic`.

### Web version (Windows, macOS, Linux)

Download `the-stoic-<version>-web.zip`, unzip it, and with [Node.js](https://nodejs.org) 22.18 or newer run:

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

Your timers, tasks, notes and imported files stay on your device. The app has no analytics and no server of its own. It contacts the internet only when you play a YouTube station or a stream address you added. YouTube then applies its own terms, cookies and advertising. Backups and browser storage are not encrypted by the app.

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

Code and original artwork: [MIT](LICENSE). Audio, fonts and libraries keep their own licences, listed in [ASSETS.md](ASSETS.md). Piano music by Kevin MacLeod (incompetech.com), CC BY 4.0.
