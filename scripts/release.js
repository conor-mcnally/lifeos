#!/usr/bin/env node
// npm run release -- "What changed"
// Builds the Mac and Windows apps for the version in package.json and
// publishes them as a GitHub release. Copies of the app that are already
// installed download it and offer "Restart to update".
//
// Before running: bump the version, e.g.  npm version minor --no-git-tag-version
const { execFileSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { version } = require('../package.json');
const tag = `v${version}`;
const notes = process.argv.slice(2).join(' ') || `LifeOS ${version}`;
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

try { execFileSync('gh', ['auth', 'status'], { stdio: 'ignore' }); } catch { fail('Log in to GitHub first: gh auth login'); }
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

execFileSync('gh', ['release', 'create', tag, ...files, '--title', `LifeOS ${version}`, '--notes', notes], { cwd: root, stdio: 'inherit' });
console.log(`\nReleased ${tag}. Installed apps (1.1.0 and later) download it by themselves within a few hours, or on next launch, and offer "Restart to update".`);
