# The Stoic · Revision and daily planning

## Getting started

Choose an existing task in Focus and study as usual. Finish the timer or let a countdown end. A saved session of at least one focused minute opens a topic. A task may be complete and still be worth revisiting. General focus, calendar events and time without a task ID stay in the ordinary time log.

Open **Revision** for the queue. Select a title for its history or **Revise** to start Focus. Finish the current timer before starting a new revision. To correct a classification, expand the session in the topic timeline. Use the session editor to change its recorded times.

- **Defer** hides the opportunity until the next day. The due date stays the same. **Dismiss** hides the current suggestion until reset or a qualifying revision. **Archive topic** hides the topic from active recommendations and coverage. Find these topics in the library.
- **Schedule a revision** chooses a date shown in Calendar without creating planner work. The optional forecast is under Calendar → Filter.
- **Active subjects** controls which subjects appear in the queue, summary and forecast. Inactive subjects remain available in the library. Learning analytics can include their history.
- **Revision settings** controls the milestones and an optional daily in-app summary. The summary waits for a break in focus while the app is open.
- **Tasks** needs only a name. The exam initially follows the subject. Expand the options for tags, repeats and parent tasks. Existing priority, topic, estimate and calendar information survive edits.

## Recognition and dates

- One linked, saved Focus group of at least one minute starts a cycle. Paused parts retain their actual intervals. The last occupied local day determines the study date, including across midnight. A reset timer goes to Trash. Breaks and live time never open topics.
- Ordinary focus always adds learning time. It never resets a cycle or counts as a review. Old unclassified or automatic records give an estimated first date. Correct individual visits in the timeline or choose **Restart cycle** to begin from today without erasing history.
- Start a revision from **Revision** or **Today** on a later local day. A saved review with positive active time advances once. A second review on that day adds time only. **Mark reviewed** records offline work with no extra minutes or timer session. **Again tomorrow** repeats the stage tomorrow and leaves session quality unchanged. A completed cycle stays complete until restart or an extension to the milestones.
- The default dates are local days 1, 3, 7, 15 and 30 from initial study. For 1 January, that means 2, 4, 8, 16 and 31 January. Early and on-time reviews retain the calendar. Late reviews shift all remaining dates by the delay. A first review on 6 January moves the second date to 8 January. Missing many dates still produces one suggestion. Schedule changes apply to the next gap and preserve prior classifications.

## Today

**Up next** combines hard deadlines, lateness, upcoming exams and task priority. The preview uses the remaining daily focus goal and free intervals until local midnight. Time off and rest days have no flexible capacity. A session can move today's recommendation forward without marking its task done. Existing estimates and historical durations guide the plan. Missing estimates use 25 minutes for learning or 10 for review.

**Apply to calendar** places flexible study blocks. **Auto replan** is off by default. Turning it on applies the preview and refreshes flexible blocks after changes, missed work and day changes while the app is open. Recurrences and fixed times stay in place. Editing a block's time or dragging it locks it. Open the task to unlock it or remove the block. Use Undo or Ctrl Z to reverse a plan edit. A planned start is independent of the task's deadline.

## Exams

In **Revision → Exam prep**, map existing tasks or paste one new task per line. Indentation creates subtasks. Subject assignments supply the exam unless a task overrides it. Select a heatmap tile for study history or a first session. The heatmap shows the underlying due date even while a reminder is deferred.

Exam coverage counts distinct mapped leaf topics. Reviewed means at least one completed stage in the current cycle. Workload includes unseen leaves and each active topic's next review due by the exam. It excludes speculative future rounds. Unmapped leaves, missing mappings and split families flag incomplete coverage. A blank syllabus has no denominator.

## Reading the data

The revision queue prioritises chosen dates, then substantial topics left for 30 days or more, earlier dates, longer absences, fewer revisions and more study time. It shows eight recommendations per page. The library groups by exam, subject and direct parent. Each topic contributes its own focus time once.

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
