// Flagged spots in IndexedDB (the pictures are too big for localStorage). Where IndexedDB is not available or a write
// fails (private window, full disk), the flag is kept in memory for this visit and the caller is told.
import { byDate, isSpotFlag } from './record.ts';
import type { SpotFlag } from './record.ts';

const DB = 'k3d.spotflags';
const STORE = 'flags';

export class FlagStore {
  private db: Promise<IDBDatabase | null> | null = null;
  /** Flags that could not be written. */
  private mem = new Map<string, SpotFlag>();

  private open(): Promise<IDBDatabase | null> {
    this.db ??= new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch { resolve(null); }
    });
    return this.db;
  }

  /** Run one transaction; null when it could not be done. */
  private async run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<{ value?: T } | null> {
    const db = await this.open();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve({ value: req ? req.result : undefined });
        tx.onerror = tx.onabort = () => resolve(null);
      } catch { resolve(null); }
    });
  }

  /** Oldest first. */
  async all(): Promise<SpotFlag[]> {
    const r = await this.run<unknown[]>('readonly', (s) => s.getAll());
    const out = new Map<string, SpotFlag>();
    for (const f of r?.value ?? []) if (isSpotFlag(f)) out.set(f.id, f);
    for (const [id, f] of this.mem) out.set(id, f);
    return byDate([...out.values()]);
  }

  /** False when the flag could only be kept for this visit. */
  async put(f: SpotFlag): Promise<boolean> {
    if (await this.run('readwrite', (s) => { s.put(f); })) { this.mem.delete(f.id); return true; }
    this.mem.set(f.id, f);
    return false;
  }

  /** False when the stored copies could not be deleted. */
  async remove(ids: readonly string[]): Promise<boolean> {
    for (const id of ids) this.mem.delete(id);
    return !!(await this.run('readwrite', (s) => { for (const id of ids) s.delete(id); }));
  }
}
