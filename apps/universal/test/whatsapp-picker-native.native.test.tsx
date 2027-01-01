import { forwardRef, type ComponentProps, type ElementRef } from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import * as ReactNative from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIBRARY, caseVariables, libraryDefault, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import { toApiError, type ApiClient, type RequestOptions } from "@rsvp/api-client";
import { createTranslator } from "@rsvp/i18n";
import { GuestDetailScreen } from "../src/host/guests/guest-detail-screen";
import { contractClient, renderApp } from "./support";

/**
 * The «Mensaje para …» picker as Pablo saw it on the iPhone (TestFlight build 38, `8fc834ec`):
 * 1. each option had the radio circle above its name and «POR DEFECTO» floating between options;
 * 2. «Editar este mensaje», «Confirmar de nuevo» and «Cerrar» had the icon above the label, no border, no 44 pt height;
 * 3. the local preview had empty variables («Te invito a. Confirma tu asistencia aquí:»);
 * 4. every failure of `…/whatsapp/preview` said «Revisa tu conexión».
 *
 * 1 and 2 only happen on a phone: NativeWind's css interop copies a Pressable's inline style with `{ ...declaration }`, so a style FUNCTION
 * arrives as `{}` (react-native-css-interop 0.2.7, `native-interop.js`, `applyRules`). react-native-web keeps the function, so `Pressable`
 * is wrapped here to do what the interop does on the phone and to show the style it ends up with (`data-native-style`). VoiceOver and the
 * real device are in the PR's steps.
 */
vi.mock("react-native", async (original) => {
  const actual = await original<typeof ReactNative>();
  type Props = ComponentProps<typeof actual.Pressable>;
  const Pressable = forwardRef<ElementRef<typeof actual.Pressable>, Props>(function InteropPressable({ style, ...props }, ref) {
    const kept = typeof style === "function" ? { ...style } : style;
    // `dataSet` is react-native-web's (not in PressableProps), hence the spread.
    return <actual.Pressable ref={ref} {...props} style={kept} {...{ dataSet: { nativeStyle: JSON.stringify(actual.StyleSheet.flatten(kept) ?? {}) } }} />;
  });
  return { ...actual, Pressable };
});

const ENGINE = { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink };
const GUEST = "00000000-0000-4000-8000-000000000101";
const PREVIEW = "/invitations/whatsapp/preview";
const es = createTranslator("es-BO");
const navigate = vi.fn();

/** What `…/whatsapp/preview` answers in this test: the simulator, a problem of the server, or no answer at all. */
type PreviewAnswer = "simulator" | { readonly status: number; readonly code?: string } | "network";
let previewAnswer: PreviewAnswer = "simulator";

function world() {
  const mock = createContractMock({ now: () => new Date(), whatsapp: ENGINE, webOrigin: "https://done.example" });
  mock.addGuest({ name: "Ana Pérez", phone: "+59177377232", id: GUEST });
  const { client: base } = contractClient(mock);
  const client: ApiClient = {
    request: async <T,>(path: string, options?: RequestOptions<unknown>): Promise<T> => {
      if (path.endsWith(PREVIEW) && previewAnswer !== "simulator") {
        mock.state.log.push({ method: "POST", path, headers: {}, body: options?.body } as never);
        if (previewAnswer === "network") throw new TypeError("Network request failed");
        throw toApiError(previewAnswer.status, "c-1", { title: "x", status: previewAnswer.status, ...(previewAnswer.code ? { code: previewAnswer.code } : {}) });
      }
      return base.request<T>(path, options as RequestOptions<never>);
    }
  };
  return { mock, client, id: mock.celebrationId };
}
const previewCalls = (mock: ContractMock) => mock.state.log.filter((request) => request.path.includes(PREVIEW));
const nativeStyle = (element: HTMLElement): Record<string, unknown> => JSON.parse(element.getAttribute("data-native-style") ?? "null") as Record<string, unknown>;

async function openPicker(client: ApiClient, id: string) {
  renderApp(<GuestDetailScreen celebrationId={id} guestId={GUEST} onNavigate={navigate} />, client);
  fireEvent.click(await screen.findByTestId("whatsapp-invite"));
  return screen.findByTestId("guest-whatsapp-picker");
}

const os = ReactNative.Platform.OS;
beforeEach(() => { previewAnswer = "simulator"; ReactNative.Platform.OS = "ios"; vi.stubEnv("EXPO_PUBLIC_RSVP_ORIGIN", "https://done.example"); });
afterEach(() => { ReactNative.Platform.OS = os; vi.unstubAllEnvs(); });

describe("WhatsApp picker on the iPhone · 1 and 2: rows that keep their shape", () => {
  it("each option is ONE row (circle, name and the «Por defecto» badge inside it), 44 pt high, a radio with its state", async () => {
    const { client, id } = world();
    await openPicker(client, id);
    const radios = await screen.findAllByRole("radio");
    expect(radios).toHaveLength(3);
    for (const radio of radios) expect(nativeStyle(radio)).toMatchObject({ flexDirection: "row", alignItems: "center", minHeight: 44, borderWidth: 1 });
    const chosen = radios.filter((radio) => radio.getAttribute("aria-checked") === "true");
    expect(chosen).toHaveLength(1);
    // The badge belongs to «Invitación cordial» (DOne's default) and is said with its name, never read as a heading of the next option.
    expect(chosen[0]?.getAttribute("aria-label")).toBe(`Invitación cordial, ${es("whatsapp.picker.defaultBadge")}`);
    expect(within(chosen[0]!).getByTestId("guest-whatsapp-picker-default-badge").textContent).toBe(es("whatsapp.picker.defaultBadge"));
    expect(screen.getAllByTestId("guest-whatsapp-picker-default-badge")).toHaveLength(1);
    // Choosing another option moves the state.
    fireEvent.click(screen.getByRole("radio", { name: "Invitación breve" }));
    expect(screen.getByRole("radio", { name: "Invitación breve" }).getAttribute("aria-checked")).toBe("true");
  });

  it("«Editar este mensaje», «Confirmar de nuevo» and «Cerrar» are buttons: icon and label in one row, a border, 44 pt high", async () => {
    previewAnswer = { status: 503, code: "DependencyUnavailable" };
    const { client, id } = world();
    await openPicker(client, id);
    const retry = await screen.findByTestId("guest-whatsapp-picker-confirm-retry", undefined, { timeout: 4000 });
    for (const button of [screen.getByTestId("guest-whatsapp-picker-edit-open"), retry, screen.getByTestId("guest-whatsapp-picker-close")]) {
      expect(button.getAttribute("role")).toBe("button");
      expect(nativeStyle(button)).toMatchObject({ flexDirection: "row", alignItems: "center", minHeight: 44, borderWidth: 1, width: "100%" });
    }
  });
});

describe("WhatsApp picker · 3: the local preview has the celebration's real values", () => {
  it("title, date, time, venue and the personal link as …/rsvp/•••; no «a.» gap and no empty «aquí:»", async () => {
    previewAnswer = { status: 503, code: "DependencyUnavailable" };
    const { client, id } = world();
    await openPicker(client, id);
    await screen.findByTestId("guest-whatsapp-picker-confirm-error", undefined, { timeout: 4000 });
    const text = screen.getByTestId("guest-whatsapp-picker-preview").textContent ?? "";
    const values = { nombre: "Ana Pérez", celebracion: "Ana y Luis", fecha: "19 de diciembre de 2026", hora: "19:00", lugar: "Salón Las Palmas", enlace: "https://done.example/c/ana-y-luis/rsvp/•••" };
    expect(text).toBe(renderMessage(libraryDefault("HOST_INVITATION").text["es-BO"], values, "HOST_INVITATION"));
    expect(text).toBe("¡Hola Ana Pérez! Te invito a Ana y Luis el 19 de diciembre de 2026 (19:00) en Salón Las Palmas. Confirma tu asistencia aquí: https://done.example/c/ana-y-luis/rsvp/•••");
    fireEvent.click(screen.getByRole("radio", { name: "Invitación breve" }));
    expect(screen.getByTestId("guest-whatsapp-picker-preview").textContent).toBe("Hola Ana Pérez, te esperamos en Ana y Luis. Confirma aquí: https://done.example/c/ana-y-luis/rsvp/•••");
  });
});

describe("WhatsApp picker · 4: a failure says what happened (only a missing answer talks about the connection)", () => {
  it.each([
    ["no answer", "network" as const, "connection", true],
    ["503 of the server", { status: 503, code: "DependencyUnavailable" }, "unavailable", true],
    ["503 WhatsApp off on this server", { status: 503, code: "WHATSAPP_INVITATIONS_DISABLED" }, "disabled", false],
    ["422 refused template", { status: 422, code: "UNKNOWN_TEMPLATE" }, "template", false],
    ["404 guest gone", { status: 404, code: "NotFound" }, "missing", false]
  ])("%s → its own words; «Confirmar de nuevo» only when retrying can help", async (_name, answer, problem, retry) => {
    previewAnswer = answer;
    const { client, id } = world();
    await openPicker(client, id);
    const message = await screen.findByTestId("guest-whatsapp-picker-confirm-error-text", undefined, { timeout: 4000 });
    expect(message.textContent).toBe(es(`hostMessages.confirm.problems.${problem}`));
    if (problem !== "connection") expect(message.textContent).not.toMatch(/conexión/u);
    expect(screen.queryByTestId("guest-whatsapp-picker-confirm-retry") !== null).toBe(retry);
    expect(screen.getByTestId("guest-whatsapp-picker-open").getAttribute("aria-disabled")).toBe("true");
  });
});

describe("WhatsApp picker · 5: a text edited with extra words is still confirmed and sent as written", () => {
  it("the edit goes to …/preview as `text` with the extra words, the server's text is shown and «Abrir WhatsApp» is on", async () => {
    const { mock, client, id } = world();
    await openPicker(client, id);
    await screen.findByTestId("guest-whatsapp-picker-confirmed");
    fireEvent.click(screen.getByTestId("guest-whatsapp-picker-edit-open"));
    const edited = "¡Hola {nombre}! Con muchísimo cariño te esperamos en {celebracion}, no faltes por favor. Confirma aquí: {enlace}";
    await act(async () => { fireEvent.change(screen.getByTestId("guest-whatsapp-picker-edit"), { target: { value: edited } }); });
    await waitFor(() => expect(screen.getByTestId("guest-whatsapp-picker-preview").textContent).toBe("¡Hola Ana Pérez! Con muchísimo cariño te esperamos en Ana y Luis, no faltes por favor. Confirma aquí: https://done.example/c/ana-y-luis/rsvp/•••"), { timeout: 3000 });
    await screen.findByTestId("guest-whatsapp-picker-confirmed");
    expect(previewCalls(mock).at(-1)?.body).toEqual({ case: "HOST_INVITATION", text: edited, guestId: GUEST });
    expect(screen.getByTestId("guest-whatsapp-picker-open").getAttribute("aria-disabled")).not.toBe("true");
  });
});
