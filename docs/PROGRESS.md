# Progress in The Stoic

## Subject time distribution

Open **Progress → Analytics → Study time**. Choose Today, Week, Month, Year, All time or an inclusive Custom range. Use **Allocation** to jump there if you saved a different section order. Choose an exam or project, then a paper and a subject. The notebook button opens subject settings. Paper is optional. Older subjects appear under **No paper** until assigned.

![Subject allocation with demo sessions](screenshots/subject-distribution.jpg)

The ring totals Focus by default. Selecting another activity changes the unit of analysis to that activity. Point at an arc or focus a row for hours, share and session count. Use arrow keys and Enter on the ring or select any row, including the smallest shares. Select **View sessions** to inspect the original records or **Filter report** to narrow the whole report.

Paper groups a subject's entire history. Assigning a paper leaves recorded intervals intact. An exam recorded on a session takes priority over current assignments. Mock exams and answer writing have independent paper lists.

### Where each question lives

| Previous overlap                                          | Where to look now                        | What to read                                                                                                                      |
| --------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Subject bars on Today and in reports, repeated sparklines | Analytics → Allocation and Study history | The ring shows share. Choose one subject in the history chart for its trajectory. Today links to the breakdown.                   |
| Weekly history bars and repeated time series              | Dashboard and Analytics                  | Session windows expose gaps. Monthly figures show change. The history chart owns the time series and its selectable render modes. |
| Several annual grids and replay charts                    | Calendar, Dashboard, Analytics, Replay   | Calendar owns the annual heatmap. Ranked dates, exact intervals and day totals link to the underlying sessions elsewhere.         |
| Goal totals and time bars                                 | Focus, Goals, Analytics                  | The ridge shows progress today. Goal dials track targets. Weekly variance shows the distance above or below target.               |
| Repeated hour and day plots                               | Dashboard and Study patterns             | The clock shows time of day. The weekday matrix reveals combinations of days and hours. The histogram groups sessions by length.  |
| Paired period bars and rolling lines                      | Analytics                                | Slopes compare matched periods. Departures from a rolling baseline highlight unusual dates.                                       |
| Repeated streak and record panels                         | Dashboard and Achievements               | Read the streak in context and open personal records from their summary.                                                          |
| Writing ring, calendar and line charts                    | Answer writing                           | Paper area shows coverage, dated counts identify essay days, steps track the target and the spread compares moving averages.      |
| Learning stacks and mock trend line                       | Learning and Prelims mocks               | Compare two sides of the study load, inspect upcoming reviews and see each mark against its three-test mean.                      |

The day ribbon remains a shared session editor. Small progress indicators, totals and links stay available where you take action.

## Prelims mocks

Open **Progress → Analytics → Prelims mocks** or press **Ctrl K** and choose **Add mock**. Enter a name, date, paper and type. For a sectional test, select one or more subjects. **Other** adds a custom subject. These names stay separate from your study subjects.

Check the total, enter **Attempted**, then fill either **Correct** or **Incorrect**. Changing Attempted keeps the count you last entered. **Save mock** adds the result. To edit or delete it, open **Mocks**, search by name, date or subject and select the row. The confirmation offers **Undo**. JSON and archive backups include your results and GS goal.

### Reading the result

The large figure is the actual mark. A correct answer earns 2 for GS or 2.5 for CSAT. A wrong answer costs one third of that value. Blanks cost nothing. Accuracy pools all correct answers over all attempts. A dash means there were no attempts.

The **Score map** places more attempts to the right and higher accuracy further up. Each curve joins equal scores. The ring marks the latest test and the faint path follows the last five. Tap or point at a test, or focus the chart and use the arrow keys. Home and End jump to the first and last points. The buttons below the chart also reach overlapping results.

Comparisons scale marks to 200 and attempts to 100 GS or 80 CSAT questions. The change compares the previous result of the same paper and type by test date. It shares the effect of changing both attempts and accuracy equally between them. The app shows only the total change when either test had no attempts.

While the attempt range is uncertain, an early prompt can suggest skipping doubtful answers if you attempted at least 80% of the paper, tried more questions and lost accuracy. For GS, another prompt can suggest revisiting blanks if you got at least 75% right and left at least a quarter of the paper blank. Treat these as experiments.

- **Trend** separates full and sectional papers. The whiskers show the gap from a three-test average. Median and low use up to five recent tests. CSAT shows how often you cleared 66 and your margin. These figures describe practice results only.
- **Subjects** shows raw accuracy, attempts, time since the last test and the change against earlier pooled accuracy. Ranking requires 30 attempts per subject. To reduce the influence of small samples, the ranking adds the equivalent of 20 attempts at the paper's single-subject average. Strongest and weakest need a five-point gap after adjustment. Combined results stay separate. Matching study names, ignoring case and punctuation, show recorded Focus hours over the last 30 days.
- **Attempts** compares full papers in bands of ten attempts per 100 questions. Two bands need at least three tests apiece. The shaded range needs eight full papers with at least 12 percentage points between the lowest and highest attempt rates. It uses the latest 20 and checks how much the result moves when each test is left out. An unstable result gets no target. Harder papers can also lower attempts.
- **Extra attempts** shows scenarios for the latest test, limited to the blanks available. Usual accuracy pools up to five recent tests of the same type. **Set GS goal** compares two routes on a 100-question paper using up to five recent full tests, or sectionals when there are no full tests. Clear the goal to see the reference band again.

The GS band spans UPSC's published General category Prelims cut-offs of [88.22 in 2022](https://www.upsc.gov.in/uploads/2026/05/civil-services-examination-2022.pdf#page=1), [75.41 in 2023](https://upsc.gov.in/uploads/2026/07/civil-services-examination-2023-1.pdf#page=1), [87.98 in 2024](https://www.upsc.gov.in/uploads/2026/07/CutOff-CSE-2024-Engl-220425.pdf#page=1) and [92.66 in 2025](https://cms.upsc.gov.in/uploads/2026/07/civil-services-examination-2025-1.pdf#page=1). Paper II requires 33%, or 66 of 200.

## Answer writing

Go to **Progress → Analytics → Answer writing**. Click **+1** beside the paper you just finished. The two columns show today's count and your lifetime total. Use **Undo** on the confirmation to reverse a click. In **History**, filter by date or paper and select an entry to change or delete it. **Add entries** records up to 1,000 individual answers for a chosen date in one undoable action.

![Answer writing with invented demo data](screenshots/answer-writing.png)

**Edit target** changes the default of 500 and lets you set a finish date. Each essay can count once toward that target if you opt in. The essay journal always stays separate from the six-paper mix. **Study time** returns to the usual reports. Analytics remembers which view you used last on this device.

- **Volume** counts answers within the inclusive dates and compares the preceding equally long period. Weeks start on Monday. The first and last points include only dates in the selection.
- **Trajectory** always uses lifetime totals. The expected line begins with the earlier of the first eligible entry and the date you set a deadline. The required pace includes today and the deadline. The forecast uses the last 30 calendar days or the shorter history since your first eligible answer, including days off. It starts projecting tomorrow after at least two days of history. A zero recent pace gives no forecast.
- **Consistency** includes essay days in streaks. A streak through yesterday stays current until today ends. Rolling averages count conventional answers and can use days before the selected period. The journal uses an independent year selector and identifies essay days.
- **Coverage** reports recency at the end of the selected period. The low-frequency note compares days practised to half the median for the six papers. Choose **All time** for lifetime records. The Focus ratio uses live clicks inside saved Focus intervals for a matching paper divided by the paper's total recorded Focus hours. Manual additions never contribute to that ratio. It cannot measure writing duration or quality.
- **Essays** lists dates, counts and the mean interval between distinct essay days. Choose **All time** to see the entire journal.

The workspace stores the local writing date and timestamp of each recording. A backdated entry keeps the selected date without assigning a fictional time of day to the work. Use a full backup in **Settings → Your data** for transfer or recovery.

The target dial, colour-coded log, annual calendar and filtered charts draw on patterns described by [Apple Fitness](https://support.apple.com/en-mide/guide/watch/apd3bf6d85a6/watchos), [Strava](https://support.strava.com/en-us/articles/15402077-training-log), [GitHub](https://docs.github.com/en/enterprise-cloud%40latest/account-and-profile/concepts/contributions-on-your-profile) and [Linear](https://linear.app/docs/insights).

## Reading the charts

The white trace on Dashboard follows today's accumulated focus. The ice line marks the median at each quarter hour. After seven active study days in the preceding four weeks, a shaded band spans the 25th to 75th percentiles. Rest days are excluded from the baseline. The orange marker shows the current local time. Select a point to see the recorded intervals through that time.

In Analytics, choose a period and use **Compare** to change the baseline. Automatic comparisons use the preceding equal number of local dates, except for this week, which uses the same weekdays one week earlier. If the range ends today, the last comparison day stops at the corresponding local clock time. Custom dates are inclusive. For two different lengths the headline compares daily averages. The weekday chart can show totals or averages per occurrence. A reporting reset prevents automatic comparisons that would cross the cutoff.

Choose **Views** to select overview figures, change chart height, hide or move sections, and save the combination of layout, dates and filters. These preferences live in the local browser or WebView profile. They are separate from the study database and excluded from backup files. A full reset clears them. The report and history exports are for analysis. Use Settings for a restorable backup.

Focus is the sum of active intervals marked Focus. Total tracked also includes breaks, personal time and distractions. A pause is a gap and contributes no recorded time. The report includes the open timer. Session history and personal records use finished entries. Archived time remains in reports. Daily consistency uses a one-minute minimum. Goal attainment uses the current targets, excluding rest days and days away. An away day preserves a streak without adding to it.

Open a year, month and day in Sessions. Day totals use the intersection with that local date. A session that crossed midnight can appear on two dates but counts only once at their common parent. Editing a clipped interval opens the original. The archive renders headings and entries in batches of 60, even with **Expand all**. **Select all** covers all filtered entries.

## Design references and audit

Interaction references included [Galaxy](https://github.com/uiverse-io/galaxy) for control feedback, [React Bits](https://github.com/DavidHDev/react-bits) for number motion and [SuperDesign](https://github.com/superdesigndev/superdesign-prompts) for hierarchy. The components use original React, SVG and CSS implementations. No code or assets from these projects are bundled.

- Put the current goal beside a historical baseline and keep rest visible. [Apple Fitness](https://support.apple.com/en-euro/guide/iphone/iph9a08e004e/27/ios/27), [Health](https://support.apple.com/en-euro/guide/iphone/iphe3d379c32/26/ios/26) and [Screen Time](https://support.apple.com/guide/iphone/set-up-screen-time-for-yourself-iphbfa595995/27/ios/27)
- Keep the weekly log easy to scan, give tag filters their own role and state the exact period behind a comparison. [Strava](https://support.strava.com/en-us/articles/15402077-training-log), [WHOOP](https://support.whoop.com/s/article/Viewing-Trends?language=en_US) and [Oura](https://support.ouraring.com/hc/en-us/articles/360038676993-Using-Tags)
- Keep grouping independent of filtering and allow inspection of both periods behind an allocation. [Toggl Track](https://support.toggl.com/en-us/article/summary-report-1emjk2m/), [Timing](https://timingapp.com/help/filters) and [TrackingTime](https://support.trackingtime.co/en/articles/5772935-user-reports)
- Save analytical views, disclose detail on demand and put an explicit measure beside each visual. [Linear](https://linear.app/docs/insights), [Things](https://culturedcode.com/things/blog/2018/04/things-3-5/), [Information is Beautiful Awards](https://www.informationisbeautifulawards.com/showcase?pcategory=short-list&type=awards) and [USWDS](https://designsystem.digital.gov/components/data-visualizations/)
