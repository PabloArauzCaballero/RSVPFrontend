<!-- Cuerpo del PR de perf/app-movil-lenta para pegar en GitHub. La cabeza final y su sha se nombran en el comentario «CORREGIDO» del PR. -->

Corrige: M50

## Qué cambia y por qué

Reporte de Pablo del 2026-12-08: «sigue lentísima la app en el celular» (iPhone, TestFlight build 40, perfil `testflight`, commit `d15e96e8`). Carril de rendimiento fuera de la numeración `FNN`; continúa a M1 (`docs/progress/evidence/m1-rendimiento/README.md`).

**Cada toque en la barra, el menú lateral, una pestaña de sección o un enlace del contenido apilaba una copia nueva de la pantalla.** Tras cinco vueltas por las cinco pestañas había **36 pantallas montadas** y la quinta vuelta costaba **2452 ms**, frente a 1351 ms la primera. Ahora la pila guarda cada pantalla una sola vez: **máximo 5 montadas** y la quinta vuelta cuesta **892 ms** (2,7 veces menos); el tiempo por vuelta ya no crece con el uso.

Esta cabeza corrige el «VEREDICTO 77d2148: NO LISTO»: la primera versión volvía a la copia abierta con `SET_PARAMS` y podía re-apuntar una pantalla a otra celebración. Ahora **una pantalla abierta solo se reutiliza si muestra exactamente los parámetros del enlace**; si no, se cierra y se monta una instancia nueva. La rama fusiona la oficial `8a235e43` (FE #319, CA-3) sin rebase.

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

## Corrección del veredicto de 77d2148, punto por punto

1. **Cambiar de celebración siempre monta una instancia nueva.** `stackNavigation(state, href)` (`apps/universal/src/platform/stack-navigation.ts`) compara los parámetros de búsqueda del enlace con los de la copia abierta. Iguales: `POP`. Distintos: un solo `RESET` (rutas de debajo + ruta nueva sin clave, que el router crea). Nunca `SET_PARAMS`. Además `useGuestList` ya no muestra datos de otra celebración como relleno (`sameCelebrationQuery`). Prueba: `test/pila-celebraciones.test.tsx` con A y B de **igual versión** y B **en caché** en Configuración, Contenido e Invitados; la lista de A no aparece mientras llega la de B.
2. **CA-3 tras el merge con #319.** Conflictos de `route.ts` (se conservan `arrival` y `onChooseCelebration` de #319 y `useStackNavigate`) y de este archivo resueltos. Volver a llegar a Regalos o Mi invitación por la barra (sin `?c=`) cierra la copia elegida antes y pregunta de nuevo, con la activa marcada y primera. Prueba en los dos órdenes, cambiando la activa a B entre medio: nunca se muestra A.
3. **Borradores.** Cerrar una pantalla con cambios sin guardar pregunta antes por `beforeRemove` (web: confirmación del navegador; iOS/Android: alerta que repite la acción al confirmar). Cubre Contenido, Traducciones, Idiomas, Configuración y Nuevo invitado; el editor de diseño nativo conserva su guarda. Decisión y paso exacto para el Mac en `docs/progress/DECISIONS.md`. Prueba: Contenido («Seguir editando» conserva lo escrito) y Nuevo invitado.
4. **Filtro viejo.** Solo se reutiliza con parámetros idénticos: la pestaña sin `categoria` abre la lista sin filtro. Prueba en `test/stack-navigation.test.tsx`.
5. **Catálogo.** Fila M50 en el PR de documentación de RSVPBackend contra `bugs/catalogo` (enlace en el comentario «CORREGIDO»).

## Causa raíz y solución de largo plazo

- **Causa raíz:** `useHostRoute().onNavigate` (anfitrión y admin) y el marco del portal llamaban a `router.push(href)`; en Expo Router 6 `push` siempre agrega una ruta y el `Stack` conserva montadas todas las anteriores.
- **Solución:** una sola regla en un solo lugar (`useStackNavigate`), con acciones estándar de React Navigation 7 (`POP`, `RESET`, `push`). La pila queda acotada por el número de pantallas distintas. Una pantalla nunca cambia de celebración ni de filtro por dentro. No usa `dangerouslySingular` (reordena rutas; su código advierte que puede congelar React Native Screens). Se descartó `getId` por celebración: no resuelve el filtro viejo ni la llegada sin `?c=` de CA-3.
- **Con 10 veces la carga:** la pila sigue en el número de pantallas distintas; los pedidos no cambian de forma (63 → 59).
- **Cómo se observa un fallo:** el presupuesto y las pruebas de celebración fallan en CI; `scripts/perf/measure-host.mjs` informa `mounted=` por paso. Lo mantiene el frontend de la app universal.

## Evidencia de regresión

Fecha: 2026-12-08, Linux en la nube, Node 22, Chromium 1243. Cabeza: la del comentario «CORREGIDO».

```
$ COREPACK_NPM_REGISTRY=https://registry.npmjs.org yarn install --immutable            → exit 0
$ yarn lint                                                                             → exit 0
$ yarn typecheck                                                                        → exit 0
$ cd apps/universal && yarn vitest run
 Test Files  157 passed (157)
      Tests  2172 passed | 1 skipped (2173)                                          → exit 0
  (el «skipped» es el it.runIf preexistente de test/invitation-email-contract.test.ts, que necesita el spec publicado del backend)
$ npx vitest run test/stack-navigation.test.tsx test/pila-celebraciones.test.tsx        → 9 + 6 passed
  mutación (stack-navigation.ts de 77d2148): pila-celebraciones 5 failed | 1 passed (6)
$ cd packages/query-hooks && yarn lint && yarn vitest run                              → exit 0; 37 archivos, 427 pruebas
$ EXPO_PUBLIC_API_URL=/api npx expo export --platform web                              → exit 0
$ node scripts/perf/measure-host.mjs ×3 (300 ms por pedido, máquina sin otra carga)
  vuelta 5: 892/860/914 ms; montadas máx. 5 (JSON en docs/progress/evidence/rendimiento-movil/despues-*.json)
$ STATES_PORT=41810 MOCK_PORT=41811 SITE_PORT=41812 CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome \
    npx playwright test -c playwright.celebracion.config.ts --trace off
  4 passed (44.9s): 390×844 claro y oscuro; CA-3 (Regalos y Mi invitación vuelven a preguntar), selector, teclado y axe sin críticos ni serios → exit 0
```

Capturas de esta cabeza: `docs/progress/evidence/rendimiento-movil/navegacion-{4-regalos-pregunta-primero-claro,5-regalos-de-B-barra-claro,6-mi-invitacion-pregunta-oscuro,7-mi-invitacion-de-B-oscuro}.png`.

- **gitleaks: NOT RUN en esta cabeza.** El binario no está en el contenedor, la CI del repo no tiene job de gitleaks y la descarga fue rechazada por la política del entorno. Revisé el diff a mano buscando claves, tokens y llaves privadas: sin hallazgos. El Mac debe correr `gitleaks git --config .gitleaks.toml --log-opts="8a235e43..HEAD" --redact .` y pegar la versión y la salida.
- `contracts:validate` y `check:generated` no aplican: no se tocó `packages/contracts` ni ningún cliente de API.

- [x] Revisé el diff completo: sin artefactos, secretos, datos personales ni archivos ajenos al propósito.
- [x] Lint, typecheck y build (export web) con exit 0. Contratos sin cambio.
- [ ] gitleaks: no ejecutado aquí (ver arriba).
- [ ] Integración contra servicios reales: no hay backend real accesible con sesión ni Docker (prohibido en este carril).
- [ ] Entorno real: Chromium real (e2e 4/4), pero contra el contract mock, no contra el backend real.
- [x] Casos negativos: misma celebración = misma instancia; otra celebración = instancia nueva; filtro viejo descartado; borrador conservado con «Seguir editando»; sin cambios, sin pregunta; fuera de un navegador, push.
- [ ] Frontend: 390×844 en es-BO. No probé 360/768/1280 ni la puerta visual de macOS. El único cambio visual es el diálogo del navegador ante cambios sin guardar.
- [x] No debilité aserciones ni añadí skip/only, ignores sin justificación ni TODO sin issue. Las aserciones viejas de `SET_PARAMS` se reemplazaron porque el veredicto pidió lo contrario.
- [x] Evidencia en `docs/progress/rendimiento-movil.md` y `DECISIONS.md`; no afirmo iPhone ni backend real.

## NOT VERIFIED: pasos para el Mac y el iPhone

- iPhone (build TestFlight de esta rama): los 6 pasos de `docs/progress/rendimiento-movil.md` (arranque, cinco vueltas, gesto de volver, fondo).
- Guarda de borradores en nativo: paso exacto en `DECISIONS.md` (Personalizar y Contenido, tocar Inicio con cambios sin guardar).
- Puerta visual de macOS y gitleaks.

## Reversión

Revertir los commits de esta rama restaura `router.push` en `platform/route.ts`, `provider/frame.tsx` y `provider/account-screen.tsx`, quita `platform/stack-navigation.ts`, la guarda en web y el ajuste de `useGuestList`. No hay datos, contratos ni migraciones. El build de TestFlight 40 sigue disponible.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01PRq4RkHeMP9s4WXVH83Cmi
