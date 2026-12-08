<!-- Cuerpo de FE #317 para pegar en GitHub. Un commit no puede contener su propio sha: aquí los enlaces de las capturas usan `9a8945d2`, el último commit con código y evidencia, cuyas capturas son idénticas a las de la cabeza final. En GitHub el cuerpo nombra la cabeza final y enlaza a ella. -->

## Qué cambia y por qué

Corrige: CA-1 (fila en `bugs/catalogo`, PR BE #270). Severidad **A**: con varias celebraciones se veían datos de otra celebración en pantalla (reporte del dueño).

Reporte de Pablo (iPhone, TestFlight build 39, 2026-12-07): «se sigue mezclando y no deja ver en Mi invitación, Regalos y el resto seleccionar la celebración». Con varias celebraciones, la app mostraba una celebración distinta o ninguna al moverse entre los destinos del anfitrión, y desde Mi invitación, Regalos y las demás secciones no se podía elegir ni cambiar la celebración.

**IDs.** CA-1 es solo el bug. Sus requisitos se llaman **CA-1.1 a CA-1.10** (`docs/progress/celebracion-activa.md`). **CA-2** es otro hallazgo, preexistente (el typecheck con rutas tipadas, más abajo), y no es un requisito de este PR.

Este PR crea **una sola fuente de verdad de la celebración activa** del anfitrión (`apps/universal/src/host/active-celebration.tsx`):

1. La pantalla **enfocada** (foco del navegador, no la última montada) con un `?c=` que es de la persona la vuelve la celebración activa. Queda **recordada por cuenta** en el dispositivo (solo el id: SecureStore en el teléfono y `localStorage` en web) y **validada contra `useMyCelebrations`**.
2. `useHostRoute` da la activa a toda ruta del anfitrión sin `?c=` y la escribe en su dirección (`router.setParams`). Así coinciden el marco, los datos y la dirección, y una recarga o un enlace la conservan.
3. Si hay varias y ninguna recordada, la sección pregunta **en el mismo lugar** (`CelebrationChooser`) y se queda ahí. Antes mandaba a la lista, y la lista mandaba a Inicio.
4. **Selector en el encabezado** de toda pantalla de celebración (`CelebrationSwitcher`, solo con dos o más): un botón con el nombre y un diálogo con un grupo de opciones. Elegir abre la **misma sección** para la otra celebración como pantalla nueva, así que ningún formulario conserva datos de la anterior. Va en la prop nueva `context` de `Screen`.
5. **Pantallas de cuenta.** Mis celebraciones, Equipo (`/organizaciones`) e Invitaciones no usan la celebración: no la escriben en su dirección (`useHostRoute({ activeFallback: false })`), pero su marco arma los enlaces con la activa. **Perfil sí la toma y la escribe en su dirección** (`/perfil` y sus subpantallas usan `useHostRoute()` por defecto), porque sus filas son de esa celebración: la bandeja de avisos con su contador, los canales y el push. Así una recarga o un enlace muestran las mismas filas. La decisión está en `DECISIONS.md` y la fija una prueba nueva (abajo).
6. Textos en el namespace `hostCelebration` en **es-BO, en-US y pt-BR** (el pt-BR, tipado contra es-BO).

Fuera de carril: corrección de un bug reportado por el dueño. No hay cambio de contrato ni de backend.

**Commits:** `24660c5c` (el cambio), `0f939719` (la espera de `celebrations-table.test.tsx:472`), `9a8945d2` (Perfil: prueba y decisión; revisión de diseño; REQs renombrados) y el commit siguiente, que solo agrega este archivo (`PR-BODY.md`). La lógica es la de `24660c5c`: después solo cambian pruebas y documentos.

## Causa raíz y solución de largo plazo

- **Causa raíz (no el síntoma):** la celebración vivía solo en el `?c=` de cada pantalla y nada la recordaba entre pantallas:
  - Las pantallas de cuenta armaban el marco con `hostNav(t, undefined)` (`celebrations.tsx`, `organizations-screen.tsx` e `invitations-screen.tsx`), y Perfil solo con su `?c=` o con la única celebración si había una. Con varias, la barra perdía la celebración en cuanto se pasaba por ellas.
  - `CelebrationScreen` (`gate.tsx`) sin `?c=` solo resolvía el caso de **una** celebración. Con varias quedaba en «Elige una celebración», y su botón llevaba a la lista, que abría Inicio.
  - No había ningún control para cambiar de celebración fuera de la lista.
  - En el iPhone, el gesto de volver (sin animación desde BUG-18) traía al frente pantallas de otra celebración sin que se notara.
- **Pistas del integrador verificadas:**
  - (1) Cierta: `useHostRoute` tomaba la celebración solo de `?c=`.
  - (2) **No se reproduce en la oficial:** desde `fc8210e1` (2026-11-27), `ShellPublisher` publica solo con el foco del navegador (`useScreenFocused`), y `test/shell-persistence.test.tsx` lo cubre. El marco ya seguía a la pantalla enfocada. El problema era que esa pantalla podía no tener celebración, o tener otra.
  - (3) Cierta, y queda corregida con la elección en el lugar.
  - (4) Cierta: `profile-screen.tsx` ahora usa `chosen ?? activa`.
  - **Claves de React Query:** se revisaron `packages/query-hooks/src/{gift,guest,celebration,design,media,notification}`. Todas las de datos de una celebración llevan su id, y con un id vacío la consulta queda desactivada (`enabled: Boolean(id)`). `hostMessageKeys.all` es por cuenta, por diseño (P-4). No hay mezcla por caché.
- **Por qué es definitiva y no un parche:** hay un solo lugar que decide la celebración (el almacén y `useRouteCelebration`) y una sola regla: la pantalla enfocada manda. Ninguna pantalla vuelve a decidirla por su cuenta. Se recuerda solo al entrar en foco o al cambiar `?c=`, no con cada redibujo, así que dos pantallas que por un momento se creen enfocadas no se pisan (lo cubre una prueba).
- **10× carga, datos y usuarios:** una sola lectura de `GET /celebrations`, compartida por la caché (`queryKeys.celebration.all`), que ya existía. La validación es lineal sobre la lista. En el dispositivo se escribe un id por cuenta, sin crecimiento. Las rutas de administración no piden la lista (están fuera del proveedor).
- **Dependientes revisados y probados:** todas las rutas de `app/(host)` pasan por `useHostRoute`. **El alta (`/onboarding`) no toma la activa**, porque sin `?c=` es una celebración NUEVA. Celebraciones, Equipo e Invitaciones no la escriben en su dirección; Perfil sí (punto 5). Los tres casos tienen prueba. Las rutas de admin usan `useHostRoute` fuera del proveedor y se comportan igual que antes.
- **Cómo se observa un fallo y quién lo mantiene:** lo mantiene el carril del anfitrión (app universal). Las pruebas `test/celebracion-activa.test.tsx` y `e2e/celebracion-activa.spec.ts` fallan si vuelve la mezcla. En producción, el síntoma visible es un nombre en el selector distinto del de los datos.
- **Prueba nueva que habría detectado el problema original:** sí. Ver «Las pruebas fallan sin el cambio».

## Evidencia de regresión

Árbol de `9a8945d2` (el commit siguiente solo agrega `PR-BODY.md`), 2026-12-08, Linux, Node v22.23.5, `yarn install --immutable`.

```
yarn lint:code                                   → exit 0 (eslint . --max-warnings 0)
yarn typecheck                                   → exit 0 (Tasks: 19 successful, 19 total)
yarn build                                       → exit 0 (Tasks: 19 successful, 19 total)
yarn workspace @rsvp/contracts check:generated   → exit 0 (8 contratos verificados en RSVPBackend@9f40568c7a38; este PR no toca contratos)
yarn harness:validate                            → exit 0 («28 carriles, 61 skills y recarga por prompt válidos»)
gitleaks 8.24.3 git --log-opts=origin/chore/deploy-contabo-coolify..HEAD --redact → 3 commits scanned, no leaks found (exit 0)

packages/i18n:  npx vitest run                   → Test Files 12 passed (12); Tests 89 passed (89); exit 0
apps/universal: npx vitest run                   → Test Files 155 passed (155); Tests 2151 passed | 1 skipped (2152); exit 0
apps/universal: npx vitest run test/celebracion-activa.test.tsx → 13 passed (13)

Playwright, Chrome real (/usr/bin/google-chrome) contra el mock de contratos, 390×844 claro y oscuro (en apps/universal):
STATES_PORT=41391 MOCK_PORT=41392 SITE_PORT=41393 CHROMIUM_PATH=/usr/bin/google-chrome \
STATES_EVIDENCE_DIR=<directorio temporal> npx playwright test -c playwright.celebracion.config.ts --trace off
  ✓ 390×844 claro › elegir en el lugar, cambiar desde el encabezado y moverse por la barra: nunca se mezcla
  ✓ 390×844 claro › teclado: Enter abre el selector, Escape lo cierra y el foco vuelve al botón
  ✓ 390×844 oscuro › elegir en el lugar, cambiar desde el encabezado y moverse por la barra: nunca se mezcla
  ✓ 390×844 oscuro › teclado: Enter abre el selector, Escape lo cierra y el foco vuelve al botón
  4 passed (34.1s), exit 0 (incluye axe wcag2a/2aa/21a/21aa/22aa sin críticos ni serios en la elección y el diálogo)
  Las 8 capturas generadas son idénticas byte a byte (cmp) a las de docs/progress/evidence/celebracion-activa/.
```

**Las pruebas fallan sin el cambio** (mutaciones; se revierte una parte cada vez y se corre `npx vitest run test/celebracion-activa.test.tsx`; M1–M5 sobre `24660c5c`, M6 sobre `9a8945d2`):

| Mutación | Fallan |
|---|---|
| M1 · `useHostRoute` toma solo `?c=` (como la oficial) | 7 de 12 |
| M2 · Celebraciones arma el marco con `hostNav(t, undefined)` | 1 (pantalla de cuenta) |
| M3 · el alta toma la activa | 1 (alta) |
| M4 · se recuerda sin mirar el foco | 2 (volver atrás; pantalla de otra celebración detrás que se redibuja) |
| M5 · sin selector en el encabezado | 6 |
| M6 · Perfil con `useHostRoute({ activeFallback: false })` | 1 de 13 («Perfil SÍ toma la celebración activa…») |

**Qué cubren las pruebas nuevas** (rutas reales: `useHostRoute` → pantalla → `gate` → `Screen` → marco, dentro de una `Stack` con foco por pantalla):
- Con dos celebraciones, el recorrido Resumen A → Regalos → Mi invitación por la barra nunca muestra B. Lo comprueban el encabezado, cada enlace del marco y las peticiones (ninguna a `c-b`).
- Cambiar a B desde Regalos lleva todo el marco a B; volver atrás lo devuelve a A.
- Una pantalla de cuenta conserva la celebración en el marco y no escribe `?c=`.
- **Perfil (nueva en `9a8945d2`):** con B recordada, `/perfil` escribe `?c=c-b`, la fila «Avisos» abre `/notificaciones?c=c-b` y todo el marco lleva `c=c-b`.
- Una sección sin `?c=` muestra la recordada y la escribe en su dirección. Con varias y ninguna recordada, la persona elige en el lugar y se queda en Regalos.
- Un id que ya no es de la persona se ignora, y la memoria es por cuenta.
- Con una sola celebración no hay selector.
- El alta no toma la activa.
- Accesibilidad: nombre, estado, diálogo, radios y foco. Inglés.

**Pruebas ajustadas (dos):**
- `test/host.test.tsx` › «no celebration chosen» esperaba el texto del antiguo callejón «Elige una celebración». Ahora exige la elección en el lugar con sus 2 opciones. Es un cambio de comportamiento pedido, y la aserción es más estricta.
- `test/celebrations-table.test.tsx:472` › «totales: aviso con reintento… 100 celebraciones» (commit `0f939719`). La corrida `affected` de `24660c5c` falló ahí: `findByText` corta en 1 s, y el primer cuadro de 100 filas tardó 3,1 s con cobertura en la CI. En local tarda lo mismo en la oficial que en esta rama (1,4–2,0 s), así que el cambio no la vuelve más lenta. La espera sigue siendo por el estado de la pantalla (el aviso), ahora con `{ timeout: 4000 }`, el límite que el repo ya usa para estados pesados (`email-invitations`, `directory-mirror`). No se tocó ninguna aserción ni se agregó `sleep` o reintento. Con cobertura, `celebrations-table` y `celebracion-activa` pasaron 43/43 en `0f939719`, y en `9a8945d2` la suite completa da 155/155 archivos sin cobertura.

**Hallazgo preexistente (no de este PR), CA-2:** con la carpeta `.expo/types` que genera `expo start` (rutas tipadas), `tsc` de `@rsvp/universal` falla en `src/push/lifecycle.tsx:75` (TS2345: `string` no es una `Href`). Se reprodujo igual en la oficial con `git stash`. Sin esa carpeta, como en la CI, pasa. Está registrado en el catálogo como CA-2, severidad L, en «Hallazgos preexistentes 05-12» (BE #270).

## Revisión de diseño: Impeccable y UI/UX Pro Max

Alcance: el selector (`CelebrationSwitcher`), su diálogo, la elección en el lugar (`CelebrationChooser`) y la prop `context` de `Screen`. Es una revisión sin cambio de código (el código ya estaba aprobado). Detalle completo en `docs/progress/celebracion-activa.md`, sección «Revisión de diseño».

- **Impeccable `audit`, modo Operate: 18/20 (Excellent).** Accesibilidad 3, rendimiento 4, theming 4, responsive 3 e integridad 4. Reusa las piezas del sistema (`styles.option`/`optionSelected` de `ChoiceGroup`, `styles.dialog`/`overlay` de `ConfirmDialog`, `ActionButton`, `NavIcon`) y usa solo tokens. La actual se marca con ícono **y** texto, no solo con color. Contraste medido con los tokens: texto secundario sobre la opción elegida 4,95:1 en claro y 6,57:1 en oscuro; bordes 3,67:1 y 4,56:1. El launcher y el detector de Impeccable no corrieron (descargan un binario); se leyeron el código, los tokens y las 8 capturas.
- **Observaciones que no bloquean** (decide el dueño; no se cambian aquí porque el código está aprobado):
  - P2-a: en web, el fondo del diálogo («Cerrar») y su contenedor son `Pressable` y reciben `tabIndex=0`, así que hay paradas de Tab sin rol antes de las opciones. Escape y «Cerrar» funcionan, y axe no lo marca. Es inferido del código, no medido con lector.
  - P2-b: el botón del encabezado mide 44 px. Cumple iOS y WCAG 2.5.8, pero Android pide 48 dp (Android: NOT VERIFIED).
  - P3-a: en 390×844 el diálogo se abre arriba (captura 3).
  - P3-b: las pestañas «Mi lista / Reservas» siguen visibles durante la elección en el lugar. Ya pasaba antes con «Elige una celebración».
- **`context` de `Screen`:** es opcional y solo se dibuja si se pasa, entre «volver» y el título. Sin él, el encabezado es idéntico al anterior. Como `Screen` es compartida, la puerta visual completa de macOS sigue siendo obligatoria.
- **UI/UX Pro Max:** se corrieron `"keyboard focus modal" --domain ux` (foco visible y no tapado: cumple, con el `:focus-visible` de `theme-boot.ts`), `"touch target size" --domain ux` (de ahí sale P2-b) y `"modal accessibility focus" --stack react-native` (roles y nombres: cumple). `"radio group selection list"` dio 0 resultados y el reintento salió fuera de tema, así que para el grupo de opciones se usó la tabla de prioridades de la skill. La lista previa a la entrega (`pro-rules.md`) cumple en íconos SVG ocultos al lector, presión sin mover el layout, contraste en los dos temas, scrim por tema, color no único y movimiento reducido. **NOT VERIFIED:** texto dinámico al máximo, horizontal, tablet, áreas seguras en un teléfono real y lector de pantalla.

## Puerta de PR

- [x] Revisé el diff completo: sin artefactos, secretos, datos personales ni archivos ajenos al propósito.
- [x] Lint, typecheck, build, validación de contratos, `harness:validate` y gitleaks pasan (código de salida 0).
- [ ] Pruebas del área y de los consumidores/vecinos pasan, con integración contra servicios reales y no solo mocks. → Pasan contra el mock de contratos y el cliente real de la API. **Backend real: NOT VERIFIED** (Docker prohibido en esta tarea y sin credenciales de TEST). No se toca ningún contrato: `GET /celebrations` y `GET /celebrations/{id}` ya existen.
- [ ] Probé en un entorno real (stack Docker/gateway o Playwright con Chrome real contra el backend real) y adjunto la salida. → Chrome real contra el **mock**, no contra el backend real: **NOT VERIFIED**.
- [x] Probé casos negativos, de frontera, concurrencia e idempotencia donde aplican: id recordado inexistente, otra cuenta, una sola celebración, alta, dos pantallas enfocadas a la vez, lista que falla (reintento en `CelebrationChooser`) y elegir la misma.
- [ ] Frontend: probé 360/768/1280, claro/oscuro, es-BO/en-US, axe sin críticos/serios y comparación visual. → Se probó 390×844 en claro y oscuro con axe en Chrome, y en-US en jsdom. **360, 768 y 1280, y la puerta visual de macOS: NOT VERIFIED.** El mock visual tiene una sola celebración, así que el selector no aparece en ninguna referencia. Aun así `Screen` cambió (pieza compartida) y hay que correr la puerta completa en macOS antes de fusionar.
- [x] Contratos compatibles o versionados con aviso a consumidores; migraciones reversibles y probadas arriba y abajo. → N/A: no hay contratos ni migraciones.
- [x] No debilité aserciones, no añadí skip/only, ignores sin justificación, TODO sin issue ni soluciones temporales. El `skip` que muestra vitest ya estaba en la oficial.
- [x] Registré evidencia y decisiones en `docs/progress/` (`celebracion-activa.md`, `DECISIONS.md`) y no afirmo un nivel de verificación que no observé.

## Reversión

- `git revert` de los cuatro commits. No hay datos ni contratos que revertir. La clave `rsvp.host.activeCelebration.<cuenta>` que quede en los dispositivos solo guarda un id, y la versión anterior la ignora.

## Carril y alcance

- Carril `FNN` o motivo de cambio fuera de carril: fuera de carril, por el bug reportado por Pablo (build 39). CA-1 en `bugs/catalogo` (BE #270).
- REQs, pantallas y plataformas afectadas: **CA-1.1 a CA-1.10** (`docs/progress/celebracion-activa.md`). Todas las pantallas de celebración del anfitrión (encabezado), las pantallas de cuenta (marco), Perfil (dirección y filas) y el alta (sin cambio de comportamiento). Web, iOS y Android: solo web verificada.

### Evidencia obligatoria

- [x] Apliqué `AGENTS.md`, `$rsvp-frontend-lane` y `docs/engineering/convenciones.md`.
- [x] Apliqué `$rsvp-frontend-visual-proof`: capturas 390×844 en claro y oscuro (abajo). La puerta visual de macOS queda pendiente.
- [x] Apliqué Impeccable y UI/UX Pro Max (sección «Revisión de diseño»).
- [x] Recargué el catálogo en cada prompt y apliqué `$rsvp-evidence`; usé `$rsvp-accessible-states` y `$rsvp-motion-design`. Movimiento: sin animación nueva. El diálogo usa `overlayAnimation`/`OverlayEnter`, que respetan el movimiento reducido, y en el teléfono no anima (BUG-18).
- [x] Registré por REQ `PASS`, `FAIL` o `BLOCKED-EXTERNAL`, con comando o artefacto y resultado observado (`docs/progress/celebracion-activa.md`).
- [x] Verifiqué estados de carga, vacío, éxito y errores pertinentes. Elección en el lugar: lista cargando (esqueleto), sin celebraciones («Crear una celebración»), error de la lista (aviso y «Reintentar») y lista.
- [x] Revisé i18n, zona horaria, accesibilidad y enlaces `/r/{listingId}` cuando aplican. i18n: es-BO, en-US y pt-BR. Accesibilidad:
  - Botón cuyo nombre empieza con el texto visible (WCAG 2.5.3), con `aria-haspopup` y `aria-expanded`.
  - Diálogo con nombre, opciones con `aria-checked`, Escape que cierra y foco que vuelve al botón.
  - 44 px como mínimo.
- [x] Distinguí evidencia web, iOS, Android y backend real de mocks.

### Capturas

Chrome a 390×844, en `docs/progress/evidence/celebracion-activa/`. Son las de `24660c5c` y no cambiaron después; sobre el árbol de `9a8945d2` se regeneraron con el mismo comando (a un directorio temporal) y salieron idénticas byte a byte. Detrás del diálogo de la captura 3 se ve el esqueleto de Inicio de B, porque el mock no tiene sus datos de invitados.

| | claro | oscuro |
|---|---|---|
| 1 · Regalos sin `?c=`: elección en el lugar | ![1 claro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/1-eleccion-en-el-lugar-claro.png?raw=true) | ![1 oscuro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/1-eleccion-en-el-lugar-oscuro.png?raw=true) |
| 2 · Regalos de B, con el selector | ![2 claro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/2-regalos-de-B-claro.png?raw=true) | ![2 oscuro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/2-regalos-de-B-oscuro.png?raw=true) |
| 3 · Selector abierto | ![3 claro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/3-selector-abierto-claro.png?raw=true) | ![3 oscuro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/3-selector-abierto-oscuro.png?raw=true) |
| 4 · Mi invitación de A | ![4 claro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/4-mi-invitacion-de-A-claro.png?raw=true) | ![4 oscuro](https://github.com/PabloArauzCaballero/RSVPFrontend/blob/9a8945d2/docs/progress/evidence/celebracion-activa/4-mi-invitacion-de-A-oscuro.png?raw=true) |

### Bloqueos y verificación pendiente

- **NOT VERIFIED en iPhone.** Pasos para el Mac, con un build de esta rama y una cuenta con dos celebraciones A y B:
  1. Abrir Inicio de A desde Mis celebraciones.
  2. Con la barra: Regalos → Mi invitación → Invitados. En cada pantalla, el botón del encabezado dice A y los datos son de A.
  3. Perfil → Mis celebraciones → tocar «Regalos» en la barra. Abre Regalos de A, no «Elige una celebración».
  4. En Regalos, tocar el botón con el nombre y elegir B. Abre Regalos de B, y la barra lleva a Inicio de B.
  5. Deslizar desde el borde para volver. Aparece Regalos de A y la barra vuelve a A.
  6. Cerrar la app del todo y abrir Regalos sin `?c=` (enlace o notificación). Abre la última elegida.
  7. Con VoiceOver: el botón se lee «A, celebración que estás viendo. Cambiar de celebración, botón». En el diálogo, cada opción es un botón de opción con la actual seleccionada. Al cerrar, el cursor vuelve al botón.
- **NOT VERIFIED:** Android, backend real o TEST, 360/768/1280 y la puerta visual completa de macOS (`CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --trace off`).

---

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01PRq4Rh3XTM2x4irbgoMzCs
