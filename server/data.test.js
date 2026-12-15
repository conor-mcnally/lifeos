// @vitest-environment node
// The data file and backups, in a temporary data folder
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-test-'));
process.env.LIFEOS_DIR = dir;
// Backups go to your real Documents folder unless told otherwise
fs.writeFileSync(path.join(dir, 'backup.json'), JSON.stringify({ folder: path.join(dir, 'backups') }));
const require = createRequire(import.meta.url);
const express = require('express');
const backups = require('./backups.js');
const addRoutes = require('./routes.js');

let base;
let server;
const H = { 'X-Requested-With': 'lifeos', 'Content-Type': 'application/json' };
const call = async (method, url, body, headers = H) => {
  const res = await fetch(base + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return [res.status, await res.json().catch(() => null)];
};

beforeAll(async () => {
  const app = express();
  addRoutes(app);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('data file: empty, save, read back; changes need the header', async () => {
  expect((await call('GET', '/state'))[0]).toBe(404);
  expect((await call('POST', '/state', { data: { motto: 'x' } }, { 'Content-Type': 'application/json' }))[0]).toBe(400);
  const [status, body] = await call('POST', '/state', { version: 12, savedAt: '2026-12-08T10:00:00.000Z', data: { motto: 'hello' } });
  expect([status, body.ok]).toEqual([200, true]);
  expect((await call('GET', '/state'))[1]).toEqual({ version: 12, savedAt: '2026-12-08T10:00:00.000Z', data: { motto: 'hello' } });
  expect(fs.statSync(path.join(dir, 'data.json')).mode & 0o777).toBe(0o600);
  expect((await call('POST', '/state', { nope: 1 }))[0]).toBe(400);
});

test('backups: settings, back up now, one per day, keep the newest N, restore', async () => {
  const folder = path.join(dir, 'My Backups');
  let [, s] = await call('POST', '/backup/settings', { folder, frequency: 'weekly', keep: 2 });
  expect(s).toMatchObject({ folder, frequency: 'weekly', keep: 2 });
  expect((await call('POST', '/backup/settings', { folder: 'relative/path' }))[1].error).toMatch(/full folder path/);

  [, s] = await call('POST', '/backup/now');
  expect(s.done).toBe(true);
  expect(s.status.backups).toHaveLength(1);

  // Pretend it's been running a while: back-dated backups, then prune to 2
  for (const day of ['2026-11-01', '2026-11-08', '2026-11-15']) {
    fs.writeFileSync(path.join(folder, `lifeos-backup-${day}.json`), '{"data":{}}');
  }
  fs.writeFileSync(path.join(folder, 'my-own-notes.txt'), 'leave me alone');
  backups.backup({ force: true });
  const names = fs.readdirSync(folder).sort();
  expect(names.filter(n => n.startsWith('lifeos-backup-'))).toHaveLength(2);
  expect(names).toContain('my-own-notes.txt');                     // only our own files are ever removed

  // Weekly: not due again the same week
  expect(backups.backup()).toEqual({ done: false, reason: 'not due' });

  const latest = backups.status().latest.name;
  const res = await fetch(`${base}/backup/file?name=${latest}`);
  expect((await res.json()).data).toEqual({ motto: 'hello' });
  expect((await fetch(`${base}/backup/file?name=../data.json`)).status).toBe(404);
});

test('daily backups happen when due, and off means off', () => {
  backups.saveConfig({ frequency: 'daily' });
  const tomorrow = new Date(Date.now() + 36 * 3600 * 1000);
  expect(backups.backup({ now: tomorrow }).done).toBe(true);
  backups.saveConfig({ frequency: 'off' });
  expect(backups.backup({ now: new Date(Date.now() + 5 * 86400000) })).toEqual({ done: false, reason: 'off' });
});
