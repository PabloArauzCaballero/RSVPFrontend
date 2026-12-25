import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "@rsvp/i18n";
import { MOTION, ILLUSTRATION_NAMES, ILLUSTRATION_GROUPS, ILLUSTRATION_PASTEL } from "@rsvp/ui";
import { resetRouter, routerCalls } from "expo-router";
import { failSecureStoreReads, resetSecureStore, secureStoreSnapshot } from "expo-secure-store";
import WelcomeRoute from "../app/(auth)/bienvenida";
import { AnonymousHome } from "../src/landing/anonymous-home";
import { BootCurtain } from "../src/welcome/boot-curtain";
import { SPLASH_GROUND } from "../src/welcome/splash";
import { WelcomeScreen } from "../src/welcome/welcome-screen";
import { WELCOME_SEEN_KEY, WELCOME_SLIDES, markWelcomeSeen, resetWelcomeCache } from "../src/welcome/welcome-state";
import type { SessionClaims } from "../src/platform/session";
import { HOST, fakeClient, renderApp } from "./support";

// Reanimated runs its worklets on the native UI thread (even its own mock loads them): `stubs/react-native-reanimated.tsx` stands in.
vi.mock("react-native-reanimated", async () => await import("./stubs/react-native-reanimated"));
// The root layout imports the NativeWind stylesheet, which only Metro compiles, and two native-only modules (Flow sources).
vi.mock("../global.css", () => ({}));
vi.mock("expo-status-bar", () => ({ StatusBar: () => null }));
vi.mock("react-native-safe-area-context", async (original) => ({ ...(await original<object>()), SafeAreaProvider: ({ children }: { children: unknown }) => children }));
vi.mock("@react-navigation/native", () => ({ DarkTheme: { colors: {} }, DefaultTheme: { colors: {} }, ThemeProvider: ({ children }: { children: unknown }) => children }));
const fonts = vi.hoisted(() => ({ ready: true }));
vi.mock("../src/platform/fonts", () => ({ useBrandFonts: () => fonts.ready }));

const ANONYMOUS: SessionClaims = { userId: null, roles: [], organizationIds: [] };
const es = createTranslator("es-BO");
const en = createTranslator("en-US");
const reduceMotion = (reduce: boolean): void => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query.includes("reduce"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
};

beforeEach(() => { resetSecureStore(); resetWelcomeCache(); resetRouter(); reduceMotion(false); fonts.ready = true; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("Bienvenida · se muestra una sola vez", () => {
  it("first launch without a session: `/` opens the welcome, not sign-in", async () => {
    const { container } = render(<AnonymousHome />);
    await waitFor(() => expect(container.textContent).toBe("redirect:/bienvenida"));
  });

  it("opening the welcome remembers it on the device, so the next launch goes straight to sign-in", async () => {
    renderApp(<WelcomeScreen onFinish={() => undefined} />, fakeClient({}).client, ANONYMOUS);
    await waitFor(() => expect(secureStoreSnapshot().get(WELCOME_SEEN_KEY)).toBe("1"));
    resetWelcomeCache(); // a new launch reads the store again
    const { container } = render(<AnonymousHome />);
    await waitFor(() => expect(container.textContent).toBe("redirect:/login"));
  });

  it("negative: a keychain that cannot be read never blocks the entry (it shows the welcome, which then writes the flag)", async () => {
    failSecureStoreReads(true);
    const { container } = render(<AnonymousHome />);
    await waitFor(() => expect(container.textContent).toBe("redirect:/bienvenida"));
  });

  it("a signed-in person who lands on /bienvenida goes to their home instead", () => {
    const { container } = renderApp(<WelcomeRoute />, fakeClient({}).client, HOST);
    expect(container.textContent).toBe("redirect:/celebraciones");
  });
});

describe("Bienvenida · Saltar y terminar llevan a entrar o a crear la cuenta", () => {
  it("«Saltar» replaces the welcome with sign-in", () => {
    renderApp(<WelcomeRoute />, fakeClient({}).client, ANONYMOUS);
    fireEvent.click(screen.getByTestId("welcome-skip"));
    expect(routerCalls).toEqual([{ method: "replace", target: "/login" }]);
  });

  it("«Siguiente» walks the five pages; the last one offers «Crear mi cuenta» (sign-up) and «Ya tengo cuenta» (sign-in)", () => {
    renderApp(<WelcomeRoute />, fakeClient({}).client, ANONYMOUS);
    expect(screen.getByLabelText(es("welcome.pageOf", { current: 1, total: 5 }))).toBeTruthy();
    for (let page = 2; page <= 5; page += 1) {
      fireEvent.click(screen.getByTestId("welcome-next"));
      expect(screen.getByLabelText(es("welcome.pageOf", { current: page, total: 5 }))).toBeTruthy();
    }
    expect(screen.queryByTestId("welcome-next")).toBeNull();
    expect(screen.queryByTestId("welcome-skip")).toBeNull();
    fireEvent.click(screen.getByTestId("welcome-register"));
    fireEvent.click(screen.getByTestId("welcome-sign-in"));
    expect(routerCalls).toEqual([{ method: "replace", target: "/registro" }, { method: "replace", target: "/login" }]);
  });

  it("one idea per page, each with its drawing of DOne's set, the title a heading; only the page on screen reaches the screen reader", () => {
    renderApp(<WelcomeScreen onFinish={() => undefined} />, fakeClient({}).client, ANONYMOUS);
    expect(WELCOME_SLIDES).toHaveLength(5);
    WELCOME_SLIDES.forEach((slide, index) => {
      const page = screen.getByTestId(`welcome-page-${slide.id}`);
      expect(page.querySelector("h1")?.textContent).toBe(es(`welcome.slides.${slide.id}.title`));
      expect(page.querySelector(`svg[data-illustration="${slide.illustration}"]`)?.getAttribute("aria-hidden")).toBe("true");
      expect(page.getAttribute("aria-hidden")).toBe(index === 0 ? null : "true");
    });
    fireEvent.click(screen.getByTestId("welcome-next"));
    expect(screen.getByTestId("welcome-page-create").getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByTestId("welcome-page-template").getAttribute("aria-hidden")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(es("welcome.pageOf", { current: 2, total: 5 }));
  });

  it("speaks English too, with the same five pages", () => {
    renderApp(<WelcomeScreen onFinish={() => undefined} />, fakeClient({}).client, ANONYMOUS, "en-US");
    expect(screen.getByText(en("welcome.slides.create.title"))).toBeTruthy();
    expect(screen.getByLabelText(en("welcome.pageOf", { current: 1, total: 5 }))).toBeTruthy();
    expect(screen.getByLabelText(en("welcome.skipLabel"))).toBeTruthy();
    for (const slide of WELCOME_SLIDES) expect(en(`welcome.slides.${slide.id}.body`)).not.toBe(`welcome.slides.${slide.id}.body`);
  });

  it("the drawings are the system's own: every one exists in @rsvp/ui and keeps its group pastel (no new colour, never yellow)", () => {
    for (const slide of WELCOME_SLIDES) {
      expect(ILLUSTRATION_NAMES).toContain(slide.illustration);
      expect(["blue", "green", "gray", "red"]).toContain(ILLUSTRATION_PASTEL[ILLUSTRATION_GROUPS[slide.illustration]]);
    }
  });
});

describe("AN-15 · la bienvenida se recorre con teclado", () => {
  it("las páginas son una zona con nombre a la que se llega con Tab, y solo una", () => {
    renderApp(<WelcomeScreen onFinish={() => undefined} />, fakeClient({}).client, ANONYMOUS);
    const pager = screen.getByTestId("welcome-pager");
    expect(pager.getAttribute("tabindex")).toBe("0");
    expect(pager.getAttribute("role")).toBe("region");
    expect(pager.getAttribute("aria-label")).toBe(es("welcome.label"));
    // Nothing inside a page that is not on screen may take the focus.
    for (const slide of WELCOME_SLIDES.slice(1)) expect(screen.getByTestId(`welcome-page-${slide.id}`).querySelector("[tabindex='0']")).toBeNull();
  });

  it("las flechas pasan de página sin que el navegador desplace por su cuenta; con Alt siguen siendo del navegador", () => {
    renderApp(<WelcomeScreen onFinish={() => undefined} />, fakeClient({}).client, ANONYMOUS);
    const pager = screen.getByTestId("welcome-pager");
    expect(fireEvent.keyDown(pager, { key: "ArrowRight" })).toBe(false); // prevented
    expect(screen.getByLabelText(es("welcome.pageOf", { current: 2, total: 5 }))).toBeTruthy();
    expect(fireEvent.keyDown(pager, { key: "ArrowLeft" })).toBe(false);
    expect(screen.getByLabelText(es("welcome.pageOf", { current: 1, total: 5 }))).toBeTruthy();
    expect(fireEvent.keyDown(pager, { key: "ArrowRight", altKey: true })).toBe(true);
    expect(fireEvent.keyDown(pager, { key: "Tab" })).toBe(true);
    expect(screen.getByLabelText(es("welcome.pageOf", { current: 1, total: 5 }))).toBeTruthy();
  });
});

describe("Reducir movimiento", () => {
  it("with motion on, each drawing follows the swipe; with Reduce Motion it is a still view", () => {
    const moving = renderApp(<WelcomeScreen onFinish={() => undefined} />, fakeClient({}).client, ANONYMOUS);
    expect(screen.getByTestId("welcome-art-0-moving")).toBeTruthy();
    moving.unmount();
    reduceMotion(true);
    renderApp(<WelcomeScreen onFinish={() => undefined} />, fakeClient({}).client, ANONYMOUS);
    WELCOME_SLIDES.forEach((_, index) => expect(screen.getByTestId(`welcome-art-${index}-still`)).toBeTruthy());
    expect(screen.queryByTestId("welcome-art-0-moving")).toBeNull();
  });

  it("with Reduce Motion the launch curtain leaves in the same frame the app is ready: no animation", () => {
    reduceMotion(true);
    const { rerender } = render(<BootCurtain ready={false} />);
    expect(screen.getByTestId("boot-curtain-hold")).toBeTruthy();
    rerender(<BootCurtain ready />);
    expect(screen.queryByTestId(/^boot-curtain/)).toBeNull();
  });

  it("with motion on it animates out in MOTION.bootMs and then unmounts, whatever the animation did", () => {
    vi.useFakeTimers();
    const { rerender } = render(<BootCurtain ready={false} />);
    rerender(<BootCurtain ready />);
    expect(screen.getByTestId("boot-curtain-leaving")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(MOTION.bootMs); });
    expect(screen.queryByTestId(/^boot-curtain/)).toBeNull();
  });
});

describe("Arranque · nunca una pantalla en blanco", () => {
  it("while the brand font loads, the root layout draws the splash's ground and mark instead of nothing", async () => {
    fonts.ready = false;
    const { default: RootLayout } = await import("../app/_layout");
    const { container } = render(<RootLayout />);
    const curtain = screen.getByTestId("boot-curtain-hold");
    expect(curtain.querySelector("svg")).toBeTruthy();
    expect(getComputedStyle(curtain).backgroundColor).toBe("rgb(247, 246, 243)");
    expect(container.textContent).toBe("");
  });

  it("does not hold the app hostage: without a ready signal it still leaves after MOTION.bootWaitMs, under 1.2 s in total", () => {
    vi.useFakeTimers();
    render(<BootCurtain ready={false} />);
    act(() => { vi.advanceTimersByTime(MOTION.bootWaitMs); });
    expect(screen.getByTestId("boot-curtain-leaving")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(MOTION.bootMs); });
    expect(screen.queryByTestId(/^boot-curtain/)).toBeNull();
    expect(MOTION.bootWaitMs + MOTION.bootMs).toBeLessThan(1200);
  });

  it("off on the web (no native splash to continue): nothing is drawn over the page", () => {
    render(<BootCurtain ready={false} enabled={false} />);
    expect(screen.queryByTestId(/^boot-curtain/)).toBeNull();
  });

  it("starts on the splash's own colours: the curtain grounds are app.config.ts's splash backgrounds", () => {
    const config = readFileSync(join(process.cwd(), "app.config.ts"), "utf8");
    const splash = /splash: \{[^\n]*backgroundColor: "(#[0-9A-F]{6})", dark: \{[^}]*backgroundColor: "(#[0-9A-F]{6})" \} \}/.exec(config);
    expect(splash?.slice(1, 3)).toEqual([SPLASH_GROUND.light, SPLASH_GROUND.dark]);
  });
});

it("remembering the welcome never throws when the store is written twice", async () => {
  await markWelcomeSeen();
  await markWelcomeSeen();
  expect(secureStoreSnapshot().get(WELCOME_SEEN_KEY)).toBe("1");
});
