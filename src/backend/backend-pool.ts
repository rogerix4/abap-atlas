/**
 * Owns the host's shared no-bearer backend and its bounded forwarded-bearer cache.
 *
 * One backend per forwarded bearer keeps its cookies, CSRF token and locks on that identity; a
 * refreshed JWT is a new bearer, so the cache is bounded. The map's insertion order is the LRU
 * order: a hit touches the entry, and eviction retires only an idle backend below the cap.
 */
import type { CoreBackend } from "../kernel/core-contract.js";

export const MAX_FORWARDED_BACKENDS = 16;

export type BackendFactory<T extends CoreBackend = CoreBackend> = (forwardedBearer?: string) => T;

export interface BackendPoolOptions {
  /** Maximum number of cached bearer-specific backends; defaults to 16. */
  maxForwarded?: number;
}

export class BackendPool<T extends CoreBackend = CoreBackend> {
  private readonly factory: BackendFactory<T>;
  private readonly maxForwarded: number;
  private readonly instances = new Set<T>();
  private readonly bearerCache = new Map<string, T>();
  private readonly sharedBackend: T;

  constructor(factory: BackendFactory<T>, options: BackendPoolOptions = {}) {
    this.factory = factory;
    this.maxForwarded = options.maxForwarded ?? MAX_FORWARDED_BACKENDS;
    this.sharedBackend = this.create();
  }

  private create(forwardedBearer?: string): T {
    const instance = this.factory(forwardedBearer);
    this.instances.add(instance);
    return instance;
  }

  /** The backend that serves every request without a forwarded bearer. */
  shared(): T {
    return this.sharedBackend;
  }

  /** The backend for one caller: the shared one without a bearer, else the cached/created one. */
  backend(forwardedBearer?: string): T {
    // No forwarded token means the shared identity: reusing it keeps one native process instead of
    // starting (and retaining) a new one for every request that carries no bearer.
    if (!forwardedBearer) return this.sharedBackend;
    const existing = this.bearerCache.get(forwardedBearer);
    if (existing) {
      // Refresh recency: the map's insertion order is the LRU order.
      this.bearerCache.delete(forwardedBearer);
      this.bearerCache.set(forwardedBearer, existing);
      return existing;
    }
    const instance = this.create(forwardedBearer);
    this.bearerCache.set(forwardedBearer, instance);
    // Evict idle entries over the cap; a server with a request in flight is left until it is idle.
    for (const [token, candidate] of this.bearerCache) {
      if (this.bearerCache.size <= this.maxForwarded) break;
      if (token === forwardedBearer || candidate.busy()) continue;
      this.bearerCache.delete(token);
      this.retire(candidate);
    }
    return instance;
  }

  private retire(instance: T): void {
    this.instances.delete(instance);
    void instance.close().catch(() => undefined);
  }

  /** Closes every backend this pool still owns, bounded or shared. */
  async closeAll(): Promise<void> {
    await Promise.allSettled([...this.instances].map((instance) => instance.close()));
  }
}
