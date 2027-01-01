import { statesConfig } from "./playwright.states.shared";

// Salir sin guardar (rendimiento móvil, FE #318): con lo escrito en Nuevo invitado, tocar Inicio en la barra y el botón atrás del navegador
// abren el diálogo de la app («Salir sin guardar» / «Seguir editando»), en Chromium a 390×844 claro y oscuro, contra el mock de contratos.
//   STATES_PORT=4xxxx MOCK_PORT=4yyyy SITE_PORT=4zzzz CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux/chrome \
//   STATES_EVIDENCE_DIR=../../docs/progress/evidence/rendimiento-movil npx playwright test -c playwright.salir.config.ts --trace off
export default statesConfig(/salir-sin-guardar\.spec\.ts/, { sub: "u-host", roles: ["HOST"] });
