import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * E5 · The app's map views load `/mapa/incrustado` from this site: in an iframe on the web app (dev.doneapp.events in TEST) and as
 * the top document of a web view on iOS/Android. `frame-ancestors` must accept the web app's origins (primary and extra) so the
 * iframe renders; a native web view is not a frame, so nothing else is needed for the phone. Never a wildcard.
 */
const load = createRequire(import.meta.url);
afterEach(() => vi.unstubAllEnvs());

async function mapPolicy(): Promise<string> {
  const config = load("../next.config.js") as { headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> };
  const rules = await config.headers();
  return rules.find((rule) => rule.source === "/mapa/incrustado")?.headers.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
}

describe("/mapa/incrustado frame-ancestors (E5)", () => {
  it("TEST: the web app at dev.doneapp.events (primary or extra) may frame the map, besides the site itself", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://dev.done.arauzsoftware.com");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_EXTRA_ORIGINS", "https://dev.doneapp.events");
    expect(await mapPolicy()).toBe("frame-ancestors 'self' https://dev.done.arauzsoftware.com https://dev.doneapp.events");
  });

  it("negative: a wildcard or a malformed extra never widens who may frame the map", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://dev.doneapp.events");
    vi.stubEnv("NEXT_PUBLIC_PREVIEW_EXTRA_ORIGINS", "*,https://*.doneapp.events,https://x.test/a");
    expect(await mapPolicy()).toBe("frame-ancestors 'self' https://dev.doneapp.events");
  });
});
