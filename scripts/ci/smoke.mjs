#!/usr/bin/env node
// Open LifeOS (from the repo, or a packaged build) in smoke-test mode, and fail
// unless the dashboard actually draws. Used by CI and `npm run app:check`.
// Its data, backups and browser profile all go in a throwaway folder, so it's
// safe to run on a computer where you use LifeOS.
//   node scripts/ci/smoke.mjs                      the repo copy (npx electron .)
//   node scripts/ci/smoke.mjs <path to the app>    a packaged LifeOS
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const exe = process.argv[2];
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-smoke-'));
const dataDir = path.join(temp, 'data');
fs.mkdirSync(dataDir);
// Backups would otherwise go to ~/Documents/LifeOS Backups
fs.writeFileSync(path.join(dataDir, 'backup.json'), JSON.stringify({ folder: path.join(temp, 'backups'), frequency: 'off' }));
// The browser profile keeps its own copy of the dashboard, so it needs to be separate too
const profile = `--user-data-dir=${path.join(temp, 'profile')}`;
process.on('exit', () => {
  try { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* still in use: the system clears it */ }
});

const env = { ...process.env, LIFEOS_SMOKE_TEST: '1', LIFEOS_DIR: dataDir };
const windows = process.platform === 'win32';
const child = exe
  ? spawn(exe, [profile], { env })
  : spawn(windows ? 'npx.cmd' : 'npx', ['electron', '.', windows ? `"${profile}"` : profile], { env, shell: windows });

let output = '';
child.stdout.on('data', d => { output += d; process.stdout.write(d); });
child.stderr.on('data', d => { output += d; process.stderr.write(d); });

const timer = setTimeout(() => { console.error('\nSMOKE: no answer in 120s'); child.kill(); process.exit(1); }, 120_000);
child.on('exit', (code) => {
  clearTimeout(timer);
  const ok = /SMOKE OK .* :: (.+)/.exec(output);
  const blocks = ok ? ok[1].split(' | ') : [];
  // The dashboard must have drawn its blocks (a fresh one has nine)
  if (!ok || blocks.length < 6 || code !== 0) {
    console.error(`\nSMOKE FAILED (exit ${code}). ${ok ? `Only ${blocks.length} blocks drew.` : 'The dashboard never loaded.'}`);
    process.exit(1);
  }
  console.log(`\nSMOKE PASSED: ${blocks.length} blocks drew.`);
  process.exit(0);
});
