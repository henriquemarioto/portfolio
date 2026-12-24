const WINDOW = 10 * 60 * 1000;
const LIMIT = 5;
const attempts = new Map<string, number[]>();

/** Counts an attempt. The count lives in memory, so each server instance keeps its own. */
export function isRateLimited(key: string, now = Date.now()) {
  for (const [other, times] of attempts) {
    if (now - times[times.length - 1] > WINDOW) attempts.delete(other);
  }
  const recent = (attempts.get(key) ?? []).filter(time => now - time < WINDOW);
  if (recent.length >= LIMIT) return true;
  attempts.set(key, [...recent, now]);
  return false;
}
