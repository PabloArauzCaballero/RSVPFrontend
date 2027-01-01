import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { androidAssetLinks, appleAssociation, verificationConfigFromEnvironment } from "../src/deep-links/verification";

const script = resolve(__dirname, "../../../deploy/render-well-known.sh");
const FP = Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, "0").toUpperCase()).join(":");
const FP2 = FP.replace(/^00/, "FF");
const roots: string[] = [];
function render(env: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "wk-"));
  roots.push(root);
  execFileSync("sh", [script, root], { env: { PATH: process.env.PATH ?? "", ...env }, stdio: "pipe" });
  return root;
}
afterEach(() => { while (roots.length) rmSync(roots.pop() as string, { recursive: true, force: true }); });

describe("deploy/render-well-known.sh (app domain)", () => {
  const env = { RSVP_APPLE_APP_ID: "ABCDE12345.com.arauzsoftware.done", RSVP_ANDROID_PACKAGE: "com.arauzsoftware.done", RSVP_ANDROID_SHA256_FINGERPRINTS: `${FP}, ${FP2}` };
  it("writes the same JSON seo-web serves", () => {
    const root = render(env);
    const config = verificationConfigFromEnvironment(env);
    expect(config).toBeDefined();
    expect(readFileSync(join(root, ".well-known/apple-app-site-association"), "utf8")).toBe(appleAssociation(config!));
    expect(readFileSync(join(root, ".well-known/assetlinks.json"), "utf8")).toBe(androidAssetLinks(config!));
  });
  const exists = (root: string, f: string) => existsSync(join(root, ".well-known", f));
  it("Apple needs only RSVP_APPLE_APP_ID", () => {
    const root = render({ RSVP_APPLE_APP_ID: env.RSVP_APPLE_APP_ID });
    expect(exists(root, "apple-app-site-association")).toBe(true);
    expect(exists(root, "assetlinks.json")).toBe(false);
  });
  it("Android needs only package and fingerprints", () => {
    const root = render({ RSVP_ANDROID_PACKAGE: env.RSVP_ANDROID_PACKAGE, RSVP_ANDROID_SHA256_FINGERPRINTS: FP });
    expect(exists(root, "apple-app-site-association")).toBe(false);
    expect(exists(root, "assetlinks.json")).toBe(true);
  });
  it.each([
    ["missing variables", {}, false, false],
    ["no fingerprints", { ...env, RSVP_ANDROID_SHA256_FINGERPRINTS: "" }, true, false],
    ["malformed Apple ID", { ...env, RSVP_APPLE_APP_ID: 'x"y' }, false, true],
    ["malformed fingerprint", { ...env, RSVP_ANDROID_SHA256_FINGERPRINTS: "abc" }, true, false],
  ])("%s publishes only the valid file", (_name, bad, apple, android) => {
    const root = render(bad);
    expect(exists(root, "apple-app-site-association")).toBe(apple);
    expect(exists(root, "assetlinks.json")).toBe(android);
  });
});
