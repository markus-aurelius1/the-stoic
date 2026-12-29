# Backdrops and app icon

Focus draws Snowfall, First snow, North wind, Lamplight, Night rain and Stars with the WebGL2 renderer in `src/snow.ts`. Plain uses the background colour. The same renderer draws the previews. When WebGL2 is unavailable the timer works against the plain background.

The six appearances use colours from `src/tokens.css`. Snow gathers on changing digits and a bank rises as the session progresses. Reduced motion keeps the scene still. Leaving Focus or hiding the window stops the animation. The first-run appearance chooser also previews snow.

Version 2 replaces the illustrated wallpaper collection with drawn scenes. Older scene selections are mapped during restore, including saved environments. Sound Studio and radio use lists in place of cover artwork.

Imported images and videos stay in IndexedDB on the device. The app keeps the original file, applies framing and colour adjustments at display time and includes the file in full backups. Clearing old wallpaper downloads does not affect imported files.

The app icon comes from the project’s vector design in `public/icon.svg`. Sharp renders the 192 and 512 pixel PNGs from that file. The Windows build reads the 192 pixel version.

Run `npm test` to check the icon sizes, rotation and migration. After `npm run build`, run `node tests/wallpapers-browser.mjs` to check rendering, motion, offline use, imports and saved environments in Edge.

## Hourglass identity (2.2.0)

The original graphite, warm silver and amber hourglass is authored as vector geometry in `public/icon.svg`. `scripts/build-identity.mjs` produces the 2048px master, PWA resources and the nine-resolution Windows ICO. Editable and raster masters live in `assets/identity`. The application host, mini window, installer, shortcut and web identity use these same assets. Licensed with the project under MIT.

## Backdrop Studio (2.4)

Each season has four 3840 × 2160 photos, a new native 1672 × 941 study painting and a procedural 3840 × 2160 print. See [credits](public/scenery/credits.md). The gallery uses 520 px thumbnails, larger previews for the selected scene and full 4K photos only when applied. All scenery ships locally and is included in the offline shell cache.

The image pass samples the original through scene-specific foliage, water and window masks. A periodic noise texture drives wind, mist and moving light. A second instanced pass draws airborne particles with local depth, projected rotation and wind. Monsoon adds refractive beads or expanding ripple rings where appropriate. The renderer releases its context on unmount and falls back to the source image without WebGL2.

StudyStream’s [focus rooms](https://www.studystream.live/focus-room), [LifeAt spaces](https://lifeat.io/feature/virtual-spaces) and [Lofi](https://lofi.co/) informed the separation of a quiet workspace from optional audio. [Apple’s wallpaper settings](https://support.apple.com/en-gb/guide/mac-help/mchlp3013/26/mac/26) informed the light choices. The [water](https://docs.wallpaperengine.io/en/scene/effects/effect/waterwaves.html) and [foliage](https://docs.wallpaperengine.io/en/scene/effects/effect/sway.html) design notes from Wallpaper Engine informed the use of source-space masks.
