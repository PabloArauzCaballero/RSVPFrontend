# Mi invitación y Regalos preguntan primero de qué celebración (CA-3)

Rama `fix/celebracion-primero`, desde la oficial `chore/deploy-contabo-coolify` (`d15e96e8`, merge de FE #317). Fuera de carril: corrección de un reporte del dueño. Sin cambio de contrato ni de backend.

## Reporte y decisión

- **Pablo, iPhone, 2026-12-08 (después de FE #317):** «en Mi invitación y Regalos no me deja elegir PRIMERO de qué celebración estamos hablando».
- **Decisión del integrador (2026-12-08):** con dos o más celebraciones no archivadas, **llegar** a «Mi invitación» o «Regalos» desde la barra inferior, el menú lateral o la hoja «Más» muestra primero la elección (`CelebrationChooser`, en el mismo lugar), con la activa marcada «La que estabas viendo» y primera. Elegir abre esa sección para esa celebración y la vuelve activa. Moverse dentro del destino, volver atrás o un enlace con `?c=` explícito no preguntan. Con una sola, entra directo. Una vez dentro, el selector es una barra grande y visible en todas sus subpantallas.

## Por qué Pablo no veía el selector

1. **El build 40 sí contiene FE #317 si se generó del commit `d15e96e8`.** `d15e96e8` es el propio merge de #317 y `git merge-base --is-ancestor 3a8a3774 d15e96e8` (cabeza de #317) sale con 0. Desde la nube no se puede leer EAS (no hay `EXPO_TOKEN` y `eas-build.yml` solo corre con tag o a mano; sus corridas en GitHub son de octubre): que el binario `b222a411` salió de `d15e96e8` y no de un árbol local distinto queda **NOT VERIFIED** (paso en el PR).
2. **Era el diseño de #317, no un fallo nativo.** La regla 2 de #317 hacía que toda sección sin `?c=` tomara la activa recordada: la barra entraba **directo** a la última celebración y nunca preguntaba. El cambio era un botón compacto (`alignSelf: flex-start`, letra de 14 px) en `context`, sobre el título; en el teléfono va dentro del encabezado que se desplaza, así que al bajar en Regalos o en el editor se iba de la pantalla. En el código, `Screen` dibuja `context` igual en web y nativo (`shell.tsx`, `headRow` dentro del `ScrollView` en ancho de teléfono): no hay rama nativa que lo oculte.
3. **Una subpantalla de Mi invitación no tenía selector:** «Personalizar» (`/diseno`) dibuja su propio marco (editor a pantalla completa en web y `EditorFrame` modal en el iPhone) y no usaba `CelebrationScreen`; ahí no había forma de ver ni cambiar la celebración.

## Mecanismo

- `src/host/routes.ts`: `CHOOSE_ON_ARRIVAL = ["gifts", "invitation"]`. `hostNav` arma la dirección **del destino** sin `?c=`; sus pestañas siguen con `?c=`. `choosesOnArrival(route)` dice si una pantalla es de esos destinos.
- `src/host/active-celebration.tsx`: `useRouteCelebration(fromAddress, writeAddress, arrival)` con `arrival: "active" | "choose" | "none"` (antes `activeFallback: boolean`). En `"choose"`, mientras haya más de una para elegir no toma la activa; `choose(id)` guarda la elección **en esa pantalla** (estado de la ruta, que el `Stack` conserva al volver), la vuelve la activa y la escribe en la dirección.
- `src/platform/route.ts`: `useHostRoute({ arrival })` devuelve además `onChooseCelebration`. Las 11 rutas de los dos destinos usan `arrival: "choose"` y lo pasan a su pantalla (`ScreenProps.onChooseCelebration`).
- `src/host/gate.tsx`: la elección marca `active.celebrationId` como «La que estabas viendo»; el selector usa `variant="bar"` en las pantallas de esos destinos.
- `src/host/celebration-switcher.tsx`: `CelebrationChooser({ previous })` la pone primera y `aria-checked`; `CelebrationSwitcher({ variant: "bar" })`: fila a todo el ancho, 56 px, «Celebración», nombre en 2 líneas y «Cambiar»; `CelebrationBarFor` y `CelebrationChooserHere` para el editor de diseño.
- Editor de diseño: barra encima del editor (web) y bajo su barra de navegación en el iPhone (`NativeDesignEditor({ context })`, oculta con el teclado abierto); la elección en el lugar si se abre sin `?c=`.

## REQs, pruebas y resultado

| REQ | Qué | Prueba | Estado |
|---|---|---|---|
| CA-3.1 | A y B, activa A: Regalos desde la barra muestra la elección con A marcada y primera, sin pedir datos de Regalos | `test/celebracion-activa.test.tsx` › «A y B, activa A…»; e2e paso 4 | TESTED (jsdom y Chrome) |
| CA-3.2 | Elegir B muestra Regalos de B, sin otra pantalla, y B queda activa y en la dirección | mismo test; e2e paso 4 | TESTED |
| CA-3.3 | Pasar a Mi invitación vuelve a preguntar, con B (la activa) marcada y primera | «pasar a Mi invitación vuelve a preguntar…»; e2e paso 5 | TESTED |
| CA-3.4 | Dentro de Mi invitación cambiar de pestaña no pregunta; volver atrás tampoco | mismo test; e2e paso 6 (`goBack`) | TESTED |
| CA-3.5 | Con `?c=` explícito no pregunta | «un enlace con ?c= explícito…»; e2e paso 7 | TESTED |
| CA-3.6 | Con una sola celebración no pregunta | «con una sola celebración no pregunta…» | TESTED (jsdom) |
| CA-3.7 | Barra grande «Celebración · nombre · Cambiar» ≥ 44 px en Regalos, Reservas, Contenido y Galería; compacto en Inicio | «dentro, el selector…»; e2e (alto medido ≥ 44) | TESTED |
| CA-3.8 | Solo las 11 rutas de los dos destinos preguntan al llegar | «las rutas de Mi invitación y Regalos piden la elección al llegar (y solo ellas)» | TESTED |
| CA-3.9 | Accesibilidad: `radiogroup` con nombre, radios con nombre y `aria-checked`, botón con nombre que empieza con el texto visible, foco que vuelve | tests jsdom (incluido el de teclado ya existente) y axe en Chrome (pasos 4 y 5, sin críticos ni serios) | TESTED |
| CA-3.10 | Textos en es-BO, en-US y pt-BR | `packages/i18n` (paridad tipada contra es-BO) y test en inglés | TESTED |
| CA-3.11 | iPhone: llegar por la barra pregunta; barra grande visible en Regalos, Mi invitación y «Personalizar» (editor nativo) | — | **NOT VERIFIED** (pasos en el PR) |

Sin el cambio (`git stash` de `src`, `app` y `packages`, dejando solo la prueba nueva), `test/celebracion-activa.test.tsx` da **7 failed | 12 passed (19)**: fallan CA-3.1/3.2, 3.3/3.4, 3.6, 3.7, 3.8 y las dos pruebas viejas que esperaban `?c=` en la dirección del destino. La de `?c=` explícito pasa con y sin el cambio (protege que no se rompa).

Hallazgo de la suite completa: la primera versión de `CelebrationChooserHere` pedía la lista de celebraciones también con el editor de diseño renderizado solo; `test/native-design-editor.test.tsx` › «L4 · sin celebración elegida» lo detectó y `be00e19a` lo limita al marco del anfitrión. En esa misma primera corrida fallaron por tiempo, bajo carga, `test/guests.test.tsx` › C19 y dos pruebas de `packages/design-editor` (`basic.test.tsx:95`, `canvas-ui.test.tsx:82`, «Test timed out in 5000ms»); este PR no toca esos archivos, pasan solas y en la segunda corrida completa (33/33). Quedan registradas como L39 en `bugs/catalogo`.

Capturas (Chrome real, 390×844, claro y oscuro, mock de contratos): `docs/progress/evidence/celebracion-primero/`.

## No verificado

- iPhone y Android (solo web en Chromium). Build 40: el commit de origen del binario en EAS.
- Backend real o TEST (el recorrido usa el mock de contratos).
- 360/768/1280 px y la puerta visual completa de macOS (`test:visual`): el cambio toca `host/gate.tsx`, pieza compartida, así que **Claude en el Mac** corre la puerta completa antes de fusionar. Las referencias visuales usan una sola celebración (`visual-fixtures.ts`), así que el selector no aparece en ellas; se espera que ninguna cambie.
