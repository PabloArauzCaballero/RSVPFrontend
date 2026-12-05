import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LEGAL_DOCUMENTS, createTranslator } from "@rsvp/i18n";
import { LegalScreen } from "../src/legal/legal-screen";
import { AppProviders } from "../src/platform/providers";

afterEach(cleanup);

const CLAIMS = { userId: null, roles: [], organizationIds: [] };

describe("B6 / L5 · legal texts inside the app", () => {
  it("privacy (es-BO): version and effective date, a numbered index with every section, and the real facts", () => {
    const navigate = vi.fn();
    render(<AppProviders locale="es-BO" claims={CLAIMS}><LegalScreen document="privacy" onNavigate={navigate} /></AppProviders>);
    const t = createTranslator("es-BO");
    // The version people accept is a dated release: no draft notice, no "borrador" anywhere on the page.
    expect(t("legal.version")).toBe("2026-12-04");
    expect(screen.getByText("Versión 2026-12-04 · Vigente desde el 4 de diciembre de 2026")).toBeTruthy();
    expect(screen.queryByText(/borrador/i)).toBeNull();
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
    // The missing company details are visible marks, not hidden text; the privacy mailbox is the real one.
    expect(screen.getAllByText("[RAZÓN SOCIAL]").length).toBeGreaterThan(0);
    expect(screen.queryByText("[CORREO DE PRIVACIDAD]")).toBeNull();
    expect(screen.getAllByText(/privacidad@doneapp\.events/).length).toBeGreaterThan(0);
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
    expect(screen.getByText("Version 2026-12-04 · In effect since December 4, 2026")).toBeTruthy();
    expect(screen.queryByText(/draft|borrador/i)).toBeNull();
    const index = screen.getByRole("navigation", { name: "On this page" });
    expect(within(index).getAllByRole("link")).toHaveLength(LEGAL_DOCUMENTS.terms.sections.length);
    expect(screen.getAllByText("Your rights as a consumer").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("link", { name: "Privacy policy" }));
    expect(navigate).toHaveBeenCalledWith("/privacidad");
  });

  it("L6 · «← Volver» appears only when there is somewhere to go back to, and goes back", () => {
    const back = vi.fn();
    render(<AppProviders locale="es-BO" claims={CLAIMS}><LegalScreen document="terms" onNavigate={vi.fn()} onBack={back} /></AppProviders>);
    fireEvent.click(screen.getByRole("link", { name: "← Volver" }));
    expect(back).toHaveBeenCalledTimes(1);
    cleanup();
    render(<AppProviders locale="es-BO" claims={CLAIMS}><LegalScreen document="terms" onNavigate={vi.fn()} /></AppProviders>);
    expect(screen.queryByRole("link", { name: "← Volver" })).toBeNull();
  });
});
