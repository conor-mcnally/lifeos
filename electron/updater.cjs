// ============================================================
//  Installing updates in the desktop app.
//
//  When electron/updates.cjs finds a newer release, this downloads it in
//  the background, checks it's exactly the file GitHub has (size and
//  SHA-256), and on "Restart to update":
//
//    Windows  quits, then runs the new installer, which installs over this
//             copy and opens LifeOS again. A small PowerShell helper waits
//             for the app to have fully quit first, so the installer never
//             finds it still running.
//    macOS    unzips the new LifeOS.app, quits, swaps it in place of this
//             one (putting the old one back if anything goes wrong), and
//             opens it. Done by hand rather than with Electron's updater,
//             which only works for code-signed apps.
//
//  If this copy can't update itself (run from the disk image, from a folder
//  it can't write to, or not the packaged app), the banner links straight
//  to the right file to download instead.
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { Readable, Transform } = require('stream');
const { pipeline } = require('stream/promises');

const WORK = path.join(os.tmpdir(), 'lifeos-update');

// The LifeOS.app this is running from (macOS), e.g. /Applications/LifeOS.app
function appBundle(exePath = process.execPath) {
  const bundle = path.resolve(exePath, '..', '..', '..');
  return bundle.endsWith('.app') ? bundle : null;
}

// Can this copy replace itself? (A reason it can't, or null if it can.)
function cannotSelfUpdate({ packaged, platform = process.platform, exePath = process.execPath }) {
  if (!packaged) return 'not the installed app';
  if (platform === 'win32') return null;
  if (platform !== 'darwin') return 'not supported on this system';
  const bundle = appBundle(exePath);
  if (!bundle) return 'app not found';
  // macOS runs apps opened straight from Downloads or a disk image from a
  // hidden read-only copy ("App Translocation"), or from the disk image itself
  if (bundle.includes('/AppTranslocation/') || bundle.startsWith('/Volumes/')) return 'move LifeOS to your Applications folder first';
  try { fs.accessSync(path.dirname(bundle), fs.constants.W_OK); } catch { return 'no permission to replace the app'; }
  return null;
}

// Download `file` ({ url, size, sha256 }) to `dest`, reporting progress 0–1.
// Throws unless the size and checksum match what GitHub published (or if it
// published no checksum: a file that can't be checked is never installed).
async function download(file, dest, onProgress = () => {}, fetchImpl = fetch) {
  if (!file.sha256) throw new Error("The release has no checksum, so the download can't be checked.");
  fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
  const res = await fetchImpl(file.url, { redirect: 'follow', signal: AbortSignal.timeout(30 * 60 * 1000) });
  if (!res.ok || !res.body) throw new Error(`GitHub answered ${res.status}`);
  const total = file.size || Number(res.headers.get('content-length')) || 0;
  const hash = crypto.createHash('sha256');
  let got = 0;
  let last = 0;
  const count = new Transform({
    transform(chunk, enc, done) {
      got += chunk.length;
      hash.update(chunk);
      if (total && Date.now() - last > 250) { last = Date.now(); onProgress(Math.min(1, got / total)); }
      done(null, chunk);
    },
  });
  const partial = `${dest}.part`;
  await pipeline(Readable.fromWeb(res.body), count, fs.createWriteStream(partial));
  if (file.size && got !== file.size) throw new Error('The download was cut short. It will try again.');
  if (hash.digest('hex') !== file.sha256) throw new Error("The download didn't match the release. It will try again.");
  fs.renameSync(partial, dest);
  onProgress(1);
  return dest;
}

const run = (cmd, args) => new Promise((resolve, reject) => {
  execFile(cmd, args, { maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => (err ? reject(new Error(stderr || err.message)) : resolve(stdout)));
});

// macOS: unzip the new app next to the download. `ditto` keeps the app's
// links, permissions and signature intact (plain unzip can break them).
async function unpackMac(zip) {
  const dir = path.join(path.dirname(zip), 'unpacked');
  fs.rmSync(dir, { recursive: true, force: true });
  await run('/usr/bin/ditto', ['-x', '-k', zip, dir]);
  const app = fs.readdirSync(dir).find(n => n.endsWith('.app'));
  if (!app) throw new Error('The download had no app in it.');
  const bundle = path.join(dir, app);
  // Downloaded by the app itself, so it shouldn't be quarantined; make sure
  await run('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', bundle]).catch(() => {});
  return bundle;
}

// The helper that finishes the job once this process has gone.
// Paths are passed as arguments, never pasted into the script.
// Anything after the first four is passed to `open` (keeps LifeOS's own
// settings, e.g. a different data folder, for the new copy).
const MAC_SCRIPT = `#!/bin/sh
pid="$1"; new="$2"; old="$3"; backup="$4"; shift 4
while kill -0 "$pid" 2>/dev/null; do sleep 0.2; done
rm -rf "$backup"
if mv "$old" "$backup"; then
  if mv "$new" "$old"; then rm -rf "$backup"; else mv "$backup" "$old"; fi
fi
open "$@" "$old"
`;

// PowerShell: wait for LifeOS to quit, then run the installer. --updated
// tells it this is an update (it keeps your shortcuts), and it opens
// LifeOS again when it's done.
const quotePs = (s) => `'${String(s).replace(/'/g, "''")}'`;
const winCommand = (pid, installer) =>
  `Wait-Process -Id ${Number(pid)} -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 800; ` +
  `Start-Process -FilePath ${quotePs(installer)} -ArgumentList '--updated'`;

// Start the helper, detached so it outlives the app. Resolves once it's
// running (only then is it safe to quit), rejects if it couldn't start.
function started(child) {
  return new Promise((resolve, reject) => {
    child.once('spawn', () => { child.unref(); resolve(); });
    child.once('error', reject);
  });
}

function handOver(ready, platform = process.platform) {
  if (platform === 'win32') {
    return started(spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', winCommand(process.pid, ready.file)], {
      detached: true, stdio: 'ignore', windowsHide: true,
    }));
  }
  const script = path.join(WORK, 'finish-update.sh');
  fs.writeFileSync(script, MAC_SCRIPT, { mode: 0o755 });
  const old = appBundle();
  const keep = ['LIFEOS_DIR', 'LIFEOS_UPDATES_URL'].filter(k => process.env[k]).flatMap(k => ['--env', `${k}=${process.env[k]}`]);
  return started(spawn('/bin/sh', [script, String(process.pid), ready.file, old, path.join(WORK, 'previous.app'), ...keep], {
    detached: true, stdio: 'ignore',
  }));
}

// ── The update, start to finish ─────────────────────────────
// state: { stage: 'downloading' | 'ready' | 'installing' | 'failed' | 'manual', progress, error, reason }

function createUpdater({ packaged, quit, log = console }) {
  let state = null;
  let job = null; // the version being fetched

  async function prepare(update) {
    const reason = cannotSelfUpdate({ packaged });
    if (reason || !update.install?.sha256) {
      state = { stage: 'manual', reason: reason || (update.install ? 'the release has no checksum' : 'no file for this computer') };
      return;
    }
    if (job === update.version && state?.stage !== 'failed') return; // already on it
    job = update.version;
    state = { stage: 'downloading', progress: 0 };
    try {
      const dir = path.join(WORK, update.version);
      // Clear out earlier updates' downloads
      if (fs.existsSync(WORK)) {
        for (const name of fs.readdirSync(WORK)) if (name !== update.version) fs.rmSync(path.join(WORK, name), { recursive: true, force: true });
      }
      const dest = path.join(dir, update.install.name);
      await download(update.install, dest, (p) => { if (job === update.version) state = { stage: 'downloading', progress: p }; });
      const file = process.platform === 'darwin' ? await unpackMac(dest) : dest;
      if (job === update.version) state = { stage: 'ready', file };
    } catch (err) {
      log.error('Update download failed:', err.message);
      if (job === update.version) state = { stage: 'failed', error: err.message };
    }
  }

  async function install() {
    if (state?.stage !== 'ready') throw new Error('The update isn\'t ready yet.');
    const ready = state;
    state = { stage: 'installing' };
    try {
      await handOver(ready);
    } catch (err) {
      log.error('Update could not start:', err.message);
      state = { stage: 'failed', error: `couldn't start the installer (${err.message})` };
      throw new Error('Couldn\'t start the update. Use "Download it yourself" instead.');
    }
    setTimeout(quit, 300);
  }

  return {
    prepare,
    install,
    // Try a failed download again (e.g. after coming back online)
    retry: (update) => { if (state?.stage === 'failed') { job = null; prepare(update); } },
    get state() { return state; },
  };
}

// On launch: last time's download (already installed, or for a version
// that's no longer newest) isn't needed. If an update is still due, it's
// fetched again.
function cleanUp() {
  try { fs.rmSync(WORK, { recursive: true, force: true }); } catch { /* in use or gone: harmless */ }
}

module.exports = { createUpdater, cleanUp, started, cannotSelfUpdate, appBundle, download, winCommand, MAC_SCRIPT };
