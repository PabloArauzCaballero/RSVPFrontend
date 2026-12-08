import { statesConfig } from "./playwright.states.shared";

// Celebración activa del anfitrión (FE fix/celebracion-activa): dos celebraciones, el selector del encabezado, la elección en el lugar y
// la memoria por cuenta, en Chromium a 390×844 claro y oscuro. La segunda celebración se agrega con page.route sobre el mock de contratos.
//   STATES_PORT=4xxxx MOCK_PORT=4yyyy SITE_PORT=4zzzz CHROMIUM_PATH=/usr/bin/google-chrome \
//   STATES_EVIDENCE_DIR=../../docs/progress/evidence/celebracion-activa npx playwright test -c playwright.celebracion.config.ts --trace off
export default statesConfig(/celebracion-activa\.spec\.ts/, { sub: "u-host", roles: ["HOST"] });
