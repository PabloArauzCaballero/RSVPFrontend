import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LEGAL_DOCUMENTS, createTranslator } from "@rsvp/i18n";
import { LegalScreen } from "../src/legal/legal-screen";
import { AppProviders } from "../src/platform/providers";

afterEach(cleanup);

const CLAIMS = { userId: null, roles: [], organizationIds: [] };

describe("B6 / L5 · legal texts inside the app", () => {
  it("privacy (es-BO): draft notice, version and effective date, a numbered index with every section, and the real facts", () => {
    const navigate = vi.fn();
    render(<AppProviders locale="es-BO" claims={CLAIMS}><LegalScreen document="privacy" onNavigate={navigate} /></AppProviders>);
    const t = createTranslator("es-BO");
    expect(screen.getByTestId("legal-draft").textContent).toMatch(/faltan los datos legales marcados entre corchetes/);
    // A draft never claims an effective date, and the "-borrador" suffix of the identifier is not shown.
    expect(t("legal.version")).toBe("2026-11-30-borrador");
    expect(screen.getByText("Borrador de la versión 2026-11-30 · Preparado el 30 de noviembre de 2026. Todavía no está vigente.")).toBeTruthy();
    expect(screen.queryByText(/Vigente desde/)).toBeNull();
    const index = screen.getByRole("navigation", { name: "En esta página" });
    LEGAL_DOCUMENTS.privacy.sections.forEach((section, position) => {
      const heading = t(`legal.privacy.sections.${section}.heading`);
      expect(within(index).getByRole("link", { name: `${position + 1}. ${heading}` })).toBeTruthy();
    });
    for (const heading of ["Quién es el responsable", "Qué datos recogemos", "Transferencias internacionales", "Cookies y almacenamiento en tu dispositivo", "Menores de edad"]) {
      expect(screen.getAllByText(heading).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("Si eres invitado")).toBeTruthy();
    expect(screen.getAllByText(/Resend \(Estados Unidos\)/).length).toBe(1);
    expect(screen.getAllByText(/12 meses después de la fecha del evento/).length).toBe(1);
    // The missing legal details are visible marks, not hidden text.
    expect(screen.getAllByText("[RAZÓN SOCIAL]").length).toBeGreaterThan(0);
    expect(screen.getAllByText("[CORREO DE PRIVACIDAD]").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("link", { name: "Términos de uso" }));
    expect(navigate).toHaveBeenCalledWith("/terminos");
  });

  it("an index entry and «Volver al índice» are links that stay on the page (they scroll, they do not navigate)", () => {
    const navigate = vi.fn();
    render(<AppProviders locale="es-BO" claims={CLAIMS}><LegalScreen document="privacy" onNavigate={navigate} /></AppProviders>);
    fireEvent.click(screen.getByTestId("legal-toc-rights"));
    fireEvent.click(screen.getByRole("link", { name: "Volver al índice" }));
    expect(navigate).not.toHaveBeenCalled();
  });

  it("terms in en-US: every section is listed and the page links back to the privacy policy", () => {
    const navigate = vi.fn();
    render(<AppProviders locale="en-US" claims={CLAIMS}><LegalScreen document="terms" onNavigate={navigate} /></AppProviders>);
    expect(screen.getAllByText("Terms of use").length).toBeGreaterThan(0);
    expect(screen.getByText(/Draft: the legal details in square brackets/)).toBeTruthy();
    expect(screen.getByText("Draft of version 2026-11-30 · Prepared on November 30, 2026. Not in effect yet.")).toBeTruthy();
    expect(screen.queryByText(/borrador/)).toBeNull();
    const index = screen.getByRole("navigation", { name: "On this page" });
    expect(within(index).getAllByRole("link")).toHaveLength(LEGAL_DOCUMENTS.terms.sections.length);
    expect(screen.getAllByText("Your rights as a consumer").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("link", { name: "Privacy policy" }));
    expect(navigate).toHaveBeenCalledWith("/privacidad");
  });
});
