#!/usr/bin/env node
// npm run release              (notes from CHANGELOG.md)
// npm run release -- "Notes"   (or say them here)
// Builds the Mac and Windows apps for the version in package.json and
// publishes them as a GitHub release. Copies of the app that are already
// installed download it and offer "Restart to update".
//
// With no notes, CHANGELOG.md's "Next version" list becomes this version's
// notes, and the changelog is updated (that list is filed under the version
// and today's date, with a fresh empty "Next version") and pushed.
//
// Each release is signed with your update key (npm run update-key), or
// installed copies would ignore it.
//
// Before running: bump the version, e.g.  npm version minor --no-git-tag-version
const { execFileSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { readKey, signRelease } = require('./update-key.js');

const root = path.join(__dirname, '..');
const { version } = require('../package.json');
const tag = `v${version}`;
const CHANGELOG = path.join(root, 'CHANGELOG.md');
const NEXT = '### Next version (not released yet)';
const NOTHING = '- Nothing yet.';

// The "Next version" list in CHANGELOG.md: { start, end, bullets }
function nextVersion(readme) {
  const start = readme.indexOf(NEXT);
  if (start === -1) return null;
  const rest = readme.slice(start + NEXT.length);
  const next = rest.search(/\n### /);
  const end = next === -1 ? readme.length : start + NEXT.length + next;
  const bullets = readme.slice(start + NEXT.length, end).trim();
  return { start, end, bullets: bullets === NOTHING ? '' : bullets };
}

let notes = process.argv.slice(2).join(' ');
let fileChangelog = null;
if (!notes) {
  const readme = fs.readFileSync(CHANGELOG, 'utf8');
  const next = nextVersion(readme);
  if (!next?.bullets) fail(`No notes: add what changed under "${NEXT}" in CHANGELOG.md, or run: npm run release -- "What changed"`);
  notes = next.bullets;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  fileChangelog = () => {
    const updated = `${readme.slice(0, next.start)}${NEXT}\n${NOTHING}\n\n### ${version} · ${date}\n${next.bullets}\n${readme.slice(next.end)}`;
    fs.writeFileSync(CHANGELOG, updated);
    execFileSync('git', ['commit', '-m', `Changelog: ${version}`, '--', 'CHANGELOG.md'], { cwd: root, stdio: 'inherit' });
    execFileSync('git', ['push', 'origin', 'HEAD'], { cwd: root, stdio: 'inherit' });
  };
}
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

try { execFileSync('gh', ['auth', 'status'], { stdio: 'ignore' }); } catch { fail('Log in to GitHub first: gh auth login'); }
try { readKey(); } catch (err) { fail(err.message); }
let exists = true;
try { execFileSync('gh', ['release', 'view', tag], { cwd: root, stdio: 'ignore' }); } catch { exists = false; }
if (exists) fail(`${tag} is already released. Bump the version first: npm version minor --no-git-tag-version`);

console.log(`Building LifeOS ${version}…`);
run('npm run dist:mac');
run('npm run dist:win');

// The disk images and installer are for downloading by hand; the zips are
// what Macs update themselves from (electron/updater.cjs)
const files = [
  `LifeOS-${version}-arm64.dmg`, `LifeOS-${version}.dmg`,
  `LifeOS-${version}-arm64-mac.zip`, `LifeOS-${version}-mac.zip`,
  `LifeOS Setup ${version}.exe`,
]
  .map(name => path.join(root, 'release', name));
const missing = files.filter(f => !fs.existsSync(f));
if (missing.length) fail(`Build files missing: ${missing.map(f => path.basename(f)).join(', ')}`);

files.push(signRelease(version, files));
execFileSync('gh', ['release', 'create', tag, ...files, '--title', `LifeOS ${version}`, '--notes', notes], { cwd: root, stdio: 'inherit' });
if (fileChangelog) fileChangelog();
console.log(`\nReleased ${tag}. Installed apps (1.1.0 and later) download it by themselves within a few hours, or on next launch, and offer "Restart to update".`);
