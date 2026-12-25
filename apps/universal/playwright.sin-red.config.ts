import { statesConfig } from "./playwright.states.shared";

// Carril A, punto 6: sin red, cada formulario y cada interruptor del anfitrión dice que no se guardó DENTRO de la vista, sin desplazarse.
//   STATES_PORT=4xxxx MOCK_PORT=4yyyy SITE_PORT=4zzzz CHROMIUM_PATH=<chrome> STATES_EVIDENCE_DIR=<carpeta> \
//   npx playwright test -c playwright.sin-red.config.ts --trace off
export default statesConfig(/guardar-sin-red\.spec\.ts/, { sub: "u-host", roles: ["HOST"] });
