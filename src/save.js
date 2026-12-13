// Save system: server folder (saves/*.json) when launched via START.BAT, otherwise IndexedDB
const DB = 'ultimate_minecraft', META = 'meta', DATA = 'data';
let backend = 'local', db = null;

function idb() {
  return new Promise((res, rej) => {
    if (db) return res(db);
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(META, { keyPath: 'id' });
      r.result.createObjectStore(DATA);
    };
    r.onsuccess = () => { db = r.result; res(db); };
    r.onerror = () => rej(r.error);
  });
}

const tx = (store, mode, fn) => idb().then((d) => new Promise((res, rej) => {
  const t = d.transaction(store, mode);
  const q = fn(t.objectStore(store));
  t.oncomplete = () => res(q && q.result);
  t.onerror = () => rej(t.error);
}));

export const Saves = {
  get backend() { return backend; },
  async init() {
    try {
      const r = await fetch('/api/ping', { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (j.ok) backend = 'server'; }
    } catch { backend = 'local'; }
    return backend;
  },
  async list() {
    let metas = [];
    if (backend === 'server') {
      try { metas = await (await fetch('/api/worlds', { cache: 'no-store' })).json(); } catch { metas = []; }
    } else {
      try { metas = (await tx(META, 'readonly', (s) => s.getAll())) || []; } catch { metas = []; }
    }
    return metas.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));
  },
  async load(id) {
    if (backend === 'server') {
      const r = await fetch('/api/world/' + encodeURIComponent(id), { cache: 'no-store' });
      if (!r.ok) throw new Error('World not found');
      return (await r.json()).data;
    }
    return tx(DATA, 'readonly', (s) => s.get(id));
  },
  async save(id, meta, data) {
    meta.lastPlayed = Date.now(); meta.id = id;
    if (backend === 'server') {
      const r = await fetch('/api/world/' + encodeURIComponent(id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta, data })
      });
      if (!r.ok) throw new Error('Server save failed');
      return;
    }
    const d = await idb();
    await new Promise((res, rej) => {
      const t = d.transaction([META, DATA], 'readwrite');
      t.objectStore(META).put(meta); t.objectStore(DATA).put(data, id);
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
  },
  async remove(id) {
    if (backend === 'server') {
      await fetch('/api/world/' + encodeURIComponent(id), { method: 'DELETE' });
      return;
    }
    const d = await idb();
    await new Promise((res, rej) => {
      const t = d.transaction([META, DATA], 'readwrite');
      t.objectStore(META).delete(id); t.objectStore(DATA).delete(id);
      t.oncomplete = res; t.onerror = () => rej(t.error);
    });
  },
};

export function exportJSON(name, obj) {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[^a-z0-9_-]+/gi, '_') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function newId(name) {
  return (name || 'world').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) + '-' + Date.now().toString(36);
}

// ---- settings ----
export const DEFAULT_SETTINGS = {
  renderDistance: 6, fov: 75, sensitivity: 1, music: 0.4, sfx: 0.7,
  invertY: false, fancy: true, language: 'en', showFps: true, bobbing: true, particles: true
};

export function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('umc_settings') || '{}') }; }
  catch { return { ...DEFAULT_SETTINGS }; }
}

export function saveSettings(s) {
  try { localStorage.setItem('umc_settings', JSON.stringify(s)); } catch { /* ignore */ }
}
