// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import AuthLayout from "../app/(auth)/_layout";
import { resetScreenArrivals } from "../src/platform/screen-arrival";
import { fakeClient, renderApp } from "./support";

let pathname = "/login";
vi.mock("expo-router", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useGlobalSearchParams: () => ({}), useLocalSearchParams: () => ({}), Redirect: () => null, usePathname: () => pathname, useNavigation: () => ({ addListener: () => () => undefined, isFocused: () => true }), Stack: () => null }));

afterEach(() => { cleanup(); resetScreenArrivals(); document.title = ""; });

// U12 · sign-in, register, recovery and verification used to keep the base title of the app.
describe("auth screens name the browser tab", () => {
  it.each([
    ["/login", "Entra a DOne"], ["/registro", "Crea tu cuenta"], ["/recuperar", "Recupera tu contraseña"],
    ["/restablecer", "Elige una contraseña nueva"], ["/verificar-correo", "Confirmando tu correo"]
  ])("%s", (path, title) => {
    pathname = path;
    document.title = "DOne";
    renderApp(<AuthLayout />, fakeClient({}).client);
    expect(document.title).toBe(`${title} · DOne`);
  });
  it("negative: a route it does not know keeps the base title", () => {
    pathname = "/terminos";
    document.title = "DOne";
    renderApp(<AuthLayout />, fakeClient({}).client);
    expect(document.title).toBe("DOne");
  });
});
