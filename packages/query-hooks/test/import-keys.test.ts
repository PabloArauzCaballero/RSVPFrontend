import { describe, expect, it } from "vitest";
import { createImportKeys } from "../src/index";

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
  it("by default the key is one the server accepts (1 to 128 visible ASCII characters)", () => {
    expect(createImportKeys().keyFor("a")).toMatch(/^[!-~]{1,128}$/);
  });
});
