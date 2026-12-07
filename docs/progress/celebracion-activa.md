# Celebración activa del anfitrión (fix/celebracion-activa, 2026-12-07)

Reporte de Pablo (iPhone, TestFlight build 39): con varias celebraciones la app mezclaba la celebración al moverse entre Inicio,
Invitados, Mi invitación, Regalos y Ajustes, y en Mi invitación, Regalos y el resto no había forma de elegirla. Decisión y causa raíz:
`DECISIONS.md` («Celebración activa del anfitrión»).

## Resultado observable y REQs

| REQ | Qué | Prueba | Nivel |
|---|---|---|---|
| CA-1 | Resumen A → Regalos → Mi invitación por la barra: siempre A (encabezado, enlaces del marco, peticiones) | `test/celebracion-activa.test.tsx` (rutas reales) y `e2e/celebracion-activa.spec.ts` (Chromium) | TESTED (jsdom y Chromium contra el mock de contratos) |
| CA-2 | Una pantalla de cuenta (Celebraciones, Perfil) no pierde la celebración en el marco | jsdom | TESTED |
| CA-3 | Sección sin `?c=` → la última elegida válida, escrita en la dirección; recarga en web igual | jsdom + Chromium (paso 5) | TESTED |
| CA-4 | Varias y nada recordado → se elige en el mismo lugar y se queda en la sección | jsdom + Chromium (paso 1) | TESTED |
| CA-5 | Cambiar a B desde Regalos → Regalos de B y todo el marco en B; volver atrás → marco en A | jsdom (con `back`) + Chromium (paso 3) | TESTED |
| CA-6 | Una pantalla de otra celebración montada detrás que se redibuja no cambia nada | jsdom | TESTED |
| CA-7 | Id recordado que ya no es de la persona se ignora; memoria por cuenta | jsdom | TESTED |
| CA-8 | El alta nunca toma la activa | jsdom | TESTED |
| CA-9 | Accesibilidad del selector: botón con nombre que empieza con el texto visible, `aria-expanded`, `aria-haspopup`, diálogo con nombre, radios con `aria-checked`, Escape y foco de vuelta, 44 px, axe WCAG 2.2 AA sin críticos/serios | jsdom + Chromium (teclado y axe) | TESTED en web |
| CA-10 | iPhone: barra inferior, gesto de volver, VoiceOver del selector, memoria en SecureStore tras cerrar la app | — | **NOT VERIFIED** (pasos abajo) |

## Las pruebas fallan sin el cambio (mutaciones, 2026-12-07)

`npx vitest run test/celebracion-activa.test.tsx` con una parte del cambio revertida cada vez:

| Mutación | Pruebas que fallan |
|---|---|
| M1 · `useHostRoute` toma solo `?c=` (como la oficial) | 7 de 12 |
| M2 · Celebraciones arma el marco con `hostNav(t, undefined)` | 1 (pantalla de cuenta) |
| M3 · el alta toma la activa | 1 (alta) |
| M4 · se recuerda sin mirar el foco | 2 (volver atrás; pantalla detrás que se redibuja) |
| M5 · sin selector en el encabezado | 6 |

## Capturas (Chromium, 390×844, claro y oscuro)

`evidence/celebracion-activa/`: `1-eleccion-en-el-lugar`, `2-regalos-de-B`, `3-selector-abierto`, `4-mi-invitacion-de-A` (`-claro`/`-oscuro`).
Comando: `STATES_PORT=41391 MOCK_PORT=41392 SITE_PORT=41393 CHROMIUM_PATH=/usr/bin/google-chrome STATES_EVIDENCE_DIR=../../docs/progress/evidence/celebracion-activa npx playwright test -c playwright.celebracion.config.ts --trace off`
(en `apps/universal`). La celebración B se agrega con `page.route` sobre el mock de contratos; detrás del diálogo de la captura 3 se ve el
esqueleto de Inicio de B porque el mock no tiene sus datos de invitados.

## No verificado

- **Backend real.** No se levantó el stack (Docker prohibido en esta tarea) ni hay credenciales de TEST. El cambio no toca contratos: usa `GET /celebrations` y `GET /celebrations/{id}`, ya existentes.
- **Puerta visual de macOS.** No corrió en Mac. El mock visual tiene una sola celebración, así que el selector no aparece en ninguna referencia y la elección en el lugar no la toca ninguna pantalla de la puerta; aun así `Screen` (pieza compartida) cambió y la corrida completa en macOS es obligatoria antes de fusionar.
- **iPhone (pasos para el Mac, build con esta rama):**
  1. Cuenta con dos celebraciones A y B. Abrir Inicio de A desde Mis celebraciones.
  2. Barra: Regalos → Mi invitación → Invitados. En cada una el botón del encabezado dice A y los datos son de A.
  3. Perfil → Mis celebraciones → tocar la barra «Regalos»: abre Regalos de A (no «Elige una celebración»).
  4. En Regalos, tocar el botón con el nombre → elegir B: abre Regalos de B; la barra lleva a Inicio de B.
  5. Deslizar desde el borde para volver: Regalos de A; la barra vuelve a A.
  6. Cerrar la app del todo y abrirla en Regalos (enlace o notificación sin `?c=`): abre la última elegida.
  7. VoiceOver: el botón se lee «A, celebración que estás viendo. Cambiar de celebración, botón»; en el diálogo cada opción es un botón de opción con la actual seleccionada; al cerrar, el cursor vuelve al botón.
