# LifeOS

A personal life dashboard: weather, habits, health, schedule, tasks, countdowns, money and mood, with Garmin, Strava and Spotify. Built in React.

**[See it on the LifeOS page](https://conor-mcnally.github.io/lifeos/)**, or **[try the live demo](https://conor-mcnally.github.io/lifeos/demo/)** in your browser (made-up data).

![LifeOS: ticking off a habit, the week view, switching themes and the weekly review](docs/demo.gif)

<sub>Demo data. Everything stays on your own computer.</sub>

---

## Install

1. Go to **[the latest release](https://github.com/conor-mcnally/lifeos/releases/latest)**.
2. Under **Assets**, download the file for your computer:
   - **Windows:** `LifeOS.Setup.<version>.exe`
   - **Mac:** click the Apple menu  → **About This Mac** to see which chip you have.
     - **Chip: Apple M1, M2, M3…** → `LifeOS-<version>-arm64.dmg`
     - **Processor: Intel** → `LifeOS-<version>.dmg`

**On a Mac**
1. Open the downloaded file and drag **LifeOS** into **Applications**.
2. Open LifeOS from Applications. macOS will say it can't check the app is safe. That's expected: it's a small personal app, not from the App Store. Click **Done**.
3. Open **System Settings → Privacy & Security**, scroll down, and click **Open Anyway** next to the LifeOS message. Enter your password if asked.
4. Open the app again and click **Open**. You only do this once.

**On Windows**
1. Double-click the downloaded file.
2. If a blue box says **"Windows protected your PC"**, click **More info**, then **Run anyway**.
3. It installs and opens by itself.

**Updates:** from version 1.1.0, LifeOS updates itself. When there's a new version it downloads it in the background, and a banner at the top shows **Restart to update**. Click it and LifeOS closes, installs the new version and opens again, with your data kept. On a Mac this needs LifeOS in your Applications folder. If it can't update itself, the banner links straight to the file to download and open instead.

If you have a version before 1.1.0, install 1.1.0 by hand once, the same way as the first install. On Windows, close LifeOS first. If the installer says it can't close LifeOS or can't remove the old files, restart your computer and run the installer straight away, before opening LifeOS.

**Had it when it was called Conor-OS (v1.0.0 or v1.0.1)?** LifeOS is a separate app and starts with fresh data. Install it as above, then remove the old one: on a Mac, drag **Conor-OS** from Applications to the Bin; on Windows, uninstall **Conor-OS** in Settings → Apps.

## Changelog

What's new in each version, newest first. Installed copies (1.1.0 and later) update themselves.

### Next version (not released yet)
- **Koda:** a sleek husky theme for night-time, charcoal and slate with icy blue eyes, in memory of a very good boy. The Trail, The Hunt, The Treat Jar, with a husky in profile in the header, and the whole page a winter night: stars, an aurora and the moon above, snowy ridges and pines along the bottom.
- **Whiskers:** a cat theme with attitude. "Oh, it's you", Daily Prowl, Things to Knock Off the Table, The Week, Judged, and a cat with a ball of yarn in the header.
- **Heist:** golden-hour crime caper. Back in town, Daily Hustle, The Job List, The Stash (+ Count the take), and the whole page is a sunset sky, dusky lilac down to gold, with a city skyline and palms along the bottom.
- Five more new themes. **Lilac** and **Forest** change the colours. **Cottage**, **Arcade** and **Noir** also rename things for fun, like Little Rituals, Daily Combos and Open Cases.
- The theme picker now groups the themes: Colours, and Themed (renames things too).
- Themes can now style more of the page when it suits them: a backdrop behind the header, its own header text colours, and the blocks' background and borders.
- The themed themes have subtle art in the header: a flowering vine with bees in Cottage (with vines climbing down the sides of the window too), pixel hearts and coins in Arcade, rain through the blinds in Noir, mountains in Skyrim, a blinking cursor in Terminal and a ringed planet in Starship.
- Goals is put away for now while it's redesigned. Your goals are kept.
- **Money:** add an expense straight away with **+ Add expense**, no Edit needed. Expenses can be a **one-off** (gone when the month ends, e.g. presents), **vary monthly** (back to £0 each month) or be **fixed monthly** (carried over). Press **+** on Groceries (or any varying expense) to add a quick shop to its total; hover over the total to see what went in.
- Every themed theme now fills the whole page with a scene behind frosted blocks: a sunny windowsill (Whiskers), a meadow (Cottage), a neon grid (Arcade), a rainy city (Noir), snowy mountains under two moons (Skyrim), an old CRT screen (Terminal) and deep space (Starship).

### 1.2.0 · 14 Dec 2026
- **Spotify:** a new module showing what's playing, how much you listened each day this week against last week, your top artists and tracks, and when you listen most. Needs Spotify Premium.
- **Mood:** a new mood picker with 100 feelings on a map. Move the mouse over it to explore, then click a word. It takes its colours from your theme.
- **Money:** add each subscription by name, with how often it's charged (weekly to yearly). LifeOS works out what they cost each month.
- Fixed: windows opened from inside a module now cover the whole app.

### 1.1.1 · 14 Dec 2026
- LifeOS has its own app icon.
- **Profile picture:** click the square next to your name to pick an animal or upload a photo.
- **Tasks:** set the priority as you add one (Tab, then ↑ ↓, then Enter), and change any task's priority from a menu.

### 1.1.0 · 13 Dec 2026
- **Updates itself:** new versions download in the background, then a **Restart to update** button installs them. Your data is kept.
- **Strava:** a new module with your week, the last 8 weeks and your latest activities. Habits can tick themselves on days you work out.

### 1.0.6 · 12 Dec 2026
- Windows: a Garmin sync left running can no longer block an update.

### 1.0.5 · 10 Dec 2026
- Fixed: the sleep bars in the weekly review were invisible.

### 1.0.4 · 9 Dec 2026
- Google Calendar: clearer setup steps.

### 1.0.3 · 9 Dec 2026
- Google Calendar: pasting the public address now tells you to use the secret one instead.

### 1.0.2 · 8 Dec 2026
- Conor/OS is now **LifeOS**: a fresh app that starts with new data.
- Duolingo and Chess.com streaks in Habits.

### 1.0.1 · 8 Dec 2026
- Fixed: the footer showed the wrong version.
- Step-by-step install instructions for Mac and Windows.

### 1.0.0 · 8 Dec 2026
- First release, for Mac and Windows: habits with streaks, health with Garmin, your schedule with iCloud and Google calendars, tasks, money, weather, countdowns, mood, a weekly review and Today at a glance. Everything is saved on your computer, with automatic backups.

---

Everything below is for running it from the code.

---

## Getting Started

### 1. Install dependencies
Make sure you have [Node.js](https://nodejs.org/) installed (v16+), then:

```bash
cd lifeos
npm install
```

### 2. Run locally
```bash
npm start          # dev server at http://localhost:3000 (opens your browser)
npm test           # run the tests
npm run build      # production build into dist/
npm run preview    # serve that build (Garmin and calendars still work)
```
Built with [Vite](https://vite.dev). The dev server only listens on this computer.

---

## Using Your Dashboard

Everything is edited on the dashboard itself and saved automatically (see **Where your data lives** below).

- **Daily actions** work straight away:
  - tick tasks
  - tap **Log today** on a habit (or click a past day's dot if you forgot); habits show a streak too
  - habits get an emoji picked from their name (e.g. Morning run → 🏃); choose your own in Edit, or leave it empty for the automatic one
  - **Duolingo and Chess.com streaks:** in Habits → Edit, enter your usernames under "Streaks from other apps". Each shows its streak, this week's days and whether today's done. Duolingo's is its own streak; Chess.com has no public streak, so it counts the days in a row you finished a game. Only your username is sent, to read your public profile
  - type a new task and press Enter
  - press `+ Log pay` in Money on payday, and click an expense amount to update it
  - click a vital's number to log it, or add your sleep score on the Slumber card
  - click your name, your title or the motto to change them
  - click the square next to your name for a profile picture: pick an animal or upload a photo (it's cropped to a small square and kept in your data)
- **Everything else**: hit `Edit` in a panel's title bar. From there you can rename, add and remove items, change targets, set the current schedule block, cycle bar colour, and so on. Hit `Done` to go back.
- **Today at a glance**: a strip under the header with last night's sleep, the weather, what's on now or next, habits done today, urgent tasks and your nearest countdown. Hide it or bring it back in Customise.
- **Weather**: pick your town (or use your location) the first time; it shows now, the next 12 hours and 3 days, from [Open-Meteo](https://open-meteo.com) (free, no account; only the place is sent). Edit changes the place.
- **Tasks**: type one, then `Enter` to add it. To set its priority as you go, press `Tab` and use `↑ ↓` (or `1` `2` `3`) before `Enter`. Click any task's priority to change it from a menu.
- **Countdowns**: add dates in Edit; each shows the days to go with an emoji picked from its name. Tick **Every year** for birthdays and holidays so they roll over by themselves.
- **Strava** (optional module, add it with Customise): this week's distance, time and activities against last week, distance per week for the last 8 weeks, your 5 latest activities with pace or speed, and your total for the year. Edit switches between kilometres and miles. See [Strava](#strava) to connect it.
- **Spotify** (optional module, add it with Customise): what's playing now, this week's listening time, plays and artists against last week, listening per day with last week's days outlined behind, your top artists and tracks this week, and when you listen most. See [Spotify](#spotify) to connect it.
- **Mood** (optional module, add it with Customise): pick how you feel from the mood meter, 100 words on a map (red: tense, yellow: upbeat, blue: low, green: calm, strongest in the corners), coloured to match your theme. Move the mouse over the map and it glides with you, so every word is a short move away; click a word to choose it (or use the arrow keys and Enter). Add a note if you like; it shows the last 7 days as coloured dots, and the weekly review shows the words you felt most.
- **Weekly review**: the last 7 days against the week before, with ‹ › to look back. It covers sleep (score, length, when you fell asleep and woke up, best and worst night), habits, health, money and mood, and you choose which in Edit. **Insights** look across your whole history for patterns, such as habits or bedtimes against that night's sleep score, and only appear once there's enough data. Garmin history comes from `garmin/history.json`, which each sync updates.
- **Customise**: the button next to the theme picker lets you arrange the dashboard. Move modules up, down, left or right, remove them, or add them back with **+ Add module**. Removing a module only hides it, and its data is kept. Empty columns disappear and the others widen. Press **Done**, or Escape, when finished.
- **Theme**: the button next to the clock opens a picker in two groups. **Colours** change the look: System (follows your computer's light / dark setting), Light, Dark, Paper, Mocha, Sage, Rose, Lilac and Forest. **Themed** ones also rename things for fun: Koda (The Trail, The Hunt, The Treat Jar), Whiskers (Daily Prowl, The Week, Judged), Heist (The Job List, The Stash), Skyrim (Active Quests), Terminal (`todo.txt`), Starship (Crew Morale), Cottage (Little Rituals, The Purse), Arcade (Daily Combos, High Scores) and Noir (Open Cases, The Case File). Every theme is checked by the tests for readable text. Your own entries are never renamed.

  ![Six of the themes: Light, Dark, Paper, Terminal, Rose and Starship](docs/themes.png)
- **Footer**:
  - `Export` downloads a JSON backup of everything.
  - `Import` restores a backup.
  - `Reset` goes back to the starting data.

**Follows the calendar automatically:**
- **Schedule:** the block marked "Now" follows the clock.
- **Habits:** the day dots run Monday to Sunday for the current week, with today ringed. They clear every Monday; streaks carry on across weeks.
- **Money:** shows the current month. Each new month starts with no pay logged. Add an expense with **+ Add expense** and say what happens to it next month (press **+** on a varying one, like Groceries, to add a quick shop to it): **one-off** expenses (like presents) go, **varies monthly** ones (like groceries) reset to £0, and **fixed monthly** ones (like rent) carry over. **Subscriptions** have their own row under Expenses: click it to list each one by name, with its price and how often it's charged (weekly, every 2 weeks, monthly, every 3 months or yearly). They count towards Expenses and what's left as what they come to a month (£95 a year is £7.92), and they carry over every month. The window also shows the yearly total and their share of your spending.
- **Health:** logged values reset to 0 at midnight, and targets are kept.
- **Archive:** each finished day of vitals, week of habits and month of money is kept in `archive`, which is included in exports.

**Where your data lives:** a file on this computer, `~/.lifeos/data.json` (`%USERPROFILE%\.lifeos` on Windows), through the local server. Every browser and the desktop app share it. The browser keeps a copy too, so the theme applies instantly; whichever copy is newer wins, and real data always beats untouched starting data. The same folder holds calendar connections and Garmin history (`garmin/`).

**Backups:** in the footer. By default they're daily copies of your data in `~/Documents/LifeOS Backups`, keeping the latest 14. You can choose daily, weekly or off, a different folder (somewhere in iCloud Drive or Dropbox keeps a copy off this computer), back up now, or restore any backup. Backups are the same format as Export, so Import reads them too.

`src/data.js` holds the **starting data** for a fresh dashboard. Editing it won't change a dashboard that has already saved data; use `Reset` to reload from it.

---

## Contributing

Contributions are welcome. See **[CONTRIBUTING.md](CONTRIBUTING.md)**. In short: show your change with a GIF or screenshots in the pull request (`npm run demo` gives you made-up data to record), add tests, and wait for every check to pass. Each pull request is tested, built, and opened as a real packaged app on Mac and Windows before it can merge.

## Licence

LifeOS is open source under the [MIT licence](LICENSE): free to use, change and share, as long as the copyright notice stays with it.

## Product page

The public page at [conor-mcnally.github.io/lifeos](https://conor-mcnally.github.io/lifeos/) lives in `site/`, with a live demo: the real dashboard built with `VITE_DEMO=1`, running in the browser on made-up data (`src/demo/`). It's published by GitHub Actions whenever `main` changes.

```bash
npm run demo         # the dashboard on made-up data, at http://localhost:3000
npm run site         # build the page and demo into site-dist/
npm run site:shots   # remake the page's screenshots in site/img/ (look before committing)
```

## File Structure

```
tailwind.config.js         ← maps Tailwind colours/fonts to the theme variables
index.html                 ← page shell (applies your theme before it draws)
vite.config.mjs            ← Vite setup; adds the local routes below to its server
electron/main.cjs          ← the desktop app: runs the server, opens the window
electron/updates.cjs       ← checks GitHub for a newer release, picks this computer's file
electron/updater.cjs       ← downloads, checks and installs it (Restart to update)
scripts/release.js         ← build both apps and publish a GitHub release
scripts/previews/          ← remake the README previews in docs/ (npm run previews)
scripts/site/              ← build the product page and demo, and remake its screenshots
scripts/ci/                ← checks GitHub Actions runs on pull requests
site/                      ← the product page (published to GitHub Pages)
.github/                   ← CI, the product page's publishing, the pull request template
scripts/icon.mjs           ← npm run icon: icon/icon.svg → icon/icon.png
icon/                      ← the app icon (the builds make the Mac and Windows icons from icon.png)
server/routes.js           ← local routes: data file, backups, Garmin, Strava, Spotify, calendars (this computer only)
server/paths.js            ← the data folder (~/.lifeos)
server/state.js            ← your data file
server/backups.js          ← automatic backups
garmin/sync.py             ← Garmin → dashboard sync script
server/calendar.js         ← iCloud (CalDAV) + iCal links, repeating events
server/streaks.js          ← reads Duolingo and Chess.com public profiles
server/strava.js           ← Strava: connecting (OAuth), token refresh, syncing activities
server/spotify.js          ← Spotify: connecting (OAuth with PKCE), token refresh, the listening log, what's playing
src/
  data.js                  ← starting data for a fresh dashboard
  store.jsx                ← saving/loading, backups, weekly/monthly rollover
  garmin.jsx               ← reads the Garmin sync file
  calendar.jsx             ← calendar connection + events for the days on show
  schedule.js              ← calendar maths: routine days, overlap layout
  time.js                  ← date & time helpers
  index.jsx                ← starts the app
  index.css                ← font import + base styles
  test/                    ← tests (npm test)
  themes.css               ← each theme's colours and fonts
  themes.js                ← list of themes shown in the picker, and any labels a theme renames
  copy.js                  ← the app's labels (panel titles, buttons)
  App.jsx                  ← page frame (header, dashboard, footer)
  layout.js                ← which modules show where; move / add / remove
  modules.js               ← the list of modules (panels)
  emoji.js                 ← picks an emoji for a habit from its name
  demo/                    ← the live demo: a made-up dashboard and a stand-in for the local server
  moodmeter.js             ← the mood meter's 100 words and their places
  moodColours.js           ← the mood words' colours, from the current theme
  avatars.js               ← the animal profile pictures; shrinks an uploaded photo
  review.js                ← weekly review maths and insights
  weather.js               ← Open-Meteo forecast, shared and cached
  habits.js                ← which days each habit was done
  streaks.js               ← Duolingo / Chess.com streaks for the Habits panel
  strava.jsx               ← Strava connection, activity maths, habits from Strava
  money.js                 ← subscriptions: what each comes to a month, the month's spending
  spotify.jsx              ← Spotify connection, the week's listening maths, what's playing
  components/
    Dashboard.jsx          ← the module columns and Customise mode
    Glance.jsx             ← Today at a glance strip
    UpdateBanner.jsx       ← update progress and "Restart to update" in the desktop app
    ui.jsx                 ← shared Panel, ProgressBar, form fields
    Header.jsx             ← live clock + title
    AvatarPicker.jsx       ← your profile picture and its picker
    PriorityPicker.jsx     ← a task's priority: pill + menu, arrow keys to change
    WeatherPanel.jsx       ← forecast (Open-Meteo)
    CountdownsPanel.jsx    ← days until your dates
    HabitsPanel.jsx        ← weekly habit tracker
    MoodPanel.jsx          ← daily mood (optional module)
    MoodMap.jsx            ← the mood meter's map of words: follows the mouse, click, arrow keys
    StravaPanel.jsx        ← Strava: this week, 8 weeks, latest activities (optional module)
    StravaDialog.jsx       ← Connect Strava steps
    SpotifyPanel.jsx       ← Spotify: playing now, this week, top artists and tracks (optional module)
    SpotifyDialog.jsx      ← Connect Spotify steps
    ReviewPanel.jsx        ← weekly review + insights
    VitalsPanel.jsx        ← steps, sleep, water, calories, Garmin stats
    SchedulePanel.jsx      ← calendar: day / week grid, routine editor
    QuestsPanel.jsx        ← tasks + quick add
    CampaignsPanel.jsx     ← goals (archived: hidden until it's rebuilt; see modules.js)
    TreasuryPanel.jsx      ← money in, expenses, what's left
    Footer.jsx             ← motto, backups, export / import / reset
    BackupDialog.jsx       ← backup settings and restore
```

---

## Desktop App

LifeOS runs as a desktop app (Electron) for macOS and Windows. It runs the same local server itself, so there's no `npm start`, and uses the same data folder (`~/.lifeos`) as the browser version, so nothing needs moving.

```bash
npm run app          # build and open the desktop app
npm run app:check    # build, open it hidden, check it loads, quit
npm run dist:mac     # Mac app → release/LifeOS-<version>-arm64.dmg (Apple Silicon) and LifeOS-<version>.dmg (Intel)
npm run dist:win     # Windows installer → release/LifeOS Setup <version>.exe
```

The apps aren't signed, so the first time they're opened:
- **Mac:** if macOS says it can't check the app, open **System Settings → Privacy & Security** and choose **Open Anyway** (or right-click the app → Open).
- **Windows:** at "Windows protected your PC", choose **More info → Run anyway**.

**Releasing an update.** Bump the version, then publish:

```bash
npm version minor --no-git-tag-version
npm run release -- "What changed"
```

This builds both apps and creates a GitHub release with the Mac disk images, the Mac zips (what Macs update themselves from) and the Windows installer. Installed copies (1.1.0 and later) check GitHub when they open and every 6 hours. They download the right file for the computer, check its size and SHA-256 against the release, and offer **Restart to update**:
- **Windows:** LifeOS quits, and a small helper waits until it has fully closed, then runs the new installer, which opens LifeOS again.
- **Mac:** the new LifeOS.app is unzipped, LifeOS quits, and a helper swaps the new app in place of the old one, then opens it. If the swap fails, the old app is put back. Electron's built-in updater only works for code-signed Mac apps, so LifeOS does this step itself.

To try an update without publishing, point an installed copy at a test release: `open --env LIFEOS_UPDATES_URL=http://127.0.0.1:PORT/release --env LIFEOS_DIR=/tmp/lifeos-test /path/to/LifeOS.app`, where the URL answers like GitHub's `releases/latest` API.

**Updating the README previews.** After a big UI change, remake the GIF and screenshots in `docs/`:

```bash
npm run previews
```

It runs LifeOS on a made-up dashboard in a throwaway folder (your own data and Garmin login are never used), clicks through it in a hidden browser, and writes `docs/demo.gif`, `docs/themes.png` and `docs/screenshot.png`. It takes about a minute. Look at them before committing. If the dashboard's layout changes a lot, the walkthrough steps live in `scripts/previews/run.mjs` and the demo data in `scripts/previews/demo-data.mjs`.

## Calendars

The Schedule panel is a small calendar:
- **Day view:** an hour grid with events at their real times (side by side when they overlap), all-day events on top, and a red line for the current time.
- **Week view:** Monday to Sunday on the same grid. Click a day's heading to open it.
- **Navigation:** ‹ Today › to move around, and a Day | Week switch.

It shows your calendar events, read-only, alongside your **routine**: repeating blocks you set up with **Edit**. Each block has a start, an end and its weekdays, e.g. Deep work 09:00–12:00 on weekdays. Routine blocks have a dashed outline; calendar events use their calendar's colour.

To add your calendars, click **Connect a calendar** under Schedule, or **Calendars** in the footer:
- **Apple iCloud:** sign in with your Apple ID and an **app-specific password**. Make one at [account.apple.com](https://account.apple.com) under Sign-In and Security, then App-Specific Passwords. You can then choose which calendars to show.
- **Google Calendar, or any iCal link:** paste the calendar's **Secret address in iCal format**. Outlook and other iCal links work too. To find it in Google Calendar:
  1. Open [calendar.google.com](https://calendar.google.com) on a computer and click ⚙︎, then **Settings**.
  2. Under **Settings for my calendars**, pick the calendar.
  3. Scroll down to **Integrate calendar**. The last box there is the **Secret address in iCal format**. It's hidden behind dots, so click its copy button.
  4. Check the link has `private-` in it, then paste it into LifeOS. Don't use the **Public address**. Your calendar doesn't need to be public.
  5. Add one link per calendar.

  Keep these links private: anyone with one can see that calendar. If one gets out, click **Reset** next to it in Google Calendar to get a new link. If there's no Secret address, your admin may have turned it off. This happens with some work and school accounts, but a personal Gmail calendar will have it.

Events refresh every 5 minutes, and when you come back to the tab. Repeating events, moved or skipped repeats, and time zones are handled.

Connection details are saved in `~/.lifeos/calendar.json`, readable only by you and outside the project folder, so they're never committed. They're never sent to the browser. The calendar code is plain Node, so it works on Windows as well as macOS.

## Strava

Connect Strava with **Connect Strava** in the Strava module, or **Strava** in the footer. Once it's connected:
- **The Strava module** shows your week, the last 8 weeks and your latest activities.
- **Habits** can tick themselves. In Habits → Edit, pick a sport next to a habit (any activity, run, ride, walk or hike, swim, gym / workout, yoga / pilates). Days with a matching activity are ticked, this week and in past weeks the sync covers, so the streak counts them. Those ticks can't be undone by hand. Ticks you add yourself stay too.

Strava only shares your data with apps that you approve, and a brand-new Strava API app can only be approved by the person who made it. So everyone makes their own free API app, once:
1. Open [strava.com/settings/api](https://www.strava.com/settings/api) and log in. Strava's developer docs say making an API app needs a Strava subscription.
2. Fill in the form. For **Application Name** use anything. For **Category** use anything, e.g. Visualizer. Set **Website** to `http://localhost` and **Authorization Callback Domain** to `localhost`. If it asks for an icon, any picture will do.
3. Copy the **Client ID** and **Client Secret** into LifeOS and press **Next**.
4. Press **Connect with Strava**. Strava opens in your browser. Press **Authorize**, then go back to LifeOS.

LifeOS syncs this year's activities (and always at least the last 8 weeks) when it opens and when you come back to it, if the last sync is more than 30 minutes old. Private activities are included. Everything is kept in `~/.lifeos/strava/` (`%USERPROFILE%\.lifeos\strava` on Windows), readable only by you: your app's Client ID and Secret, the login token, and the synced activities. The secret and token are never sent to the browser. **Disconnect** in the Strava dialog forgets the login and activities, and keeps habit ticks that were already filled in.

## Spotify

Connect Spotify with **Connect Spotify** in the Spotify module, or **Spotify** in the footer.

Spotify only shares your listening with apps you approve, and its personal apps only work while the app's owner has **Spotify Premium** (for the owner and up to five people they add). So everyone makes their own free app, once:
1. Open [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), log in and press **Create app**.
2. Give it any name and description. Add the **Redirect URI** the Connect Spotify dialog shows (`http://127.0.0.1:47321/spotify/callback` in the desktop app; Spotify doesn't accept `localhost`), agree and save.
3. Copy the app's **Client ID** into the dialog. There's no secret to copy: LifeOS proves the login started on your computer with a one-off code instead (PKCE).
4. Press **Connect with Spotify**, agree in your browser, then go back to LifeOS.

Spotify only shares your **last 50 plays**, so LifeOS keeps its own log: it syncs when it opens, when you come back to it, and every 15 minutes while it's open (50 songs is about three hours). Your weekly numbers fill in from when you connect, and only while LifeOS is running. What's playing is checked every 30 seconds while the dashboard is in view. Everything is kept in `~/.lifeos/spotify/` (`%USERPROFILE%\.lifeos\spotify` on Windows), readable only by you: the Client ID, the login token, your listening log and Spotify's top lists. The token is never sent to the browser. **Disconnect** forgets the login and keeps your listening log (Spotify can't send it again). **Forget everything** deletes the log too. To take away LifeOS's access completely, also remove it at [spotify.com/account/apps](https://www.spotify.com/account/apps/).

## Garmin Sync

The dashboard pulls today's numbers from Garmin Connect:
- steps and sleep (they replace the manual values on the Vitals cards)
- sleep score
- water, if you log it in the Garmin app
- resting heart rate, HRV, Body Battery, stress and active calories, shown as extra tiles

Nourishment stays manual, because Garmin only tracks calories burned, not eaten.

**Nothing to keep running.** The dashboard syncs by itself when you open it, and when you come back to its tab, if the data is more than 30 minutes old. There's also a **Sync now** link in the Vitals panel. The dev server (`npm start`) runs the sync script once each time.

The dashboard only sees what your watch has uploaded to Garmin through the Garmin Connect app on your phone. If the watch hasn't synced, you can type the **sleep score** on the Slumber card yourself.

**Connecting** (needs Python 3.12 or newer; works on macOS, Windows and Linux):
1. With `npm start` running, click **Connect Garmin** in the Health panel, or **Garmin** in the footer.
2. The first time, click **Install Garmin support**. It sets up `garmin/.venv` with the `garminconnect` library, which takes a few seconds.
3. Enter your Garmin email and password, plus the verification code if Garmin sends one.

Your password goes only to Garmin, through a script on this computer, and is never saved. A login token is kept in `.garminconnect` in your home folder (`~/.garminconnect`, or `%USERPROFILE%\.garminconnect` on Windows), readable only by you. The same dialog shows who you're connected as, and has **Sync now** and **Disconnect**.

From a terminal instead: `npm run garmin:setup`, then `npm run garmin:login`.

The dashboard and these scripts detect macOS, Windows or Linux, and find a suitable Python themselves (`py` on Windows; `python3.12`, `python3` and so on elsewhere). If Python is missing or too old, they say what to install. macOS's built-in `python3` is too old, so get one from python.org or Homebrew.

- **Sync from the terminal:** `npm run garmin` does one sync.
- **Where the data goes:** `garmin/garmin.json`, which git ignores.
- **Who can reach it:** the dev server only serves it to this computer, not to other devices on your network.

The sync uses [`garminconnect`](https://github.com/cyberjunky/python-garminconnect), an unofficial library, because Garmin has no official API for personal accounts. If Garmin changes their site, it can break until the library is updated (`garmin/.venv/bin/pip install -U garminconnect`).
