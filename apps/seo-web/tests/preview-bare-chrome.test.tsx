// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../components/preview-receiver", () => ({ PreviewReceiver: () => null }));
import PreviewPage from "../app/vista-previa/page";

describe("L4 · /vista-previa enmarcada en los editores de la app", () => {
  it("marca la página para que el sitio no dibuje su cabecera ni su pie alrededor de la invitación", () => {
    const { container } = render(<PreviewPage />);
    expect(container.querySelector("[data-bare-chrome]")).toBeTruthy();
    const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");
    expect(css).toContain("body:has([data-bare-chrome]) .site-header, body:has([data-bare-chrome]) .site-footer { display: none; }");
  });

  it("la invitación pública del invitado conserva la cabecera: solo la vista previa la quita", () => {
    const page = readFileSync(join(__dirname, "..", "components", "public-celebration.tsx"), "utf8");
    expect(page).not.toContain("data-bare-chrome");
  });
});
