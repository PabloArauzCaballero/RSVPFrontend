import { LIBRARY, caseVariables, renderMessage, whatsappLink } from "@rsvp/forms/whatsapp";
import { createContractMock, MOCK_CELEBRATION_ID, seedDemo } from "@rsvp/testing/contract-mock";
import { serveContractMock } from "@rsvp/testing/contract-server";
import { withVisualFixtures } from "../visual-fixtures";

/**
 * C2a · the contract mock of the visual gate, with the WhatsApp engine, one server per mode and scenario so no run sees
 * what another saved (`c2a-recorrido.mjs` picks its port): `demo` (61 guests), `vacia`, `pegar`, `nuevo` and `falla` (nobody yet), `cola` (50 pending guests with a number). Never the real backend.
 */
const NOW = () => new Date("2026-11-04T15:00:00.000Z");
const engine = { library: LIBRARY, variables: caseVariables as never, render: renderMessage as never, link: whatsappLink };
const SCENARIOS = ["demo", "vacia", "cola", "pegar", "nuevo", "falla"] as const;
const MODES = 6;
for (let mode = 0; mode < MODES; mode += 1) for (const [index, name] of SCENARIOS.entries()) {
  const mock = withVisualFixtures(createContractMock({ now: NOW, whatsapp: engine, webOrigin: "https://done.example" }));
  if (name === "demo") seedDemo(mock);
  if (name === "cola") for (let n = 0; n < 50; n += 1) mock.addGuest({ name: `Invitado ${String(n + 1).padStart(2, "0")}`, phone: `+5917123${String(1000 + n)}` });
  await serveContractMock(mock, 28410 + mode * 10 + index);
}
console.log(`c2a mocks ready · ${MOCK_CELEBRATION_ID}`);
