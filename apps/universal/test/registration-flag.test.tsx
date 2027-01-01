import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdentityClient, SessionManager, createMemorySessionStore } from "@rsvp/auth";
import { RegisterScreen } from "../src/auth/screens";
import { registrationEmailProofEnabled } from "../src/platform/registration-flags";
import { AppProviders, type AppRuntime } from "../src/platform/providers";
import { fakeClient } from "./support";

const root = resolve(__dirname, "../../..");
const read = (path: string): string => readFileSync(resolve(root, path), "utf8");

function mount(): void {
  const { client } = fakeClient({});
  const manager = new SessionManager(createMemorySessionStore(), new IdentityClient(client));
  const runtime: AppRuntime = { manager, client, identityClient: client };
  render(<AppProviders runtime={runtime} locale="es-BO" queryClient={new QueryClient()}><RegisterScreen onNavigate={vi.fn()} /></AppProviders>);
}

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe("MV-D2 · the four-step sign-up is off by default", () => {
  it("reads the build variable: only 'true' or '1' turn it on", () => {
    vi.stubEnv("EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF", "");
    expect(registrationEmailProofEnabled()).toBe(false);
    for (const off of ["false", "0", "no", "yes"]) { vi.stubEnv("EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF", off); expect(registrationEmailProofEnabled()).toBe(false); }
    for (const on of ["true", " TRUE ", "1"]) { vi.stubEnv("EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF", on); expect(registrationEmailProofEnabled()).toBe(true); }
  });
  it("without the variable the previous single form shows (every field on one screen, no step progress)", () => {
    vi.stubEnv("EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF", "");
    mount();
    expect(screen.getByRole("button", { name: "Crear mi cuenta" })).toBeTruthy();
    expect(screen.getByLabelText("Contraseña")).toBeTruthy();
    expect(screen.getByLabelText("Repite la contraseña")).toBeTruthy();
  });
  it("with the variable on the four-step flow shows: only the e-mail and no password on the first screen", () => {
    vi.stubEnv("EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF", "true");
    mount();
    expect(screen.getByLabelText("Correo")).toBeTruthy();
    expect(screen.queryByLabelText("Contraseña")).toBeNull();
    expect(screen.queryByRole("button", { name: "Crear mi cuenta" })).toBeNull();
  });
  it("the variable reaches every real build and is empty (off) by default", () => {
    const docker = read("deploy/Dockerfile.universal");
    expect(docker).toMatch(/^ARG EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF$/m);
    expect(docker).toMatch(/ENV [^\n]*EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF=\$EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF/);
    expect(read("docker-compose.coolify.yml")).toMatch(/EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF: \$\{EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF:-\}/);
    const eas = JSON.parse(read("apps/universal/eas.json")) as { build: { base: { env: Record<string, string> } } };
    expect(eas.build.base.env["EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF"]).toBe("false");
  });
});
