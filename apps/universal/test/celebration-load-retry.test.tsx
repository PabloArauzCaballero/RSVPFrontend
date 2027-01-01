import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RequestTimeoutError, toApiError, type ApiClient } from "@rsvp/api-client";
import { createContractMock } from "@rsvp/testing/contract-mock";
import { SummaryScreen } from "../src/host/guests/summary-screen";
import { contractClient, renderApp } from "./support";

/** The contract mock, except that the first read of the celebration fails the way `failure` says. */
function world(failure: () => Error) {
  const mock = createContractMock();
  const { client: real } = contractClient(mock);
  let failed = false;
  const reads: string[] = [];
  const client: ApiClient = {
    request: (path, options) => {
      if (path === `/celebrations/${mock.celebrationId}`) reads.push(path);
      if (!failed && path === `/celebrations/${mock.celebrationId}`) { failed = true; return Promise.reject(failure()); }
      return real.request(path, options);
    }
  };
  return { client, id: mock.celebrationId, reads };
}

describe("M1 · a celebration that did not load offers to try again (every host screen goes through the gate)", () => {
  it("no answer within the deadline: the message comes with «Reintentar», and retrying opens the screen", async () => {
    const { client, id, reads } = world(() => new RequestTimeoutError("/celebrations/x", 15_000));
    renderApp(<SummaryScreen celebrationId={id} onNavigate={vi.fn()} />, client);
    const retry = await screen.findByTestId("celebration-load-retry");
    expect(retry.textContent).toContain("Reintentar");
    const message = screen.getByText(/Revisa tu conexión/).textContent ?? "";
    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByTestId("celebration-load-retry")).toBeNull());
    // The gate's own sentence is gone. Matched in full: Inicio's providers section has its own «Revisa tu conexión» when the catalogue does not answer
    // (this contract mock serves no `view=host` catalogue), and a loose pattern made this test depend on which of the two reads finished first.
    expect(message).not.toBe("");
    expect(screen.queryByText(message)).toBeNull();
    expect(reads).toHaveLength(2);
  });

  it("a final answer (404) keeps the message alone: retrying cannot change it", async () => {
    const { client, id, reads } = world(() => toApiError(404, "c", { title: "Not found", status: 404 }));
    renderApp(<SummaryScreen celebrationId={id} onNavigate={vi.fn()} />, client);
    await waitFor(() => expect(reads).toHaveLength(1));
    await waitFor(() => expect(screen.queryByTestId("loading-summary")).toBeNull());
    expect(screen.queryByText(/Revisa tu conexión/)).toBeNull();
    expect(screen.queryByTestId("celebration-load-retry")).toBeNull();
  });
});
