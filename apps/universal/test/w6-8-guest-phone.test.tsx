import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, type ApiClient, type RequestOptions } from "@rsvp/api-client";
import { MOCK_HOST_JWT, createContractMock, type ContractMock } from "@rsvp/testing/contract-mock";
import { LIBRARY, caseVariables, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createTranslator } from "@rsvp/i18n";
import spec from "../../../packages/contracts/specs/guest-rsvp.openapi.json" with { type: "json" };
import { GuestDetailScreen } from "../src/host/guests/guest-detail-screen";
import { phoneRefusal } from "../src/host/guests/guest-phone-editor";
import { contractClient, renderApp } from "./support";

/**
 * W6-8 (decision of the product owner, 2026-12-06; guest-rsvp 1.17.0 `PUT …/guests/{guestId}/phone`, BE #254) on the web build
 * (react-native-web) against the contract simulator. A simulator proves the FRONTEND layer only: the real guest-rsvp behind Kong is in the
 * PR's «Pasos para Claude en el Mac» (NOT VERIFIED here).
 */
const ENGINE = { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink };
const navigate = vi.fn();
const es = createTranslator("es-BO");
const en = createTranslator("en-US");
const BETO = "00000000-0000-4000-8000-000000000102";
const ANA = "00000000-0000-4000-8000-000000000101";

function world(setup?: (mock: ContractMock) => void) {
  const mock = createContractMock({ now: () => new Date(), whatsapp: ENGINE, webOrigin: "https://done.example" });
  setup?.(mock);
  const { client } = contractClient(mock);
  return { mock, client, id: mock.celebrationId };
}
const withoutPhone = (mock: ContractMock) => mock.addGuest({ name: "Beto", email: "beto@example.com", id: BETO });
const withPhone = (mock: ContractMock) => mock.addGuest({ name: "Ana Pérez", phone: "+59177377232", email: null, id: ANA });
const phonePuts = (mock: ContractMock) => mock.state.log.filter((request) => request.method === "PUT" && request.path.endsWith("/phone"));
/** A client whose PUT …/phone answers with the given failure instead of the simulator (what the real service can say that the field cannot foresee). */
const failing = (client: ApiClient, error: () => Error): ApiClient => ({
  request: async <T,>(path: string, options?: RequestOptions<unknown>): Promise<T> => {
    if (path.endsWith("/phone") && options?.method === "PUT") throw error();
    return client.request<T>(path, options as RequestOptions<never>);
  }
});
const typeNumber = (value: string) => {
  const input = screen.getByTestId("guest-phone");
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

beforeEach(() => { navigate.mockClear(); });

describe("W6-8 · the host adds or changes a guest's WhatsApp number", () => {
  it("the route the screen calls is the published one: PUT with ChangeGuestPhone { phone } in E.164", () => {
    const operation = (spec as unknown as { paths: Record<string, Record<string, { operationId?: string }>> }).paths["/celebrations/{celebrationId}/guests/{guestId}/phone"]?.["put"];
    expect(operation?.operationId).toBe("changeGuestPhone");
    const schema = (spec as unknown as { components: { schemas: Record<string, { required: string[]; additionalProperties: boolean; properties: { phone: { pattern: string } } }> } }).components.schemas["ChangeGuestPhone"];
    expect(schema?.required).toEqual(["phone"]);
    expect(schema?.additionalProperties).toBe(false);
    expect(new RegExp(schema?.properties.phone.pattern ?? "^$").test("+59171234567")).toBe(true);
  });

  it("without a number: «Agregar número» opens the phone field with the focus; saving sends E.164 once, announces the result, shows the number and the WhatsApp actions, and the focus comes back to «Cambiar número»", async () => {
    const { mock, client, id } = world(withoutPhone);
    renderApp(<GuestDetailScreen celebrationId={id} guestId={BETO} onNavigate={navigate} />, client);
    expect((await screen.findByTestId("guest-whatsapp-no-phone")).textContent).toBe(es("hostMessages.detail.noPhone", { name: "Beto" }));
    expect(screen.queryByTestId("whatsapp-invite")).toBeNull();
    const add = screen.getByTestId("whatsapp-add-phone");
    // Label in Name (WCAG 2.5.3): the accessible name starts with what the button shows and says whose number it is.
    expect(add.getAttribute("aria-label")).toBe(es("hostMessages.phone.addFor", { name: "Beto" }));
    expect(add.getAttribute("aria-label")?.startsWith(es("hostMessages.phone.add"))).toBe(true);
    expect(add.textContent).toContain(es("hostMessages.phone.add"));

    fireEvent.click(add);
    const input = await screen.findByTestId("guest-phone");
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect(input.getAttribute("aria-label")).toBe(es("hostMessages.phone.label", { name: "Beto" }));
    expect(screen.queryByTestId("guest-phone-change-note")).toBeNull();
    const result = await axe.run(screen.getByTestId("guest-whatsapp"), { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((violation) => `${violation.id} (${violation.impact})`)).toEqual([]);

    typeNumber("7123 4567");
    const requestsBefore = mock.state.log.length;
    fireEvent.click(screen.getByTestId("guest-phone-save"));
    fireEvent.click(screen.getByTestId("guest-phone-save"));
    const saved = await screen.findByTestId("guest-phone-saved");
    expect(saved.textContent).toBe(es("hostMessages.phone.added", { name: "Beto" }));
    expect(saved.closest('[role="status"]')).not.toBeNull();
    // One write for two taps (PF-4 on the client side) with exactly the contract's body.
    expect(phonePuts(mock).map((request) => [request.path, request.body])).toEqual([[`/guests/celebrations/${id}/guests/${BETO}/phone`, { phone: "+59171234567" }]]);
    expect(mock.state.guests.get(BETO)?.phone).toBe("+59171234567");
    // The detail shows the stored number at once and the list (a projection) is read again after the write.
    expect(await screen.findByText(`${es("guests.detail.phone")}: +59171234567`)).toBeTruthy();
    await waitFor(() => expect(mock.state.log.slice(requestsBefore).some((request) => request.method === "GET" && request.path.includes("/guest-list"))).toBe(true));
    expect(screen.queryByTestId("guest-phone-editor")).toBeNull();
    expect(screen.getByTestId("whatsapp-invite")).toBeTruthy();
    const change = screen.getByTestId("whatsapp-change-phone");
    await waitFor(() => expect(document.activeElement).toBe(change));
    expect(change.getAttribute("aria-label")).toBe(es("hostMessages.phone.changeFor", { name: "Beto" }));
  });

  it("with a number: «Cambiar número» opens the field filled with it and says what happens to the old chat; the change replaces the number and the old «Abierto en WhatsApp» goes away", async () => {
    const { mock, client, id } = world((m) => { const ana = withPhone(m); (ana as { whatsappStatus?: unknown }).whatsappStatus = { status: "OPENED_IN_WHATSAPP", lastCase: "HOST_INVITATION", openedAt: "2026-12-05T12:00:00.000Z" }; });
    renderApp(<GuestDetailScreen celebrationId={id} guestId={ANA} onNavigate={navigate} />, client);
    await waitFor(() => expect(screen.getByTestId("guest-whatsapp-status").textContent).not.toBe(""));
    fireEvent.click(await screen.findByTestId("whatsapp-change-phone"));
    const input = await screen.findByTestId("guest-phone");
    expect((input as HTMLInputElement).value).toBe("77377232");
    expect(screen.getByTestId("guest-phone-change-note").textContent).toBe(es("hostMessages.phone.changeNote"));
    typeNumber("71234567");
    fireEvent.click(screen.getByTestId("guest-phone-save"));
    expect((await screen.findByTestId("guest-phone-saved")).textContent).toBe(es("hostMessages.phone.changed", { name: "Ana Pérez" }));
    expect(phonePuts(mock).map((request) => request.body)).toEqual([{ phone: "+59171234567" }]);
    expect(await screen.findByText(`${es("guests.detail.phone")}: +59171234567`)).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId("guest-whatsapp-status")?.textContent ?? "").toBe(""));
  });

  it("checks the number on leaving the field and on save, never sends an empty or short number, and keeps what was typed", async () => {
    const { mock, client, id } = world(withoutPhone);
    renderApp(<GuestDetailScreen celebrationId={id} guestId={BETO} onNavigate={navigate} />, client);
    fireEvent.click(await screen.findByTestId("whatsapp-add-phone"));
    const input = await screen.findByTestId("guest-phone");
    fireEvent.click(screen.getByTestId("guest-phone-save"));
    const required = await screen.findByText(es("hostMessages.phone.errors.required", { name: "Beto" }));
    // The message belongs to the field (aria-describedby), not only to an alert that is read once.
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(required.getAttribute("id"));
    expect(document.activeElement).toBe(input);
    typeNumber("712345");
    expect(await screen.findByText(es("hostMessages.phone.errors.phone"))).toBeTruthy();
    fireEvent.click(screen.getByTestId("guest-phone-save"));
    expect((input as HTMLInputElement).value).toBe("712345");
    expect(phonePuts(mock)).toHaveLength(0);
    // Typing again hides the message until the person leaves the field (V2).
    fireEvent.change(input, { target: { value: "7123456" } });
    expect(screen.queryByText(es("hostMessages.phone.errors.phone"))).toBeNull();
    fireEvent.click(screen.getByTestId("guest-phone-cancel"));
    await waitFor(() => expect(screen.queryByTestId("guest-phone-editor")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId("whatsapp-add-phone")));
    expect(phonePuts(mock)).toHaveLength(0);
  });

  it("negative: what the server refuses is said on the field (422 phone, CONTACT_REQUIRED) or above it (403, 404 reads the list again), and the number typed stays", async () => {
    const cases: readonly [number, Record<string, unknown>, string][] = [
      [422, { code: "VALIDATION_FAILED", field: "phone" }, es("hostMessages.phone.errors.server")],
      [422, { code: "CONTACT_REQUIRED", field: "phone" }, es("hostMessages.phone.errors.contactRequired", { name: "Beto" })],
      [403, {}, es("hostMessages.phone.errors.forbidden")],
      [404, {}, es("hostMessages.phone.errors.missing", { name: "Beto" })]
    ];
    for (const [status, extra, words] of cases) {
      const { mock, client, id } = world(withoutPhone);
      const view = renderApp(<GuestDetailScreen celebrationId={id} guestId={BETO} onNavigate={navigate} />, failing(client, () => new ApiError(status, "c-1", { title: "x", status, ...extra })));
      fireEvent.click(await screen.findByTestId("whatsapp-add-phone"));
      await screen.findByTestId("guest-phone");
      typeNumber("71234567");
      const listReads = () => mock.state.log.filter((request) => request.path.includes("/guest-list")).length;
      const before = listReads();
      fireEvent.click(screen.getByTestId("guest-phone-save"));
      const shown = await screen.findByText(words);
      const input = screen.getByTestId("guest-phone");
      expect((input as HTMLInputElement).value).toBe("71234567");
      expect(screen.queryByTestId("guest-phone-saved")).toBeNull();
      if (status === 422) {
        expect(input.getAttribute("aria-describedby")).toBe(shown.getAttribute("id"));
        expect(document.activeElement).toBe(input);
      } else {
        expect(shown.closest('[role="alert"]')).not.toBeNull();
      }
      if (status === 404) await waitFor(() => expect(listReads()).toBeGreaterThan(before));
      // The save button works again: a refusal releases the single-flight gate.
      expect(screen.getByTestId("guest-phone-save").getAttribute("aria-disabled")).not.toBe("true");
      view.unmount();
    }
  });

  it("a network failure keeps the field and the number, and offers the same save again", async () => {
    const { client, id } = world(withoutPhone);
    renderApp(<GuestDetailScreen celebrationId={id} guestId={BETO} onNavigate={navigate} />, failing(client, () => new TypeError("Failed to fetch")));
    fireEvent.click(await screen.findByTestId("whatsapp-add-phone"));
    await screen.findByTestId("guest-phone");
    typeNumber("71234567");
    fireEvent.click(screen.getByTestId("guest-phone-save"));
    expect(await screen.findByText(es("guests.errors.offline"))).toBeTruthy();
    expect((screen.getByTestId("guest-phone") as HTMLInputElement).value).toBe("71234567");
  });

  it("READ collaborators (contacts hidden) are offered neither «Agregar» nor «Cambiar número»", async () => {
    const { client, id } = world(withoutPhone);
    const hidden: ApiClient = {
      request: async <T,>(path: string, options?: RequestOptions<unknown>): Promise<T> => {
        const answer = await client.request<T>(path, options as RequestOptions<never>);
        return path.endsWith(`/guests/${BETO}`) ? ({ ...(answer as object), email: null, phone: null, contactsHidden: true } as T) : answer;
      }
    };
    renderApp(<GuestDetailScreen celebrationId={id} guestId={BETO} onNavigate={navigate} />, hidden);
    expect(await screen.findByText(es("hostMessages.detail.hidden"))).toBeTruthy();
    expect(screen.queryByTestId("whatsapp-add-phone")).toBeNull();
    expect(screen.queryByTestId("whatsapp-change-phone")).toBeNull();
  });

  it("en-US: the same flow in English", async () => {
    const { client, id } = world(withoutPhone);
    renderApp(<GuestDetailScreen celebrationId={id} guestId={BETO} onNavigate={navigate} />, client, undefined, "en-US");
    expect((await screen.findByTestId("guest-whatsapp-no-phone")).textContent).toBe(en("hostMessages.detail.noPhone", { name: "Beto" }));
    const add = screen.getByTestId("whatsapp-add-phone");
    expect(within(add).getByText(en("hostMessages.phone.add"))).toBeTruthy();
    fireEvent.click(add);
    await screen.findByTestId("guest-phone");
    typeNumber("71234567");
    await act(async () => { fireEvent.click(screen.getByTestId("guest-phone-save")); });
    expect((await screen.findByTestId("guest-phone-saved")).textContent).toBe(en("hostMessages.phone.added", { name: "Beto" }));
  });

  it("phoneRefusal maps only what the field or the notice can explain; everything else goes to the shared notice", () => {
    expect(phoneRefusal(new ApiError(422, "c", { title: "x", status: 422, field: "phone" }))).toEqual({ field: "server" });
    expect(phoneRefusal(new ApiError(422, "c", { title: "x", status: 422, code: "CONTACT_REQUIRED", field: "phone" }))).toEqual({ field: "contactRequired" });
    expect(phoneRefusal(new ApiError(403, "c", { title: "x", status: 403 }))).toEqual({ notice: "forbidden" });
    expect(phoneRefusal(new ApiError(404, "c", { title: "x", status: 404 }))).toEqual({ notice: "missing" });
    expect(phoneRefusal(new ApiError(401, "c", { title: "x", status: 401 }))).toBeNull();
    expect(phoneRefusal(new ApiError(503, "c", { title: "x", status: 503 }))).toBeNull();
    expect(phoneRefusal(new TypeError("offline"))).toBeNull();
  });
});

describe("W6-8 · the contract simulator follows guest-rsvp 1.17.0", () => {
  const put = (mock: ContractMock, guestId: string, body: unknown) => mock.handle({ method: "PUT", path: `/guests/celebrations/${mock.celebrationId}/guests/${guestId}/phone`, headers: { authorization: `Bearer ${MOCK_HOST_JWT}` }, body });
  it("normalizes to E.164, is idempotent, refuses a bad number, an extra field and removing the only contact, and closes the old chats", () => {
    const { mock } = world((m) => { withoutPhone(m); withPhone(m); });
    const added = put(mock, BETO, { phone: "+591 7123-4567" });
    expect([added.status, (added.body as { phone: string }).phone, added.headers?.["cache-control"]]).toEqual([200, "+59171234567", "no-store"]);
    expect(put(mock, BETO, { phone: "+59171234567" }).status).toBe(200);
    expect((put(mock, BETO, { phone: "71234567" }).body as { field: string }).field).toBe("phone");
    expect(put(mock, BETO, { phone: "" }).status).toBe(422);
    expect(put(mock, BETO, { phone: "+59171234567", name: "x" }).status).toBe(422);
    expect(put(mock, BETO, { phone: null }).status).toBe(200);
    expect(mock.state.guests.get(BETO)?.phone).toBeNull();
    const only = put(mock, ANA, { phone: null });
    expect([only.status, (only.body as { code: string }).code]).toEqual([422, "CONTACT_REQUIRED"]);
    expect(put(mock, "00000000-0000-4000-8000-000000000999", { phone: "+59171234567" }).status).toBe(404);
  });
});
