type StorageProvider = () => StorageLike | null;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Small JSON storage wrapper. Browsers can throw on access in private mode,
 * when storage is full, or when an embedded webview blocks it. None of those
 * failures should take the scene down.
 */
export class SafeStorage {
  #provider: StorageProvider;

  constructor(provider: StorageProvider = () => window.localStorage) {
    this.#provider = provider;
  }

  get<T>(key: string, fallback: T): T {
    try {
      const raw = this.#provider()?.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  set(key: string, value: unknown): boolean {
    try {
      this.#provider()?.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  remove(key: string): boolean {
    try {
      this.#provider()?.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }
}

export const safeStorage = new SafeStorage();

