# The Stoic 2.9.0 user guide

## Before upgrading on Windows

From 2.0.0, save a full backup under **Settings → Your data → Data and storage**, then close the app. Both versions use the same workspace. Earlier sessions start unrated and time off starts empty.

### Upgrading from 1.4.0

1. Open **1.4.0**. Choose **Settings → Data & Storage**. Under **Backup & recovery**, click **Download media archive**. Save the `.stoic` file somewhere you can find it and check that the download finished.
2. Close the old app before opening 2.1.0. The first launch upgrades your workspace. Older illustrated scenes switch to drawn backdrops. Your own images, videos and saved setups carry over.
3. To go back, export any new work separately in **Settings → Your data → Data and storage**, then close 2.1.0. Open the saved 1.4.0 executable. In **Settings → Data & Storage**, use **Restore JSON backup or .stoic archive**, choose your pre-upgrade file, check the preview and click **Restore backup**. If recovery opens instead, choose **Restore a JSON backup or .stoic archive** and confirm. Restoring replaces your workspace with the saved copy. Work done since then will be missing. Keep both backups.

## Daily agenda on Windows

Open **Settings → Timer → Show agenda**. The frameless companion opens on demand. Drag the grip at the top to move it or the corner to resize. You can also tab to either grip and use arrow keys. Hide and close both leave your workspace running. Reopen it in Settings. Pinning yields to the mini timer, pinned radio and Focus fullscreen.

Select your time for Today, the next task to edit it, or reviews to open the queue. **Return to session** brings Focus forward. Task names start hidden. Use the eye to reveal or hide them. Your journal and timer controls stay in the workspace.

## Scheduled backups

Go to **Settings → Your data → Data and storage → Scheduled backups**. Choosing a local folder enables the first backup. The default is daily with seven copies. You can choose another interval or retention count and use **Back up now**. The app checks for missed backups on launch and while open. It retries failures after an hour. If a browser needs permission again, choose **Back up now**. Where folder access is unavailable, download a media archive manually.

A .stoic archive contains workspace records, reviews, calendars, rituals, settings, Trash, private notes and saved imported media. **The files are unencrypted.** If you choose a folder that another app syncs, that app can copy these files elsewhere. The Stoic writes locally. Undo history, device permissions, window placements, rolling snapshots and offline sound packs stay separate. Stop backups to leave existing files in place. A new destination starts its own retention history. After interruption you may find a .partial file. Choose a verified .stoic archive for recovery.

Finish or discard your current timer before restoring. Select the JSON or .stoic file, check the date, version, counts, saved timer and media, then choose **Restore backup**. Older exports may lack dates, checksums or media. To return to your previous workspace, open **Automatic snapshots** and choose the copy from just before restoration. A factory reset clears the local snapshots and backup schedule.

## Set up Focus

Write what you plan to finish and press Enter. Press **C** to capture a task without pausing. During the final two minutes of a focus countdown outside Exam mode, choose **Add 5 min** to extend it. On Windows, timer progress stays inside the app and mini timer.

After finishing, press **1**, **2** or **3** for Scattered, Steady or Deep. You can skip this or change it later in Sessions. **Keep going** starts a stopwatch with the same work. When a break is available, press Enter to start it.

Choose **Timer**, **Pomodoro** or **Stopwatch**. For a countdown, click the digits and type from the right. For example, `2500` sets 25 minutes. Press Enter to keep the time or Escape to cancel. **More options** opens advanced timer settings. **Clock** simply shows the local time and date without recording a session.

Press **F** for full screen. It stays on while you move between tabs; press **Esc**, or return to Focus and select **Exit**, to leave it. The tools fade after four seconds while timing. Move the pointer or press Tab to bring them back, or turn off **Settings → Focus screen → Fade controls while running**.

### Backdrops

Press **B** and choose a season to browse Backdrop Studio. Hover or focus a tile for a live preview. On touch screens use the eye button. Select a picture to apply it. The calendar never chooses your season. Applying a scene switches automatic rotation off. Under **Adjust** you can opt into rotation within the current season, all backdrops or favourites.

Use **Background haze** in **Adjust** to soften the picture behind the timer or set it to 0% for a clear view. **Pause weather** freezes seasonal animation independently of the timer. **Adjust** also controls intensity, animation speed, lighting, brightness, dimming and graphics quality. Adaptive quality reduces drawing resolution after sustained slow frames. Battery saver caps the frame rate at about 30. Reduced motion and the app’s Motion switch take priority. Choose a seasonal mix explicitly in Sound Studio or from the preview. Monsoon lightning and distant thunder are independent options. The latter changes the existing Thunderstorm layer.

Press **B** or choose **Backdrop**. Try **Snowfall**, **First snow**, **North wind**, **Lamplight**, **Night rain** or **Stars**. Choose **Plain** for a clear background. Change **Amount** from Light to Medium or Heavy. **Match appearance** follows your theme and **Always black** keeps the clock on black. Changes save as you go.

Snow gathers on the numbers and falls away when they change. The bank along the bottom rises as you work. On a stopwatch it fills after an hour. Turn off **Settings → Appearance → Motion effects** for a still scene. The app also respects your device’s reduced motion setting.

Choose **Your image** to add a picture or video. **Backdrop → Wallpapers** opens favourites, recent choices, rotation and adjustments. Use **Environments** to save a backdrop with its sound.

![Choosing a backdrop](screenshots/wallpapers.jpg)

### Ticking

Press **S** or choose **Sound**, then select **Ticking**. Ticking starts off. Try **Wristwatch** for a fast beat, **Pocket watch** for a slightly slower one or **Mantel clock** for one tick a second. Press the play button beside a clock to preview it. Adjust **Ticking volume**. Pausing the timer pauses the ticking, music and ambience, and resuming the timer brings them back; press play in the meantime to keep listening. Piano recordings are in **Ambience → Deep Focus** and lo-fi stations are in **Radio**. Select **Also tick during breaks** to hear it then, or choose **Off** for silence. Ticking works offline. Choose tracks and soundscapes in **Ambience**. Use **Mixer** for individual layer volumes, solo, mute, warmth and note density. The master volume stays at the bottom of Sound Studio.

### Quotes and their sources

Open **Settings → Focus screen → Quotes**. **For focus** picks from 185 lines to suit starting, working, resting or finishing. **Full library** shuffles all 1,000 quotes. Choose **Off** to hide them. **Quote interval** changes the line after 5, 10 or 20 minutes of active time. Choose **Only when I ask** to stop timed changes. Press **Q** for the next quote.

Hover over the quote or use Tab to reach **Quote options** (three dots). Choose **Copy** to copy the line and author, or **Source** to see the book title. **Settings → About → Quotation sources** lists all nine books. They include Tagore’s _Stray Birds_, Franklin’s _The Way to Wealth_ and older collections of sayings. A book tells you who it credits, but some attributions are uncertain. The quotes work offline. [See the editions and links](../ASSETS.md#source-texts-used).

## Floating timer on Windows

Switch apps or minimize The Stoic during a running or paused session. After a quarter of a second the mini timer follows you. It leaves your keyboard in the other app and closes when you return. A popped-out radio shows the time instead. Close the automatic timer to keep it closed until the next session, or select **Settings → Timer → When I switch to another app → Do nothing** to turn this off.

Select **Focus → Mini** to open it by hand and keep it open when you return. Keep the app running. The headphones open the mixer. The widget shows your subject and remaining time, or elapsed time in Stopwatch and Flowtime. Play, pause and stop use the same session as the main timer. The square saves your time. The diagonal arrow returns to the main window and closes Mini without stopping the timer. If a review or completion needs attention, select its prompt to return.

- Drag the grip or clock to move the window. The default size is 404 × 108, and the width adjusts from 328 to 512 logical pixels. Release near an edge to snap to the work area. Drag the middle of the right edge to adjust the width.
- Open **…** for **Always on top**, opacity (40–100%) and **Fade controls when idle**. Hover or use Tab to bring the controls to full brightness. Escape closes settings, then returns to the app.
- The app remembers position, width and window preferences in `%LOCALAPPDATA%\The Stoic\mini-window.txt`. A disconnected display moves the widget back into an available work area.
- Windows controls stacking. Ordinary desktop windows, The Stoic’s fullscreen view and borderless fullscreen apps can sit below Mini. Exclusive full-screen games cannot be covered. Secure desktops, the lock screen and competing topmost windows can cover it. Use windowed or borderless mode if needed. If the browser refuses Picture-in-Picture, the running time is still visible beside **Focus**.
- After sleep, a countdown stops at its target. A long gap in open-ended tracking prompts a review so you can keep the time or pause at the last check.

## Moving from the browser to the Windows app

Open **Settings → Your data → Data and storage → Get browser backup**. In your original browser profile, download the workspace, then choose **Restore JSON backup or .stoic archive** in the desktop app. If the previous server is still running, use **Download full backup** in the browser workspace instead. The full backup includes imported media. Older backups may require reselecting files. Your browser data remains separate.

## Using the browser version

The browser needs your click to open a floating window. With **Show the mini timer** enabled, pressing **Start** requests Picture-in-Picture immediately in supported browsers outside full screen. Switching apps later cannot open it automatically. Keep the original tab open. If it is blocked, use **Focus → Mini** or read the time beside **Focus**. Choosing **Mini** in the browser takes the main tab to Today. Windows alone offers opacity and always-on-top controls. Browser and Windows workspaces are separate.

**Use the same browser profile and address each time.** A different browser, private window, port or host has its own data. Avoid private browsing. Download a full JSON backup before moving devices or clearing browser data.

## Everyday use

![Today with an example study plan](screenshots/today.jpg)

**Always-on-top study radio** is available in desktop browsers with Document Picture-in-Picture. Open **Sound → Radio**, choose a YouTube station and click the small window icon in the radio header. Press Play in the floating window and minimize The Stoic. Keep its tab open. **Dock** moves the player back into the app. The timer stays below the video in every view. Start and Pause control the timer. Open **More** in the header to change the selection, visit the channel, sign in or reload.

- On first use, choose an appearance and optionally enter a name. Press Enter to start with the defaults. Settings searches all seven sections. On a phone, choose a section and use Back to return to the list.
- The app opens in **Focus**. Your streak, daily goal and sessions sit below the clock. Select the streak for Progress, the goal to edit your targets, or the sessions for your history. Choose flip cards or digital numerals in **Backdrop → Clock style**. Choose **Today** for your daily plan. On a phone, open **More** for Calendar. On larger screens, **Settings → About → Workspace menu** holds reminders, search, audio controls and subjects. Press **Ctrl K** and type a page name to go there directly. Saved scenes and workspace settings carry over. Older illustrated scenes automatically switch to a drawn backdrop.
- **Settings → Appearance** previews each background, clock and accent. Your custom profile accent follows you between appearances. The app adjusts it for contrast without changing your saved colour.
- **Today** starts with a removable four-task starter plan and an empty history. Keep it, edit it, or use Clear unused under the list. Select a task’s play button to open Focus with the task running. Your day shows recorded and planned time. A reflection field appears at 5 pm or when a note exists. Use More to customize Today. Find themes in **Settings → Appearance** and **Getting started** in **Settings → About**.
- **Start** begins the selected mode. A play icon beside a task starts it immediately. Switching tasks saves the previous session. The square finishes and saves. **Notes → Reset timer** with confirmation discards the current run. Refreshing or closing the page does not stop a timer.
- **Sound → Radio** opens the station browser. Choose a YouTube station and press Play in the floating player. Drag its title to move it, drag the dotted corner to resize it, or double-click the title to reset it. The player stays visible while you navigate The Stoic. Use **Sign in** to open YouTube in a new tab, then return and reload the player. [More about the player and Premium](../SOUND.md#youtube-mini-player)
- **Timer settings** also offer Deep work, Flowtime and Exam. Use the timer form to choose an activity, adjust intervals or save a preset.
- **Pomodoro** waits for an explicit start after each phase so unattended breaks cannot start study time. Exam practice is a countdown with a five-minute warning, with no proctoring or device lock. Reminders, input inactivity checks and sounds require an open app. The app cannot tell whether you are studying a book away from the keyboard.
- **Tasks** includes the project and exam editor under More, then Projects. Filter lets you save a search with subject, project, priority and tag. Separate tags with commas. Selecting rows replaces the task toolbar with bulk actions. Link a subject to a project and add topic and parent links to tasks as needed. Drag a task onto a list row to reorder, a board column to change status, or a weekly column to reschedule. Use the edit form and the row actions for keyboard or touch. An estimate and a start time create the planned block. Recurring tasks create their next occurrence on completion.
- **Progress → Sessions** is the time log. Add time accepts retrospective entries. The summary shows your last days of study. Select a day to see its timeline. Filter by subject, activity, project, task or tag. Open a year, month and day to see sessions. Each heading shows the distinct count and focus total. An overnight session contributes to each date it touches and counts once in the parent total. Group by day, week, subject, project or task and sort by date or duration. Expand all works in batches. Use Show more to continue. More includes Select all, CSV, JSON and backup import. A paused and resumed session appears as one row with its active time and a pause count. A running or paused timer appears once you stop it. Open a paused session to see its segments in the Session dialog, then select a segment to edit it. Duplicate opens an editable copy. Use checkboxes to assign a project, task, subject or category, add tags, shift dates or move entries to Trash. A checkbox selects a whole session, including all of its segments. Merge requires adjacent entries with the same activity, task and subject. Change a conflicting time explicitly before saving. The log clips totals to date filters. Editing opens the original entry. Archived entries stay in reports.
- **Calendar and Progress** clip elapsed time to local date boundaries. Select a day, hour or chart segment to inspect the original sessions. Report ranges run through today unless a custom end date is supplied. Open More and use Print / PDF and choose the browser's PDF destination. CSV and report JSON include the selected interval. Neither is a workspace backup.
- **Quick add** in Tasks understands `Past paper maths tomorrow 5pm 45m !high #exam`. Remove any unwanted suggestions, then press Enter. For a timed start, press **Ctrl K**, type `45 physics` and press Enter.
- **Day Ribbon** shows plans above recorded time on Today. In Calendar’s wide Week and Day views, drag to create, move or resize a plan in 15-minute steps. Open a block to edit it with the keyboard. Recorded time only changes through the editor.
- **Progress** opens on Dashboard. After seven active days in the past four weeks, the shaded band shows your usual pace. Select a subject to pin it and press Escape to clear. Drag across study columns or use Shift and the arrow keys to select a range, then choose **Open sessions**.
- **Progress → Analytics** covers any period. Choose Compare for an equal preceding span or independent dates. The automatic comparison ends at the same local clock time for periods including today. This week uses the same weekdays last week. Unequal spans compare time per calendar day. Views remembers your layout and filters locally, separately from workspace backups. The activity filter changes the time shown without treating breaks as study. The daily chart stacks subjects, with breaks below the line. Switch between Bars, Line, Area and Growth, and group by day, week, month or year. In Where the week went, one dot is ten minutes. The season chart shows 90 days ending on the final selected date. Select Sessions to list and edit the time in the period. All figures holds the full table.
- **Progress → Achievements** has a level for every ten hours of focus, seven ranks and 32 medals. They come from your saved sessions, so past study counts. Turn them off in **Goals → Edit goals**.
- **Progress → Goals** supports rest days, habit check-ins, projects, subjects, a monthly session challenge and weekly/monthly reflection notes. A minute of focus earns a study day. Rest days preserve streaks. Rates use your current goal settings. Edit goals includes the switch for This season and achievements.
- **Edit goals → Add time off** protects your streak without adding days. Runway shows the weekly hours needed for a dated target. **Week in review** saves a local image with the option to hide names and your reflection.
- **Keyboard** uses Ctrl/Cmd K for quick actions, N for a new task, Space to start/pause/resume outside controls, and Escape to close a dialog.

[View example tasks](screenshots/tasks.jpg) · [View a sample week](screenshots/calendar.jpg) · [See Today on a phone](screenshots/phone-today.jpg)

## Managing your workspace

- **Settings → Your data → Manage records** covers all record types. Pick a type, search, select or drag rows, and use the pencil or F2 to rename inline. Use the three dots or right-click a row for more actions. Select all includes filtered matches beyond the visible rows.
- **Tasks → More → Projects** lets you drag subjects between projects or onto Independent subjects. Open a subject to edit its appearance and targets. Delete offers three options. Keep history and tasks under General, transfer them to another subject, or remove the linked rows together. Merging keeps the destination's settings. Stop or switch an associated timer before deletion.
- **Calendar → New → Add event** creates a scheduled task with a start time, duration and optional repetition. Completion creates the next occurrence on a daily, weekday, weekly or monthly schedule. You can set an end date. Reminders keep their offset when you move a task. **Progress → Goals → New goal** adds a dated or ongoing target or milestone. Name topics in the task editor and separate session tags with commas.
- **Sound Studio → Your music → New playlist** lets you create playlists from local audio, built-in piano and supported radio or YouTube stations. Drag tracks into order and choose Play once or Repeat. Play advances on track end and skips failed sources. The live station limit defaults to 1,500 seconds of playback per station. Set zero to wait until the station ends. Resume starts at the most recently played track. The app starts quietly after a restart. Embedded players may require a separate Play click. Use **Settings → Your data → Manage records** to rename, duplicate, edit or archive playlists, mixes, preferences and custom wallpapers. Built-in media is read-only. Use the download controls for offline packs.
- **Ctrl/Cmd K** opens commands. **M** adds manual time. **Ctrl/Cmd Z** undoes changes and **Ctrl/Cmd Shift Z** redoes them outside editors. **Ctrl/Cmd Y** also redoes a change. The last 100 edits persist across launches on this device. Timer transitions and automatic music or wallpaper updates do not add edits. The next manual edit replaces the redo branch. Use **Settings → Your data → Data and storage → Edit history** to review recent changes or clear the history. Reset, workspace replacement, permanent deletion and Trash expiry clear the history. Exported workspaces exclude undo history and local snapshots.
- **Trash** holds related records as a group. Review items can recover single entries from a larger deletion. Restoring linked records in either order reconnects unchanged relationships. Shared tag, topic, station and mix changes restore as groups. Resolve overlapping times or reused unique names before retrying a restore. Cleanup defaults to Never. Permanent removal cannot be undone, but an existing backup can still contain deleted records.
- **Settings → Your data → Data and storage** offers full JSON and binary .stoic archives, restore, session and daily statistics CSVs, rolling local snapshots and individual resets. An analytics reset starts a new reporting period without deleting recorded time. A goal reset restarts streaks. Reset The Stoic removes local snapshots, Trash, downloaded assets and records after typed confirmation. It reinstates the four starter subjects and tasks. The installed application and independently exported files remain.

## Storage, recovery and privacy

The app keeps timestamps, paused intervals, settings and plans in browser IndexedDB. The Stoic requires no account or cloud database. The timer and recordings work locally. Selecting YouTube or an external stream connects to that provider. Local music files stay on your device. Each edit checks the current revision inside the same transaction as the write. A stale tab reloads the newer state and asks you to retry the edit. Only Focus intervals count toward study goals. Paused intervals share a session ID so they contribute a single session. A countdown is capped at its target even after the computer sleeps.

An open-ended timer uses a local heartbeat. After a long interruption, review the time and pause at the previous check if appropriate. If the system clock moves backward, check the time and edit affected entries. Local dates follow the current system timezone, so switching zones can regroup historical intervals. The software measures elapsed time, not attention or learning.

Settings → Your data → Data and storage → Download full backup saves a restorable JSON file. Twelve rolling, browser-local snapshots are kept on changes at hourly intervals and before selected edits, deletes and imports. For large media libraries choose Download media archive. This saves a .stoic file with a checked manifest and media in 4 MiB chunks. A damaged workspace offers recovery from a snapshot, archive or JSON. These snapshots share browser storage with the original data. **Keep a separate downloaded backup.** New exports include saved custom media. Offline sound packs are installed separately. Activity and exports are not encrypted by the application.
