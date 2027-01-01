// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PhoneInput } from "../components/phone-input";

/** V1–V4 · The public site's phone field (quote form): country with search, number apart, E.164 to the form, checked on leaving. */
afterEach(cleanup);

const INVALID = "Revisa el número: faltan o sobran dígitos.";
const draw = (error?: string) => {
  const view = render(<form data-testid="form"><PhoneInput id="phone" name="phone" label="Teléfono (opcional)" locale="es-BO" invalidMessage={INVALID} {...(error ? { error } : {})} /></form>);
  const sent = (): string => String(new FormData(screen.getByTestId("form") as HTMLFormElement).get("phone"));
  return { view, sent, number: screen.getByLabelText("Teléfono (opcional)") as HTMLInputElement };
};

describe("V1 · PhoneInput (seo-web)", () => {
  it("starts on Bolivia; V4: 77377232 goes to the form as +59177377232; empty sends empty", () => {
    const { sent, number } = draw();
    // WCAG 2.5.3 (axe label-content-name-mismatch, serious): the button's name holds the word it draws, «+591», not «(+591)».
    expect(screen.getByTestId("phone-country").getAttribute("aria-label")).toBe("Código de país: Bolivia, +591");
    expect(sent()).toBe("");
    fireEvent.change(number, { target: { value: "7737 7232" } });
    expect(sent()).toBe("+59177377232");
  });

  it("V2: an incomplete number is flagged only on leaving the field, and the message hides while typing again", () => {
    const { number } = draw();
    fireEvent.change(number, { target: { value: "7737723" } });
    expect(screen.queryByText(INVALID)).toBeNull();
    fireEvent.blur(number);
    expect(screen.getByRole("alert").textContent).toBe(INVALID);
    expect(number.getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(number, { target: { value: "77377232" } });
    expect(screen.queryByText(INVALID)).toBeNull();
    fireEvent.blur(number);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("finds a country by name in any language or by code, and the number takes its code", () => {
    const { sent, number } = draw();
    fireEvent.click(screen.getByTestId("phone-country"));
    const search = screen.getByTestId("phone-search");
    expect(screen.getAllByRole("radio")[0]?.getAttribute("aria-label")).toBe("Bolivia (+591)");
    fireEvent.change(search, { target: { value: "germany" } });
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"))).toEqual(["Alemania (+49)"]);
    fireEvent.change(search, { target: { value: "+54" } });
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"))).toContain("Argentina (+54)");
    fireEvent.change(search, { target: { value: "zzzz" } });
    expect(screen.getByRole("status").textContent).toBe("Sin resultados");
    fireEvent.change(search, { target: { value: "argen" } });
    fireEvent.click(screen.getByTestId("phone-option-AR"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId("phone-country"));
    fireEvent.change(number, { target: { value: "9 11 1234 5678" } });
    expect(sent()).toBe("+5491112345678");
  });

  it("Escape closes the panel and returns the focus to the country button", () => {
    draw();
    fireEvent.click(screen.getByTestId("phone-country"));
    fireEvent.keyDown(screen.getByTestId("phone-search"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId("phone-country"));
  });

  it("shows the message of the last send until the person edits the number", () => {
    const { number } = draw(INVALID);
    expect(screen.getByRole("alert").textContent).toBe(INVALID);
    fireEvent.change(number, { target: { value: "7" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
