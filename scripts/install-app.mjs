#!/usr/bin/env node
// npm run app:install   (Mac)
// Builds LifeOS from this folder and puts it in /Applications, so you can open
// it from the Dock like any other app. Run it again after a change to update
// that copy: your data isn't in the app, so it's untouched.
//
// The new build has to open and draw the dashboard (hidden, on throwaway data)
// before it replaces the one you have. If LifeOS is open, it's reopened.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const INSTALLED = '/Applications/LifeOS.app';
const EXE = 'Contents/MacOS/LifeOS';
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });
const bin = (name) => path.join(root, 'node_modules', '.bin', name);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

// The installed copy's main process, if it's open (not a copy run from the repo)
function openCopy() {
  const { stdout } = spawnSync('/bin/ps', ['-axo', 'pid=,comm='], { encoding: 'utf8' });
  const line = stdout.split('\n').find(l => l.trim().endsWith(` ${INSTALLED}/${EXE}`));
  return line ? Number(line.trim().split(' ')[0]) : null;
}
const isRunning = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

if (process.platform !== 'darwin') fail('This is for Macs. On Windows, run npm run dist:win and open the installer it makes.');

run(bin('vite'), ['build']);
run(bin('electron-builder'), ['--mac', 'dir', '--publish', 'never']);
const built = path.join(root, 'release', process.arch === 'arm64' ? 'mac-arm64' : 'mac', 'LifeOS.app');

try {
  run(process.execPath, [path.join(root, 'scripts', 'ci', 'smoke.mjs'), path.join(built, EXE)]);
} catch {
  fail("The new build didn't open properly, so it wasn't installed. The LifeOS you had is unchanged.");
}

// Copy it alongside first, so swapping is instant and can be undone
const next = `${INSTALLED}.new`;
const old = `${INSTALLED}.old`;
fs.rmSync(next, { recursive: true, force: true });
run('/usr/bin/ditto', [built, next]);

const pid = openCopy();
if (pid) {
  process.kill(pid, 'SIGTERM'); // the same as Quit
  for (let i = 0; i < 50 && isRunning(pid); i++) await sleep(200);
  if (isRunning(pid)) {
    fs.rmSync(next, { recursive: true, force: true });
    fail("LifeOS is open and didn't close. Quit it, then run this again.");
  }
}

fs.rmSync(old, { recursive: true, force: true });
if (fs.existsSync(INSTALLED)) fs.renameSync(INSTALLED, old);
try {
  fs.renameSync(next, INSTALLED);
} catch (err) {
  if (fs.existsSync(old)) fs.renameSync(old, INSTALLED);
  fail(`Couldn't put it in Applications (${err.message}). Nothing has changed.`);
}
fs.rmSync(old, { recursive: true, force: true });
// Don't leave a second LifeOS.app behind: Spotlight and `open -a LifeOS` could
// open that one instead, and it would never be the updated copy
fs.rmSync(built, { recursive: true, force: true });

if (pid) run('/usr/bin/open', [INSTALLED]);
console.log(`\nInstalled ${INSTALLED}${pid ? ' and reopened it' : ''}.`);
