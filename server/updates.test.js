// @vitest-environment node
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { isNewer, latestUpdate, pickAssets } = require('../electron/updates.cjs');
const { cannotSelfUpdate, download, winCommand, appBundle } = require('../electron/updater.cjs');
const reply = (body, ok = true) => async () => ({ ok, json: async () => body });

const asset = (name, size = 10) => ({ name, size, browser_download_url: `https://x/${name}`, digest: `sha256:${'a'.repeat(64)}` });
const ASSETS = ['LifeOS-1.1.0-arm64.dmg', 'LifeOS-1.1.0.dmg', 'LifeOS-1.1.0-arm64-mac.zip', 'LifeOS-1.1.0-mac.zip', 'LifeOS.Setup.1.1.0.exe'].map(n => asset(n));

test('version comparison', () => {
  expect(isNewer('v1.2.0', '1.1.9')).toBe(true);
  expect(isNewer('1.10.0', '1.9.0')).toBe(true);
  expect(isNewer('v1.0.0', '1.0.0')).toBe(false);
  expect(isNewer('0.9.0', '1.0.0')).toBe(false);
});

test('update check', async () => {
  expect(await latestUpdate('1.0.0', reply({ tag_name: 'v1.1.0', html_url: 'https://x/r', assets: ASSETS }), 'win32'))
    .toMatchObject({ version: '1.1.0', url: 'https://x/r', install: { name: 'LifeOS.Setup.1.1.0.exe', sha256: 'a'.repeat(64) } });
  expect(await latestUpdate('1.1.0', reply({ tag_name: 'v1.1.0' }))).toBeNull();
  expect(await latestUpdate('1.0.0', reply({ tag_name: 'v2.0.0', prerelease: true }))).toBeNull();
  expect(await latestUpdate('1.0.0', reply({ tag_name: 'v2.0.0/../../x', assets: ASSETS }))).toBeNull(); // it becomes a folder name
  expect(await latestUpdate('1.0.0', reply({}, false))).toBeUndefined();
  expect(await latestUpdate('1.0.0', async () => { throw new Error('offline'); })).toBeUndefined();
});

test('each computer gets its own files', () => {
  const names = (p, a) => { const r = pickAssets(ASSETS, p, a); return [r.install?.name, r.download?.name]; };
  expect(names('darwin', 'arm64')).toEqual(['LifeOS-1.1.0-arm64-mac.zip', 'LifeOS-1.1.0-arm64.dmg']);
  expect(names('darwin', 'x64')).toEqual(['LifeOS-1.1.0-mac.zip', 'LifeOS-1.1.0.dmg']);
  expect(names('win32', 'x64')).toEqual(['LifeOS.Setup.1.1.0.exe', 'LifeOS.Setup.1.1.0.exe']);
  expect(names('linux', 'x64')).toEqual([undefined, undefined]);
  // A release from before the zips: Macs fall back to downloading by hand
  expect(pickAssets(ASSETS.filter(a => !a.name.endsWith('.zip')), 'darwin', 'arm64').install).toBeNull();
  expect(pickAssets([asset('../../evil.exe')], 'win32', 'x64').install).toBeNull();
});

test('when the app can update itself', () => {
  expect(cannotSelfUpdate({ packaged: false, platform: 'darwin' })).toMatch(/not the installed app/);
  expect(cannotSelfUpdate({ packaged: true, platform: 'win32' })).toBeNull();
  expect(cannotSelfUpdate({ packaged: true, platform: 'darwin', exePath: '/Volumes/LifeOS 1.1.0/LifeOS.app/Contents/MacOS/LifeOS' })).toMatch(/Applications/);
  expect(cannotSelfUpdate({ packaged: true, platform: 'darwin', exePath: '/private/var/folders/x/AppTranslocation/y/d/LifeOS.app/Contents/MacOS/LifeOS' })).toMatch(/Applications/);
  expect(appBundle('/Applications/LifeOS.app/Contents/MacOS/LifeOS')).toBe('/Applications/LifeOS.app');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-app-'));
  expect(cannotSelfUpdate({ packaged: true, platform: 'darwin', exePath: path.join(dir, 'LifeOS.app/Contents/MacOS/LifeOS') })).toBeNull();
  fs.rmSync(dir, { recursive: true });
});

test('downloads are checked against the release', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-dl-'));
  const bytes = Buffer.from('the new installer');
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const serve = (body) => async () => new Response(body, { status: 200 });
  const progress = [];
  const dest = await download({ url: 'x', size: bytes.length, sha256 }, path.join(dir, 'a.exe'), p => progress.push(p), serve(bytes));
  expect(fs.readFileSync(dest, 'utf8')).toBe('the new installer');
  expect(progress.at(-1)).toBe(1);
  await expect(download({ url: 'x', size: bytes.length, sha256: 'b'.repeat(64) }, path.join(dir, 'b.exe'), undefined, serve(bytes))).rejects.toThrow(/didn't match/);
  await expect(download({ url: 'x', size: 999, sha256 }, path.join(dir, 'c.exe'), undefined, serve(bytes))).rejects.toThrow(/cut short/);
  expect(fs.existsSync(path.join(dir, 'b.exe'))).toBe(false);
  await expect(download({ url: 'x', size: bytes.length, sha256: null }, path.join(dir, 'd.exe'), undefined, serve(bytes))).rejects.toThrow(/no checksum/);
  fs.rmSync(dir, { recursive: true });
});

test('the Windows helper quotes the installer path', () => {
  expect(winCommand(42, "C:\\Users\\O'Neil\\Temp\\LifeOS.Setup.1.1.0.exe"))
    .toBe("Wait-Process -Id 42 -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 800; Start-Process -FilePath 'C:\\Users\\O''Neil\\Temp\\LifeOS.Setup.1.1.0.exe' -ArgumentList '--updated'");
});

test("the app only quits once the update helper is running", async () => {
  const { started } = require('../electron/updater.cjs');
  const { spawn } = require('node:child_process');
  await expect(started(spawn('/bin/sh', ['-c', 'exit 0'], { stdio: 'ignore' }))).resolves.toBeUndefined();
  await expect(started(spawn('/no/such/helper', [], { stdio: 'ignore' }))).rejects.toThrow(/ENOENT/);
});
