# M1 · Rendimiento de la app móvil (2026-11-30)

Rama `feat/m1-rendimiento-movil` sobre `chore/deploy-contabo-coolify` (`0ff83288`). Queja del dueño: «a veces tarda muchísimo en cargar». Carril M1: medir, encontrar la causa raíz con datos y corregir lo de mayor impacto sin tocar el aspecto (M2) ni la barra inferior o los ajustes (M3).

## Cómo se midió

- Exportación web **de producción** de `@rsvp/universal` (`expo export --platform web`, `EXPO_PUBLIC_API_URL=/api`), servida por `e2e/real/static-server.mjs` con `/api` hacia el contract mock (`scripts/visual-mock.ts`, datos de demostración de la celebración).
- Chromium real (Playwright) a 390×844, `es-BO`. **300 ms de latencia por pedido** para simular una red móvil. La sesión se restaura respondiendo `/identity/auth/refresh` con un token de prueba sin firma (el mock no tiene Identity).
- Navegación con toques reales en la barra inferior y en «Más» (sin recargar la app). «Pantalla útil» = hay `screen-stack` visible y ningún `loading-*`/`screen-loading` visible.
- Tres corridas por versión; la tabla da la mediana. Datos crudos: [`mediciones.json`](mediciones.json). Scripts: `apps/universal/scripts/perf/measure-host.mjs` y `capture-states.mjs`.
- **Límite:** no se midió contra `api.dev.doneapp.events` ni `dev.doneapp.events`: la política de red de este entorno los rechaza (HTTP 403 del proxy de salida). Tampoco hubo simulador iOS ni iPhone (TestFlight build 26). Lo medido es la misma lógica de datos (React Query + `@rsvp/api-client`) que corre en el binario; los tiempos de iOS no están medidos.

## Qué encontró la medición (causa raíz)

1. **Ningún pedido tenía plazo.** `createApiClient` llamaba a `fetch` sin `AbortController` ni temporizador. Un pedido que la red pierde deja su pantalla en el esqueleto o en «Abriendo tu espacio…» mientras la plataforma espere: en el navegador, sin fin (medido: 90 s sin salida); en iOS, `URLSession` corta a los 60 s y React Query reintenta una vez (`retry: 1`), unos dos minutos. Es la explicación más directa de «a veces tarda muchísimo»: depende de la red, no del código de la pantalla. Además, si la celebración no cargaba, todas las pantallas del anfitrión (`CelebrationScreen`) mostraban el error **sin «Reintentar»**: la única salida era irse.
2. **Las pantallas que la pila deja montadas detrás siguen pidiendo datos.** El `Stack` de Expo Router conserva Inicio, Invitados… detrás de la pantalla actual. La lista y el resumen de invitados sondean cada 2 s mientras la proyección tiene eventos pendientes (y el resumen cada 30 s siempre), la bandeja de avisos cada 30 s y el estado de correos con backoff. Quieto 30 s en Ajustes: **28 pedidos**, todos de pantallas que la persona no ve. En el teléfono eso es batería, datos y CPU de JS compitiendo con la pantalla visible.

Descartado con datos: el arranque ya pide en paralelo (tras el refresh, 4 lecturas salen a la vez: `+898 ms`/`+899 ms`), no hay pedidos duplicados en ningún paso, React Query ya tiene `staleTime` por recurso (`cachePolicy`) y las zonas del anfitrión, proveedor y admin ya se cargan diferidas (M13). Las imágenes del binario iOS suman 2,1 MB en 81 archivos (el mayor, 92 KB): no son el cuello.

## Qué cambió

| Cambio | Archivo |
| --- | --- |
| Plazo por pedido con `AbortController` y carrera contra el temporizador (cubre conexión, cabeceras y cuerpo, y un `fetch` que ignore `signal`): lecturas 15 s, escrituras 30 s, exportaciones CSV 60 s; `timeoutMs` por pedido. Error propio `RequestTimeoutError` (no es `ApiError`: es transitorio, React Query reintenta una vez y **nunca cierra la sesión**). La cancelación de React Query sigue siendo `AbortError`. Sin `DOMException` (Hermes no lo define). | `packages/api-client/src/client.ts`, `errors.ts`, `types.ts` |
| `ScreenActivityProvider`/`useScreenActive`: los hooks que sondean (lista y resumen de invitados, bandeja de avisos, estado de correos) pasan `subscribed: active`. Fuera de vista conservan sus datos pero no sondean ni refrescan al volver al primer plano; al volver a la vista se suscriben y React Query los refresca si están viejos. Sin proveedor, todo cuenta como activo. | `packages/query-hooks/src/screen-activity.ts`, `guest/index.ts`, `guest/email-invitations.ts`, `notification/index.ts` |
| `ScreenFocusGate` en `lazyScreen`: las 58 rutas diferidas siguen el foco del navegador (`useScreenFocused`, la misma señal que ya mueve el foco del lector de pantalla). | `apps/universal/src/platform/screen-focus.tsx`, `lazy-screen.tsx` |
| Si la celebración no carga por una causa pasajera (plazo, sin red, 5xx, 429), `CelebrationScreen` ofrece «Reintentar» (`host.common.retry`, ya existente en es-BO y en-US) con el `ActionButton` secundario existente. Un 403/404 deja solo el mensaje. | `apps/universal/src/host/gate.tsx` |

No cambian colores, tokens, tipografía, barra inferior ni ajustes. Capturas de Inicio sano antes/después: **0 píxeles distintos** a 390 claro, 390 oscuro y 1280 claro; 23 píxeles a 1280 oscuro (antialias).

## Antes / después (mediana de 3 corridas, 300 ms por pedido)

| Escenario | Pantalla útil antes (ms) | después (ms) | Pedidos antes | después |
|---|---|---|---|---|
| Arranque en frío en /inicio | 940 | 903 | 5 | 5 |
| Pestaña Invitados | 407 | 409 | 4 | 3 |
| Vuelve a Inicio | 130 | 138 | 2 | 0 |
| Pestaña Regalos | 382 | 355 | 6 | 4 |
| Vuelve a Invitados | 215 | 262 | 0 | 0 |
| Mi invitación (editor) | 372 | 368 | 3 | 1 |
| Ajustes | 452 | 444 | 2 | 0 |
| Mis celebraciones | 462 | 474 | 5 | 3 |
| Abre la celebración | 192 | 196 | 2 | 1 |
| Vuelve a Regalos | 325 | 188 | 4 | 3 |
| **30 s quieto en Ajustes** | — | — | **28** | **0** |
| Vuelve del fondo (`visibilitychange`) | 219 | 215 | 2 | 0 |
| **Total del recorrido** | | | **63** | **20** |

| Pedido que nunca responde (90 s de espera) | Antes | Después |
|---|---|---|
| Lectura de la celebración en Inicio | Esqueleto sin fin, sin salida | Mensaje + «Reintentar» a los **32,3 s** (15 s + reintento + 15 s) |
| Renovación de sesión al abrir (`/identity/auth/refresh`) | «Abriendo tu espacio…» sin fin | «No pudimos recuperar tu sesión» + «Reintentar» a los **31,2 s** |

Con la red sana los tiempos no cambian (la latencia simulada domina y el arranque ya era paralelo): la mejora es en el caso que el dueño describe, el lento «a veces», y en el trabajo de fondo. Tamaño de JS: web `entry` 2 709 804 → 2 712 234 B (727 717 → 728 561 B gzip, +0,1 %); iOS Hermes `entry.hbc` 7 636 295 → 7 641 273 B (+0,07 %). Sin dependencias nuevas.

Capturas (PNG comprimidos con paleta, 754 KB → 241 KB): `antes-*`/`despues-*` × `inicio`/`colgado` × `390`/`1280` × `light`/`dark`.

## Pruebas que habrían detectado el problema

Cada una falla sin el arreglo (comprobado con `git stash` del código de producción) y pasa con él:

- `packages/api-client/test/timeout.test.ts` (8): pedido colgado → `RequestTimeoutError` exactamente al plazo y `fetch` abortado; no es `ApiError` y no limpia tokens; plazos de escritura y CSV; `fetch` sordo a `signal`; cuerpo que se queda a medias; cancelación del llamador sigue siendo `AbortError`; temporizador limpio al responder y `timeoutMs: 0`; problem+json se sigue leyendo. Sin el arreglo: 7 de 8 fallan.
- `packages/auth/test/restore-timeout.test.ts` (2): con Identity colgado, el arranque nativo conserva la sesión y abre; el web termina en `unavailable` (con «Reintentar»). Sin el arreglo: 2 de 2 fallan (cuelgan).
- `packages/query-hooks/test/screen-activity.test.tsx` (2): fuera de vista, un minuto sin un solo pedido (sin el arreglo: 75), conserva datos y refresca al volver.
- `apps/universal/test/screen-focus.test.tsx` (3): `ScreenFocusGate` sigue foco y desenfoque; toda ruta `lazyScreen` lo aplica (sin el arreglo falla).
- `apps/universal/test/celebration-load-retry.test.tsx` (2): plazo vencido → «Reintentar» → segunda lectura y fin del error; 404 sin botón (sin el arreglo falla).

## Riesgos y lo no probado

- **No probado en iPhone, simulador iOS ni Android** (no disponibles aquí). La exportación iOS compila (Hermes) pero no se ejecutó. `AbortController` existe en React Native; el código no depende de `signal.reason` ni de `DOMException`.
- **No probado contra el backend de TEST**: `dev.doneapp.events` y `api.dev.doneapp.events` devuelven 403 desde el proxy de este entorno. Todo lo medido es contra el contract mock.
- Una renovación de sesión que tarde más de 30 s y aun así se complete del lado del servidor ya no se aprovecha (antes iOS esperaba hasta 60 s). Si Identity rotó el token, el siguiente refresh presentará el anterior. Es un caso extremo; si aparece en TEST, el ajuste es `timeoutMs` propio para `/auth/refresh`, no quitar el plazo.
- Una escritura sin `Idempotency-Key` que venza el plazo puede haberse aplicado; al reintentar la persona, podría duplicarse. Antes ocurría igual al cortar iOS a los 60 s. Las mutaciones de RSVP y reservas ya llevan clave (PF-4).
- Pendiente, fuera de este PR: la lista de invitados sondea cada 2 s sin backoff mientras la proyección tenga eventos pendientes **y la pantalla esté a la vista** (un proyector atascado = 30 pedidos/min). Candidato a backoff como el de `emailStatusPollInterval`.
- Pendiente de registrar en `bugs/catalogo` (RSVPBackend): este agente no escribe en esa rama sin autorización del dueño; el texto propuesto está en el PR.
- Sin axe ni revisión con VoiceOver: el único elemento nuevo es un `ActionButton` existente con etiqueta visible «Reintentar» (rol botón, objetivo ≥ 44 pt según el componente compartido).

## Comandos

Ver el cuerpo del PR para las salidas completas: `corepack yarn install --immutable`, `corepack yarn lint:code`, `corepack yarn harness:validate`, `corepack yarn turbo run lint typecheck test --concurrency=2`, `git diff --check`, `expo export` web e iOS antes y después, y los scripts de medición.
