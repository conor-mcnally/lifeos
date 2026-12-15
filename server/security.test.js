// @vitest-environment node
// Keeping other websites (and other devices) away from the local server
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-security-'));
process.env.LIFEOS_DIR = dir;
// Backups would otherwise go to your real Documents folder
fs.writeFileSync(path.join(dir, 'backup.json'), JSON.stringify({ folder: path.join(dir, 'backups'), frequency: 'off' }));
const require = createRequire(import.meta.url);
const express = require('express');
const { contentPolicy, isWebUrl } = require('./security.js');

let server;
let port;
// fetch won't let you set Host, so plain http
const call = (method, url, headers, body) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, method, path: url, headers }, res => {
    let text = '';
    res.on('data', d => { text += d; });
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
  });
  req.on('error', reject);
  req.end(body);
});
const H = { 'X-Requested-With': 'lifeos' };
const BODY = JSON.stringify({ data: { motto: 'private' } });

beforeAll(async () => {
  const app = express();
  require('./routes.js')(app);
  await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
  port = server.address().port;
  expect((await call('POST', '/state', { Host: `127.0.0.1:${port}`, ...H }, BODY)).status).toBe(200);
});
afterAll(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('the dashboard itself gets in, by any of this computer\'s names', async () => {
  for (const name of ['localhost', '127.0.0.1', '[::1]']) {
    const Host = `${name}:${port}`;
    expect((await call('GET', '/state', { Host, 'Sec-Fetch-Site': 'same-origin' })).text).toContain('private');
    expect((await call('POST', '/state', { Host, Origin: `http://${Host}`, 'Sec-Fetch-Site': 'same-origin', ...H }, BODY)).status).toBe(200);
  }
});

test('a website pointing its own domain at this computer is refused', async () => {
  for (const Host of [`evil.example:${port}`, `127.0.0.1.evil.example:${port}`, `localhost.evil.example`]) {
    const read = await call('GET', '/state', { Host });
    expect(read.status).toBe(403);
    expect(read.text).not.toContain('private');
    expect((await call('POST', '/state', { Host, Origin: `http://${Host}`, ...H }, BODY)).status).toBe(403);
  }
});

test('other sites and other local apps are refused, whatever they send', async () => {
  const Host = `127.0.0.1:${port}`;
  for (const extra of [
    { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' },
    { Origin: 'https://evil.example' }, { Origin: 'null' }, { Origin: 'http://127.0.0.1:1' },
  ]) {
    expect((await call('GET', '/state', { Host, ...extra })).status).toBe(403);
    expect((await call('POST', '/state', { Host, ...extra, ...H }, BODY)).status).toBe(403);
  }
  expect((await call('POST', '/state', { Host }, BODY)).status).toBe(400); // no header
});

test('services can still send you back after you approve them, but only to this computer', async () => {
  for (const service of ['strava', 'spotify', 'mail']) {
    const url = `/${service}/callback?error=access_denied&state=x`;
    const back = await call('GET', url, { Host: `127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' });
    expect(back.headers['content-type']).toMatch(/html/);
    expect((await call('GET', url, { Host: `evil.example:${port}` })).status).toBe(403);
  }
});

test('answers can\'t be framed by other sites', async () => {
  const { headers } = await call('GET', '/state', { Host: `127.0.0.1:${port}` });
  expect(headers).toMatchObject({ 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff' });
});

test('content policy: the theme script by its fingerprint, nothing else inline', () => {
  const policy = contentPolicy('<script>\r\n go()\r\n</script><script type="module" src="/a.js"></script>');
  const hash = crypto.createHash('sha256').update('\n go()\n').digest('base64'); // browsers hash with plain line ends
  expect(policy).toContain(`script-src 'self' 'sha256-${hash}';`);
  expect(policy).toContain("frame-ancestors 'none'");
});

test('only web addresses are handed to the system', () => {
  expect(['https://a.com', 'http://a.com/x'].every(isWebUrl)).toBe(true);
  expect(['file:///Applications/Calculator.app', 'smb://host/share', 'javascript:alert(1)', 'ms-msdt:/id', 'nonsense'].some(isWebUrl)).toBe(false);
});
