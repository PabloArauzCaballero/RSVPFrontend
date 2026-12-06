import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveGoogleServicesFile } from "../app.config";

/**
 * F19 · FCM v1 on Android. `google-services.json` never enters the repository: EAS Build hands the file variable
 * GOOGLE_SERVICES_JSON to the config as a path. Without it the config must keep working and declare no file.
 */
type Built = { android?: { googleServicesFile?: string; package?: string }; ios?: { googleServicesFile?: string } };
async function build(value: string | undefined): Promise<Built> {
  if (value === undefined) vi.stubEnv("GOOGLE_SERVICES_JSON", undefined as unknown as string);
  else vi.stubEnv("GOOGLE_SERVICES_JSON", value);
  vi.resetModules();
  const module = await import("../app.config");
  return module.default({ config: {} as never }) as Built;
}
afterEach(() => { vi.unstubAllEnvs(); });

describe("app.config: Firebase file for Android push (FCM v1)", () => {
  it("with the EAS file variable, android.googleServicesFile is that path (and iOS gets none)", async () => {
    const config = await build("/home/expo/workingdir/build/.eas/env/GOOGLE_SERVICES_JSON");
    expect(config.android?.googleServicesFile).toBe("/home/expo/workingdir/build/.eas/env/GOOGLE_SERVICES_JSON");
    expect(config.android?.package).toBe("com.arauzsoftware.done");
    expect(config.ios?.googleServicesFile).toBeUndefined();
  });

  it("negative: without the variable, or with it empty, there is no googleServicesFile key at all", async () => {
    for (const value of [undefined, "", "   "]) {
      const config = await build(value);
      expect(config.android && "googleServicesFile" in config.android).toBe(false);
      expect(config.android?.package).toBe("com.arauzsoftware.done");
    }
  });

  it("resolveGoogleServicesFile trims the path and never invents one", () => {
    expect(resolveGoogleServicesFile({ GOOGLE_SERVICES_JSON: " /tmp/eas/google-services.json " })).toBe("/tmp/eas/google-services.json");
    expect(resolveGoogleServicesFile({})).toBeUndefined();
  });
});
