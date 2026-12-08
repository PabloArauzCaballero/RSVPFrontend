<!-- Cuerpo del PR de perf/app-movil-lenta para pegar en GitHub. La cabeza final y su sha se nombran en el comentario «CORREGIDO» del PR. -->

Corrige: M50

## Qué cambia y por qué

Reporte de Pablo del 2026-12-08: «sigue lentísima la app en el celular» (iPhone, TestFlight build 40, perfil `testflight`, commit `d15e96e8`). Carril de rendimiento fuera de la numeración `FNN`; continúa a M1 (`docs/progress/evidence/m1-rendimiento/README.md`).

**Cada toque en la barra, el menú lateral, una pestaña de sección o un enlace del contenido apilaba una copia nueva de la pantalla.** Tras cinco vueltas por las cinco pestañas había **36 pantallas montadas** y la quinta vuelta costaba **2452 ms**, frente a 1351 ms la primera. Ahora la pila guarda cada pantalla una sola vez: **máximo 5 montadas** y la quinta vuelta cuesta **892 ms** (2,7 veces menos); el tiempo por vuelta ya no crece con el uso.

La cabeza `81ac9cc` corrigió el «VEREDICTO 77d2148: NO LISTO»: la primera versión volvía a la copia abierta con `SET_PARAMS` y podía re-apuntar una pantalla a otra celebración. Ahora **una pantalla abierta solo se reutiliza si muestra exactamente los parámetros del enlace**; si no, se cierra y se monta una instancia nueva. La rama fusiona la oficial `8a235e43` (FE #319, CA-3) sin rebase. Esta cabeza corrige además el «VEREDICTO 81ac9cc: NO LISTO»: en web, salir sin guardar pregunta con el diálogo de la app y el atrás del navegador mantiene la dirección del formulario.

Todo el detalle, con las tablas ANTES/DESPUÉS, está en `docs/progress/rendimiento-movil.md`.

| Medición (Chromium real, contract mock con 300 ms por pedido, mediana de 3 corridas) | Antes (`d15e96e8`) | Después (esta cabeza) |
|---|---|---|
| Pantallas montadas tras 25 toques por la barra | 36 | 5 |
| Suma de los 5 toques de la vuelta 1 | 1351 ms | 1023 ms |
| Suma de los 5 toques de la vuelta 5 | 2452 ms | 892 ms |
| Volver a una pestaña ya abierta (Inicio / Regalos con `?c=`) | 142 / 234 ms | 109 / 116 ms |
| Pedidos de todo el recorrido | 63 | 59 |

En `77d2148` la vuelta 5 costaba 593 ms. La diferencia es el precio correcto de CA-3 y M50: Regalos y Mi invitación se llegan sin `?c=` y se montan de nuevo en cada llegada para volver a preguntar; nunca se re-apuntan.

**Red (curl contra `https://api-dev.doneapp.events`, conexión reutilizada):** TTFB de 152 a 199 ms de mediana en los endpoints públicos; gzip y HTTP/2 por Cloudflare. Ningún endpoint pasa de 500 ms, así que no hay PR de backend de rendimiento.

## Corrección del veredicto de 81ac9cc, punto por punto

1. **Cuerpo del PR y `PR-BODY.md` con todas las secciones de `.github/pull_request_template.md`**: Qué cambia, Causa raíz, Evidencia de regresión con sus casillas, Reversión, Lista específica del carril, Carril y alcance, Evidencia obligatoria con `PASS`/`FAIL`/`BLOCKED-EXTERNAL` por REQ, la línea web / iOS / Android / backend real frente a mock, Comandos ejecutados y Bloqueos. Todo sobre la cabeza final.
2. **`apps/universal/src/host/leave-guard.tsx`: en web ya no hay `window.confirm`.**
   - `LeaveGuardProvider` está montado en `AppProviders`, junto a `SignOutProvider`, y muestra el `ConfirmDialog` de la app con las mismas opciones que Traducciones (`still`, `danger`, botón de salida rojo y «Seguir editando» con la X): «Hay cambios sin guardar», «Salir sin guardar» y «Seguir editando».
   - Usa los textos `host.editor.leaveTitle`/`leaveBody`/`leave`/`stay`, que existen en es-BO y en-US. La zona del anfitrión no tiene pt-BR: `packages/i18n/locales/pt-BR` no tiene `host.ts`.
   - **El botón atrás del navegador:** cuando React Navigation pregunta (`popstate` → `beforeRemove`), el navegador ya cambió la dirección. Si la guarda detiene el cierre, avanza una entrada con `history.forward()`, de modo que la dirección vuelve a la del formulario mientras pregunta. Expo Router lee esa entrada (`history.listen`) y encuentra el mismo estado. «Salir sin guardar» repite la acción detenida y la dirección vuelve atrás. La navegación propia de la app no toca la dirección antes de cerrar, así que en ese caso no avanza.
   - Probado en Chromium real (más abajo): sin `history.forward()`, la prueba (b) falla con la dirección de Invitados y el formulario en pantalla.
3. **`docs/progress/DECISIONS.md` y este cuerpo dicen lo que ve la persona en cada plataforma** (sección «Salir sin guardar»). `docs/progress/rendimiento-movil.md` también se actualizó.

## Salir sin guardar: lo que ve la persona

| Plataforma | Qué aparece | Botones |
|---|---|---|
| Web (barra, enlaces, cambiar de celebración) | `ConfirmDialog` de la app: «Hay cambios sin guardar» / «Si sales ahora, se pierde lo que escribiste. ¿Salir igual?» | «Salir sin guardar» (rojo) y «Seguir editando». Abre con el foco en «Seguir editando»; Escape equivale a «Seguir editando» y el foco vuelve al enlace que se tocó |
| Web (botón atrás del navegador) | El mismo diálogo; mientras pregunta, la dirección vuelve a la del formulario | «Seguir editando»: dirección y pantalla del formulario. «Salir sin guardar»: la pantalla y la dirección anteriores |
| iOS / Android | Alerta del sistema con los mismos textos | «Seguir editando» (cancelar) y «Salir sin guardar» (destructivo). El editor de diseño nativo conserva los suyos: «Seguir editando» y «Salir» |
| en-US | «You have unsaved changes» | «Leave without saving» / «Keep editing» |

**Revisión Impeccable y UI/UX Pro Max** (leí `.agents/skills/impeccable/SKILL.md` y `ui-ux-pro-max/SKILL.md`; no usé el launcher):
- **Consistencia:** no hay un componente nuevo. Se reutiliza el `ConfirmDialog` de la app con la misma variante que Traducciones, así que la identidad no cambia.
- **Accesibilidad:** el diálogo es un `Modal` con `accessibilityViewIsModal`, rol `alert` y título como encabezado. Abre con el foco en «Seguir editando» (botón seguro); el propio diálogo atiende Escape, que equivale a «Seguir editando», y al cerrar el foco vuelve al control que lo abrió (la e2e lo comprueba con `toBeFocused`). axe no da hallazgos críticos ni serios con el diálogo abierto, en claro y en oscuro.
- **Toque:** los botones usan `ActionButton`, con el área táctil de la app.
- **Textos:** verbos explícitos («Salir sin guardar» / «Seguir editando»), no «Aceptar»/«Cancelar». La acción destructiva lleva color de peligro y además icono y texto, así que el color no es la única señal.
- **Navegación (prioridad 9, «Predictable back»):** el atrás del navegador ya no deja la dirección de una pantalla con la vista de otra.
- **Movimiento:** `still`, sin animación de apertura, igual que Traducciones. `$rsvp-motion-design` no aplica.
- Capturas a 390×844, revisadas una por una:
  - `docs/progress/evidence/rendimiento-movil/salir-1-dialogo-barra-{claro,oscuro}.png`
  - `salir-2-dialogo-atras-{claro,oscuro}.png`
  - `salir-3-se-queda-en-el-formulario-{claro,oscuro}.png`

## Corrección del veredicto de 77d2148 (en 81ac9cc), punto por punto

1. **Cambiar de celebración siempre monta una instancia nueva.** `stackNavigation(state, href)` (`apps/universal/src/platform/stack-navigation.ts`) compara los parámetros de búsqueda del enlace con los de la copia abierta. Iguales: `POP`. Distintos: un solo `RESET` (rutas de debajo + ruta nueva sin clave, que el router crea). Nunca `SET_PARAMS`. Además `useGuestList` ya no muestra datos de otra celebración como relleno (`sameCelebrationQuery`). Prueba: `test/pila-celebraciones.test.tsx` con A y B de **igual versión** y B **en caché** en Configuración, Contenido e Invitados; la lista de A no aparece mientras llega la de B.
2. **CA-3 tras el merge con #319.** Conflictos de `route.ts` (se conservan `arrival` y `onChooseCelebration` de #319 y `useStackNavigate`) y de este archivo resueltos. Volver a llegar a Regalos o Mi invitación por la barra (sin `?c=`) cierra la copia elegida antes y pregunta de nuevo, con la activa marcada y primera. Prueba en los dos órdenes, cambiando la activa a B entre medio: nunca se muestra A.
3. **Borradores.** Cerrar una pantalla con cambios sin guardar pregunta antes por `beforeRemove` y, con «Salir sin guardar», repite la acción detenida. Lo que ve la persona por plataforma está en la sección «Salir sin guardar» de abajo. Cubre Contenido, Traducciones, Idiomas, Configuración y Nuevo invitado; el editor de diseño nativo conserva su guarda. Decisión y paso exacto para el Mac en `docs/progress/DECISIONS.md`. Prueba: Contenido y Nuevo invitado en jsdom y la e2e de Chromium de abajo.
4. **Filtro viejo.** Solo se reutiliza con parámetros idénticos: la pestaña sin `categoria` abre la lista sin filtro. Prueba en `test/stack-navigation.test.tsx`.
5. **Catálogo.** Fila M50 en el PR de documentación de RSVPBackend contra `bugs/catalogo` (enlace en el comentario «CORREGIDO»).

## Causa raíz y solución de largo plazo

- **Causa raíz:** `useHostRoute().onNavigate` (anfitrión y admin) y el marco del portal llamaban a `router.push(href)`; en Expo Router 6 `push` siempre agrega una ruta y el `Stack` conserva montadas todas las anteriores.
- **Solución:** una sola regla en un solo lugar (`useStackNavigate`), con acciones estándar de React Navigation 7 (`POP`, `RESET`, `push`). La pila queda acotada por el número de pantallas distintas. Una pantalla nunca cambia de celebración ni de filtro por dentro. No usa `dangerouslySingular` (reordena rutas; su código advierte que puede congelar React Native Screens). Se descartó `getId` por celebración: no resuelve el filtro viejo ni la llegada sin `?c=` de CA-3.
- **Con 10 veces la carga:** la pila sigue en el número de pantallas distintas; los pedidos no cambian de forma (63 → 59).
- **Cómo se observa un fallo:** el presupuesto y las pruebas de celebración fallan en CI; `scripts/perf/measure-host.mjs` informa `mounted=` por paso. Lo mantiene el frontend de la app universal.
- **Prueba nueva que habría detectado el problema original:** `test/stack-navigation.test.tsx` (presupuesto: 25 toques → como máximo 5 rutas), `test/pila-celebraciones.test.tsx` (M50 y borradores) y `e2e/salir-sin-guardar.spec.ts` (diálogo de la app y dirección tras el atrás del navegador). Cada una falla con su reversión.
- **Guarda de borradores, causa raíz del punto 2 de 81ac9cc:** `beforeRemove` llega después del `popstate`. La guarda detenía la acción de React Navigation, pero no el cambio de dirección que el navegador ya había hecho. Ahora restaura la entrada del formulario.

## Evidencia de regresión

Fecha: 2026-12-08, Linux en la nube, Node 22, Chromium 1243 (`/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`). Cabeza: la del comentario «CORREGIDO» (código idéntico a `03b0957d`; el commit siguiente solo cambia `PR-BODY.md` y una captura).

```
$ COREPACK_NPM_REGISTRY=https://registry.npmjs.org corepack yarn install --immutable   → exit 0
$ corepack yarn lint                                                                    → exit 0 (19/19)
$ corepack yarn typecheck                                                               → exit 0 (19/19)
$ cd apps/universal && npx vitest run
 Test Files  157 passed (157)
      Tests  2174 passed | 1 skipped (2175)                                          → exit 0
  (el «skipped» es el it.runIf preexistente de test/invitation-email-contract.test.ts, que necesita el spec publicado del backend)
$ cd packages/query-hooks && npx vitest run
 Test Files  37 passed (37)    Tests  427 passed (427)                             → exit 0
$ cd packages/i18n && npx vitest run
 Test Files  12 passed (12)    Tests  89 passed (89)                               → exit 0
$ cd apps/universal && npx vitest run test/pila-celebraciones.test.tsx test/stack-navigation.test.tsx test/native-design-editor.test.tsx
  47 passed (pila 8, nuevas: «Salir sin guardar» repite el POP detenido; atrás del navegador → history.forward(), barra → no)
$ STATES_PORT=41941 MOCK_PORT=41942 SITE_PORT=41943 CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome \
    STATES_EVIDENCE_DIR=../../docs/progress/evidence/rendimiento-movil npx playwright test -c playwright.salir.config.ts --trace off --repeat-each 3
  12 passed (1.1m): (a) barra y (b) atrás del navegador, 390×844 claro y oscuro, 3 veces cada una; axe sin críticos ni serios; el diálogo abre con
  el foco en «Seguir editando», Escape lo cierra conservando lo escrito y la dirección, y el foco vuelve al enlace «Inicio»; ningún diálogo del navegador → exit 0
  sin la corrección (código de b6e7a9c, e2e nueva): (a) claro y oscuro ✘  toBeFocused «Seguir editando»: Received: inactive
  reversión (sin history.forward()): (b) claro ✘  Expected …/invitados/nuevo?c=…  Received …/invitados?c=…
$ STATES_PORT=41850 MOCK_PORT=41851 SITE_PORT=41852 CHROMIUM_PATH=… npx playwright test -c playwright.celebracion.config.ts --trace off
  4 passed (50.4s): CA-3, selector, teclado y axe, 390×844 claro y oscuro (sin regresión con el proveedor nuevo) → exit 0
```

Antes de typecheck se borró `apps/universal/.expo/` (ignorado por git). Lo crea `expo start` en la e2e, y sus tipos de rutas hacen fallar `src/push/lifecycle.tsx:74`, que no se tocó. En un checkout limpio y en CI no existe.

- **gitleaks: BLOCKED-EXTERNAL, sin versión que citar.** El binario no está en el contenedor y el entorno rechazó su descarga desde GitHub Releases. Revisé el diff a mano y no hay claves, tokens, llaves privadas ni datos personales reales (el nombre de la e2e, «Luz Mamani», es inventado). En el Mac: `gitleaks version && gitleaks git --config .gitleaks.toml --log-opts="8a235e43..HEAD" --redact .`.
- `contracts:validate`, `check:generated` y `harness:validate` no aplican: no se tocó `packages/contracts` ni ningún cliente de API.

- [x] Revisé el diff completo: sin artefactos, secretos, datos personales ni archivos ajenos al propósito.
- [ ] Lint, typecheck y export web con exit 0; contratos sin cambio. **gitleaks no se ejecutó** (BLOCKED-EXTERNAL, arriba).
- [x] Pruebas del área y de los vecinos: `apps/universal`, `packages/query-hooks` e `packages/i18n` completas.
- [ ] Integración contra servicios reales: no hay backend real con sesión accesible desde aquí, y Docker está prohibido en este carril.
- [ ] Entorno real: Chromium real (e2e 4 + 4), pero contra el contract mock, no contra el backend real.
- [x] Casos negativos: sin cambios no pregunta; «Seguir editando» y Escape conservan lo escrito y la dirección (Escape comprobado en la e2e con el foco dentro del diálogo y de vuelta en el enlace); «Salir sin guardar» repite la acción; la barra no mueve la dirección; atrás del navegador sí, y se restaura; cualquier `window.confirm` hace fallar la e2e; reversión probada.
- [ ] Frontend: 390×844 claro y oscuro en es-BO, con axe. **No** probé 360/768/1280, en-US en navegador ni la puerta visual de macOS (`ConfirmDialog` no cambió; cambia dónde se usa).
- [x] No debilité aserciones ni añadí skip/only, ignores sin justificación ni TODO sin issue. Las pruebas de `window.confirm` se reemplazaron por pruebas del diálogo de la app, como pidió el veredicto, y ahora además fallan si se llama a `window.confirm`.
- [x] Evidencia en `docs/progress/rendimiento-movil.md` y `DECISIONS.md`. No afirmo iPhone, Android ni backend real.

## Reversión

Revertir los commits de esta rama restaura `router.push` en `platform/route.ts`, `provider/frame.tsx` y `provider/account-screen.tsx`, y quita `platform/stack-navigation.ts`, la guarda de borradores (con `LeaveGuardProvider`) y el ajuste de `useGuestList`. Para revertir solo el diálogo, basta con revertir el último commit de código: vuelve el `window.confirm` de `81ac9cc`. No hay datos, contratos ni migraciones. El build de TestFlight 40 sigue disponible.

## Lista específica del carril (previa a esta puerta)

No hay ficha `FNN` para este carril, porque es un reporte de rendimiento del dueño. Lista aplicada: la pila está acotada (presupuesto en CI), una pantalla nunca se re-apunta a otra celebración ni a otro filtro, CA-3 de FE #319 sigue igual, ningún borrador se pierde en silencio en ninguna plataforma, la dirección coincide con la pantalla, y los textos están en es-BO y en-US.

## Carril y alcance

- Carril `FNN` o motivo de cambio fuera de carril: fuera de carril, por el reporte de rendimiento del dueño del 2026-12-08 (continúa M1). Corrige M50.
- REQs, pantallas y plataformas afectadas:
  - **PERF-1:** navegar no apila copias. TESTED (jsdom) y medido en Chromium.
  - **PERF-2:** el tiempo por toque no crece con el uso. Medido en Chromium; iPhone **NOT VERIFIED**.
  - **PERF-3:** el presupuesto falla si vuelve la regresión. TESTED con mutación.
  - **M50:** una pantalla nunca muestra ni guarda datos de otra celebración o de otro filtro. TESTED (jsdom con el `StackRouter` real).
  - **CA-3 (FE #319):** volver a llegar a Regalos o Mi invitación vuelve a preguntar. TESTED (jsdom) y e2e de Chromium.
  - **BORR-1:** cerrar con cambios sin guardar pregunta con el diálogo de la app (web) o la alerta del sistema (nativo). Web TESTED y e2e de Chromium; nativo **NOT VERIFIED**.
  - **BORR-2:** tras el atrás del navegador, la dirección y la pantalla coinciden. e2e de Chromium, con reversión que falla.
  - Pantallas: toda la navegación del anfitrión, del admin y del portal de proveedor; Contenido, Traducciones, Idiomas, Configuración y Nuevo invitado. Plataformas: iOS, Android y web.

### Evidencia obligatoria

- [x] Apliqué `AGENTS.md`, `$rsvp-frontend-lane` (no hay ficha `FNN`) y `docs/engineering/convenciones.md`.
- [x] Apliqué `$rsvp-frontend-visual-proof`: cambian la navegación y el diálogo de salida en web. Hay capturas 390×844 en claro y oscuro de la navegación con dos celebraciones y del diálogo, revisadas una por una. La puerta visual completa de macOS queda pendiente (Bloqueos).
- [x] Recargué el catálogo y apliqué `$rsvp-evidence` y `$rsvp-accessible-states`: axe con el diálogo abierto, foco inicial en el botón seguro, Escape y foco de vuelta al enlace (e2e, 12/12), rol `alert` y diálogo modal, y lo escrito se conserva. `$rsvp-motion-design`: el diálogo no se anima (`still`) y la pila nativa sigue con `animation: "none"`.
- [x] Por REQ:
  - PERF-1: **PASS**.
  - PERF-2: **PASS** en Chromium; **BLOCKED-EXTERNAL** en iPhone.
  - PERF-3: **PASS**.
  - M50: **PASS** (jsdom).
  - CA-3: **PASS**.
  - BORR-1: **PASS** en web; **BLOCKED-EXTERNAL** en iOS y Android.
  - BORR-2: **PASS** en Chromium.
  - Backend real: **BLOCKED-EXTERNAL**.
  - gitleaks: **BLOCKED-EXTERNAL**.
- [x] Verifiqué los estados pertinentes: con cambios / sin cambios, quedarse / salir, por la barra y por el atrás del navegador. Este cambio no tiene estados de carga ni errores de contrato.
- [x] Revisé i18n: `host.editor.*` en es-BO y en-US, y la paridad la comprueba la suite de `packages/i18n`. No cambian zona horaria ni enlaces `/r/{listingId}`.
- [x] Distinguí evidencia web, iOS, Android y backend real de mocks:
  - **Web:** jsdom y Chromium real, contra el contract mock.
  - **iOS:** NOT VERIFIED (pasos en `DECISIONS.md` y `rendimiento-movil.md`).
  - **Android:** NOT VERIFIED.
  - **Backend real:** NOT VERIFIED. Solo hay curl de latencia contra `api-dev`, sin sesión.

Comandos ejecutados y resultados: los de «Evidencia de regresión», con su código de salida. La CI de la cabeza está en el comentario «CORREGIDO».

Bloqueos y verificación pendiente:
- **iPhone (build TestFlight de esta rama):** los 6 pasos de `docs/progress/rendimiento-movil.md`, y la guarda nativa según `DECISIONS.md`. En Contenido, tocar Inicio con el título cambiado debe mostrar la alerta con «Seguir editando» y «Salir sin guardar». En Personalizar, la alerta dice «Salir».
- **Android:** el mismo recorrido y el botón atrás del sistema.
- **Backend real:** el recorrido contra TEST con sesión.
- **Puerta visual de macOS:** `CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --trace off`.
- **gitleaks:** `gitleaks version && gitleaks git --config .gitleaks.toml --log-opts="8a235e43..HEAD" --redact .`.
- **Límite observado:** con un salto de varias entradas (`history.go(-2)`, como el menú del botón atrás), la dirección y lo escrito se conservan al quedarse; «Salir sin guardar» lleva a la pantalla de abajo (Invitados), no a la entrada elegida (Inicio) (`DECISIONS.md`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01PRq4RitZm5WuNFdXPE6rPY
