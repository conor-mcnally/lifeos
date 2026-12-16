# Changelog

What's new in each version of LifeOS, newest first. Installed copies (1.1.0 and later) update themselves.

Contributors: if users will notice your change, add a short, plain line under **Next version**. It becomes the release notes.

### Next version (not released yet)
- Fixed: LifeOS didn't open if another program was already using its usual port (47321). It picks a free one now.

### 1.8.0 · 15 Dec 2026
- **Windows: updating works now.** "Restart to update" closed LifeOS but never installed anything, so it kept offering the same update. The broken part is in the version you already have, so **on Windows, install this one by hand, once**: download LifeOS.Setup.1.8.0.exe, quit LifeOS, and open it. Your data is kept, and updates after this one install themselves. (Macs weren't affected.)
- **Weekly pay, with a different amount each time:** Money's payday can now be every week on the day you choose, like every Wednesday. Each payday gets its own row to fill in when you know the amount. Add next week's early and it waits as "expected", then counts on the day. Paid every few weeks or monthly, but never the same amount? Tick "The amount changes each time".
- **Pay that adds itself:** if you're paid the same each time, put the amount in your payday and it's added to Money every payday. You can still change a single one, for overtime say.
- Click any pay amount in Money to correct it, no Edit needed.
- Fixed: setting your payday without touching the day (or number of weeks) menu saved Sunday (or every week) instead of what it showed. If your countdown looks wrong, set it again.

### 1.7.2 · 15 Dec 2026
- **Safer updates:** every update is now signed, and LifeOS ignores any that isn't. Nobody can slip you a fake one, even if they got into the project's GitHub account.

### 1.7.1 · 15 Dec 2026
- **Security:** a website open in your browser could, with some effort, have reached LifeOS while the desktop app was running, and read or changed your dashboard. It's now refused, and LifeOS can't be shown inside another site's page.
- **Security:** the desktop app only runs its own code, only opens web links (never a file dropped on the window), can't use your camera or microphone, and never installs an update it can't check. It also has the latest Electron, with its browser security fixes.
- Calendar links have to stay on https all the way, even when they redirect.

### 1.7.0 · 15 Dec 2026
- **Focus:** a new module, a simple pomodoro timer. 25 minutes of focus, then a 5 minute break, and a longer one after every 4th session, with a soft chime when each one ends. The time left shows in the window title and in the strip under the header, it keeps going if you close the app, and it counts your focus time today and this week. Change the lengths in Edit. Add it with Customise.
- **Ambient mode:** a calm full-screen view for when you step away, or for a second screen: a big clock, the weather, what's on now, a running focus timer and what's playing, all in your theme: its scene, header art, fonts and greeting (Koda's husky, the Scrambler bike, "Lead the pack"). It starts by itself after 10 minutes away, or press **A** or the ☾ button. Move the mouse or press any key to come back. Change when it starts (or make it only start when you ask), and choose whether to keep the screen on, in Customise.

### 1.6.0 · 14 Dec 2026
- **Habits can have a goal:** every day (as before), or a number of times a week or a month, like 3× a week for running or the gym, so rest days don't break anything. They show "2 of 3 this week", their streak counts the weeks (or months) you hit the goal, and you get a cheer when you hit it. The strip under the header only reminds you once there aren't enough days left to skip, and the weekly review scores them against the goal.
- **Mail:** a new module with your unread email from **Gmail** and **Outlook** (including work Microsoft 365 accounts). Connect as many inboxes as you like and label them (Personal, Work, or your own), then switch between them or see them all together. Each email opens in Gmail or Outlook. Read-only: LifeOS sees senders, subjects and unread counts, never what your emails say. Add it with Customise.
- **+ Add habit** right on the Habits block, with how often, no Edit needed.
- Fixed: Cottage and Noir said "1 days".

### 1.5.0 · 14 Dec 2026
- **Payday countdown** in Money: set how you're paid (the same date each month, the last working day, the last Thursday or any weekday of the month, or every few weeks) and it shows "Payday in 6 days" and about how much you can spend a day until then.
- **Evening mood reminder:** if you haven't picked a mood by the evening, the strip under the header asks "How was today?". Click it to choose. Pick the time (or turn it off) in Mood → Edit.
- **Streak milestones:** a cheer for every whole week of a habit streak, and a big one with confetti every 50 days.
- **Birthday:** add yours in the profile picture menu, and LifeOS wishes you a happy one on the day.
- **Countdown day:** on the day, the countdown lights up and says "Christmas is today!", with a little celebration.
- **Quick add:** press **N** anywhere to jump straight to adding a task.

### 1.4.0 · 14 Dec 2026
- **Notes:** a new module, a scratchpad for phone numbers, ideas and things to remember. Saved as you type. Add it with Customise.
- **Mood:** the map stays closed until you click **Choose a mood**, so the block looks calm on the dashboard. **Year in review** shows every day of the year as a square in that day's mood colour (hover for the word and note), what you felt most this month, and earlier years.
- **Money:** amounts are read the way you type them: "£4.50", "2,10" and "1,200" all work now, everywhere you type money. The quick **+** stays open and turns red if it can't read what you typed, instead of quietly doing nothing. Typing a new total in Edit, or making an expense fixed, now clears its old "what went in" breakdown.
- **Hero:** a comic-book theme. Suit up! Inked panels with a hard shadow, Bangers headings, Missions, Mission Briefing, Previously On…, The Hero Fund, a POW! in the header, and the page is newsprint halftone with speed rays and a comic city skyline.
- **Scrambler:** an adventure-bike theme for touring and trails. Ride on: The Route, Riding Weather, Under the Helmet, Pit Stops and The Tank (+ Fill the tank), a scrambler kicking up dust in the header, and the page a golden-hour ride through the hills with a gravel road winding off to the horizon.

### 1.3.0 · 14 Dec 2026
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
