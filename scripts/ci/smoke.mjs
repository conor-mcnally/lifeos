#!/usr/bin/env node
// CI: open LifeOS (from the repo, or a packaged build) in smoke-test mode on a
// throwaway data folder, and fail unless the dashboard actually draws.
//   node scripts/ci/smoke.mjs                      the repo copy (npx electron .)
//   node scripts/ci/smoke.mjs <path to the app>    a packaged LifeOS
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const exe = process.argv[2];
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-smoke-'));
const env = { ...process.env, LIFEOS_SMOKE_TEST: '1', LIFEOS_DIR: dataDir };
const child = exe
  ? spawn(exe, [], { env })
  : spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron', '.'], { env, shell: process.platform === 'win32' });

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
