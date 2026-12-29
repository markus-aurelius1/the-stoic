# The Stoic 2.3.0 verification

Windows x64, 29 December 2026. Verification used invented data and isolated Edge and WebView2 profiles. The real profile and its history remained closed.

## Study music

- Type checking, formatting, the offline build and 170 unit tests passed. The asset tests checked file hashes, lengths, DC offsets, peak headroom and quiet seams on the seven clock loops. [Sound Studio](../SOUND.md) and the [manifest](../src/acoustics.json) document the source and processing of the recordings.
- The renderer ran each of the five scores for 180 simulated seconds at 22.05 kHz. Each used a fixed 24-voice pool. Peak absolute samples ranged from 0.51 to 0.64. Each run took 0.79 to 1.32 seconds of wall time. These offline measurements exclude the rest of WebView2 and the Windows mixer.
- The browser tests exercised all eight ambient scenes, crossfades, offline playback, clock previews, independent transport, solo and mute, mix recall, playlist changes, and restoration. The new generated arrangements use the same audio context as the other local layers.
- Early tests exceeded the 15 ms clock tolerance. The Mantel clock recording was aligned, and startup calibration and drift correction were added for changing Windows audio queues. The final Edge analyser run measured the tick 6.36 ms early at start, 1.39 ms early on timer resume and 1.84 ms early after audio suspension. A second tab took over only after the original closed. These are timestamp estimates on one device. Other recordings preserve their mechanical cadence.

## Timer and integration

- All 15 offline browser suites passed across the consolidated run and targeted reruns. The recovery test now applies its simulated seven-minute absence only on startup. The offline picture-in-picture check distinguishes the completion pulse from the progress transition. It passed across all six appearances, including radio handoff.
- The native verification host passed management, fullscreen and mini timer scenarios. It checked the audio signal and a single audio context with the widget closed or minimised, the main window minimised and the timer paused. Volume round trips, placement, pinning, mode changes and focus return passed.
- Paused segments produced one session. A simulated 31-minute sleep produced one capped 25-minute entry. Stopwatch recovery, midnight boundaries and backup restoration passed. The browser checks covered 73 dialogs in each of six themes, keyboard operation, narrow layouts and reduced motion.

## Scope

One physical display at 125% scaling was available. Additional geometry and DPI cases were simulated. These checks do not establish long-duration resource use, physical multi-monitor handoff, acoustic latency through all output devices or live YouTube availability. The offline player checks use a simulated video provider. The built-in music and recorded clocks play locally.

## Packaging

The launcher and versioned Windows build each verified against 67 application files and 11 dependencies and notices. The installer updated an isolated 2.2.0 fixture twice. Both runs removed the obsolete versioned executable, wrote the expected version and matched the new launcher hash. The old mini-window preferences and files in Profile, Backups and app remained intact. Verification mode skips real shortcuts and application launch. The top-level launcher and installer match the [release hashes](../release/SHA256SUMS.txt).
