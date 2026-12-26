// Small in-memory limiter: counts hits per key in a fixed time window.
// Counts reset when the server restarts, which is fine for slowing down guessing.
export function createLimiter({ max, windowMs }) {
  const hits = new Map(); // key -> { count, resetAt }

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, 60_000);
  sweep.unref();

  const current = (key) => {
    const entry = hits.get(key);
    return entry && entry.resetAt > Date.now() ? entry : null;
  };

  return {
    // Seconds until `key` may try again, or 0 if it is not blocked.
    retryAfter(key) {
      const entry = current(key);
      return entry && entry.count >= max ? Math.ceil((entry.resetAt - Date.now()) / 1000) : 0;
    },
    hit(key) {
      let entry = current(key);
      if (!entry) {
        entry = { count: 0, resetAt: Date.now() + windowMs };
        hits.set(key, entry);
      }
      entry.count += 1;
    },
    reset(key) {
      hits.delete(key);
    },
  };
}
