// @vitest-environment node
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { isNewer, latestUpdate, pickAssets } = require('../electron/updates.cjs');
const { PUBLIC_KEYS, sign, verify } = require('../electron/signing.cjs');
const { cannotSelfUpdate, download, winInstaller, appBundle } = require('../electron/updater.cjs');
const reply = (body, ok = true) => async () => ({ ok, json: async () => body });

const asset = (name, size = 10) => ({ name, size, browser_download_url: `https://x/${name}`, digest: `sha256:${'a'.repeat(64)}` });
const ASSETS = ['LifeOS-1.1.0-arm64.dmg', 'LifeOS-1.1.0.dmg', 'LifeOS-1.1.0-arm64-mac.zip', 'LifeOS-1.1.0-mac.zip', 'LifeOS.Setup.1.1.0.exe'].map(n => asset(n));

test('version comparison', () => {
  expect(isNewer('v1.2.0', '1.1.9')).toBe(true);
  expect(isNewer('1.10.0', '1.9.0')).toBe(true);
  expect(isNewer('v1.0.0', '1.0.0')).toBe(false);
  expect(isNewer('0.9.0', '1.0.0')).toBe(false);
});

// A release as GitHub shows it, with its signed list (lifeos-update.json)
const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const KEYS = [publicKey.export({ format: 'der', type: 'spki' }).toString('base64')];
const LIST = { version: '1.1.0', files: ASSETS.map(a => ({ name: a.name, size: a.size, sha256: 'a'.repeat(64) })) };
const github = ({ list = LIST, key = privateKey, text = sign(list, key), assets = ASSETS, tag = 'v1.1.0' } = {}) => async (url) => (
  url === 'https://x/lifeos-update.json'
    ? { ok: true, text: async () => text }
    : { ok: true, json: async () => ({ tag_name: tag, html_url: 'https://x/r', assets: [...assets, asset('lifeos-update.json')] }) }
);
const check = (fetchImpl, current = '1.0.0') => latestUpdate(current, fetchImpl, 'win32', 'x64', KEYS);

test('update check', async () => {
  expect(await check(github())).toMatchObject({ version: '1.1.0', url: 'https://x/r', install: { name: 'LifeOS.Setup.1.1.0.exe', sha256: 'a'.repeat(64) } });
  expect(await check(github(), '1.1.0')).toBeNull();
  expect(await check(reply({ tag_name: 'v2.0.0', prerelease: true }))).toBeNull();
  expect(await check(reply({ tag_name: 'v2.0.0/../../x', assets: ASSETS }))).toBeNull(); // it becomes a folder name
  expect(await check(reply({}, false))).toBeUndefined();
  expect(await check(async () => { throw new Error('offline'); })).toBeUndefined();
});

test('only releases signed with the update key are offered at all', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  const other = crypto.generateKeyPairSync('ed25519').privateKey;
  const good = JSON.parse(sign(LIST, privateKey));
  // No list, someone else's key, a list edited after signing, nonsense
  expect(await check(reply({ tag_name: 'v1.1.0', assets: ASSETS }))).toBeNull();
  expect(await check(github({ key: other }))).toBeNull();
  expect(await check(github({ text: JSON.stringify({ ...good, signed: good.signed.replace(/a{64}/, 'b'.repeat(64)) }) }))).toBeNull();
  expect(await check(github({ text: 'nonsense' }))).toBeNull();
  // An old release's list, reused for a "newer" version
  expect(await check(github({ tag: 'v9.0.0' }))).toBeNull();
  // The installer swapped after signing, or with no checksum from GitHub
  const swap = (digest) => ASSETS.map(a => (a.name.endsWith('.exe') ? { ...a, digest } : a));
  expect(await check(github({ assets: swap(`sha256:${'c'.repeat(64)}`) }))).toBeNull();
  expect(await check(github({ assets: swap(undefined) }))).toBeNull();
  // Couldn't fetch the list: try again later, rather than "up to date"
  const down = async (url) => (url.endsWith('lifeos-update.json') ? { ok: false, status: 503 } : github()(url));
  expect(await check(down)).toBeUndefined();
  quiet.mockRestore();
});

test('signing a release: real files, names as GitHub shows them', () => {
  const { signRelease } = require('../scripts/update-key.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-sign-'));
  const file = path.join(dir, 'LifeOS Setup 1.1.0.exe');
  fs.writeFileSync(file, 'installer');
  const out = signRelease('1.1.0', [file], privateKey);
  expect(path.basename(out)).toBe('lifeos-update.json');
  expect(verify(fs.readFileSync(out, 'utf8'), '1.1.0', KEYS).files).toEqual([
    { name: 'LifeOS.Setup.1.1.0.exe', size: 9, sha256: crypto.createHash('sha256').update('installer').digest('hex') },
  ]);
  fs.rmSync(dir, { recursive: true });
});

test('LifeOS trusts exactly one update key', () => {
  expect(PUBLIC_KEYS).toHaveLength(1);
  expect(crypto.createPublicKey({ key: Buffer.from(PUBLIC_KEYS[0], 'base64'), format: 'der', type: 'spki' }).asymmetricKeyType).toBe('ed25519');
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

test('Windows: the installer is started directly, as an update, outliving the app', () => {
  // Not through PowerShell: detached, it quits without running anything
  const file = path.join(os.tmpdir(), "O'Neil", 'LifeOS.Setup.1.8.0.exe');
  expect(winInstaller(file)).toEqual([file, ['--updated'], { cwd: path.dirname(file), detached: true, stdio: 'ignore' }]);
});

test("the app only quits once the update helper is running", async () => {
  const { started } = require('../electron/updater.cjs');
  const { spawn } = require('node:child_process');
  await expect(started(spawn('/bin/sh', ['-c', 'exit 0'], { stdio: 'ignore' }))).resolves.toBeUndefined();
  await expect(started(spawn('/no/such/helper', [], { stdio: 'ignore' }))).rejects.toThrow(/ENOENT/);
});
