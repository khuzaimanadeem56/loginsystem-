/**
 * Lightweight in-memory GET response cache + in-flight request deduplication.
 * Prevents redundant API calls across page transitions and live search typing.
 */

const cacheStore = new Map(); // url -> { data, expiresAt }
const inFlight = new Map(); // url -> Promise

export async function cachedFetchJson(url, options = {}) {
  const { ttlMs = 30000, force = false, signal } = options;
  const now = Date.now();

  if (!force) {
    const entry = cacheStore.get(url);
    if (entry && entry.expiresAt > now) {
      return entry.data;
    }
    if (inFlight.has(url)) {
      return inFlight.get(url);
    }
  }

  const promise = fetch(url, signal ? { signal } : undefined)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Request failed with status ${res.status}`);
      }
      const data = await res.json();
      cacheStore.set(url, { data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .finally(() => {
      inFlight.delete(url);
    });

  inFlight.set(url, promise);
  return promise;
}

/**
 * Invalidate all cached URLs containing any of the provided substrings.
 */
export function invalidateCache(...patterns) {
  if (!patterns.length) {
    cacheStore.clear();
    return;
  }
  for (const key of cacheStore.keys()) {
    if (patterns.some((p) => key.includes(p))) {
      cacheStore.delete(key);
    }
  }
}
