// sync.js — moves local history to the cloud without losing or repeating items
import { syncApi } from "./api.js";
import { historyStore } from "./storage.js";

let running = null;

// Uploads every item not yet in the cloud, oldest first, marking each one
// synced only after the server confirms it. Stops at the first failure so the
// rest stay pending and are retried next time. Calls made while an upload is
// running share it, so one page doesn't send an item twice; across tabs the
// server's per-item ID check keeps a single copy.
export function flushPending() {
  if (!running) running = uploadPending().finally(() => { running = null; });
  return running;
}

async function uploadPending() {
  for (;;) {
    const oldest = historyStore.pending().at(-1);
    if (!oldest) return { ok: true };
    const res = await syncApi.addCalculation({
      clientId: oldest.id,
      expression: oldest.expression,
      result: oldest.result,
      createdAt: oldest.createdAt,
    });
    if (!res.ok) return res;
    historyStore.markSynced(oldest.id);
  }
}

// Uploads pending items, then loads cloud history while keeping anything that
// still could not be uploaded. `pendingLeft` counts items left only in this browser.
export async function refreshFromCloud() {
  const upload = await flushPending();
  if (upload.status === 401) return { ...upload, pendingLeft: historyStore.pending().length };
  const res = await syncApi.getHistory();
  if (res.ok) historyStore.mergeCloud(res.data?.history || []);
  return { ...res, pendingLeft: historyStore.pending().length };
}
