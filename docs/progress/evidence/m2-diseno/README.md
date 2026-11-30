# M2 · Diseño móvil del anfitrión — evidencia

Fecha: 2026-11-30. Rama `feat/m2-diseno-movil` sobre `chore/deploy-contabo-coolify` (`0ff83288`).

## Cómo se tomaron las capturas

- Superficie: **Expo web** (`expo start --web --offline`, puerto 8310) con sesión de anfitrión simulada y el **mock de contrato** `apps/universal/scripts/visual-mock.ts` (puerto 28300), igual que la compuerta visual del repo. **No** es el backend real ni TEST, y **no** es iOS ni Android.
- Navegador: Chromium de Playwright, `deviceScaleFactor: 1`, `locale: es-BO`, `reducedMotion: reduce`.
- Tamaños: 390×844 (teléfono) y 1280×900 (escritorio), claro y oscuro. Las `*-completa.png` alargan el viewport hasta el alto del contenido desplazable para ver la pantalla entera (la barra fija queda abajo).
- Comprobaciones extra: 360 y 768 px sin scroll horizontal de página; axe WCAG 2.1 A/AA sin críticos ni serios en 7 pantallas × 2 anchos × 2 esquemas.
- PNG comprimidos con `sharp` (paleta, calidad 80).

Carpetas: `antes/` (base `0ff83288`) y `despues/` (esta rama). Nombre: `<pantalla>-<antes|despues>-<ancho>-<claro|oscuro>[-completa].png`.

## Problemas encontrados (antes, 390 px) y qué se hizo

| Pantalla | Problema observado | Cambio | Pasadas |
|---|---|---|---|
| Todas las tarjetas del anfitrión | 32 px de relleno interior en un teléfono de 390 px: líneas cortas partidas (la fecha en dos líneas, «Sin / responder») y tarjetas que parecen vacías | `useStyles()` ahora da una hoja por esquema **y** tamaño: `card` usa 20 px / gap 16 por debajo de 600 px (`COMPACT_BELOW`) y 32 px / 20 desde 600 px. Nuevo `useCompact()` | 1 |
| Inicio | Tarjeta del siguiente paso, la del evento y las cuatro cifras con 24–32 px de relleno y título de 30 px; la fecha se partía | Relleno 20/16 px, título 24 px y cifras 36 px en teléfono; ritmo de 16 px entre bloques. La acción sigue siendo una sola (la barra fija) | 1 y 2 (revisión de la duplicación tarjeta/acción: se mantiene por diseño, la tarjeta explica y la barra actúa) |
| Mis celebraciones | Cuatro botones apilados 2×2 en cada tarjeta; el aviso de totales fallidos era una frase suelta sobre un botón suelto | Tarjeta: «Abrir» (primario) + «Personalizar» + menú «⋯» con Duplicar y Archivar. Archivadas: Abrir + Restaurar. El aviso de totales es una franja con borde, como el de «Deshacer» | 1 y 2 |
| Invitados | «Enviar» de cada fila medía 37×44 px (objetivo táctil < 44); filas de 156 px; «Todos los grupos» cortado a media letra | `TextAction` con `minWidth: 44`. Fila en teléfono: margen 16, avatar 40, y la respuesta y «Enviar» en una sola línea bajo el nombre (156 → 120 px). Filtros: una sola fila (lo exige `e2e/gestion-filtros-layout.spec.ts`) y la opción larga termina en «…» (`FilterSelect`) | 1, 2 y 3 (ver ronda 3: el apilado de la ronda 1 rompía esa puerta de geometría) |
| Regalos | Cuatro cifras en una fila partían palabras: «Disponibl/es», «Reserva/dos» | Con cuatro cifras en teléfono van 2×2; con tres siguen en una fila. «Lista de regalos» y «Quién ve quién reservó» pasan a tarjetas propias en vez de títulos pegados a la lista | 1 y 2 |
| Mi invitación (editor) | En el acordeón del teléfono la parte abierta y sus campos no se leían como un bloque; campos desplazados 8 px respecto a los títulos | La parte abierta es un bloque con borde que contiene su fila y sus campos, con 12 px de margen alineado a la fila | 1 y 2 (fecha y hora quedan apiladas por el ancho: más cómodas al tacto) |
| Publicar | El enlace a compartir era una línea de texto más; la vista de WhatsApp tenía ancho fijo de 320 px | El enlace va en una caja propia (fondo apagado, seleccionable). La tarjeta de WhatsApp ocupa el ancho disponible hasta 320 px y la imagen conserva su proporción | 1 y 2 |
| Onboarding (pasos 1–3) | Revisado a 390 claro/oscuro: sin desbordes, objetivos ≥ 44 px, una acción principal fija | Sin cambio propio; hereda el relleno de tarjeta compacto | 2 revisiones, 0 cambios |

## Ronda 2 (revisión de PR #259, 2026-11-30)

| Hallazgo de la revisión | Qué se hizo | Prueba |
|---|---|---|
| 1 · `useStyles()` cambia `styles.card` de todas las superficies (admin, proveedor, cuenta de M3, editor de M4) y cada consumidor se suscribía a `useWindowDimensions()` | `useCompact()` lee un booleano con `useSyncExternalStore` sobre `Dimensions`: solo vuelve a pintar al **cruzar** 600 px. Impacto declarado en el PR para M1, M3 y M4 | Sonda en `m2-phone-rhythm.test.tsx`: 4 redimensionados sin cruzar = 0 renders extra; cruzar = 1. Con `useWindowDimensions` (mutación) son 5 de más y la prueba falla (`expected 6 to be 1`) |
| 2 · A 1280 las tarjetas de cierre y visibilidad terminaban ~145 px antes que la lista | Sin `maxWidth: 720` en la tarjeta: mismo ancho que la lista; el texto interior conserva su medida | `gift-closure-card` sin `max-width: 720px`; captura `regalos-despues-1280-*` |
| 3 · Faltaban pruebas de cifras 2×2, filtros apilados, bloque del editor y WhatsApp fluido; aserción tautológica | Pruebas nuevas para cada una; se quitó `expect(COMPACT_BELOW).toBe(600)` | 9 pruebas; mutación `half = false` falla (`expected '0px' to be '40%'`) |
| 4 · La fila «recién llegada» no coincidía con las filas reales en teléfono | Mismo margen (16 px) y avatar (40 px) que `GuestRow` por debajo de 480 px | Revisión visual; sin prueba de píxel |
| 5 · El comentario de la franja de totales no coincidía con lo que se ve a 390 px | Comentario corregido (el reintento va debajo del texto en teléfono) | — |
| 6 · «Enviar» en una línea propia por fila; «5 confirmó» | Ronda 3: «Enviar» ya comparte línea con la respuesta (fila de 120 px). Quitarlo de la fila sigue siendo decisión del dueño; la propuesta está en el cuerpo del PR, sección «Decisiones para el dueño» | `m2-phone-rhythm.test.tsx` (línea combinada) |
| 7 · Tarjeta «Revisa 2 solicitudes» + barra fija | **No cambiado**: decisión del dueño | — |

## Ronda 3 (segunda revisión de PR #259, 2026-11-30)

- **Regresión propia encontrada y corregida:** las rondas 1 y 2 apilaban los filtros de Invitados por debajo de 480 px, y eso rompía la puerta de geometría `e2e/gestion-filtros-layout.spec.ts` (filtros en una fila a 360 y 390 px). No la había corrido. Con `8073ea2f`: 2 fallos (`Expected: < 2, Received: 56`). Con esta ronda: 2/2. Comando: `CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome VISUAL_REUSE_SERVERS=1 npx playwright test --project=gestion-layout --trace off`. «Todos los grupos» ya no se corta a media letra: termina en «…» (`text-overflow: ellipsis` en `FilterSelect`; en nativo, `numberOfLines={1}`).
- **Densidad de Invitados a 390×844 (medida en el DOM):** el marco común (título, intro y pestañas, `shell.tsx`) llega a y=252; la barra fija empieza en y=710; quedan 458 px. Filas: 156 → 120 px (respuesta y «Enviar» en una línea). Primer invitado: y=593 → y=537. Se ve 1 fila completa y el comienzo de la 2.ª (antes, el comienzo de la 1.ª). **El objetivo de 4 invitados visibles no se alcanza dentro de M2**: aun sin ningún control sobre la lista, 4 × 120 = 480 px > 458 px. Requiere compactar el encabezado común (shell, coordinar con M3) o un modo lista sin intro; propuesta en el PR.
- **Fila «recién llegada»:** misma estructura que una fila real con pie (línea de 44 px bajo el nombre con el chip «Apareciendo…»), sin `minHeight` fijo cuando el envío por correo está activo. El esqueleto (84 px) no cambió.
- **Pruebas:** el ancho de las tarjetas de Regalos se prueba en las dos tarjetas y en las dos ramas (con y sin regalos); la línea combinada respuesta + «Enviar» y el `ellipsis` de los filtros tienen prueba. Mutaciones: `maxWidth: 720` en la tarjeta de visibilidad sin regalos → falla; sin la línea combinada → falla (`expected 'column' to be 'row'`).

Movimiento: no se añadió ni cambió ninguna animación (`rsvp-motion-design`: N/A). Las entradas existentes (`Enter`, `Stagger`) se mantienen.

## Verificación ejecutada (2026-11-30, Linux, Node 22)

| Comando | Resultado |
|---|---|
| `corepack yarn install --immutable` | exit 0 |
| `corepack yarn lint` | exit 0 (19/19 tareas) |
| `corepack yarn typecheck` | exit 0 (19/19 tareas) |
| `npx vitest run` en `apps/universal` | exit 0 · 111 archivos, 1513 pruebas pasan, 1 omitida (preexistente). Ronda 2: 1520 pasan, 1 omitida |
| `npx vitest run test/m2-phone-rhythm.test.tsx` | 2/2; con `minWidth` quitado la prueba falla (`expected '0px' to be '44px'`), restaurado vuelve a pasar |
| `corepack yarn harness:validate` | exit 0 |
| axe (`@axe-core/playwright`, wcag2a/aa, 21a/aa) | 28 combinaciones sin críticos ni serios |

Nota sobre typecheck: con un `expo start` local abierto, `.expo/types/router.d.ts` (ignorado por git) se regenera y `src/push/lifecycle.tsx:73` da TS2345. Sin ese archivo generado, `tsc` sale con 0 en esta rama y en la base. No es un cambio de esta rama.

## Lo que NO se probó

- **iOS (TestFlight build 26) y Android**: no hay simulador ni dispositivo en este entorno. Safe areas, teclado sobre campos y VoiceOver/TalkBack **no verificados** en nativo. Los cambios usan solo `View`/`Text`/estilos compartidos, sin APIs por plataforma.
- **Backend real / TEST** (`dev.doneapp.events`): no se recorrió; todo contra el mock de contrato.
- **Compuerta visual** `test:visual`: sus líneas base son de macOS (`docs/runbooks/visual-baselines.md`); en Linux no son comparables. Las pantallas tocadas cambian a 390 px y **hay que regenerar las líneas base en macOS** y revisarlas en el PR.
- en-US: se revisó el código (no se añadió texto nuevo); las capturas son en es-BO.

## Hallazgos fuera de M2 (no corregidos)

- La tira de pestañas de sección (`src/host/shell.tsx`) corta etiquetas en teléfono («Est…», «Modos de co…») y depende de desplazarse: es del shell, terreno de M3.
- El mock visual no sirve `GET /guests/celebrations/summary` ni `/gifts/celebrations/summary`: «Mis celebraciones» muestra siempre «No pudimos cargar los totales» en las capturas (también en las líneas base existentes).
- «Reintentar vista previa» midió 221×43 px (redondeado) en la vista previa sin servidor del sitio; no se pudo medir dentro del marco.
