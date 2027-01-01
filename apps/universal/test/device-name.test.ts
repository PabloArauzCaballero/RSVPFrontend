import { afterEach, describe, expect, it, vi } from "vitest";

/** E7: the name a trusted device shows in «Dispositivos de confianza». Before, the app sent none and every row read «Dispositivo sin nombre». */
async function nameOn(os: "ios" | "android" | "web", modelName: string | null, isPad = false): Promise<string | undefined> {
  vi.resetModules();
  vi.doMock("react-native", () => ({ Platform: { OS: os, isPad } }));
  vi.doMock("expo-device", () => ({ modelName }));
  const { trustedDeviceName } = await import("../src/platform/device-name");
  return trustedDeviceName();
}

afterEach(() => { vi.doUnmock("react-native"); vi.doUnmock("expo-device"); vi.resetModules(); });

describe("trusted device name", () => {
  it("names the phone model and the app, so the owner tells it from a browser on the same phone", async () => {
    expect(await nameOn("ios", "iPhone 15 Pro")).toBe("iPhone 15 Pro · app DOne");
    expect(await nameOn("android", "Pixel 8")).toBe("Pixel 8 · app DOne");
  });
  it("without a model (simulator, privacy) it still says what kind of device", async () => {
    expect(await nameOn("ios", null)).toBe("iPhone · app DOne");
    expect(await nameOn("ios", "  ", true)).toBe("iPad · app DOne");
    expect(await nameOn("android", null)).toBe("Android · app DOne");
  });
  it("sends nothing on the web (Identity names the browser) and never more than Identity keeps", async () => {
    expect(await nameOn("web", "MacIntel")).toBeUndefined();
    expect((await nameOn("android", "x".repeat(80)))!.length).toBe(60);
  });
});
