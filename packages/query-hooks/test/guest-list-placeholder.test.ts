import { describe, expect, it } from "vitest";
import { queryKeys, sameCelebrationQuery } from "../src/index.js";

/**
 * M50 (rendimiento móvil): `keepPreviousData` kept the previous celebration's guests on screen while the next celebration's list
 * loaded. The placeholder is only the previous page or filter of the SAME celebration.
 */
describe("useGuestList placeholder", () => {
  const previousQuery = (celebrationId: string) => ({ queryKey: queryKeys.guest.list(celebrationId, { status: "PENDING" }) });

  it("keeps the previous page while another filter of the same celebration loads", () => {
    expect(sameCelebrationQuery("c-a", previousQuery("c-a"))).toBe(true);
  });

  it("never shows another celebration's guests as a placeholder", () => {
    expect(sameCelebrationQuery("c-b", previousQuery("c-a"))).toBe(false);
    expect(sameCelebrationQuery("c-b", undefined)).toBe(false);
  });
});
