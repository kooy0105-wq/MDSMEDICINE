// MDSMEDICINE · 쥐룡기어 V1.02 — Galaxy A35 WebView localStorage LRU-15 & QuotaExceededError 가드

export const A35_STORAGE_LRU_MAX_ENTRIES = 15;
export const A35_TRANSLATION_LRU_KEY = 'mdsmedicine_a35_translation_lru_v1';
export const A35_GLOSS_LRU_KEY = 'mdsmedicine_a35_gloss_lru_v1';

interface LruPayload<T> {
  order: string[];
  entries: Record<string, { value: T; updatedAt: number }>;
}

function getStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as unknown as { localStorage?: Storage }).localStorage ?? null;
    }
  } catch {
    // ignore storage access errors in restricted WebViews
  }
  return null;
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

/**
 * Galaxy A35 localStorage LRU-15 Store:
 * - Caps stored records at maxEntries (default 15).
 * - Automatically evicts oldest entries on QuotaExceededError and retries safely.
 */
export class A35LocalStorageLru<T> {
  private readonly storageKey: string;
  private readonly maxEntries: number;
  private memoryMirror: LruPayload<T> | null = null;

  constructor(storageKey: string, maxEntries = A35_STORAGE_LRU_MAX_ENTRIES) {
    this.storageKey = storageKey;
    this.maxEntries = Math.max(1, maxEntries);
  }

  private loadPayload(): LruPayload<T> {
    if (this.memoryMirror) return this.memoryMirror;
    const storage = getStorageSafe();
    if (!storage) {
      this.memoryMirror = { order: [], entries: {} };
      return this.memoryMirror;
    }
    try {
      const raw = storage.getItem(this.storageKey);
      if (!raw) {
        this.memoryMirror = { order: [], entries: {} };
        return this.memoryMirror;
      }
      const parsed = JSON.parse(raw) as Partial<LruPayload<T>>;
      const order = Array.isArray(parsed.order)
        ? parsed.order.filter((k): k is string => typeof k === 'string')
        : [];
      const entries =
        parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {};
      const validOrder = order.filter((k) => Object.prototype.hasOwnProperty.call(entries, k));
      this.memoryMirror = { order: validOrder, entries };
      return this.memoryMirror;
    } catch {
      try {
        storage.removeItem(this.storageKey);
      } catch {
        // ignore removal failure
      }
      this.memoryMirror = { order: [], entries: {} };
      return this.memoryMirror;
    }
  }

  private trimToLimit(payload: LruPayload<T>, limit: number): void {
    while (payload.order.length > limit) {
      const oldestKey = payload.order.shift();
      if (oldestKey !== undefined) {
        delete payload.entries[oldestKey];
      }
    }
  }

  private persistPayload(payload: LruPayload<T>): boolean {
    const storage = getStorageSafe();
    if (!storage) return false;

    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        storage.setItem(this.storageKey, JSON.stringify(payload));
        return true;
      } catch (err) {
        if (!isQuotaError(err) && attempt >= 1) {
          return false;
        }
        if (payload.order.length <= 1) {
          try {
            storage.removeItem(this.storageKey);
          } catch {
            // ignore
          }
          return false;
        }
        // Evict oldest half on QuotaExceededError and retry
        const nextLimit = Math.max(1, Math.floor(payload.order.length / 2));
        this.trimToLimit(payload, nextLimit);
      }
    }
    return false;
  }

  get(key: string): T | null {
    const cleanKey = key.trim();
    if (!cleanKey) return null;
    const payload = this.loadPayload();
    const record = payload.entries[cleanKey];
    if (!record) return null;

    // Promote to MRU tail
    const idx = payload.order.indexOf(cleanKey);
    if (idx !== -1 && idx !== payload.order.length - 1) {
      payload.order.splice(idx, 1);
      payload.order.push(cleanKey);
      record.updatedAt = Date.now();
      this.persistPayload(payload);
    }
    return record.value;
  }

  set(key: string, value: T): void {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    const payload = this.loadPayload();

    const existingIdx = payload.order.indexOf(cleanKey);
    if (existingIdx !== -1) {
      payload.order.splice(existingIdx, 1);
    }
    payload.order.push(cleanKey);
    payload.entries[cleanKey] = { value, updatedAt: Date.now() };
    this.trimToLimit(payload, this.maxEntries);
    this.persistPayload(payload);
  }

  evictOldest(count = 5): void {
    const payload = this.loadPayload();
    const nextLimit = Math.max(0, payload.order.length - Math.max(1, count));
    this.trimToLimit(payload, nextLimit);
    this.persistPayload(payload);
  }

  size(): number {
    return this.loadPayload().order.length;
  }

  keys(): string[] {
    return [...this.loadPayload().order];
  }

  clear(): void {
    this.memoryMirror = { order: [], entries: {} };
    const storage = getStorageSafe();
    if (!storage) return;
    try {
      storage.removeItem(this.storageKey);
    } catch {
      // ignore
    }
  }
}

export const a35TranslationBundleLru = new A35LocalStorageLru<unknown>(
  A35_TRANSLATION_LRU_KEY,
  A35_STORAGE_LRU_MAX_ENTRIES,
);

export const a35GlossBatchLru = new A35LocalStorageLru<string[]>(
  A35_GLOSS_LRU_KEY,
  A35_STORAGE_LRU_MAX_ENTRIES,
);

/**
 * Quota-safe localStorage.setItem helper for App.tsx preferences/history/favorites.
 * On QuotaExceededError, trims A35 translation & gloss LRU caches first and retries.
 */
export function safeLocalStorageSetItem(key: string, value: string): boolean {
  const storage = getStorageSafe();
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch (err) {
    if (isQuotaError(err)) {
      a35GlossBatchLru.evictOldest(8);
      a35TranslationBundleLru.evictOldest(8);
      try {
        storage.setItem(key, value);
        return true;
      } catch {
        a35GlossBatchLru.clear();
        a35TranslationBundleLru.clear();
        try {
          storage.setItem(key, value);
          return true;
        } catch {
          return false;
        }
      }
    }
    return false;
  }
}

/**
 * Boot-safe localStorage string reader.
 * Never throws even in restricted/corrupted Android WebView environments.
 */
export function safeReadStorage(key: string, fallback: string): string {
  const storage = getStorageSafe();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return typeof raw === 'string' ? raw : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Boot-safe localStorage JSON reader with optional schema validation.
 * Automatically purges corrupted or incompatible legacy keys so boot never crashes.
 */
export function safeReadJsonStorage<T>(
  key: string,
  fallback: T,
  validator?: (value: unknown) => value is T,
): T {
  const storage = getStorageSafe();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validator && !validator(parsed)) {
      try {
        storage.removeItem(key);
      } catch {
        // ignore removal failure
      }
      return fallback;
    }
    return parsed as T;
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // ignore removal failure
    }
    return fallback;
  }
}

