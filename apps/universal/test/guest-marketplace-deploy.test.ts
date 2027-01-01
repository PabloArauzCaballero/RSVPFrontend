import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { guestMarketplaceEnabled } from "../src/platform/guest-marketplace-flag";

const root = resolve(__dirname, "../../..");
const read = (path: string): string => readFileSync(resolve(root, path), "utf8");
afterEach(() => { vi.unstubAllEnvs(); });

describe("«Proveedores para mi evento» en la app: la bandera llega a cada compilación real", () => {
  it("es un argumento de la imagen Docker, la reenvía el compose con el mismo GUEST_MARKETPLACE del sitio (apagada por defecto) y EAS la declara apagada", () => {
    const docker = read("deploy/Dockerfile.universal");
    expect(docker).toMatch(/^ARG EXPO_PUBLIC_GUEST_MARKETPLACE=off$/m);
    expect(docker).toMatch(/ENV [^\n]*EXPO_PUBLIC_GUEST_MARKETPLACE=\$EXPO_PUBLIC_GUEST_MARKETPLACE/);
    expect(read("docker-compose.coolify.yml")).toMatch(/EXPO_PUBLIC_GUEST_MARKETPLACE: \$\{GUEST_MARKETPLACE:-off\}/);
    const eas = JSON.parse(read("apps/universal/eas.json")) as { build: { base: { env: Record<string, string> } } };
    expect(eas.build.base.env["EXPO_PUBLIC_GUEST_MARKETPLACE"]).toBe("off");
  });

  it("solo «on», «true» o «1» la encienden; todo lo demás (vacía, off, basura) la deja apagada", () => {
    const on = (value: string): boolean => { vi.stubEnv("EXPO_PUBLIC_GUEST_MARKETPLACE", value); return guestMarketplaceEnabled(); };
    expect([on("on"), on("ON"), on("true"), on("1"), on(" on ")]).toEqual([true, true, true, true, true]);
    expect([on(""), on("off"), on("false"), on("0"), on("yes")]).toEqual([false, false, false, false, false]);
  });
});
