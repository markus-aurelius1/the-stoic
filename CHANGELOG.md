# Changelog

## 1.4.0 (unreleased)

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
