import { fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { PhoneField, phoneCountryOptions } from "../src/platform/phone-field";
import { fakeClient, renderApp } from "./support";

/** V1–V4 · The app's one phone field: country picker with search, the number apart, E.164 in and out. */
function Harness({ initial = "", onSave }: { readonly initial?: string; readonly onSave: (value: string) => void }) {
  const [value, setValue] = useState(initial);
  return <><PhoneField label="Teléfono" value={value} onChange={(next) => { setValue(next); onSave(next); }} testID="phone" /><button type="button" onClick={() => setValue("")}>reset</button></>;
}
const draw = (initial?: string, locale: "es-BO" | "en-US" = "es-BO") => {
  const onSave = vi.fn();
  renderApp(<Harness {...(initial !== undefined ? { initial } : {})} onSave={onSave} />, fakeClient({}).client, undefined, locale);
  return { onSave, number: screen.getByTestId("phone") as HTMLInputElement, country: () => screen.getByTestId("phone-country").getAttribute("aria-label") };
};

describe("V1 · PhoneField", () => {
  it("options: Bolivia first with its flag, names in the reader language, found by other languages and codes", () => {
    const es = phoneCountryOptions("es-BO");
    expect(es[0]).toMatchObject({ value: "BO", label: "Bolivia (+591)", leading: "🇧🇴" });
    expect(es.find((option) => option.value === "DE")?.label).toBe("Alemania (+49)");
    expect(es.find((option) => option.value === "DE")?.keywords).toContain("Germany");
    expect(phoneCountryOptions("en-US").find((option) => option.value === "DE")?.label).toBe("Germany (+49)");
    expect(es.find((option) => option.value === "JM")?.keywords).toContain("+1 876");
  });

  it("starts on Bolivia; V4: 77377232 is sent up as +59177377232; emptying it sends \"\"", () => {
    const { onSave, number, country } = draw();
    expect(country()).toBe("Código de país: Bolivia (+591)");
    fireEvent.change(number, { target: { value: "77377232" } });
    expect(onSave).toHaveBeenLastCalledWith("+59177377232");
    fireEvent.change(number, { target: { value: "" } });
    expect(onSave).toHaveBeenLastCalledWith("");
  });

  it("shows a saved number split: country in the picker, the rest in the number", () => {
    const { number, country } = draw("+5491112345678");
    expect(country()).toBe("Código de país: Argentina (+54)");
    expect(number.value).toBe("91112345678");
  });

  it("choosing another country in the sheet (found by code) re-sends the number with that code", () => {
    const { onSave, number } = draw();
    fireEvent.change(number, { target: { value: "612345678" } });
    fireEvent.click(screen.getByTestId("phone-country"));
    fireEvent.change(screen.getByTestId("phone-country-search"), { target: { value: "+34" } });
    fireEvent.click(screen.getByTestId("phone-country-option-ES"));
    expect(onSave).toHaveBeenLastCalledWith("+34612345678");
    expect(screen.getByTestId("phone-country").getAttribute("aria-label")).toBe("Código de país: España (+34)");
  });

  it("a number pasted with its own code keeps it, and the picker follows once the person leaves the field", () => {
    const { onSave, number, country } = draw();
    fireEvent.change(number, { target: { value: "+54 9 11 1234 5678" } });
    expect(onSave).toHaveBeenLastCalledWith("+5491112345678");
    fireEvent.blur(number);
    expect(country()).toBe("Código de país: Argentina (+54)");
    expect(number.value).toBe("91112345678");
  });

  it("a form reset empties the number and keeps the chosen country", () => {
    const { number, country } = draw("+34612345678");
    fireEvent.click(screen.getByText("reset"));
    expect(number.value).toBe("");
    expect(country()).toBe("Código de país: España (+34)");
  });

  it("while the form is being sent (editable=false) neither the number nor the country can change", () => {
    const onChange = vi.fn();
    renderApp(<PhoneField label="Teléfono" value="+59177377232" onChange={onChange} editable={false} testID="phone" />, fakeClient({}).client);
    const country = screen.getByTestId("phone-country");
    expect(country.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(country);
    expect(screen.queryByTestId("phone-country-search")).toBeNull();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(country.getAttribute("aria-label")).toBe("Código de país: Bolivia (+591)");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("the error is tied to the number with aria-describedby and announced as an alert", () => {
    renderApp(<PhoneField label="Teléfono" value="+5917737723" onChange={() => undefined} error="Revisa el número" testID="phone" />, fakeClient({}).client);
    const number = screen.getByTestId("phone");
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Revisa el número");
    expect(number.getAttribute("aria-invalid")).toBe("true");
    expect(number.getAttribute("aria-describedby")).toBe(alert.id);
    expect(alert.id).not.toBe("");
  });
});
