// storage.js — local-storage backed history queue
const KEY = "calc.history";

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); }
  catch { return []; }
};
const write = (items) => localStorage.setItem(KEY, JSON.stringify(items));
const newestFirst = (items) => [...items].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

// Stable ID for each calculation; the server uses it to skip copies.
const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const fromCloud = (items) =>
  (items || []).map((it, i) => ({
    id: it.clientId || `cloud-${i}-${Math.random().toString(36).slice(2, 7)}`,
    expression: it.expression,
    result: it.result,
    createdAt: it.createdAt || Date.now(),
    synced: true,
  }));

export const historyStore = {
  all() { return read(); },

  // Append a new local calc; `synced` flips to true after cloud confirms.
  add(expression, result, synced = false) {
    const items = read();
    items.unshift({
      id: newId(),
      expression,
      result,
      createdAt: Date.now(),
      synced,
    });
    write(items);
  },

  // Replace entire local cache with cloud-authoritative list (after sync).
  replaceAll(items) {
    write(newestFirst(fromCloud(items)));
  },

  // Replace the synced part of the cache with the cloud list, keeping items
  // that have not reached the cloud yet (unless the cloud list already has them).
  mergeCloud(items) {
    const cloud = fromCloud(items);
    const inCloud = new Set(cloud.map((it) => it.id));
    const pending = read().filter((it) => !it.synced && !inCloud.has(it.id));
    write(newestFirst([...pending, ...cloud]));
  },

  // Flag everything as not yet uploaded, e.g. before signing in to another account.
  markAllPending() {
    write(read().map((it) => ({ ...it, synced: false })));
  },

  markSynced(id) {
    write(read().map((it) => (it.id === id ? { ...it, synced: true } : it)));
  },

  // Append cloud list onto existing local cache (used after enabling sync).
  appendCloud(items) {
    const existing = read();
    const cloud = (items || []).map((it, i) => ({
      id: `cloud-${Date.now()}-${i}`,
      expression: it.expression,
      result: it.result,
      createdAt: it.createdAt || Date.now(),
      synced: true,
    }));
    // Mark everything currently pending as synced too (we just pushed it).
    const merged = [...cloud, ...existing.map((it) => ({ ...it, synced: true }))];
    write(merged);
  },

  pending() { return read().filter((it) => !it.synced); },

  markAllSynced() {
    write(read().map((it) => ({ ...it, synced: true })));
  },

  clear() { write([]); },
};