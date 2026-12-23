# Security policy

## Supported versions

Only the latest release receives fixes.

## Reporting a vulnerability

Please do not open a public issue. Use **Security → Report a vulnerability** on the GitHub repository to send a private report. Include the version, steps to reproduce and the likely impact. Do not include your own workspace backup.

This is a volunteer project. Expect an acknowledgement within about two weeks. There is no bug bounty.

## What is in scope

- The web app, the local server (`server.mjs`) and the Windows host (`desktop/`).
- Crafted backup or archive files that run script, escape validation or destroy data.
- Ways for a web page or embedded frame to reach the desktop host or local data.

## Known limits

- The Windows executable is unsigned.
- Workspaces and backups are not encrypted. Anyone with access to your user account can read them.
- YouTube and custom streams are third-party content.
