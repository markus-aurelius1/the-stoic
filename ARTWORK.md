# Backdrops and app icon

Focus draws Snowfall, First snow, North wind, Lamplight, Night rain and Stars with the WebGL2 renderer in `src/snow.ts`. Plain uses the background colour. The same renderer draws the previews. When WebGL2 is unavailable the timer works against the plain background.

The six appearances use colours from `src/tokens.css`. Snow gathers on changing digits and a bank rises as the session progresses. Reduced motion keeps the scene still. Leaving Focus or hiding the window stops the animation. The first-run appearance chooser also previews snow.

Version 2 replaces the illustrated wallpaper collection with drawn scenes. Older scene selections are mapped during restore, including saved environments. Sound Studio and radio use lists in place of cover artwork.

Imported images and videos stay in IndexedDB on the device. The app keeps the original file, applies framing and colour adjustments at display time and includes the file in full backups. Clearing old wallpaper downloads does not affect imported files.

The app icon comes from the project’s vector design in `public/icon.svg`. Sharp renders the 192 and 512 pixel PNGs from that file. The Windows build reads the 192 pixel version.

Run `npm test` to check the icon sizes, rotation and migration. After `npm run build`, run `node tests/wallpapers-browser.mjs` to check rendering, motion, offline use, imports and saved environments in Edge.

## Hourglass identity (2.2.0)

The original graphite, warm silver and amber hourglass is authored as vector geometry in `public/icon.svg`. `scripts/build-identity.mjs` produces the 2048px master, PWA resources and the nine-resolution Windows ICO. Editable and raster masters live in `assets/identity`. The application host, mini window, installer, shortcut and web identity use these same assets. Licensed with the project under MIT.
