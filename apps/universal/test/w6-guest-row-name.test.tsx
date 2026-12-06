import { fireEvent, isInaccessible, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { createTranslator } from "@rsvp/i18n";
import { GuestListScreen } from "../src/host/guests/guest-list-screen";
import { ReportScreen } from "../src/host/guests/report-screen";
import { contractClient, renderApp } from "./support";

// W6-10 · A guest row of the host's list is one press target. Its accessible name used to be «Abrir a {nombre}», which does not
// contain the visible text of the row (name, contact, answer): WCAG 2.5.3 «Label in Name» (axe `label-content-name-mismatch`), and
// a voice-control user who says what they see («Ana Pérez, confirmado») could not reach it. The name is now the visible text itself,
// and the «open» context is a hint: `accessibilityHint` on iOS/Android, `aria-describedby` on the web.
//
// axe cannot see this in jsdom (no layout, so the «visible» text it compares is empty and the rule passes). The rule runs for real in
// Chromium in the W6 harness (`test/w6-visual/capture.mjs`, with the rule switched on). Here the same property is checked with the
// accessible name Testing Library computes (accname 1.2) against the row's text.

const NOW = new Date("2026-12-04T12:00:00Z");

function world() {
  const mock = createContractMock({ now: () => NOW });
  mock.addGuest({ name: "Ana Pérez", status: "CONFIRMED", email: "ana@correo.com" });
  mock.addGuest({ name: "Beto Ramos" });
  mock.addGuest({ name: "Sin Correo", email: null, phone: "+59171234567" });
  const { client } = contractClient(mock);
  return { client, id: mock.celebrationId };
}

// Spaces are dropped on both sides: `textContent` joins the texts of nested views without a space, the accessible name with one.
const squash = (text: string): string => text.replace(/\s+/g, "").toLowerCase();
const pressTarget = (name: string): HTMLElement => {
  const target = screen.getByText(name).closest<HTMLElement>('[role="button"]');
  if (!target) throw new Error(`${name} is not inside a press target`);
  return target;
};
/** WCAG 2.5.3: the accessible name contains what the row shows. Returns the element whose computed name passes the check. */
const namedLikeItLooks = (target: HTMLElement): HTMLElement => {
  // What the row shows to a sighted person and to assistive tech alike: its text without the decorative parts (the avatar's initials).
  const copy = target.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove());
  const visible = squash(copy.textContent ?? "");
  return screen.getByRole("button", { name: (accessibleName, element) => element === target && squash(accessibleName).includes(visible) });
};
/**
 * The hint is said once: as the row's description, never again as loose text inside the list item (browse mode, swipe). The node
 * `aria-describedby` points to is `aria-hidden`; accname 1.2 still takes a hidden node referenced directly for the description.
 */
const hintSaidOnce = (target: HTMLElement, hint: string): void => {
  // Testing Library computes the description with accname 1.2 (dom-accessibility-api), the same rule browsers follow.
  expect(screen.getAllByRole("button", { description: hint })).toContain(target);
  const item = target.closest<HTMLElement>('[role="listitem"]');
  if (!item) throw new Error("the row is not inside a list item");
  const loose = within(item).queryAllByText(hint).filter((node) => !isInaccessible(node));
  expect(loose).toEqual([]);
};
const description = (element: HTMLElement): string => (element.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ").trim();

describe("W6-10 · guest row: the accessible name contains the visible text (WCAG 2.5.3, axe label-content-name-mismatch)", () => {
  // The host's app speaks es-BO and en-US (`AppLocale`); pt-BR is a guest language and its `guests` namespace is es-BO by design (L7).
  for (const locale of ["es-BO", "en-US"] as const) {
    it(`list (${locale}): name = what the row shows (name, contact, answer); the hint says the row opens the guest`, async () => {
      const t = createTranslator(locale);
      const { client, id } = world();
      renderApp(<GuestListScreen celebrationId={id} onNavigate={() => undefined} />, client, undefined, locale);
      await screen.findByText("Ana Pérez");
      for (const name of ["Ana Pérez", "Beto Ramos"]) {
        const target = pressTarget(name);
        expect(namedLikeItLooks(target)).toBe(target);
        expect(description(target)).toBe(t("guests.list.openHint"));
      }
      for (const name of ["Ana Pérez", "Beto Ramos", "Sin Correo"]) hintSaidOnce(pressTarget(name), t("guests.list.openHint"));
      const ana = pressTarget("Ana Pérez");
      expect(ana.textContent).toContain("ana@correo.com");
      expect(ana.textContent).toContain(t("guests.status.CONFIRMED"));
      // Voice control: «Ana Pérez» (the words on screen) reaches the row; the avatar's initials («AP») do not lead the name.
      expect(screen.getByRole("button", { name: /^Ana Pérez/ })).toBe(ana);
    });
  }

  for (const locale of ["es-BO", "en-US"] as const) {
    it(`list in «uno por uno» (${locale}): a guest with an email is picked by its row; one without says why its row does nothing`, async () => {
      const t = createTranslator(locale);
      const { client, id } = world();
      renderApp(<GuestListScreen celebrationId={id} onNavigate={() => undefined} />, client, undefined, locale);
      await screen.findByText("Ana Pérez");
      fireEvent.click(screen.getByTestId("send-email"));
      fireEvent.click(screen.getByTestId("audience-one"));
      await screen.findByTestId("selection-bar");
      const ana = pressTarget("Ana Pérez");
      expect(description(ana)).toBe(t("guests.email.select.rowHint"));
      hintSaidOnce(ana, t("guests.email.select.rowHint"));
      // No email: pressing the row picks nothing (its box is disabled), so its hint must not promise it does.
      const none = pressTarget("Sin Correo");
      expect(description(none)).toBe(t("guests.email.select.rowNoEmailHint"));
      hintSaidOnce(none, t("guests.email.select.rowNoEmailHint"));
      fireEvent.click(none);
      expect(screen.getByTestId("selection-bar").textContent).toContain(t("guests.email.select.none"));
      fireEvent.click(ana);
      expect(screen.getByTestId("selection-bar").textContent).toContain(t("guests.email.select.count", { count: 1 }));
    });
  }

  it("report (es-BO): the same row, the same rule", async () => {
    const { client, id } = world();
    renderApp(<ReportScreen celebrationId={id} onNavigate={() => undefined} />, client);
    await screen.findByText("Ana Pérez");
    const target = pressTarget("Ana Pérez");
    expect(namedLikeItLooks(target)).toBe(target);
    expect(description(target)).toBe(createTranslator("es-BO")("guests.list.openHint"));
    hintSaidOnce(target, createTranslator("es-BO")("guests.list.openHint"));
  });

  it("the hints exist in the three languages and never carry the name (it is already in the accessible name)", () => {
    const [es, en, pt] = (["es-BO", "en-US", "pt-BR"] as const).map((locale) => createTranslator(locale));
    for (const key of ["guests.list.openHint", "guests.email.select.rowHint", "guests.email.select.rowNoEmailHint"] as const) {
      for (const t of [es, en, pt]) {
        expect(t(key)).not.toBe(key);
        expect(t(key)).not.toContain("{{");
      }
      expect(en(key)).not.toBe(es(key));
      expect(pt(key)).toBe(es(key));
    }
  });
});
