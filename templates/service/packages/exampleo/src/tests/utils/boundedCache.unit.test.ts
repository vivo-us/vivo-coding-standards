// @module-tag unit
// @module-tag platform
import { afterEach, describe, expect, it, vi } from "vitest";
import { BoundedCache } from "../../utils/boundedCache.js";

describe("BoundedCache", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("drops the least recently used entry past its size", () => {
    const cache = new BoundedCache<number>(2, 60_000);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.get("a");
    cache.set("c", 3);
    expect([cache.get("a"), cache.get("b"), cache.get("c")]).toEqual([
      1,
      undefined,
      3,
    ]);
    expect(cache.size).toBe(2);
  });

  it("never returns an expired entry", () => {
    vi.useFakeTimers();
    const cache = new BoundedCache<number>(10, 1000);
    cache.set("a", 1);
    vi.advanceTimersByTime(1001);
    expect(cache.get("a")).toBeUndefined();
  });
});
