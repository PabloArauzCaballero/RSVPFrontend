# Rendimiento móvil: «sigue lentísima la app en el celular» (2026-12-08)

Rama `perf/app-movil-lenta` sobre `chore/deploy-contabo-coolify` (medido primero sobre `d15e96e8`, el commit del build 40 de TestFlight; después de la corrección del veredicto de `77d2148`, la rama fusiona la oficial `8a235e43`, que trae FE #319/CA-3). Reporte del dueño del 2026-12-08: la app sigue muy lenta en el iPhone. «Sigue» porque ya lo había dicho antes: el carril M1 (2026-11-30, [evidencia](evidence/m1-rendimiento/README.md)) puso plazo a cada pedido y apagó el sondeo de las pantallas que no se ven. Este carril mide de nuevo, sobre la cabeza actual, y corrige la causa de mayor impacto que encontró.

## Resumen

- **Causa raíz encontrada y corregida:** cada toque en la barra inferior, en el menú lateral, en una pestaña de sección o en un enlace del contenido llamaba a `router.push`, y en Expo Router 6 `push` **siempre** agrega una pantalla nueva a la pila. La pila conserva montadas todas las anteriores (su árbol de React, sus consultas y su vista nativa). Tras cinco vueltas por las cinco pestañas había **36 pantallas montadas** y cada toque tardaba más que el anterior: la quinta vuelta costó **2452 ms** frente a **1351 ms** de la primera.
- **Arreglo:** `useStackNavigate` (`apps/universal/src/platform/stack-navigation.ts`). Si el destino ya está abierto en la pila **con exactamente los parámetros del enlace**, se vuelve a esa misma pantalla (`POP` de las de encima). Si está con otros parámetros (otra celebración, otro filtro, o la llegada sin `?c=` a Regalos o Mi invitación, que preguntan primero), una sola acción `RESET` cierra esa copia y monta una **instancia nueva** en su lugar: nunca se re-apunta una pantalla a otra celebración (corrección del veredicto de `77d2148`, M50). Si no está, se abre como antes. Así la pila guarda cada ruta una sola vez.
- **Después** (cabeza nueva, máquina sin otra carga): como máximo **5 pantallas montadas**, y la quinta vuelta cuesta **892 ms** frente a 2452 ms (2,7 veces menos). El tiempo por vuelta ya no crece con el uso (1023 → 892 ms). En `77d2148` la vuelta 5 costaba 593 ms; la diferencia es el precio de CA-3 y M50: Regalos y Mi invitación se llegan sin `?c=` y se montan de nuevo en cada llegada para volver a preguntar.
- **Borradores:** cerrar una pantalla con cambios sin guardar pregunta antes (`beforeRemove`, también en web). Ver `DECISIONS.md`.
- **Red:** el servidor no es el cuello. Con la conexión ya abierta, cada pedido tarda unos 150 a 200 ms desde la nube (Cloudflare → Kong → servicio), con gzip y HTTP/2. No hay ningún endpoint público por encima de 500 ms. No hace falta un PR de backend por ahora. Los endpoints con sesión **no se midieron** porque no hay credenciales de un anfitrión de prueba de TEST.

## Cómo se midió

- Exportación web **de producción** de `@rsvp/universal` (`EXPO_PUBLIC_API_URL=/api npx expo export --platform web`) servida por `e2e/real/static-server.mjs`, con `/api` hacia el contract mock (`scripts/visual-mock.ts`). Se usó Chromium 1243 real (Playwright) a 390×844, `es-BO`, con **300 ms de latencia por pedido** para simular la red móvil. La sesión se restaura con un token de prueba sin firma; el mock no tiene Identity.
- Script `apps/universal/scripts/perf/measure-host.mjs` (el de M1, ampliado). Por paso cuenta la «pantalla útil» (hay `screen-stack` visible y ningún `loading-*` visible), los pedidos a la API y, ahora, las **pantallas montadas** (`[data-testid="screen-stack"]` en el documento). Se agregaron cinco vueltas por la barra (25 toques) y la vuelta del fondo después de las vueltas. La barra actual tiene Inicio, Invitados, Regalos, Mi invitación y Perfil; Ajustes ya no está en la barra.
- Se hicieron tres corridas por versión, en paralelo y sobre la misma máquina, y la tabla muestra la mediana. Datos crudos: `evidence/rendimiento-movil/antes-{1,2,3}.json` y `despues-{1,2,3}.json`.
- **Límite:** esto no es un iPhone. Mide la misma lógica de navegación y de datos (Expo Router, React Navigation, React Query, `@rsvp/api-client`) que corre en el binario, en un Chromium de escritorio, mucho más rápido que el hilo de JS de un teléfono. Lo que crece en el navegador con cada pantalla montada (trabajo de React y memoria) también crece en iOS, donde además cada pantalla tiene su vista nativa. Los tiempos absolutos del iPhone son **NOT VERIFIED** (ver los pasos para Pablo al final).

## 1. Red (curl desde la nube contra `https://api-dev.doneapp.events`, 2026-12-08 ~14:05 UTC)

En la **primera conexión**, el TLS tarda de 0,07 a 0,78 s y es lo más caro: un teléfono que vuelve del fondo con la conexión cerrada lo paga una vez. Con la **conexión ya abierta**, que es como trabaja el teléfono (HTTP/2), se tomaron 7 pedidos seguidos por endpoint:

| Endpoint | Código | Bytes (gzip) | TTFB, mediana | TTFB, máximo |
|---|---|---|---|---|
| `/health` | 200 | 16 | 152 ms | 180 ms |
| `/celebrations` (sin sesión) | 401 | 26 | 156 ms | 307 ms |
| `/providers/categories` | 200 | 1 790 | 158 ms | 260 ms |
| `/providers/geo` | 200 | 724 | 179 ms | 214 ms |
| `/media/templates` | 200 | 25 899 (239 378 sin gzip) | 199 ms | 220 ms |
| `/providers?view=host&groupBy=provider&eventType=WEDDING&…&pageSize=12` | 200 | 970 | 172 ms | 202 ms |
| `/providers/categories?view=host&eventType=WEDDING&locale=es-BO` | 200 | 344 | 178 ms | 216 ms |

- Cabeceras observadas: `HTTP/2`, `content-encoding: gzip`, `server: cloudflare`, `alt-svc: h3`. La compresión y HTTP/2 ya funcionan; no hay nada que cambiar en Kong.
- Un 401 sin sesión tarda lo mismo que `/health` (unos 150 ms). Eso es casi todo red: de la nube (Cloudflare `CMH`) al VPS y de vuelta. Desde Bolivia cada ida y vuelta cuesta más, y por eso importa **cuántos pedidos hay en serie**, no el tiempo del servidor.
- **NOT VERIFIED:** `/identity/auth/refresh`, `/celebrations` con sesión, la celebración, los invitados, los regalos y las plantillas con sesión. No hay credenciales de un anfitrión de prueba en TEST en el repo ni en los documentos (`docs/runbooks/datos-demo.md` es solo para el stack local), y crear una cuenta en un servidor compartido queda fuera de este carril.

### Pedidos en serie (cascadas) al abrir Inicio (mediana de la corrida 1, mock con 300 ms)

```
+661 ms  POST /identity/auth/refresh
+758 ms  GET  /celebrations?limit=100                       (ActiveCelebrationProvider, en el layout)
+1012 ms GET  /celebrations/{id} · /celebrations/event-types · /guests/…/guest-summary · /gifts/…/reservations?status=PENDING_REVIEW
+1349 ms GET  /providers/categories?view=host&eventType=WEDDING…   (necesita el tipo y la ciudad de la celebración)
+1673 ms GET  /providers?view=host&groupBy=provider…                (espera a las categorías)
```

En web, el tercer nivel espera la descarga del bloque `screens` del anfitrión; en el iPhone ese código ya viene en el binario. El último nivel (`Destacados` espera a las categorías, `host/providers/home-section.tsx:140`) solo dibuja la fila de proveedores de Inicio, debajo de lo primero que se ve. Adelantarlo cambia qué se muestra cuando la ciudad tiene categorías con cero proveedores, así que **no se tocó**: queda como candidato con esa decisión abierta. En Invitados, el filtro de grupos espera a la lista **a propósito** (`guest-list-screen.tsx:45`).

## 2. Pila de pantallas y tiempo por toque (antes → después)

Mediana de 3 corridas; 300 ms por pedido; «montadas» = pantallas que la pila conserva en el documento.

| Paso | Pantalla útil antes (ms) | después (ms) | Pedidos antes | después | Montadas antes | después |
|---|---|---|---|---|---|---|
| Arranque en frío en /inicio | 1567 | 1168 | 8 | 8 | 1 | 1 |
| Pestaña Invitados | 417 | 424 | 3 | 3 | 2 | 2 |
| Vuelve a Inicio | 142 | 109 | 0 | 0 | 3 | 1 |
| Pestaña Regalos | 351 | 353 | 4 | 4 | 4 | 2 |
| Vuelve a Invitados | 279 | 222 | 0 | 0 | 5 | 3 |
| Mi invitación (editor) | 386 | 383 | 2 | 2 | 6 | 4 |
| Perfil | 387 | 373 | 1 | 1 | 7 | 5 |
| Inicio › Proveedores (pestaña de sección) | 835 | 479 | 2 | 1 | 9 | 2 |
| Vuelve a Regalos | 234 | 116 | 0 | 1 | 10 | 3 |
| 30 s quieto en Perfil | — | — | 1 | 1 | 11 | 4 |
| Vuelve del fondo | 208 | 211 | 0 | 0 | 11 | 4 |
| Vuelta 1 (5 toques), suma | 1351 | 1023 | 13 | — | 12 → 16 | 1 → 5 |
| Vuelta 2, suma | 1620 | 822 | 2 | — | 17 → 21 | 1 → 5 |
| Vuelta 3, suma | 2054 | 900 | 12 | — | 22 → 26 | 1 → 5 |
| Vuelta 4, suma | 2270 | 845 | 4 | — | 27 → 31 | 1 → 5 |
| **Vuelta 5, suma** | **2452** | **892** | 11 | — | **32 → 36** | **1 → 5** |
| Vuelve del fondo tras las vueltas (31 s fuera) | — | — | 0 | 0 | 36 | 5 |
| **Total de pedidos del recorrido** | | | **63** | **59** | | |

«Antes» = exportación de `d15e96e8` (sin el arreglo; FE #319 no cambia el `push` de la navegación). «Después» = exportación de la cabeza nueva (merge de la oficial `8a235e43` + corrección M50), 3 corridas en paralelo con la máquina sin otra carga (una primera tanda corrió por error junto a la suite y se descartó: daba 1552 ms en la vuelta 5). Por vuelta: 1023/871/1025, 818/831/822, 862/973/900, 756/845/855 y 892/860/914 ms.

Las sumas por vuelta son medianas de la suma de cada corrida; los pasos sueltos de cada vuelta están en los JSON.

Cómo se lee la tabla:

- **Antes**, cada toque deja una pantalla más (1 → 36) y el tiempo por vuelta crece con el uso (1351 → 2452 ms, +81 %). Esa es la forma de «cada vez más lenta». En el iPhone el costo por pantalla montada es mayor: hay más hilo de JS por render, memoria y una vista nativa por pantalla. Además, el gesto de volver recorría todas esas copias. Es el mismo síntoma que CA-1 describe: «el gesto de volver traía al frente pantallas de otra celebración».
- **Después**, la pila nunca pasa de 5 y el tiempo por vuelta queda **estable** (1023 → 892 ms). Volver a una pantalla ya abierta con los mismos parámetros es inmediato (Inicio 109 ms, Regalos con `?c=` 116 ms) porque es la **misma instancia**: conserva el desplazamiento, lo escrito y sus datos. Con otros parámetros es una instancia nueva, servida desde la caché.
- El número de pedidos casi no cambia (63 → 59). Volver a Inicio, que está al fondo, cierra las de encima como lo haría el gesto de volver. Al reabrirlas se montan de nuevo y React Query las sirve desde la caché (`gcTime` de 5 min) y las refresca si están viejas (`cachePolicy`). No se tocaron los tiempos de frescura: son decisiones de producto por recurso (`packages/query-hooks/src/policy.ts`) y la medición no mostró pedidos duplicados en ningún paso (`dup=0`).

## 3. JS en el teléfono

| Medición | Antes (`d15e96e8`) | Después | Nota |
|---|---|---|---|
| iOS Hermes `entry.hbc` (`npx expo export --platform ios`) | 9 296 393 B | 9 299 553 B (+3 160 B) | +1,6 MB frente a M1 (7 636 295 B el 2026-11-30) |
| Web `entry.js` (exportación de producción) | 4 131 008 B (1 058 260 gzip) | 4 132 479 B (1 058 872 gzip) | +1,4 KB por el nuevo módulo |
| Bloques diferidos web (`screens-*`, `design-editor-screen`) | 408 / 327 / 214 / 178 KB | iguales | las zonas siguen diferidas (M13) |

- Hermes: es el motor por defecto de Expo SDK 54 y no se desactiva en `app.config.ts` ni en `app.json`. El build `production`/`testflight` de EAS compila en modo release (`__DEV__` falso).
- `console.log`/`debug`/`info`: **0** en `apps/universal/src`, `app` y `packages/*/src`, sin contar pruebas.
- Sondeos: siguen apagados fuera de vista (M1, `ScreenFocusGate`). Medido: «30 s quieto en Perfil» = 1 pedido (la bandeja de avisos de la pantalla a la vista) y «vuelve del fondo tras las vueltas» = 0. **Con la pila acotada, además, hay menos observadores**: antes, 36 pantallas podían refrescar al volver del fondo; ahora, a lo sumo 5.
- El marco persistente (`ShellStore`) ya publica solo cuando cambia lo que dibuja, con su firma JSON, y solo desde la pantalla enfocada. Con la pila acotada, lo que se vuelve a dibujar por cambios de caché o de tema son, a lo sumo, 5 pantallas en lugar de una por toque.
- **Crecimiento del binario (candidato, no corregido aquí):** `entry.hbc` creció un 22 % en una semana (7,6 → 9,3 MB) y el `entry.js` web un 52 % (2,7 → 4,1 MB). Hermes carga el bytecode bajo demanda, así que el costo en el arranque es menor que en web, pero conviene un análisis por módulo (`expo export --source-maps` y explorador de mapas) con un presupuesto de tamaño en CI. Queda fuera de este PR para no mezclar propósitos.
- **`freezeOnBlur` (candidato, no aplicado):** React Navigation puede congelar las pantallas de detrás para que no se vuelvan a dibujar. Ahorraría más trabajo en iOS, pero cambia el ciclo de vida de las pantallas ocultas y solo se puede comprobar en un iPhone. Queda para después de que Pablo verifique este cambio.

## Qué cambió

| Cambio | Archivo |
|---|---|
| `useStackNavigate` y la función pura `stackNavigation(state, href)`: `POP` hasta la copia abierta si muestra **exactamente** los parámetros del enlace; `RESET` (una sola acción: las rutas de debajo y una ruta nueva, sin clave, que el router crea) si tiene otros; `push` si no está. Nunca `SET_PARAMS`. `routeSearchParams` separa los parámetros de búsqueda de los del camino (`[id]`). No usa `dangerouslySingular` (reordena rutas; su propio código advierte que puede congelar React Native Screens) | `apps/universal/src/platform/stack-navigation.ts` (nuevo) |
| `useHostRoute().onNavigate` (anfitrión y admin) usa `useStackNavigate`; conserva `arrival`/`onChooseCelebration` de FE #319 | `apps/universal/src/platform/route.ts` (conflicto del merge resuelto con los dos lados) |
| El marco del portal de proveedor y su Perfil usan `useStackNavigate` | `apps/universal/src/provider/frame.tsx`, `apps/universal/src/provider/account-screen.tsx` |
| Borradores: `useLeaveGuard` también en web (el `ConfirmDialog` de la app vía `LeaveGuardProvider`; tras el atrás del navegador la dirección vuelve a la del formulario) y `useUnsavedChangesGuard(dirty)`, usado por `useSaveHeader` (Contenido, Traducciones, Idiomas), Configuración y Nuevo invitado; textos `host.editor.leave*`/`stay` en es-BO y en-US | `apps/universal/src/host/leave-guard.tsx`, `platform/providers.tsx`, `save-bar.tsx`, `settings-screen.tsx`, `guests/guest-form-screen.tsx`, `packages/i18n/locales/{es-BO,en-US}/host.ts` |
| `useGuestList` conserva los datos anteriores solo dentro de la misma celebración (`sameCelebrationQuery`) | `packages/query-hooks/src/guest/index.ts` |
| Medición: pantallas montadas por paso, barra actual, cinco vueltas y vuelta del fondo después de las vueltas | `apps/universal/scripts/perf/measure-host.mjs` |
| Pruebas | `apps/universal/test/stack-navigation.test.tsx`, `test/pila-celebraciones.test.tsx` (nueva), `packages/query-hooks/test/guest-list-placeholder.test.ts` (nueva); el stub de `expo-router` emite `beforeRemove` y `@react-navigation/routers` queda como dependencia de desarrollo para usar el `StackRouter` real en las pruebas |

No cambian colores, tokens, barra ni pantallas; el único texto nuevo es el aviso de cambios sin guardar. No se tocaron `gate.tsx`, `active-celebration.tsx`, `celebration-switcher.tsx` ni `host/routes.ts` (FE #319).

### Comportamiento que sí cambia, y por qué es el correcto

- Antes, tocar una pestaña ya visitada abría **otra copia** encima. Ahora vuelve a la que estaba abierta si muestra lo mismo. Si esa copia estaba más abajo en la pila, las pantallas de encima se cierran, igual que con el gesto de volver.
- **Cambiar de celebración** (selector del encabezado, un enlace con otro `?c=`) **siempre** monta una pantalla nueva: los formularios y las consultas de la anterior no pueden quedar bajo la nueva (veredicto de `77d2148`, punto 1).
- **Regalos y Mi invitación** se llegan por la barra sin `?c=`. Si ya estaban abiertos con una celebración elegida, esa copia se cierra y la nueva vuelve a preguntar (CA-3.3 de FE #319, punto 2).
- **Un filtro viejo no se queda**: la pestaña sin `categoria` abre la lista sin filtro (punto 4).
- **Lo escrito no se pierde en silencio**: si cerrar la pantalla perdería cambios sin guardar, se pregunta antes; «Seguir editando» la deja como estaba (punto 3).
- El gesto de volver ya no recorre copias repetidas.

## Pruebas que habrían detectado los problemas

- `apps/universal/test/stack-navigation.test.tsx` (9): el estado lo calcula el `StackRouter` real de React Navigation 7. Presupuesto (25 toques → como máximo 5 rutas, nunca dos copias); volver con los mismos parámetros = `POP` y misma clave; otro `?c=` = un solo `RESET` con clave nueva (también la pantalla al frente); filtro viejo (`categoria`) descartado; parámetros de camino conservados; fuera de un navegador, `push`.
- `apps/universal/test/pila-celebraciones.test.tsx` (8): rutas reales del anfitrión dentro de un `Stack` con el `StackRouter` real y `beforeRemove`. A y B con **la misma versión** y B **en caché**: Configuración (moneda de B, instancia nueva), Contenido (el título escrito en A no aparece bajo B; «Seguir editando» lo conserva) e Invitados (la lista de A **no** aparece mientras llega la de B). CA-3 en los dos órdenes (Regalos → Mi invitación y al revés): volver a llegar por la barra cierra la copia de A y pregunta con B marcada y primera. Nuevo invitado: tocar Inicio con lo escrito abre el diálogo de la app (nunca `window.confirm`) y «Seguir editando» conserva lo escrito; vacío, no pregunta; «Salir sin guardar» repite el `POP` detenido; con la dirección ya movida por el atrás del navegador, la guarda llama a `history.forward()` y con la barra no.
- `packages/query-hooks/test/guest-list-placeholder.test.ts` (2).
- **Mutación:** con `stack-navigation.ts` de `77d2148` (`SET_PARAMS`), `pila-celebraciones` da **5 failed | 1 passed (6)**: Configuración, Contenido, Invitados y los dos CA-3. La de Nuevo invitado sigue verde porque prueba la guarda, no la pila.

## Recorrido en Chromium real (navegación con dos celebraciones, cabeza nueva)

`e2e/celebracion-activa.spec.ts` (de FE #317, ampliado en FE #319 con CA-3) elige una celebración en el lugar, la cambia desde el encabezado, vuelve a llegar a Regalos y a Mi invitación por la barra (y comprueba que preguntan de nuevo) y se mueve por la barra comprobando que nunca se mezclan. También revisa el teclado del selector y corre axe sin hallazgos críticos ni serios. Se corrió sin cambios sobre la cabeza nueva, contra el contract mock, a 390×844 en claro y en oscuro:

```
STATES_PORT=41810 MOCK_PORT=41811 SITE_PORT=41812 CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome \
  npx playwright test -c playwright.celebracion.config.ts --trace off
  ✓ 390×844 claro › elegir en el lugar, cambiar desde el encabezado y moverse por la barra: nunca se mezcla (26.8s)
  ✓ 390×844 claro › teclado: Enter abre el selector, Escape lo cierra y el foco vuelve al botón (2.0s)
  ✓ 390×844 oscuro › elegir en el lugar, cambiar desde el encabezado y moverse por la barra: nunca se mezcla (9.9s)
  ✓ 390×844 oscuro › teclado: Enter abre el selector, Escape lo cierra y el foco vuelve al botón (2.0s)
  4 passed (44.9s) — exit 0
```

Capturas de esta cabeza (`evidence/rendimiento-movil/`): `navegacion-4-regalos-pregunta-primero-claro.png` (Regalos vuelve a preguntar al llegar por la barra), `navegacion-5-regalos-de-B-barra-claro.png`, `navegacion-6-mi-invitacion-pregunta-oscuro.png` (Mi invitación pregunta, con «La que estabas viendo» primera) y `navegacion-7-mi-invitacion-de-B-oscuro.png`. Las capturas de `77d2148` se quitaron.

## NOT VERIFIED: pasos para Pablo en el iPhone

Hace falta un build de TestFlight con esta rama (perfil `testflight`). Con el build 40 y con el nuevo, en el mismo teléfono y en la misma red:

1. Cierra la app del todo (deslízala hacia arriba en el selector de apps) y ábrela. Entra con el anfitrión de siempre.
2. **Arranque:** cronometra desde que tocas el ícono hasta que Inicio muestra el nombre de la celebración. Anota los segundos.
3. **Uso:** toca en la barra, en este orden, Inicio → Invitados → Regalos → Mi invitación → Perfil, y repite **cinco vueltas** (25 toques) sin esperar a que cargue nada más que la pantalla.
   - Cronometra **la quinta vuelta completa**, desde el toque en Inicio hasta que Perfil se ve entero. Con el build 40 debería tardar bastante más que la primera; con el nuevo, lo mismo que la primera o menos.
4. **Gesto de volver:** tras las cinco vueltas, desliza desde el borde izquierdo para volver. En el build 40 recorre muchas copias repetidas. En el nuevo debe retroceder por pantallas distintas y llegar a Inicio en, como mucho, 4 gestos.
5. **Fondo:** deja la app en segundo plano 1 minuto y vuelve. Cronometra hasta que la pantalla responde al toque.
6. Repite cada medida 2 veces y anota la menor. Si el paso 3 sigue lento con el build nuevo, avísame con los segundos: el siguiente candidato medible es `freezeOnBlur`.

## Riesgos y lo no probado

- **No probado en iPhone, simulador iOS ni Android** porque no están disponibles aquí. Las acciones que se despachan son `POP` y `RESET` estándar de React Navigation 7 (las mismas que `StackActions.pop` y `CommonActions.reset`), que `native-stack` soporta. No se reordena ninguna ruta.
- **No probado contra el backend real:** no hay credenciales de un anfitrión de prueba en TEST, y el stack local necesita Docker, que este carril tiene prohibido. Todo lo medido de la app es contra el contract mock.
- **No se corrió la puerta visual completa de macOS** (Linux, sin Chrome de macOS). El cambio no toca estilos ni pantallas. La navegación cambia como se describe arriba.
- `bugs/catalogo`: fila **M50** en un PR de documentación de RSVPBackend contra `bugs/catalogo` (enlace en el cuerpo del PR).
- **Guarda de borradores en nativo: NOT VERIFIED.** Paso exacto para el Mac en `DECISIONS.md` (rendimiento móvil).

## Comandos

Ver el cuerpo del PR (`PR-BODY.md`) para las salidas: `yarn install`, `yarn lint:code`, `yarn harness:validate`, `yarn turbo run typecheck lint`, `yarn workspace @rsvp/universal test`, `expo export` web e iOS, `measure-host.mjs` ×3 antes y después, `curl` de red y `gitleaks`.

## Salir sin guardar en web (veredicto de 81ac9cc)

`e2e/salir-sin-guardar.spec.ts`, Chromium real 390×844, claro y oscuro, contra el contract mock, con un nombre inventado escrito en Nuevo invitado (Inicio → Invitados → Agregar invitado). Cualquier diálogo del navegador hace fallar la prueba.

```
STATES_PORT=41941 MOCK_PORT=41942 SITE_PORT=41943 CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome \
  STATES_EVIDENCE_DIR=../../docs/progress/evidence/rendimiento-movil npx playwright test -c playwright.salir.config.ts --trace off --repeat-each 3
  12 passed (1.1m)
```

- **(a) Inicio en la barra:** aparece «Hay cambios sin guardar» con «Salir sin guardar» y «Seguir editando»; axe sin críticos ni serios. «Seguir editando»: misma dirección y el nombre sigue escrito. Teclado (veredicto de `b6e7a9c`): el diálogo abre con el foco en «Seguir editando», Escape lo cierra con lo escrito y la dirección intactos y el foco vuelve al enlace «Inicio»; sin la corrección, el foco se quedaba fuera del diálogo (`toBeFocused` ✘, `Received: inactive`). «Salir sin guardar»: `/inicio?c=…` y el formulario ya no está montado.
- **(b) Atrás del navegador:** mientras pregunta, la dirección vuelve a `/invitados/nuevo?c=…`. «Seguir editando»: dirección y pantalla del formulario («Agregar invitado», nombre escrito). Otra vez atrás y «Salir sin guardar»: `/invitados?c=…` con «Quién viene».
- **Reversión:** sin la llamada a `history.forward()`, (b) claro falla: `Expected …/invitados/nuevo?c=… Received …/invitados?c=…` (dirección de Invitados con el formulario en pantalla).
- Capturas: `docs/progress/evidence/rendimiento-movil/salir-{1-dialogo-barra,2-dialogo-atras,3-se-queda-en-el-formulario}-{claro,oscuro}.png`.
