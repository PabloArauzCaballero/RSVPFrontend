// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LEGAL_DOCUMENTS, createTranslator } from "@rsvp/i18n/server";
import { LegalDocumentPage, legalMetadata } from "../components/legal-document";

afterEach(cleanup);

describe("L5 · /privacidad and /terminos on the public site", () => {
  it("privacy (es-BO): version and effective date, an index whose entries are anchors to sections with the same id, subheadings and visible placeholders", () => {
    const t = createTranslator("es-BO");
    const { container } = render(<LegalDocumentPage document="privacy" t={t} />);
    expect(screen.getByRole("heading", { level: 1, name: "Política de privacidad" })).toBeTruthy();
    expect(screen.getByText("Borrador de la versión 2026-11-30 · Preparado el 30 de noviembre de 2026. Todavía no está vigente.")).toBeTruthy();
    expect(screen.getByRole("note").textContent).toMatch(/Borrador/);
    const index = screen.getByRole("navigation", { name: "En esta página" });
    const links = within(index).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(LEGAL_DOCUMENTS.privacy.sections.map((section) => `#${section}`));
    for (const section of LEGAL_DOCUMENTS.privacy.sections) expect(container.querySelector(`section#${section}`)).not.toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Si eres proveedor" })).toBeTruthy();
    const marks = [...container.querySelectorAll("mark.legal-placeholder")].map((mark) => mark.textContent);
    expect(marks).toEqual(expect.arrayContaining(["[RAZÓN SOCIAL]", "[NIT]", "[DOMICILIO]", "[CORREO DE PRIVACIDAD]"]));
    expect(screen.getByRole("link", { name: "Volver al índice" }).getAttribute("href")).toBe("#indice");
    // Anchors of the previous layout still land on the section that now covers the subject.
    expect(container.querySelector("#android")?.closest("section")?.id).toBe("app");
    expect(container.querySelector("#maps")?.closest("section")?.id).toBe("sharing");
    expect(container.querySelector("#basis")?.closest("section")?.id).toBe("purposes");
    expect(screen.getByRole("link", { name: "Términos de uso" }).getAttribute("href")).toBe("/terminos");
  });

  it("terms (en-US) link back to the privacy policy", () => {
    render(<LegalDocumentPage document="terms" t={createTranslator("en-US")} />);
    expect(screen.getByRole("heading", { level: 1, name: "Terms of use" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Privacy policy" }).getAttribute("href")).toBe("/privacidad");
  });

  it("a draft stays out of search engines", () => {
    const metadata = legalMetadata("privacy", createTranslator("es-BO"), "es-BO");
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });
});
