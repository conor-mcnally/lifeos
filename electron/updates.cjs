// Is there a newer release on GitHub, and which of its files is for this
// computer? (Used by the desktop app's main process; electron/updater.cjs
// downloads and installs it.)
// A release only counts if it's signed with the update key (electron/signing.cjs).
// LIFEOS_UPDATES_URL points it at a test release instead (for trying updates out)
const { SIGNED_LIST, verify } = require('./signing.cjs');

const RELEASES = process.env.LIFEOS_UPDATES_URL || 'https://api.github.com/repos/conor-mcnally/lifeos/releases/latest';

const parts = (v) => String(v).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);

// "1.2.0" newer than "1.1.9"?
function isNewer(latest, current) {
  const [a, b] = [parts(latest), parts(current)];
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}

// The release's files for this computer:
//   install   what the app installs itself from (Windows installer, Mac zip)
//   download  what a person downloads by hand (Windows installer, Mac disk image)
// Each is { name, url, size, sha256 } or null. GitHub turns spaces in file
// names into dots ("LifeOS.Setup.1.1.0.exe").
function pickAssets(assets, platform = process.platform, arch = process.arch) {
  const files = (assets ?? []).filter(a => /^[\w .-]+$/.test(a.name)).map(a => ({
    name: a.name,
    url: a.browser_download_url,
    size: a.size,
    sha256: /^sha256:([0-9a-f]{64})$/.exec(a.digest ?? '')?.[1] ?? null,
  }));
  const find = (test) => files.find(f => test(f.name)) ?? null;
  const arm = (name) => /arm64/.test(name);
  if (platform === 'win32') {
    const exe = find(n => /\.exe$/i.test(n));
    return { install: exe, download: exe };
  }
  if (platform === 'darwin') {
    const mine = (n) => (arch === 'arm64' ? arm(n) : !arm(n));
    return {
      install: find(n => /-mac\.zip$/.test(n) && mine(n)),
      download: find(n => /\.dmg$/.test(n) && mine(n)),
    };
  }
  return { install: null, download: null };
}

// The release's files that are exactly the ones in its signed list. Anything
// swapped, added or unsigned is left out. Null if the list itself is missing
// or not signed by us; throws if it couldn't be fetched (try again later).
async function signedAssets(release, version, fetchImpl, keys) {
  const listed = (release.assets ?? []).find(a => a.name === SIGNED_LIST);
  if (!listed) return null;
  const res = await fetchImpl(listed.browser_download_url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const list = verify(await res.text(), version, keys);
  return list && release.assets.filter(a => list.files.some(f => f.name === a.name && f.size === a.size && `sha256:${f.sha256}` === a.digest));
}

// { version, url, install, download } for a newer release, null if up to
// date, undefined if we couldn't tell. `url` is the release's page.
async function latestUpdate(currentVersion, fetchImpl = fetch, platform = process.platform, arch = process.arch, keys = undefined) {
  try {
    const res = await fetchImpl(RELEASES, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return undefined;
    const release = await res.json();
    if (!release.tag_name || release.draft || release.prerelease) return null;
    // The version and file names become paths on this computer: nothing but plain ones
    if (!/^v?\d+\.\d+\.\d+$/.test(release.tag_name)) return null;
    if (!isNewer(release.tag_name, currentVersion)) return null;
    const version = release.tag_name.replace(/^v/, '');
    const assets = await signedAssets(release, version, fetchImpl, keys);
    // Not even offered as a download by hand: it may not be ours
    if (!assets) { console.error(`Ignoring release ${version}: it isn't signed with LifeOS's update key.`); return null; }
    const files = pickAssets(assets, platform, arch);
    return files.download || files.install ? { version, url: release.html_url, ...files } : null;
  } catch {
    return undefined; // offline: try again later
  }
}

module.exports = { isNewer, latestUpdate, pickAssets, RELEASES };
