// Where the dashboard's modules go: three columns of module ids. Modules not
// in any column are hidden (their data is kept, so adding one back restores
// it). Pure functions, no components, so the store can use them too.

// 'mood', 'strava', 'spotify', 'notes', 'mail' and 'focus' aren't in the default layout: add them with Customise.
// 'goals' is archived (see modules.js): left out here, so it's hidden from
// every dashboard and the Add module menu; its data (`campaigns`) is kept.
export const MODULE_IDS = ['weather', 'habits', 'health', 'schedule', 'tasks', 'review', 'countdowns', 'money', 'mood', 'strava', 'spotify', 'notes', 'mail', 'focus'];

export const DEFAULT_LAYOUT = [
  ['weather', 'habits', 'health'],
  ['schedule', 'tasks'],
  ['review', 'countdowns', 'money'],
];

// Modules added in later versions, put on existing dashboards once:
// [version that added it, module, column, position]
const INTRODUCED = [
  [11, 'weather', 0, 0],
  [11, 'countdowns', 2, 0],
  [12, 'review', 2, 0],
];

// For data saved by an older version: place modules it hasn't seen yet.
// (Only once: if you remove one afterwards, it stays removed.)
export function introduceModules(layout, savedVersion) {
  let next = layout;
  for (const [version, id, column, position] of INTRODUCED) {
    if (savedVersion < version && !findModule(next, id)) {
      next = next.map((col, c) => (c === column ? [...col.slice(0, position), id, ...col.slice(position)] : col));
    }
  }
  return next;
}

// How wide each column is relative to the others
export const COLUMN_WIDTHS = [1, 1.5, 1];

// Keep only known modules, each once, in exactly three columns
export function cleanLayout(layout) {
  const seen = new Set();
  const columns = Array.isArray(layout) ? layout : DEFAULT_LAYOUT;
  return [0, 1, 2].map(i => (Array.isArray(columns[i]) ? columns[i] : [])
    .filter(id => MODULE_IDS.includes(id) && !seen.has(id) && seen.add(id)));
}

export const hiddenIds = (layout) => {
  const shown = new Set(layout.flat());
  return MODULE_IDS.filter(id => !shown.has(id));
};

// Where a module is: [column, index], or null if hidden
export function findModule(layout, id) {
  for (let c = 0; c < layout.length; c++) {
    const i = layout[c].indexOf(id);
    if (i !== -1) return [c, i];
  }
  return null;
}

// Move up / down within its column, or left / right to the next column
// (landing at the same height, or the bottom if that column is shorter)
export function moveModule(layout, id, direction) {
  const at = findModule(layout, id);
  if (!at) return layout;
  const [c, i] = at;
  const next = layout.map(col => [...col]);
  if (direction === 'up' || direction === 'down') {
    const j = direction === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= next[c].length) return layout;
    [next[c][i], next[c][j]] = [next[c][j], next[c][i]];
    return next;
  }
  const target = direction === 'left' ? c - 1 : c + 1;
  if (target < 0 || target >= next.length) return layout;
  next[c].splice(i, 1);
  next[target].splice(Math.min(i, next[target].length), 0, id);
  return next;
}

export const removeModule = (layout, id) => layout.map(col => col.filter(x => x !== id));

export const addModule = (layout, id, column) =>
  findModule(layout, id) ? layout : layout.map((col, c) => (c === column ? [...col, id] : col));
