/** Promise cache shares concurrent loads and removes rejected entries so retries can recover. */
export class AssetCache<T> {
  private entries = new Map<string, Promise<T>>();

  getOrLoad(key: string, load: () => Promise<T>): Promise<T> {
    const existing = this.entries.get(key);
    if (existing) return existing;
    const pending = Promise.resolve().then(load).catch((error: unknown) => {
      if (this.entries.get(key) === pending) this.entries.delete(key);
      throw error;
    });
    this.entries.set(key, pending);
    return pending;
  }

  has(key: string): boolean { return this.entries.has(key); }
  get(key: string): Promise<T> | undefined { return this.entries.get(key); }
  keys(): string[] { return [...this.entries.keys()]; }
  delete(key: string): boolean { return this.entries.delete(key); }
  clear(): void { this.entries.clear(); }
  get size(): number { return this.entries.size; }
}
