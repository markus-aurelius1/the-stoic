# The Stoic 2.7 · Revision

## Getting started

Choose an existing task in Focus and study as usual. Finish the timer or let a countdown end. A saved session of at least one focused minute opens a topic. A task may be complete and still be worth revisiting. General focus, calendar events and time without a task ID stay in the ordinary time log.

Open **Revision** for the queue. Select a title for its history or **Revise** to start Focus. Finish the current timer before starting a new revision. A short countdown under three minutes becomes five minutes for this action. To correct a classification, expand the session in the topic timeline. Use the session editor to change its recorded times.

- **Defer** moves the opportunity one day later. **Dismiss** hides the current suggestion until reset or a qualifying revision. **Archive topic** hides the topic from active recommendations and coverage. Find these topics in the library.
- **Schedule a revision** chooses a date shown in Calendar without creating planner work. The optional forecast is under Calendar → Filter.
- **Active subjects** controls which subjects appear in the queue, summary and forecast. Inactive subjects remain available in the library. Learning analytics can include their history.
- **Revision settings** controls the milestones and an optional daily in-app summary. The summary waits for a break in focus while the app is open.
- **Tasks** needs only a name. The exam initially follows the subject. Expand the options for tags, repeats and parent tasks. Existing priority, topic, estimate and calendar information survive edits.

## Recognition

| Activity                                           | Treatment                                                                                                          |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| First eligible saved task session                  | Opens the topic and starts its schedule                                                                            |
| Further sessions on that day                       | Add focus time without advancing the schedule                                                                      |
| Ordinary focus on a later day                      | At least five effective minutes, at least six hours since the previous anchor and at least 80% of the intended gap |
| Older history without classification metadata      | At least ten minutes, six hours apart and on or after the suggested date. Shown as inferred                        |
| Revision started from the queue or marked manually | At least three effective minutes on a later day                                                                    |
| Other follow-up study                              | Adds learning time without advancing a stage                                                                       |

The anchor is the initial session or the latest qualifying revision. The last occupied local day of a session determines its date. A timer spanning midnight still counts once. The next session must start on a later calendar day to advance. Pauses do not add time. Reset timers move to Trash. The optional inactivity cutoff uses the last input in the app, so leave it off for long periods of reading away from the keyboard. The app cannot identify attention from a running clock.

Default milestones are days 1, 3, 7, 15 and 30. Gaps are 1, 2, 4, 8 and 15 days. Revising on days 1, 3 and 10 makes day 18 the next opportunity. A late revision advances a single stage. The long schedule adds days 60, 90 and 180. Schedule edits change the next gap while preserving the earlier schedule for historical classification.

## Reading the data

The queue prioritises chosen dates, then substantial topics left for 30 days or more, earlier dates, longer absences, fewer revisions and more study time. It shows eight recommendations per page. The library groups by exam, subject and direct parent. Each topic contributes its own focus time once.

Coverage counts active topics with a completed milestone or an outstanding milestone that has reached its date. A topic is covered if the latest qualifying milestone was completed by its suggested date and no new milestone has come due. Deferral and scheduling do not change this historical benchmark. Subjects without eligible topics show a dash.

The period chart splits the actual timer segments at local date boundaries. A revisit is another session on a previously studied topic. An interval measures calendar days between anchors. The forecast includes one next opportunity per active topic and excludes dates already scheduled by the user. Estimates use the median of at least two recorded revisions. These are descriptions of activity and timing. They cannot measure mastery.

## Data and upgrades

The first load rebuilds the learning history locally from validated saved segments. Stable task identifiers and recurrence links keep topics distinct. A recurring series uses its latest available task as the label. Duplicate tasks begin independent histories. Orphaned time kept after task deletion remains in Sessions with no recommendation. Restoring the task and links from Trash reconnects the history.

Backups include revision preferences, corrections, schedule changes and the knowledge index. Imports rebuild the index from validated records. The existing IndexedDB revision check, undo frames and snapshots remain in use. Old versions cannot interpret the new fields. Export a full backup before downgrading.

## Design references

- [Cepeda et al., Spacing effects in learning](https://pubmed.ncbi.nlm.nih.gov/19076480/) informed the choice to make spacing adjustable. The thresholds above are product defaults.
- [Anki statistics](https://docs.ankiweb.net/manual/stats) informed the separation of actual intervals and future opportunities.
- [Moodle analytics](https://docs.moodle.org/310/en/Analytics) informed the distinction between historical reporting and suggestions.
- [Linear filters](https://linear.app/docs/filters) informed the compact, shared filter controls.
