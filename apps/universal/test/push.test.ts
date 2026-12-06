import { beforeEach, describe, expect, it, vi } from "vitest";

/** REQ-F19-01/02 code path with a faked phone. This does NOT prove delivery: that needs a real device, an EAS build and a push credential. */
async function load(os: "ios" | "android" | "web", isDevice = true) {
  vi.resetModules();
  vi.doMock("react-native", () => ({ Platform: { OS: os } }));
  vi.doMock("expo-device", () => ({ isDevice }));
  const [register, constants, push] = await Promise.all([import("../src/push/register"), import("./stubs/expo-constants"), import("./stubs/expo-notifications")]);
  return { ...register, constants: constants.constants, push: push.push };
}
const PROJECT = "11111111-2222-4333-8444-555555555555";
const CHANNEL = "Avisos de tus celebraciones";
/** Fresh module graph per scenario (Platform and Device are read at import); the stubs' state is set through it. */
async function scenario(os: "ios" | "android" | "web", setup: { isDevice?: boolean; projectId?: string | undefined; permission?: "undetermined" | "denied"; failToken?: boolean } = {}) {
  const mod = await load(os, setup.isDevice ?? true);
  mod.constants.projectId = "projectId" in setup ? setup.projectId : PROJECT;
  mod.push.permission = setup.permission ?? "undetermined";
  mod.push.failToken = setup.failToken ?? false;
  mod.push.calls = [];
  mod.push.channels = [];
  return mod;
}

beforeEach(() => { vi.resetModules(); });

describe("REQ-F19-01 · push registration (code path)", () => {
  it("granted → asks for the Expo token with the EAS project and registers a device with a stable installation id", async () => {
    const { enablePush, installationId, push } = await scenario("ios");
    const bodies: unknown[] = [];
    expect(await enablePush(async (body) => { bodies.push(body); }, CHANNEL)).toEqual({ kind: "registered" });
    expect(push.projectIdSeen).toBe("11111111-2222-4333-8444-555555555555");
    expect(bodies).toEqual([{ installationId: expect.stringMatching(/^[0-9a-f-]{36}$/i), projectId: "11111111-2222-4333-8444-555555555555", platform: "ios", token: "ExponentPushToken[abc123]" }]);
    expect(await installationId()).toBe((bodies[0] as { installationId: string }).installationId);
  });

  it("denied permission: nothing is registered and the state says denied", async () => {
    const { enablePush, currentPermission } = await scenario("android", { permission: "denied" });
    const register = vi.fn();
    expect(await enablePush(register, CHANNEL)).toEqual({ kind: "denied" });
    expect(register).not.toHaveBeenCalled();
    expect(await currentPermission()).toBe("denied");
  });

  it("simulator and web are unsupported; a missing EAS project and a token failure are reported, not swallowed", async () => {
    const register = vi.fn();
    expect(await (await scenario("ios", { isDevice: false })).enablePush(register, CHANNEL)).toEqual({ kind: "unsupported" });
    expect(await (await scenario("web")).enablePush(register, CHANNEL)).toEqual({ kind: "unsupported" });
    expect(await (await scenario("ios", { projectId: undefined })).enablePush(register, CHANNEL)).toEqual({ kind: "no-project" });
    expect(await (await scenario("ios", { failToken: true })).enablePush(register, CHANNEL)).toEqual({ kind: "failed" });
    expect(register).not.toHaveBeenCalled();
  });
});

describe("F19 · Android: the notification channel exists before the permission prompt (Android 8+ / 13+)", () => {
  it("Android: creates the `default` channel with the translated name BEFORE reading or asking for permission, then gets the token", async () => {
    const { enablePush, push } = await scenario("android");
    const bodies: unknown[] = [];
    expect(await enablePush(async (body) => { bodies.push(body); }, CHANNEL)).toEqual({ kind: "registered" });
    expect(push.calls).toEqual(["setChannel", "getPermissions", "requestPermissions", "getToken"]);
    expect(push.channels).toEqual([{ id: "default", name: CHANNEL, importance: 4 }]);
    expect(push.projectIdSeen).toBe(PROJECT);
    expect(bodies).toEqual([expect.objectContaining({ platform: "android", projectId: PROJECT, token: "ExponentPushToken[abc123]" })]);
  });

  it("Android denied: the channel was still created first (so the system could show its prompt), nothing is registered", async () => {
    const { enablePush, push } = await scenario("android", { permission: "denied" });
    const register = vi.fn();
    expect(await enablePush(register, CHANNEL)).toEqual({ kind: "denied" });
    expect(push.calls[0]).toBe("setChannel");
    expect(push.calls).not.toContain("getToken");
    expect(register).not.toHaveBeenCalled();
  });

  it("negative: iOS, the web and a simulator never create a channel", async () => {
    const ios = await scenario("ios");
    await ios.enablePush(vi.fn(), CHANNEL);
    expect(ios.push.channels).toEqual([]);
    for (const other of [await scenario("web"), await scenario("android", { isDevice: false })]) {
      await other.enablePush(vi.fn(), CHANNEL);
      expect(other.push.calls).toEqual([]);
    }
  });

  it("silent registration (permission granted at install below Android 13): channel first, then the token; without permission, nothing", async () => {
    const granted = await scenario("android");
    granted.push.permission = "granted";
    expect(await granted.silentRegistration(CHANNEL)).toEqual(expect.objectContaining({ platform: "android", projectId: PROJECT }));
    expect(granted.push.calls).toEqual(["getPermissions", "setChannel", "getToken"]);
    const undecided = await scenario("android");
    expect(await undecided.silentRegistration(CHANNEL)).toBeNull();
    expect(undecided.push.calls).toEqual(["getPermissions"]);
  });
});
