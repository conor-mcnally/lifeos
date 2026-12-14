// @vitest-environment node
// The product page's "What's new" is made from CHANGELOG.md
import fs from 'node:fs';
import { changelogVersions } from '../../scripts/site/build.mjs';

test('the changelog reads as versions, newest first, with Coming next on top', () => {
  const versions = changelogVersions(fs.readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8'));
  expect(versions[0].next || /^\d+\.\d+\.\d+$/.test(versions[0].version)).toBe(true);
  const released = versions.filter(v => !v.next);
  expect(released.at(-1)).toMatchObject({ version: '1.0.0', date: '8 Dec 2026' });
  for (const v of versions) expect(v.bullets.length).toBeGreaterThan(0);
});

test('an empty Next version is left off', () => {
  const md = '# Changelog\n\n### Next version (not released yet)\n- Nothing yet.\n\n### 1.3.0 · 1 Jan 2027\n- **Thing:** new.\n';
  expect(changelogVersions(md)).toEqual([{ next: false, version: '1.3.0', date: '1 Jan 2027', bullets: ['**Thing:** new.'] }]);
});
