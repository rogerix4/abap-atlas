import test from "node:test";
import assert from "node:assert/strict";

import { BackendPool } from "../src/backend/backend-pool.js";
import { FakeCoreBackend } from "./helpers/fake-backend.js";

function recordingFactory(): {
  created: Array<{ bearer: string | undefined; backend: FakeCoreBackend }>;
  factory: (bearer?: string) => FakeCoreBackend;
} {
  const created: Array<{ bearer: string | undefined; backend: FakeCoreBackend }> = [];
  return {
    created,
    factory: (bearer?: string) => {
      const backend = new FakeCoreBackend();
      created.push({ bearer, backend });
      return backend;
    },
  };
}

test("BackendPool reuses one shared backend and caches bearer backends", () => {
  const { created, factory } = recordingFactory();
  const pool = new BackendPool(factory);
  assert.equal(created.length, 1);
  const shared = pool.shared();
  assert.equal(pool.backend(), shared);
  assert.equal(pool.backend(""), shared);
  assert.equal(created.length, 1);
  const a = pool.backend("token-a");
  assert.equal(created.length, 2);
  assert.equal(created[1]?.bearer, "token-a");
  assert.equal(pool.backend("token-a"), a);
  assert.equal(created.length, 2);
  assert.notEqual(a, shared);
});

test("BackendPool refreshes LRU recency and evicts idle entries over the cap", () => {
  const { created, factory } = recordingFactory();
  const pool = new BackendPool(factory, { maxForwarded: 2 });
  const a = pool.backend("a");
  const b = pool.backend("b");
  assert.equal(pool.backend("a"), a);
  const c = pool.backend("c");
  assert.equal(created.length, 4);
  assert.equal(a.closeCount, 0);
  assert.equal(b.closeCount, 1);
  assert.equal(c.closeCount, 0);
  assert.equal(pool.backend("a"), a);
  const b2 = pool.backend("b");
  assert.notEqual(b2, b);
  assert.equal(b2.closeCount, 0);
  assert.equal(c.closeCount, 1);
  const defaults = recordingFactory();
  const capped = new BackendPool(defaults.factory);
  const backends = Array.from({ length: 17 }, (_value, index) => capped.backend(`token-${index}`));
  assert.equal(defaults.created.length, 18);
  assert.equal(backends[0]!.closeCount, 1);
  assert.equal(capped.backend("token-16"), backends[16]);
});

test("BackendPool leaves busy backends in the cache and may stay over the cap", () => {
  const busy = recordingFactory();
  const pool = new BackendPool(busy.factory, { maxForwarded: 2 });
  const a = pool.backend("a");
  const b = pool.backend("b");
  a.busyValue = true;
  const c = pool.backend("c");
  assert.equal(a.closeCount, 0);
  assert.equal(b.closeCount, 1);
  assert.equal(c.closeCount, 0);
  const blocked = recordingFactory();
  const limited = new BackendPool(blocked.factory, { maxForwarded: 1 });
  const first = limited.backend("first");
  first.busyValue = true;
  const second = limited.backend("second");
  assert.equal(first.closeCount, 0);
  assert.equal(second.closeCount, 0);
  const third = limited.backend("third");
  assert.equal(first.closeCount, 0);
  assert.equal(second.closeCount, 1);
  assert.equal(third.closeCount, 0);
});

test("BackendPool closeAll closes shared and live bearer backends once even on failure", async () => {
  const { factory } = recordingFactory();
  const pool = new BackendPool(factory, { maxForwarded: 2 });
  const shared = pool.shared();
  const a = pool.backend("a");
  const b = pool.backend("b");
  const c = pool.backend("c");
  assert.equal(a.closeCount, 1);
  shared.closeError = new Error("close failed");
  await pool.closeAll();
  assert.equal(shared.closeCount, 1);
  assert.equal(a.closeCount, 1);
  assert.equal(b.closeCount, 1);
  assert.equal(c.closeCount, 1);
});
