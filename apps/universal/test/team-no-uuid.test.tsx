import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "@rsvp/i18n";
import { SettingsScreen } from "../src/host/settings-screen";
import { baseHandlers, CELEBRATION, fakeClient, renderApp } from "./support";

const es = createTranslator("es-BO");
const ONE = "4c3b2a19-8d7e-4f6a-9b5c-2d1e0f9a8b7c";
const TWO = "4c3b2a19-8d7e-4f6a-9b5c-2d1e0f9a1111";
const open = async (collaborators: readonly { readonly userId: string; readonly role: "CO_HOST" | "VIEWER" }[]) => {
  const world = fakeClient({ ...baseHandlers({ ...CELEBRATION, collaborators: [...collaborators] }), "GET /celebrations/c-1/audit": () => ({ items: [] }), [`DELETE /celebrations/c-1/collaborators/${TWO}`]: () => CELEBRATION });
  renderApp(<SettingsScreen celebrationId="c-1" onNavigate={vi.fn()} />, world.client);
  fireEvent.click(await screen.findByTestId("more-settings"));
  await screen.findByTestId("team-soon");
  return world;
};

describe("AN-11 · Equipo no pide un UUID", () => {
  it("dice que invitar por correo llegará después y no ofrece un formulario que no sirve", async () => {
    await open([]);
    expect(screen.getByTestId("team-soon").textContent).toBe(es("hostCelebration.team.soon"));
    expect(screen.queryByTestId("member-user-id")).toBeNull();
    expect(screen.queryByTestId("add-member")).toBeNull();
    expect(document.body.textContent).not.toMatch(/UUID/u);
  });

  it("quien ya tiene acceso no aparece como UUID", async () => {
    await open([{ userId: ONE, role: "VIEWER" }]);
    expect(screen.getByTestId(`member-${ONE}`).textContent).toContain("Persona con acceso");
    expect(document.body.textContent).not.toContain("4c3b2a19");
  });

  it("con varias personas se distingue a quién se le quita, y se quita a esa", async () => {
    const { calls } = await open([{ userId: ONE, role: "CO_HOST" }, { userId: TWO, role: "VIEWER" }]);
    fireEvent.click(within(screen.getByTestId(`member-${TWO}`)).getByRole("button", { name: "Quitar acceso: Persona 2 (su código termina en 1111)" }));
    const dialog = await screen.findByText(/^Persona 2 \(su código termina en 1111\)\. Esta persona dejará de ver tu celebración\.$/u);
    expect(dialog).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Quitar acceso" }));
    await waitFor(() => expect(calls.some((call) => call.method === "DELETE" && call.path.endsWith(TWO))).toBe(true));
    expect(calls.some((call) => call.method === "DELETE" && call.path.endsWith(ONE))).toBe(false);
  });
});
