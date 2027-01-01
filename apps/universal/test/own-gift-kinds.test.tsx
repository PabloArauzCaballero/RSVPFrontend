import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OwnGiftDetails, useOwnGiftFields } from "../src/host/gifts/own-gift-fields";
import { EMPTY_OWN_GIFT, OTHER_KIND, type OwnGiftDraft } from "../src/host/gifts/own-gift";
import { CELEBRATION, fakeClient, renderApp } from "./support";

/** Carril D, point 4: whatever the administrator does with the ideas, the host keeps their gift, its type and «Otro». */
const IDEAS = [{ code: "TRIP", name: "Viaje", active: true }, { code: "OLD", name: "Idea retirada", active: false }].map((idea) => ({ ...idea, names: { "es-BO": idea.name }, categories: [], eventTypes: [], priceHintMinor: null }));
/** The form with its own fields, as the two screens that use it. */
function Details(props: Omit<Parameters<typeof OwnGiftDetails>[0], "fields">) { return <OwnGiftDetails {...props} fields={useOwnGiftFields().fields} />; }
const show = (draft: Partial<OwnGiftDraft>, items: unknown = IDEAS) => {
  const fake = fakeClient({ "GET /providers/gift-ideas": () => ({ items }) });
  renderApp(<Details celebration={CELEBRATION} draft={{ ...EMPTY_OWN_GIFT, title: "Algo", ...draft }} problems={{}} onChange={(update) => { changed.push(update({ ...EMPTY_OWN_GIFT, title: "Algo", ...draft })); }} onPhotoBusy={() => undefined} />, fake.client);
  return fake;
};
const changed: OwnGiftDraft[] = [];
const kind = (): string => screen.getByTestId("own-kind").textContent ?? "";
const options = (): string => { fireEvent.click(screen.getByTestId("own-kind")); return document.body.textContent ?? ""; };

describe("the type of a gift of the host's own", () => {
  it("offers the active ideas, also the ones no partner sells, and always «Otro»; a deactivated one is not offered", async () => {
    const { calls } = show({});
    await waitFor(() => expect(calls[0]?.url).toBe("/providers/gift-ideas?includeInactive=true&locale=es-BO"));
    await waitFor(() => expect(options()).toContain("Viaje"));
    expect(document.body.textContent).toContain("Otro…");
    expect(document.body.textContent).not.toContain("Idea retirada");
  });

  it("looking for something that is not there still offers «Otro…», and picking it keeps what was written; picking an idea does not", async () => {
    show({}, Array.from({ length: 12 }, (_, n) => ({ ...IDEAS[0], code: `IDEA_${n}`, name: `Idea ${n}` })));
    await waitFor(() => expect(options()).toContain("Idea 11"));
    fireEvent.change(screen.getByTestId("own-kind-search"), { target: { value: " telescopio " } });
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"))).toEqual(["Otro…"]);
    fireEvent.click(screen.getByRole("radio", { name: "Otro…" }));
    expect(changed.at(-1)).toMatchObject({ title: "Algo", kind: OTHER_KIND, category: "telescopio" });
    fireEvent.click(screen.getByTestId("own-kind"));
    fireEvent.change(screen.getByTestId("own-kind-search"), { target: { value: "idea 3" } });
    fireEvent.click(screen.getByRole("radio", { name: "Idea 3" }));
    expect(changed.at(-1)).toMatchObject({ kind: "IDEA_3", category: "" });
    // Nothing written: «Otro…» is the plain option, and does not erase the words the gift had.
    fireEvent.click(screen.getByTestId("own-kind"));
    fireEvent.click(screen.getByRole("radio", { name: "Otro…" }));
    expect(changed.at(-1)).toMatchObject({ kind: OTHER_KIND, category: "" });
  });

  it("a gift with a deactivated idea shows its name, never a code", async () => {
    show({ kind: "OLD" });
    await waitFor(() => expect(kind()).toContain("Idea retirada"));
    expect(document.body.textContent).not.toContain("OLD");
  });

  it("without ideas at all the host still writes their own", async () => {
    show({ kind: OTHER_KIND, category: "Jardinería" }, []);
    expect((await screen.findByTestId("own-category") as HTMLInputElement).value).toBe("Jardinería");
    expect(kind()).toContain("Otro…");
  });
});
