# Contributing

Thank you for helping. Small, focused pull requests are easiest to review.

## Set up

You need Node.js 24 or newer. On Node 22 the storage tests fail, because copying a file into the test database drops its name. Browser tests also need Microsoft Edge (or set `STOIC_BROWSER` to another installed Playwright Chromium channel, such as `chrome`).

```powershell
npm ci
```

```powershell
npm run dev
```

The dev server runs at <http://127.0.0.1:5173> with its own separate workspace.

## Before you open a pull request

| Command                                         | What it checks                                                  |
| ----------------------------------------------- | --------------------------------------------------------------- |
| `npm run format`                                | Applies Prettier                                                |
| `npm test`                                      | Unit and storage tests                                          |
| `npm run build`                                 | Type check and production build                                 |
| `npm run test:browser`                          | Offline end-to-end and accessibility suites (build first)       |
| `npm run test:radio`, `test:player`, `test:pip` | Live YouTube behaviour. Needs internet, so CI does not run them |
| `.\desktop\build.ps1`                           | Windows executable (Windows only)                               |

## Rules that protect users

- **Never lose data.** Schema changes need a migration in `src/model.ts` and a test that loads an older workspace (`tests/upgrade.test.mjs`).
- **Stay local.** No telemetry, accounts or new network requests without discussing it in an issue first.
- **Keep it accessible.** Controls need a name that includes their visible text, keyboard access and visible focus. Respect reduced motion.
- **Licence every asset.** Add the source and licence to `ASSETS.md`. No material you do not have the right to redistribute.
- **No personal data** in fixtures, screenshots or issues. Regenerate screenshots with `npm run screenshots`.
- Keep the Content Security Policy in `server.mjs`, `vite.config.ts` and `public/radio-window.html` in step.

## Good places to start

See [docs/ROADMAP.md](docs/ROADMAP.md). Comment on an issue before starting something large.

AI-assisted contributions are fine. You are responsible for understanding, testing and having the right to submit what you send. By contributing you agree your work is released under the MIT licence.

## Releasing (maintainers)

1. Update the version in `package.json`, `package-lock.json` and `desktop/Launcher.cs`, and add a `CHANGELOG.md` entry.
2. Push a tag such as `v1.4.0`. The release workflow builds the files and creates a **draft** release.
3. Try the files, then publish the draft.
