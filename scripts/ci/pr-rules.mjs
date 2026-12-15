#!/usr/bin/env node
// CI (pull requests): the rules in CONTRIBUTING.md that a computer can check.
//   0. The description says what the change does
//   1. Anything you can see changed → the description shows it (GIF, video or screenshot)
//   2. No version bump: releases are made by the maintainer
//   3. No private files: logins, tokens, real dashboard data
//   4. The update key LifeOS trusts stays as it is
// Reads BODY (the PR description), BASE and HEAD (commits) from the environment.
import { execFileSync } from 'node:child_process';

const { BODY = '', BASE, HEAD } = process.env;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const changed = git('diff', '--name-only', `${BASE}...${HEAD}`).split('\n').filter(Boolean);
const added = git('diff', '--name-only', '--diff-filter=A', `${BASE}...${HEAD}`).split('\n').filter(Boolean);
const problems = [];

// 0. Say what it does: some words of your own, beyond the template's comments
const words = BODY.replace(/<!--[\s\S]*?-->/g, '').replace(/^#+ .*$/gm, '').replace(/- \[[ x]\].*$/gim, '')
  .replace(/\*\*[^*]+\*\*/g, '').replace(/\s+/g, ' ').trim();
if (words.length < 30) {
  problems.push('The description is empty. Under "What it does", say in a sentence or two what this changes. For a bug fix, fill in "The bug" too: what went wrong, how to make it happen, and what happens now.');
}

// 1. Visible changes need a picture
const VISIBLE = /^(src\/(?!test\/).+\.(jsx|css)|src\/(themes|copy|moodmeter|moodColours|emoji)\.js|site\/.+|index\.html|icon\/.+)$/;
const visible = changed.filter(f => VISIBLE.test(f));
const PICTURE = /!\[[^\]]*\]\([^)]+\)|<img\s|<video\s|github\.com\/user-attachments\/|\.(gif|png|jpe?g|webp|mp4|mov)\b/i;
if (visible.length && !PICTURE.test(BODY.replace(/<!--[\s\S]*?-->/g, ''))) {
  problems.push(
    `This changes what LifeOS looks like (${visible.slice(0, 4).join(', ')}${visible.length > 4 ? '…' : ''}), but the description has no GIF, video or screenshot.\n` +
    '   Record your change (e.g. Kap on a Mac, ScreenToGif on Windows) and drag the file into the pull request description.\n' +
    '   Tip: `npm run demo` runs LifeOS on made-up data, so nothing personal ends up in the recording.',
  );
}

// 2. No version bump
const version = (rev) => { try { return JSON.parse(git('show', `${rev}:package.json`)).version; } catch { return null; } };
if (version(BASE) !== version(HEAD)) {
  problems.push(`package.json's version changed (${version(BASE)} → ${version(HEAD)}). Leave it as it is: the maintainer sets it when releasing.`);
}

// 3. No private files
const PRIVATE = [
  [/(^|\/)\.env(\.|$)/, 'an .env file'],
  [/(^|\/)(tokens?|credentials|secrets?)(\.[a-z]+)?$/i, 'a token or credentials file'],
  [/\.(pem|p12|key|cer|mobileprovision)$/i, 'a key or certificate'],
  [/^garmin\/(garmin|history)\.json$/, 'Garmin data'],
  [/(^|\/)\.lifeos\//, 'a LifeOS data folder'],
  [/^data\.json$/, 'a dashboard data file'],
  [/^\.claude\/settings\.local\.json$/, 'local Claude settings'],
];
for (const file of added) {
  const hit = PRIVATE.find(([re]) => re.test(file));
  if (hit) problems.push(`${file} looks like ${hit[1]}. Remove it from the pull request.`);
}

// 4. The update key: whoever holds its other half can update everyone's LifeOS
if (changed.includes('electron/update-keys.json')) {
  problems.push('electron/update-keys.json changed. It decides whose updates LifeOS trusts, so only the maintainer changes it.');
}

if (problems.length) {
  console.error(`Pull request rules: ${problems.length} to fix\n\n${problems.map(p => ` • ${p}`).join('\n\n')}\n`);
  process.exit(1);
}
console.log(`Pull request rules: all good (${changed.length} files changed${visible.length ? ', with a picture of the visible changes' : ''}).`);
