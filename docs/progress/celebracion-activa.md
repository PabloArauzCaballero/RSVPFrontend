# Celebración activa del anfitrión (fix/celebracion-activa, 2026-12-07)

Reporte de Pablo (iPhone, TestFlight build 39): con varias celebraciones la app mezclaba la celebración al moverse entre Inicio,
Invitados, Mi invitación, Regalos y Ajustes, y en Mi invitación, Regalos y el resto no había forma de elegirla. Decisión y causa raíz:
`DECISIONS.md` («Celebración activa del anfitrión»).

## Resultado observable y REQs

IDs: **CA-1** es el bug del catálogo (`bugs/catalogo`, BE #270) y sus REQs son **CA-1.1 a CA-1.10**. **CA-2** es otro hallazgo, preexistente
(el typecheck con rutas tipadas en `src/push/lifecycle.tsx:75`), y no es un REQ de este PR.

| REQ | Qué | Prueba | Nivel |
|---|---|---|---|
| CA-1.1 | Resumen A → Regalos → Mi invitación por la barra: siempre A (encabezado, enlaces del marco, peticiones) | `test/celebracion-activa.test.tsx` (rutas reales) y `e2e/celebracion-activa.spec.ts` (Chromium) | TESTED (jsdom y Chromium contra el mock de contratos) |
| CA-1.2 | Una pantalla de cuenta (Celebraciones, Equipo, Invitaciones) no pierde la celebración en el marco ni escribe `?c=` en su dirección; **Perfil sí toma la activa y la escribe** porque sus filas (avisos, canales, push) son de esa celebración | jsdom: «una pantalla de cuenta…» y «Perfil SÍ toma la celebración activa…» | TESTED |
| CA-1.3 | Sección sin `?c=` → la última elegida válida, escrita en la dirección; recarga en web igual | jsdom + Chromium (paso 5) | TESTED |
| CA-1.4 | Varias y nada recordado → se elige en el mismo lugar y se queda en la sección | jsdom + Chromium (paso 1) | TESTED |
| CA-1.5 | Cambiar a B desde Regalos → Regalos de B y todo el marco en B; volver atrás → marco en A | jsdom (con `back`) + Chromium (paso 3) | TESTED |
| CA-1.6 | Una pantalla de otra celebración montada detrás que se redibuja no cambia nada | jsdom | TESTED |
| CA-1.7 | Id recordado que ya no es de la persona se ignora; memoria por cuenta | jsdom | TESTED |
| CA-1.8 | El alta nunca toma la activa | jsdom | TESTED |
| CA-1.9 | Accesibilidad del selector: botón con nombre que empieza con el texto visible, `aria-expanded`, `aria-haspopup`, diálogo con nombre, radios con `aria-checked`, Escape y foco de vuelta, 44 px, axe WCAG 2.2 AA sin críticos/serios | jsdom + Chromium (teclado y axe) | TESTED en web |
| CA-1.10 | iPhone: barra inferior, gesto de volver, VoiceOver del selector, memoria en SecureStore tras cerrar la app | — | **NOT VERIFIED** (pasos abajo) |

## Las pruebas fallan sin el cambio (mutaciones, 2026-12-07)

`npx vitest run test/celebracion-activa.test.tsx` con una parte del cambio revertida cada vez:

| Mutación | Pruebas que fallan |
|---|---|
| M1 · `useHostRoute` toma solo `?c=` (como la oficial) | 7 de 12 |
| M2 · Celebraciones arma el marco con `hostNav(t, undefined)` | 1 (pantalla de cuenta) |
| M3 · el alta toma la activa | 1 (alta) |
| M4 · se recuerda sin mirar el foco | 2 (volver atrás; pantalla detrás que se redibuja) |
| M5 · sin selector en el encabezado | 6 |
| M6 · Perfil con `useHostRoute({ activeFallback: false })` (2026-12-08) | 1 («Perfil SÍ toma la celebración activa…») |

Con todo el cambio: 13 de 13 (`npx vitest run test/celebracion-activa.test.tsx`, 2026-12-08).

## Prueba ajustada fuera del área: `celebrations-table.test.tsx:472` (commit `0f939719`)

La corrida `affected` de `24660c5c` falló en «totales: aviso con reintento… 100 celebraciones»: `findByText` corta en 1 s y el primer
cuadro de 100 filas tardó 3,1 s con cobertura en la CI. En local tarda lo mismo en la oficial y en esta rama (1,4–2,0 s), así que el
cambio no la vuelve más lenta. La espera sigue siendo por el estado de la pantalla (el aviso), ahora con `{ timeout: 4000 }`, el límite
que el repo ya usa para estados pesados (`email-invitations`, `directory-mirror`). No se tocó ninguna aserción ni se agregó `sleep` o
reintento. El revisor lo aceptó en el veredicto de `0f93971`.

## Capturas (Chromium, 390×844, claro y oscuro)

`evidence/celebracion-activa/`: `1-eleccion-en-el-lugar`, `2-regalos-de-B`, `3-selector-abierto`, `4-mi-invitacion-de-A` (`-claro`/`-oscuro`).
Comando: `STATES_PORT=41391 MOCK_PORT=41392 SITE_PORT=41393 CHROMIUM_PATH=/usr/bin/google-chrome STATES_EVIDENCE_DIR=../../docs/progress/evidence/celebracion-activa npx playwright test -c playwright.celebracion.config.ts --trace off`
(en `apps/universal`). La celebración B se agrega con `page.route` sobre el mock de contratos; detrás del diálogo de la captura 3 se ve el
esqueleto de Inicio de B porque el mock no tiene sus datos de invitados.

## Revisión de diseño: Impeccable y UI/UX Pro Max (2026-12-08, sobre `0f939719`)

Alcance: `CelebrationSwitcher` (botón del encabezado y diálogo), `CelebrationChooser` (elección en el lugar) y la prop nueva `context`
de `Screen` (`src/host/shell.tsx`). Modo Impeccable: **Operate** (tarea dentro de la app; prima la consistencia con lo que ya existe).
Es una revisión (`audit` de Impeccable y lista previa a la entrega de UI/UX Pro Max), sin cambio de código: el código de este PR ya está
aprobado. El launcher de Impeccable no se ejecutó (descarga un binario); se leyeron directamente el código, los tokens
(`packages/design-tokens/src/colors.ts`) y las 8 capturas. El detector de Impeccable no corrió.

**Impeccable `audit`: 18/20 (Excellent).**

| # | Dimensión | Nota | Hallazgo principal |
|---|---|---|---|
| 1 | Accesibilidad | 3 | Botón con nombre que empieza con el texto visible, `aria-haspopup`/`aria-expanded`, diálogo con nombre, radios con `aria-checked`, foco que vuelve; la actual se marca con ícono **y** texto («La que estás viendo»), no solo con color. Contraste medido: `textMuted` sobre `surfaceMuted` (opción elegida) 4,95:1 claro y 6,57:1 oscuro; borde `fieldBorder` 3,67:1 y 4,56:1 (≥3:1). Ver P2-a. |
| 2 | Rendimiento | 4 | Sin petición nueva: la lista sale de la caché compartida de `GET /celebrations`. Sin animación nueva. |
| 3 | Theming | 4 | Solo tokens (`palette.*`, `spacing`, `radius`, `typography`); ningún hex. Claro y oscuro capturados. |
| 4 | Responsive | 3 | 390×844 verificado; el nombre largo se corta con `numberOfLines` y queda entero en el nombre accesible. 360/768/1280: NOT VERIFIED. Ver P2-b. |
| 5 | Integridad | 4 | Reusa piezas del sistema: `styles.option`/`optionSelected` (las de `ChoiceGroup`), `styles.dialog`/`overlay` (las de `ConfirmDialog`), `ActionButton`, la familia `NavIcon` y `overlayAnimation`/`OverlayEnter`. Sin componente paralelo. |

Observaciones (ninguna bloquea ni es del reporte del dueño; no se cambian en este PR porque el código está aprobado y decide el dueño):
- **P2-a · Parada de tabulación de más en el diálogo (web).** El fondo es un `Pressable` con nombre «Cerrar»; en react-native-web todo
  `Pressable` habilitado recibe `tabIndex=0` (`react-native-web/dist/exports/Pressable/index.js:122`), y el contenedor del diálogo también.
  Con Tab hay paradas sin rol antes de las opciones. Escape y «Cerrar» funcionan y axe no lo marca (4/4). Inferido del código, no medido
  con lector de pantalla. Arreglo posible: `tabIndex={-1}` / `focusable={false}` en el fondo y el contenedor.
- **P2-b · 44 px en Android.** El botón del encabezado mide 44 px de alto: cumple iOS (44 pt) y WCAG 2.5.8 (24 px), pero Material pide
  48 dp. Android: NOT VERIFIED.
- **P3-a · El diálogo queda arriba en el teléfono** (captura 3): en 390×844 se abre pegado al borde superior; abajo quedaría más a mano.
- **P3-b · Pestañas sin destino en la elección en el lugar** (captura 1): «Mi lista / Reservas» siguen visibles mientras no hay celebración.
  Ya pasaba antes con «Elige una celebración».

**`context` de `Screen`.** Es opcional y solo se dibuja si se pasa: va debajo de «volver» y encima del título, con `marginBottom:
spacing[2]` (ritmo de 4/8). Sin `context` el encabezado es idéntico al anterior, pero como `Screen` es compartida la puerta visual completa
de macOS sigue siendo obligatoria antes de fusionar.

**UI/UX Pro Max.** Búsquedas (`.agents/skills/ui-ux-pro-max/scripts/search.py`):
- `"keyboard focus modal" --domain ux` → foco visible en los controles del diálogo y foco no tapado (WCAG 2.2 AA): cumple: el anillo de `:focus-visible`
  de `src/platform/theme-boot.ts` (2 px del color de texto de cada tema) llega a todos los controles en web, y el diálogo no tiene barras fijas encima.
- `"radio group selection list" --domain ux` → 0 resultados; reintento `"selection control choice"` → fuera de tema. **Sin coincidencia en
  la base**: para el grupo de opciones se usó la tabla de prioridades de la skill (accesibilidad y toque), no un dato de la base.
- `"touch target size" --domain ux` → 44 pt iOS, 48 dp Android, 24 px web: origen de P2-b.
- `"modal accessibility focus" --stack react-native` → roles, nombres y prueba con lector: roles y nombres cumplen; VoiceOver/TalkBack
  quedan en los pasos del iPhone (NOT VERIFIED).

Lista previa a la entrega (`references/pro-rules.md`): sin emoji como íconos (SVG de `NavIcon`, ocultos al lector), una sola familia de
íconos, presión sin mover el layout (`pressVisual`), contraste de texto ≥4,5:1 y de bordes ≥3:1 en los dos temas (medido arriba), scrim de
token por tema (`scrim` 0,5 claro / 0,7 oscuro), color no es el único indicador, movimiento reducido respetado (`overlayAnimation`).
**NOT VERIFIED:** texto dinámico al máximo, horizontal, tablet, áreas seguras en un teléfono real y lector de pantalla.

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
