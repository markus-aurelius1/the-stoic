# Backdrops and app icon

Focus draws Snowfall, First snow, North wind, Lamplight, Night rain and Stars with the WebGL2 renderer in `src/snow.ts`. Plain uses the background colour. The same renderer draws the previews. When WebGL2 is unavailable the timer works against the plain background.

Imported images and videos stay in local storage on the device. The app keeps the original file, applies framing and colour adjustments at display time and includes the file in full backups. Clearing old wallpaper downloads does not affect imported files.

The app icon comes from the project’s vector design in `public/icon.svg`. Sharp renders the 192 and 512 pixel PNGs from that file. The Windows build reads the 192 pixel version.

Run `npm test` to check the icon sizes, rotation and migration. After `npm run build`, run `node tests/wallpapers-browser.mjs` to check rendering, motion, offline use, imports and saved environments in Edge.
