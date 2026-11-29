import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@rsvp/api-client";
import { ContentEditorScreen } from "../src/host/content-editor";
import { errorMessage } from "../src/host/ui";
import { saveProblem, sectionOfField } from "../src/host/save-problems";
import { baseHandlers, CELEBRATION, fakeClient, HttpFailure, renderApp } from "./support";

/** Every refusal of a save is worded in Spanish, placed on its part (or its field) and never shows the server's English title. */
const navigate = vi.fn();
afterEach(() => cleanup());

const refuse = (status: number, problem: Record<string, unknown>) => ({ ...baseHandlers(), "PATCH /celebrations/c-1": () => new HttpFailure(status, { title: "Server English title", ...problem }) });
const type = (label: string, value: string): void => { fireEvent.change(screen.getByLabelText(label), { target: { value } }); };

describe("saveProblem · the server's refusal in the host's words", () => {
  const problem = (status: number, body: Record<string, unknown>): ApiError => new ApiError(status, "corr", { title: "Server English title", status, ...body });
  it("places each code on its part and the link on its field", () => {
    expect(saveProblem(problem(422, { code: "RESERVED_SLUG", field: "slug" }))).toMatchObject({ section: "general", field: "slug" });
    expect(saveProblem(problem(409, { code: "SLUG_TAKEN" }))).toMatchObject({ section: "general", field: "slug" });
    expect(saveProblem(problem(422, { code: "UNKNOWN_HOST_ROLE", field: "hosts" }))).toMatchObject({ section: "anfitriones", field: null });
    expect(saveProblem(problem(422, { code: "INVALID_LOCATIONS", field: "content.venues" }))).toMatchObject({ key: "host.errors.save.INVALID", section: "lugares", generic: true });
    expect(saveProblem(problem(409, { code: "VERSION_CONFLICT" }))).toBeNull();
    expect(saveProblem(problem(422, { code: "SOMETHING_NEW", field: "content.story" }))).toMatchObject({ key: "host.errors.save.INVALID", section: "historia" });
    expect(saveProblem(problem(400, { code: "BAD_REQUEST", issues: [{ path: "content.faq.0", message: "x" }] }))).toMatchObject({ key: "host.errors.save.BAD_REQUEST" });
    expect(saveProblem(problem(428, { code: "IDEMPOTENCY_KEY_REQUIRED" }))).toBeNull();
    expect(saveProblem(problem(428, { code: "PRECONDITION_REQUIRED" }))?.key).toBe("host.errors.save.PRECONDITION_REQUIRED");
    expect(saveProblem(problem(413, {}))?.key).toBe("host.errors.save.CONTENT_TOO_LARGE");
    expect(saveProblem(problem(500, {}))).toBeNull();
    expect(saveProblem(new Error("x"))).toBeNull();
  });
  it("finds the part of a field path", () => {
    expect(sectionOfField("content.schedule.2.startsAt")).toBe("itinerario");
    expect(sectionOfField("slug")).toBe("general");
    expect(sectionOfField(undefined)).toBeNull();
  });
  it("errorMessage never leaks the server's English title", () => {
    const t = ((key: string): string => key) as Parameters<typeof errorMessage>[1];
    expect(errorMessage(problem(400, { code: "BAD_REQUEST", issues: [] }), t)).toBe("host.errors.save.BAD_REQUEST");
    expect(errorMessage(problem(428, { code: "PRECONDITION_REQUIRED" }), t)).toBe("host.errors.save.PRECONDITION_REQUIRED");
  });
});

describe("the editor tells what the server refused", () => {
  it("a reserved link is explained on the link field", async () => {
    const { client } = fakeClient(refuse(422, { code: "RESERVED_SLUG", field: "slug" }));
    renderApp(<ContentEditorScreen section="general" celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("save-content");
    type("Enlace de tu invitación", "admin");
    fireEvent.click(screen.getByTestId("save-content"));
    await waitFor(() => expect(screen.getAllByText("Ese enlace está reservado. Prueba con otro.").length).toBeGreaterThan(1));
    expect(screen.getByTestId("slug").getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByText(/Server English title/)).toBeNull();
  });

  it("a link already taken is also shown on the field", async () => {
    const { client } = fakeClient(refuse(409, { code: "SLUG_TAKEN" }));
    renderApp(<ContentEditorScreen section="general" celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("save-content");
    type("Enlace de tu invitación", "otro-enlace");
    fireEvent.click(screen.getByTestId("save-content"));
    await waitFor(() => expect(screen.getAllByText("Ese enlace ya lo usa otra celebración. Prueba con otro.").length).toBeGreaterThan(1));
  });

  it("a refusal about the hosts is shown on that part, which asks for a review, and clears when the host edits", async () => {
    const { client } = fakeClient(refuse(422, { code: "UNKNOWN_HOST_ROLE", field: "hosts" }));
    renderApp(<ContentEditorScreen section="anfitriones" celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("save-content");
    type("Novia", "Ana María");
    fireEvent.click(screen.getByTestId("save-content"));
    await waitFor(() => expect(screen.getAllByText("Revisa los nombres de los anfitriones: no pudimos guardarlos.").length).toBeGreaterThan(1));
    expect(screen.getByRole("link", { name: /Quiénes, Revisar/ })).toBeTruthy();
    type("Novia", "Ana María José");
    await waitFor(() => expect(screen.queryByText("Revisa los nombres de los anfitriones: no pudimos guardarlos.")).toBeNull());
  });

  it("a 400 from the body schema is worded and a missing If-Match asks to reload", async () => {
    const schema = fakeClient(refuse(400, { code: "BAD_REQUEST", issues: [{ path: "content.story", message: "x" }] }));
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, schema.client);
    await screen.findByTestId("save-content");
    type("Su historia", "Nos conocimos en la universidad");
    fireEvent.click(screen.getByTestId("save-content"));
    expect((await screen.findAllByText(/no tiene el formato esperado/)).length).toBeGreaterThan(1);
    expect(screen.getByRole("link", { name: /Historia, Revisar/ })).toBeTruthy();
    expect(screen.queryByText(/Server English title/)).toBeNull();
    cleanup();
    const missing = fakeClient(refuse(428, { code: "PRECONDITION_REQUIRED" }));
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, missing.client);
    await screen.findByTestId("save-content");
    type("Su historia", "Otra historia");
    fireEvent.click(screen.getByTestId("save-content"));
    expect((await screen.findAllByText(/Recarga la página/)).length).toBeGreaterThan(0);
  });

  it("a text over its limit in another part names that part instead of a generic line", async () => {
    const { client, calls } = fakeClient({ ...baseHandlers(), "PATCH /celebrations/c-1": () => CELEBRATION });
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("save-content");
    const story = screen.getByLabelText("Su historia") as HTMLTextAreaElement;
    fireEvent.change(story, { target: { value: "x".repeat(5001) } });
    expect(screen.getByRole("link", { name: /Historia, Revisar/ })).toBeTruthy();
    fireEvent.click(screen.getByTestId("save-content"));
    expect(await screen.findByText("Hay textos demasiado largos en: Historia. Acórtalos para poder guardar.")).toBeTruthy();
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("a version conflict offers the reload and keeps what was typed", async () => {
    const { client } = fakeClient(refuse(409, { code: "VERSION_CONFLICT" }));
    renderApp(<ContentEditorScreen section="historia" celebrationId="c-1" onNavigate={navigate} />, client);
    await screen.findByTestId("save-content");
    type("Su historia", "Lo que escribí");
    fireEvent.click(screen.getByTestId("save-content"));
    expect((await screen.findAllByText(/Alguien guardó cambios mientras editabas/)).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Ver la versión nueva/ })).toBeTruthy();
    expect((screen.getByLabelText("Su historia") as HTMLTextAreaElement).value).toBe("Lo que escribí");
  });
});
