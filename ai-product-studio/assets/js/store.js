/* Store presets, settings and the bundled read-only 상품 DB snapshot */

const LS_KEY = 'aps.v1';

export const DEFAULT_SHEET_ID = '1mWqyYMr-lxDnEUuuYr2I1wbhVv4P-0rykymbi8C2X7g';
export const DEFAULT_TAB = '상품 DB';

export const app = {
  key: '',
  model: 'gpt-4o-mini',
  stores: [],
  currentId: 'saetbyeol',
  snapshot: { meta: null, rows: [] },
  storageOk: true
};

function blankStore(id = 'saetbyeol', name = '샛별조명') {
  return {
    id,
    name,
    sheetId: id === 'saetbyeol' ? DEFAULT_SHEET_ID : '',
    tab: DEFAULT_TAB,
    scriptUrl: '',
    code: '',
    rows: [],
    savedAt: '',
    source: 'snapshot'
  };
}

function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeLocal() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({
      key: app.key,
      model: app.model,
      currentId: app.currentId,
      stores: app.stores.map((s) => ({
        id: s.id,
        name: s.name,
        sheetId: s.sheetId,
        tab: s.tab,
        scriptUrl: s.scriptUrl,
        code: s.code,
        rows: s.rows,
        savedAt: s.savedAt,
        source: s.source
      }))
    }));
    app.storageOk = true;
    return true;
  } catch {
    app.storageOk = false;
    return false;
  }
}

export async function loadSnapshot() {
  app.snapshot = { meta: null, rows: [] };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('assets/db-snapshot.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('snapshot ' + res.status);
      const data = await res.json();
      const rows = Array.isArray(data.rows) ? data.rows : [];
      if (rows.length) {
        app.snapshot = { meta: data.meta || null, rows };
        break;
      }
    } catch {
      /* retry */
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return app.snapshot;
}

export function initStore() {
  const saved = readLocal();
  if (saved) {
    app.key = saved.key || '';
    app.model = saved.model || 'gpt-4o-mini';
    app.currentId = saved.currentId || 'saetbyeol';
    app.stores = Array.isArray(saved.stores) ? saved.stores : [];
  }
  if (!app.stores.length) {
    app.stores = [Object.assign(blankStore(), {
      rows: app.snapshot.rows.slice(),
      savedAt: app.snapshot.meta ? app.snapshot.meta.snapshotAt : '',
      source: 'snapshot'
    })];
  }
  // The default store always exists and keeps the bundled snapshot as its fallback.
  let def = app.stores.find((s) => s.id === 'saetbyeol');
  if (!def) {
    def = Object.assign(blankStore(), { rows: app.snapshot.rows.slice(), source: 'snapshot' });
    app.stores.unshift(def);
  }
  if (!def.rows || !def.rows.length) {
    def.rows = app.snapshot.rows.slice();
    def.source = 'snapshot';
    def.savedAt = app.snapshot.meta ? app.snapshot.meta.snapshotAt : '';
  }
  if (!app.stores.some((s) => s.id === app.currentId)) app.currentId = def.id;
  writeLocal();
  return app;
}

export function currentStore() {
  return app.stores.find((s) => s.id === app.currentId) || app.stores[0];
}

export function setCurrentStore(id) {
  if (app.stores.some((s) => s.id === id)) {
    app.currentId = id;
    writeLocal();
  }
}

export function addStore(name) {
  const id = 'store-' + Math.random().toString(36).slice(2, 8);
  const store = blankStore(id, name || '새 매장');
  store.sheetId = '';
  store.rows = [];
  store.source = 'empty';
  app.stores.push(store);
  app.currentId = id;
  writeLocal();
  return store;
}

export function updateCurrentStore(patch) {
  const store = currentStore();
  Object.assign(store, patch);
  writeLocal();
  return store;
}

export function setRows(rows, extra = {}) {
  const store = currentStore();
  store.rows = Array.isArray(rows) ? rows : [];
  store.source = extra.source || 'sheet';
  store.savedAt = extra.savedAt || new Date().toISOString().slice(0, 16).replace('T', ' ');
  writeLocal();
  return store;
}

export function saveSettings(patch = {}) {
  Object.assign(app, patch);
  return writeLocal();
}

export function resetToSnapshot() {
  const store = currentStore();
  store.rows = app.snapshot.rows.slice();
  store.source = 'snapshot';
  store.savedAt = app.snapshot.meta ? app.snapshot.meta.snapshotAt : '';
  writeLocal();
  return store;
}

export function clearAllLocal() {
  app.key = '';
  app.model = 'gpt-4o-mini';
  app.stores = [Object.assign(blankStore(), {
    rows: app.snapshot.rows.slice(),
    savedAt: app.snapshot.meta ? app.snapshot.meta.snapshotAt : '',
    source: 'snapshot'
  })];
  app.currentId = 'saetbyeol';
  try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
  writeLocal();
}

export function parseSheetInput(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const m = text.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : text.replace(/\s+/g, '');
}
