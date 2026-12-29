# The Stoic 2.6.0

Close The Stoic and run **The Stoic Setup.exe** to upgrade the Windows app. The installer uses the existing per-user location and refreshes the Desktop and Start menu shortcuts. For a portable launch, use **The Stoic.exe**. Both launchers use the same Windows workspace.

## What changed

| Area                    | Design decision                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Focus                   | Inter’s tabular numerals keep the time steady. A fixed scale marks session progress. The subject and timer settings sit next to the clock.                                      |
| Mini timer              | One 404 × 108 window replaces both former layouts. Drag the clock to move, resize from the right edge, and use the headphones for audio or the ellipsis for window preferences. |
| Today and planning      | Select a day for details, add tasks by button or Enter, start a subject from Projects, or jump to the current time in Calendar.                                                 |
| Progress                | Explore values in charts, compare periods and step between dates in session history. Shared colors distinguish time, the current moment and completed goals.                    |
| Sound and scenery       | Check levels while mixing and browse adjacent seasonal landscapes before applying one.                                                                                          |
| Navigation and settings | The workspace menu, command search, grouped settings, keyboard focus and consistent controls carry across the six appearances.                                                  |

The design review drew on [Apple’s typography guidance](https://developer.apple.com/design/human-interface-guidelines/typography), [Linear’s interface redesign](https://linear.app/now/how-we-redesigned-the-linear-ui), [Things’ approach to planning](https://culturedcode.com/things/features/) and [Inter’s type specimens](https://rsms.me/inter/).

## Verification

- TypeScript, formatting, 177 unit tests and contrast checks across six appearances with both background options passed.
- All 17 offline browser suites passed across the main run and targeted rerun. The task test now checks six parsed fields and one submit button separately. The dialog suite covered 73 cases in each appearance.
- The browser Picture-in-Picture suite passed on retry. It covered radio handoff, the six mini-timer appearances, opt-out, hidden windows and playback controls with an offline player fixture.
- Windows checks covered planning, progress, 4K seasonal graphics, switching to Edge and borderless video, full screen from normal and maximized windows, and the mini-timer at 125% display scaling. The interactive verifier needed foreground activation. The completed run passed, including legacy preferences, pinning, opacity, audio, pause, session completion and simulated sleep.
- Both packaged launchers matched all 149 app files and 11 desktop dependencies and notices. Setup passed an isolated upgrade from 2.5.0 and a repeat installation with sample profile, backup and window preferences intact.

Testing used temporary profiles. The installer test skips live shortcuts and launch. Live streaming services and a physical second monitor were outside the test environment. The web build emitted a size advisory for the 505.6 kB main JavaScript bundle.
