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
    expect(screen.getByText("Versión 2026-12-06 · Vigente desde el 6 de diciembre de 2026")).toBeTruthy();
    expect(screen.queryByRole("note")).toBeNull();
    expect(container.textContent).not.toMatch(/borrador/i);
    const index = screen.getByRole("navigation", { name: "En esta página" });
    const links = within(index).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(LEGAL_DOCUMENTS.privacy.sections.map((section) => `#${section}`));
    for (const section of LEGAL_DOCUMENTS.privacy.sections) expect(container.querySelector(`section#${section}`)).not.toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: "Si eres proveedor" })).toBeTruthy();
    // P-2 (FE #296): the WhatsApp line is its own item of the «Dentro de DOne» list.
    expect(screen.getByText("El anfitrión puede usar el teléfono de un invitado para escribirle desde su propio WhatsApp con el enlace personal de su invitación: DOne arma el enlace de WhatsApp con el mensaje, pero no lo envía ni lee la conversación; el envío lo hace el anfitrión desde su WhatsApp.").tagName).toBe("LI");
    // P-2 (decision of 2026-12-06): the guest → host WhatsApp line is its own item too, right after it.
    const guestToHost = screen.getByText("Si el anfitrión publicó un teléfono de contacto en la invitación, el invitado puede tocar «Escribir por WhatsApp» para escribirle: DOne abre un chat de WhatsApp con ese número y un saludo con el título de la invitación, que el invitado puede cambiar; DOne no envía ese mensaje, no lo guarda ni registra que se tocó el botón.");
    expect(guestToHost.tagName).toBe("LI");
    expect(guestToHost.previousElementSibling?.textContent).toMatch(/^El anfitrión puede usar el teléfono de un invitado/u);
    const marks = [...container.querySelectorAll("mark.legal-placeholder")].map((mark) => mark.textContent);
    expect([...new Set(marks)].sort()).toEqual(["[DOMICILIO]", "[NIT]", "[RAZÓN SOCIAL]"]);
    expect(container.textContent).toMatch(/privacidad@doneapp\.events/);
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

  it("both pages are indexable: a dated release never carries a robots noindex", () => {
    for (const document of ["privacy", "terms"] as const) expect(legalMetadata(document, createTranslator("es-BO"), "es-BO").robots).toEqual({ index: true, follow: true });
  });
});
