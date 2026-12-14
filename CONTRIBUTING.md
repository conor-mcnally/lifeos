# Contributing to LifeOS

Thanks for helping. LifeOS is a personal dashboard that people use every day,
so the bar is: it works, it looks right, and nobody's data is put at risk.

## The short version

1. Fork, make a branch, make your change.
2. Add or update tests (`src/test/`, `server/*.test.js`).
3. Open a pull request. The form asks what kind of change it is:
   - **New feature, or anything you can see:** show it with a GIF, video or
     screenshots. The maintainer mostly reviews by looking at what it does.
   - **Bug fix:** say what went wrong, how to make it happen, and what happens
     now (with a screenshot if it's something you can see).
4. Wait for every check to go green. A pull request can only be merged when
   they all pass.

Found a bug or have an idea but not building it yourself? Open an issue: there
are short forms for both.

## Getting set up

```bash
npm install
npm start          # the dashboard in your browser, http://localhost:3000
npm run app        # the desktop app (Electron)
npm run demo       # the dashboard on made-up data: use this for recordings
npm test           # all the tests
```

Your own dashboard data lives in `~/.lifeos/`. Never commit anything from there.

## Showing your change

Anything you can see change (components, styles, themes, wording, the product
page) needs a GIF, video or screenshots in the pull request description.
The **Pull request rules** check fails until there is one.

- Record with [Kap](https://getkap.co) on a Mac or [ScreenToGif](https://www.screentogif.com) on Windows.
- Run `npm run demo` first: it fills the dashboard with a made-up person, so
  nothing of yours ends up in the recording.
- Before and after is ideal. Show a dark theme too if colours changed.
- Drag the file straight into the description on GitHub.

## What the checks do

Every pull request runs these. All must pass before it can merge.

| Check | What it makes sure of |
|---|---|
| **Tests and builds** | Every test passes, the dashboard builds, the product page and live demo build, and app dependencies have no serious known security problems. |
| **Desktop app (macOS)** | The app is packaged as a real Mac release would be, opened, and the dashboard draws. |
| **Desktop app (Windows)** | The same on Windows. |
| **Pull request rules** | The description says what the change does. Visible changes come with a picture. The version in `package.json` isn't changed (releases are the maintainer's). No private files are added (logins, tokens, keys, real dashboard data). |

Your very first pull request waits for the maintainer to press "Approve and
run" before the checks start (GitHub does this for new contributors). After
that they run by themselves.

If a check fails, open it on GitHub to see exactly what went wrong, push a fix,
and the checks run again. Editing the description re-runs the rules check, so
adding a GIF is enough to turn it green.

## Guidelines

- **Keep data local.** LifeOS has no server of its own. Data stays in
  `~/.lifeos/`, and connections go straight from the user's computer to the
  service. Don't add analytics, tracking or new places data is sent.
- **Every theme.** Colours come from theme variables (`src/themes.css`), never
  fixed values. The theme tests check text stays readable in all of them.
- **Plain words.** Labels and messages are short, plain English. Say what
  happened and what to do next.
- **Old data keeps working.** If you change how something is saved, upgrade
  older data in `src/store.jsx` (`migrate`) and test it.
- **Changelog.** If users will notice your change, add a short, plain line
  under "Next version" in [CHANGELOG.md](CHANGELOG.md), e.g. "Tasks: drag
  to reorder them". It becomes the release notes.
- **Small pull requests** are reviewed and merged faster than big ones.

## Licence

LifeOS is [MIT licensed](LICENSE). By opening a pull request you agree your
contribution is shared under the same licence.

## Releases

Only the maintainer releases (`npm run release`), which turns the
"Next version" list in CHANGELOG.md into the release notes. Installed copies update
themselves from GitHub releases, so a merge to `main` doesn't reach anyone's
computer until a release is made.
