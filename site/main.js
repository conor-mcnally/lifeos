// LifeOS product page: the hero's theme switcher, and download links that
// always point at the latest release (with the releases page as a fallback).

// ── Theme switcher ──
const shots = document.querySelectorAll('[data-shots] img');
const chips = document.querySelectorAll('.theme-chips button');
chips.forEach(chip => chip.addEventListener('click', () => {
  const theme = chip.dataset.show;
  shots.forEach(img => {
    if (img.dataset.theme === theme) img.loading = 'eager';
    img.classList.toggle('on', img.dataset.theme === theme);
  });
  chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
}));
// Dark mode visitors see the dark dashboard first
if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) document.querySelector('[data-show="dark"]')?.click();

// ── Downloads ──
const REPO = 'conor-mcnally/lifeos';
const isWindows = /Windows/i.test(navigator.userAgent);
const isMac = /Macintosh|Mac OS X/i.test(navigator.userAgent) && !/iPhone|iPad/i.test(navigator.userAgent);

// The hero button names the right computer
const primary = document.querySelector('[data-primary-download]');
if (isMac) primary.textContent = 'Download for Mac';
else if (isWindows) primary.textContent = 'Download for Windows';

fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
  .then(res => (res.ok ? res.json() : Promise.reject(res.status)))
  .then(release => {
    const version = release.tag_name.replace(/^v/, '');
    const find = (test) => release.assets.find(a => test(a.name))?.browser_download_url;
    const files = {
      'arm64.dmg': find(n => /arm64\.dmg$/.test(n)),
      'intel.dmg': find(n => /\.dmg$/.test(n) && !/arm64/.test(n)),
      exe: find(n => /\.exe$/i.test(n)),
    };
    document.querySelectorAll('[data-asset]').forEach(a => { if (files[a.dataset.asset]) a.href = files[a.dataset.asset]; });
    const line = document.querySelector('[data-version-line]');
    if (line) line.textContent = `Version ${version} · free · updates itself · Mac (Apple silicon and Intel) and Windows`;
    const sub = document.querySelector('[data-version-sub]');
    if (sub) sub.textContent = `Version ${version}, free. Pick the file for your computer.`;
    // Windows: the hero button downloads straight away. On a Mac it goes to the
    // choice of chip (browsers can't reliably tell Apple silicon from Intel).
    if (isWindows && files.exe) primary.href = files.exe;
  })
  .catch(() => { /* offline or rate-limited: the links go to the releases page */ });
