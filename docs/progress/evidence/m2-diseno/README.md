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
| Invitados | «Enviar» de cada fila medía 37×44 px (objetivo táctil < 44); filas con 24 px de margen y el pie lejos del nombre; «Todos los grupos» cortado | `TextAction` con `minWidth: 44`. Fila en teléfono: margen 16, avatar 40, el pie pegado al texto y alineado con él. Filtros: en < 480 px cada selector ocupa todo el ancho (un `<select>` nativo mide lo que su opción más larga) | 1 y 2 (en la 2 se probó dar el resto del ancho al de grupos: seguía cortado, se apilaron) |
| Regalos | Cuatro cifras en una fila partían palabras: «Disponibl/es», «Reserva/dos» | Con cuatro cifras en teléfono van 2×2; con tres siguen en una fila. «Lista de regalos» y «Quién ve quién reservó» pasan a tarjetas propias en vez de títulos pegados a la lista | 1 y 2 |
| Mi invitación (editor) | En el acordeón del teléfono la parte abierta y sus campos no se leían como un bloque; campos desplazados 8 px respecto a los títulos | La parte abierta es un bloque con borde que contiene su fila y sus campos, con 12 px de margen alineado a la fila | 1 y 2 (fecha y hora quedan apiladas por el ancho: más cómodas al tacto) |
| Publicar | El enlace a compartir era una línea de texto más; la vista de WhatsApp tenía ancho fijo de 320 px | El enlace va en una caja propia (fondo apagado, seleccionable). La tarjeta de WhatsApp ocupa el ancho disponible hasta 320 px y la imagen conserva su proporción | 1 y 2 |
| Onboarding (pasos 1–3) | Revisado a 390 claro/oscuro: sin desbordes, objetivos ≥ 44 px, una acción principal fija | Sin cambio propio; hereda el relleno de tarjeta compacto | 2 revisiones, 0 cambios |

Movimiento: no se añadió ni cambió ninguna animación (`rsvp-motion-design`: N/A). Las entradas existentes (`Enter`, `Stagger`) se mantienen.

## Verificación ejecutada (2026-11-30, Linux, Node 22)

| Comando | Resultado |
|---|---|
| `corepack yarn install --immutable` | exit 0 |
| `corepack yarn lint` | exit 0 (19/19 tareas) |
| `corepack yarn typecheck` | exit 0 (19/19 tareas) |
| `npx vitest run` en `apps/universal` | exit 0 · 111 archivos, 1513 pruebas pasan, 1 omitida (preexistente) |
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
