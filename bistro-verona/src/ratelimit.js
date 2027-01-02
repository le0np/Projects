// Fixed-window counter per key, kept in memory.
export function createLimiter({ max, windowMs, now = () => new Date() }) {
  const hits = new Map();
  return {
    hit(key) {
      const t = now().getTime();
      const recent = (hits.get(key) || []).filter((x) => t - x < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > 10_000) hits.clear();
      return true;
    },
  };
}
