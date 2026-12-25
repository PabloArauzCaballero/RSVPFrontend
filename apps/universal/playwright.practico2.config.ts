import { statesConfig } from "./playwright.states.shared";

// C2b · la app del anfitrión con 200 invitados y 100 regalos: qué queda a la vista sin desplazarse, toques, desborde y axe en tres ventanas y dos idiomas.
//   STATES_PORT=4xxxx MOCK_PORT=4yyyy SITE_PORT=4zzzz CHROMIUM_PATH=<chrome> STATES_EVIDENCE_DIR=<carpeta> \
//   npx playwright test -c playwright.practico2.config.ts --trace off
export default statesConfig(/anfitrion-practico-2\.spec\.ts/, { sub: "u-host", roles: ["HOST"] }, "scripts/perf/mock-grande.ts");
