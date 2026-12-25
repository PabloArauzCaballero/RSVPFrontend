import { describe, expect, it } from "vitest";
import { createImportKeys, createSessionQueryCache, invalidation, queryKeys, sessionImportKeys } from "../src/index";

describe("V4-d · createImportKeys (one Idempotency-Key per list)", () => {
  const counted = () => { let n = 0; return createImportKeys(() => `k${(n += 1)}`); };
  it("the same list repeats its key, also after trying another one in between; a changed list gets another", () => {
    const keys = counted();
    expect([keys.keyFor("a"), keys.keyFor("a"), keys.keyFor("b"), keys.keyFor("a")]).toEqual(["k1", "k1", "k2", "k1"]);
  });
  it("once the import finished, the same list is a new intent", () => {
    const keys = counted();
    keys.keyFor("a"); keys.reset();
    expect(keys.keyFor("a")).toBe("k2");
  });
  it("a list that finished forgets only its own key: another one may still be without an answer", () => {
    const keys = counted();
    keys.keyFor("a"); keys.keyFor("b"); keys.forget("b");
    expect([keys.keyFor("a"), keys.keyFor("b")]).toEqual(["k1", "k3"]);
  });
  it("by default the key is one the server accepts (1 to 128 visible ASCII characters)", () => {
    expect(createImportKeys().keyFor("a")).toMatch(/^[!-~]{1,128}$/);
  });
});

describe("V4-d · sessionImportKeys (they outlive the screen, never the session)", () => {
  it("the same celebration gets the same keys back, also after its guests are invalidated; another one has its own", async () => {
    const { client } = createSessionQueryCache({ userId: "u-1" });
    const key = sessionImportKeys(client, "c-1").keyFor("a");
    for (const queryKey of invalidation.guestsChanged("c-1")) await client.invalidateQueries({ queryKey });
    expect(sessionImportKeys(client, "c-1").keyFor("a")).toBe(key);
    expect(sessionImportKeys(client, "c-2").keyFor("a")).not.toBe(key);
  });
  it("they are not dropped while the app is open, however long the host takes", () => {
    const { client } = createSessionQueryCache({ userId: "u-1" });
    sessionImportKeys(client, "c-1");
    expect(client.getQueryCache().find({ queryKey: queryKeys.guest.importKeys("c-1") })?.gcTime).toBe(Infinity);
  });
  it("signing out or changing account empties them (PF-1)", () => {
    const cache = createSessionQueryCache({ userId: "u-1" });
    const key = sessionImportKeys(cache.client, "c-1").keyFor("a");
    cache.switchUser(null);
    expect(cache.client.getQueryCache().getAll()).toHaveLength(0);
    cache.switchUser("u-1");
    expect(sessionImportKeys(cache.client, "c-1").keyFor("a")).not.toBe(key);
  });
});
