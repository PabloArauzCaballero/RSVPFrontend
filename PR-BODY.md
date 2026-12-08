<!-- Cuerpo del PR de perf/app-movil-lenta para pegar en GitHub. La cabeza final y su sha se nombran en el comentario «LISTO PARA REVISIÓN» del PR. -->

## Qué cambia y por qué

Reporte de Pablo del 2026-12-08: «sigue lentísima la app en el celular» (iPhone, TestFlight build 40, perfil `testflight`, commit `d15e96e8`). Este carril de rendimiento va fuera de la numeración `FNN`; continúa a M1 (`docs/progress/evidence/m1-rendimiento/README.md`).

Se midió y se encontró que **cada toque en la barra, el menú lateral, una pestaña de sección o un enlace del contenido apilaba una copia nueva de la pantalla**. Tras cinco vueltas por las cinco pestañas había **36 pantallas montadas** y la quinta vuelta costaba **2452 ms**, frente a 1351 ms la primera. Ahora la pila guarda cada pantalla una sola vez: **máximo 5 montadas** y la quinta vuelta cuesta **593 ms** (4,1 veces menos). El tiempo por toque ya no crece con el uso.

Todo el detalle, con las tablas ANTES/DESPUÉS, está en `docs/progress/rendimiento-movil.md`.

| Medición (Chromium real, contract mock con 300 ms por pedido, mediana de 3 corridas) | Antes | Después |
|---|---|---|
| Pantallas montadas tras 25 toques por la barra | 36 | 5 |
| Suma de los 5 toques de la vuelta 1 | 1351 ms | 742 ms |
| Suma de los 5 toques de la vuelta 5 | 2452 ms | 593 ms |
| Volver a una pestaña ya abierta (Inicio / Regalos) | 142 / 234 ms | 97 / 80 ms |
| Pedidos de todo el recorrido | 63 | 59 |
| iOS Hermes `entry.hbc` | 9 296 393 B | 9 299 553 B |
| Web `entry.js` (gzip) | 1 058 260 B | 1 058 872 B |

**Red (curl contra `https://api-dev.doneapp.events`, conexión reutilizada como la del teléfono):** el TTFB está entre 152 y 199 ms de mediana en todos los endpoints públicos. Un 401 sin sesión tarda lo mismo que `/health`, así que casi todo es red. Hay gzip y HTTP/2 por Cloudflare. **Ningún endpoint pasa de 500 ms, así que no hay PR de backend.** Los endpoints con sesión no se midieron porque no hay un anfitrión de prueba en TEST (ver «Bloqueos»).

## Causa raíz y solución de largo plazo

- **Causa raíz (no el síntoma):** `useHostRoute().onNavigate` (anfitrión y admin) y el marco del portal llamaban a `router.push(href)`. En Expo Router 6, `push` en un `Stack` siempre crea una ruta nueva (`StackClient.js`: sin `getId`, la acción `PUSH` agrega). El `Stack` conserva montadas todas las pantallas anteriores (árbol de React, consultas de React Query y vista nativa en iOS). Así, cuanto más se usa la app, más pantallas montadas tiene: más trabajo de render ante cada cambio de caché o de tema, más memoria y más observadores que refrescan al volver del fondo. El gesto de volver, además, recorría copias repetidas.
- **Por qué esta solución es definitiva y no un parche:** `useStackNavigate` (`apps/universal/src/platform/stack-navigation.ts`) aplica una sola regla en un solo lugar, la navegación del marco y de las pantallas. Si la ruta del destino ya está en la pila, se vuelve a **esa instancia** (`POP` de las de encima y `SET_PARAMS` con la clave de esa ruta). Si no está, se hace `push`. La pila queda acotada por el número de pantallas distintas, sin depender de cuánto se use la app. Solo usa acciones estándar de React Navigation 7. No usa `dangerouslySingular` porque reordena rutas y el propio código de Expo Router advierte que puede congelar React Native Screens.
- **Comportamiento con 10 veces la carga, los datos o los usuarios, y dependientes revisados:** con 10 veces más toques la pila sigue en el número de pantallas distintas (antes crecía 1 por toque). No cambia el número ni la forma de los pedidos al servidor (63 → 59 en el recorrido). Dependientes revisados: `ShellStore` (el marco sigue publicando desde la pantalla enfocada), `useRouteCelebration` (sigue escribiendo `?c=` con `setParams`), `ScreenFocusGate` (M1) y la e2e de celebración activa (4/4 en verde). No se tocaron los archivos del carril S2 (`gate.tsx`, `active-celebration.tsx`, `celebration-switcher.tsx`, `host/routes.ts`).
- **Cómo se observa un fallo y quién lo mantiene:** el presupuesto de `test/stack-navigation.test.tsx` falla en CI si vuelve el `push` sin control. `scripts/perf/measure-host.mjs` ahora informa `mounted=` por paso y cinco vueltas por la barra, para repetir la medición. Lo mantiene el frontend de la app universal.
- **Prueba nueva que habría detectado el problema original:** `apps/universal/test/stack-navigation.test.tsx` (6 pruebas). Comprueba que 25 toques por las cinco pestañas dejan como máximo 5 rutas y nunca dos copias de la misma, que volver conserva la misma clave de ruta y recibe el `?c=`, y que sin cambios no se despacha nada. Mutación: con `router.push` siempre, **fallan 3 de 6**.

## Evidencia de regresión

Fecha: 2026-12-08, Linux en la nube, Node 22.23.5, Chromium 1243. Base `d15e96e8`.

```
$ COREPACK_NPM_REGISTRY=https://registry.npmjs.org yarn install
➤ YN0000: · Done with warnings in 32s 209ms                                  → exit 0
$ yarn lint:code                                                              → exit 0
$ yarn harness:validate
Harness frontend: 28 carriles, 61 skills y recarga por prompt válidos.         → exit 0
$ yarn turbo run typecheck lint --concurrency=2
  Time:    1m13.587s                                                          → exit 0
$ yarn workspace @rsvp/universal test
 Test Files  156 passed (156)
      Tests  2157 passed | 1 skipped (2158)                                    → exit 0
  (el «skipped» es el it.runIf preexistente de test/invitation-email-contract.test.ts:113, que necesita el spec publicado del backend)
$ npx vitest run test/stack-navigation.test.tsx                               → 6 passed
  mutación (useStackNavigate = router.push siempre) → 3 failed | 3 passed
$ gitleaks 8.28.0: gitleaks git --config .gitleaks.toml --log-opts="d15e96e8..HEAD" --redact .
  no leaks found                                                              → exit 0
$ EXPO_PUBLIC_API_URL=/api npx expo export --platform web (antes y después)   → exit 0
$ npx expo export --platform ios (antes y después)
  entry.hbc 9 296 393 B → 9 299 553 B                                         → exit 0
$ node scripts/perf/measure-host.mjs (×3 antes contra la exportación de d15e96e8, ×3 después), 300 ms por pedido
  vuelta 5: suma 2452 ms → 593 ms; montadas 36 → 5 (JSON en docs/progress/evidence/rendimiento-movil/)
$ STATES_PORT=41810 MOCK_PORT=41811 SITE_PORT=41812 CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome \
    npx playwright test -c playwright.celebracion.config.ts --trace off
  4 passed (32.0s): 390×844 claro y oscuro, navegación por la barra con dos celebraciones, teclado del selector y axe sin críticos ni serios → exit 0
$ curl contra https://api-dev.doneapp.events (7 pedidos por endpoint, conexión reutilizada)
  TTFB mediano 152–199 ms; gzip; HTTP/2; ningún endpoint público > 500 ms
```

`build`: la exportación web y la iOS de `@rsvp/universal` son el build de este workspace (las dos con exit 0). `contracts:validate` y `check:generated` no aplican porque no se tocó `packages/contracts` ni ningún cliente de API.

- [x] Revisé el diff completo: sin artefactos, secretos, datos personales ni archivos ajenos al propósito.
- [x] Lint, typecheck, build (export web e iOS), `harness:validate` y gitleaks pasan con exit 0. Los contratos no se tocaron.
- [ ] Pruebas del área y de los vecinos pasan (156 archivos de `@rsvp/universal`), pero **sin integración contra servicios reales**: no hay backend real accesible con sesión (ver «Bloqueos»).
- [ ] Entorno real: Playwright con Chromium real, pero **contra el contract mock, no contra el backend real** (ver «Bloqueos»).
- [x] Casos de frontera: la pantalla al frente con los mismos parámetros no hace nada; con otro `?c=` recibe la celebración; fuera de un navegador hace push; la ruta encima de la enfocada no cuenta; rutas dinámicas, catch-all y grupos. No aplican concurrencia ni idempotencia: no hay mutaciones.
- [ ] Frontend: probé 390×844 claro y oscuro, en es-BO, con axe sin críticos ni serios. **No** probé 360/768/1280 ni en-US. No hay cambio visual (ni estilos ni textos); la comparación visual completa de macOS queda pendiente.
- [x] Contratos sin cambio y sin migraciones.
- [x] No debilité aserciones ni añadí skip/only, ignores sin justificación, TODO sin issue ni soluciones temporales.
- [x] Registré la evidencia en `docs/progress/rendimiento-movil.md` y no afirmo iPhone ni backend real.

## Reversión

- Revertir el commit de código restaura `router.push` en `platform/route.ts`, `provider/frame.tsx` y `provider/account-screen.tsx` y quita `platform/stack-navigation.ts` con su prueba. No hay datos, contratos ni consumidores que revertir. El build de TestFlight anterior (40) sigue disponible.

## Lista específica del carril (previa a esta puerta)

## Carril y alcance

- Carril `FNN` o motivo de cambio fuera de carril: fuera de carril, por el reporte de rendimiento del dueño del 2026-12-08 (continúa a M1).
- REQs, pantallas y plataformas afectadas:
  - **PERF-1:** navegar no apila copias. TESTED (jsdom) y medido en Chromium.
  - **PERF-2:** el tiempo por toque no crece con el uso. Medido en Chromium; iPhone **NOT VERIFIED**.
  - **PERF-3:** el presupuesto falla si vuelve la regresión. TESTED con mutación.
  - Pantallas: toda la navegación del anfitrión, del admin y del portal de proveedor (barra, menú lateral, pestañas de sección y enlaces). Plataformas: iOS, Android y web.

### Evidencia obligatoria

- [x] Apliqué `AGENTS.md`, `$rsvp-frontend-lane` (no hay ficha `FNN`) y `docs/engineering/convenciones.md`.
- [x] Apliqué `$rsvp-frontend-visual-proof`: cambió la navegación. Recorrido en Chromium a 390×844 claro y oscuro con capturas; sin cambio de estilos.
- [x] Recargué el catálogo y apliqué `$rsvp-evidence` y `$rsvp-accessible-states` (axe y foco del selector en la e2e). `$rsvp-motion-design` no aplica porque no hay animación nueva; en nativo la pila sigue con `animation: "none"`.
- [x] Por REQ: PERF-1 PASS (jsdom y Chromium), PERF-2 PASS en Chromium y BLOCKED-EXTERNAL en iPhone, PERF-3 PASS.
- [x] Los estados de carga, vacío y error no cambian. Volver a una pantalla abierta la muestra con sus datos, sin esqueleto.
- [x] i18n, zona horaria y `/r/{listingId}`: no se tocan.
- [x] Distinguí evidencia web y mock de iOS, Android y backend real.

Comandos ejecutados y resultados: ver «Evidencia de regresión».

Bloqueos y verificación pendiente:

- **iPhone (NOT VERIFIED):** los pasos exactos para Pablo (qué tocar y qué cronometrar) están en `docs/progress/rendimiento-movil.md` › «NOT VERIFIED: pasos para Pablo en el iPhone». Hace falta un build de TestFlight con esta rama.
- **Backend real:** no hay credenciales de un anfitrión de prueba en TEST, y el stack local necesita Docker, que este carril tiene prohibido. No se midieron `/identity/auth/refresh` ni las lecturas con sesión.
- **Puerta visual completa de macOS** (`test:visual` con el Chrome del sistema): pendiente en el Mac. No hay cambio de estilos.
- **Catálogo:** este carril no puede hacer push a `bugs/catalogo`. Fila propuesta para `CATALOGO.md`, sección M:

  > | M50 | **Nuevo (2026-12-08, reporte del dueño «sigue lentísima»).** Cada toque de navegación apilaba una copia nueva de la pantalla (`router.push`); tras 25 toques, 36 pantallas montadas y el tiempo por toque creciendo (vuelta 5: 2452 ms frente a 1351 ms) | Abierto, PR FE (`perf/app-movil-lenta`) | FE `apps/universal/src/platform/route.ts`, `provider/frame.tsx`, `provider/account-screen.tsx`; arreglo `platform/stack-navigation.ts`, prueba `test/stack-navigation.test.tsx`, evidencia `docs/progress/rendimiento-movil.md`. iPhone NOT VERIFIED | Revisión y fusión del PR; build de TestFlight y pasos de Pablo (**Pablo**) |

- **Candidatos medidos que no entran aquí:** crecimiento del binario (`entry.hbc` 7,6 → 9,3 MB en una semana), `freezeOnBlur` (necesita iPhone) y adelantar «Destacados» en Inicio (decisión de producto sobre las categorías con cero proveedores).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01PRq4RjiwMGPHRzvVH98YSJ
