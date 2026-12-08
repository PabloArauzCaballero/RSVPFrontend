<!-- Cuerpo de este PR (fix/celebracion-primero) para pegar en GitHub (el proxy rompe las <img>). Un commit no puede contener su propio sha: la evidencia es del árbol de `be00e19a` (código final); el commit que agrega este archivo solo toca documentación. -->

## Qué cambia y por qué

Corrige: CA-3 (fila nueva en `bugs/catalogo`, PR BE aparte). Severidad **A** (reporte del dueño en el iPhone; misma familia que CA-1).

Reporte de Pablo (iPhone, 2026-12-08, después de FE #317): «en Mi invitación y Regalos no me deja elegir PRIMERO de qué celebración estamos hablando».

Decisión del integrador, implementada:

1. Con **dos o más** celebraciones no archivadas, **llegar** a «Mi invitación» (Contenido, Galería, Idiomas, Estilo, Personalizar, Vista previa) o a «Regalos» (Mi lista, Reservas, catálogo/proveedores/externo) desde la barra inferior, el menú lateral o la hoja «Más» muestra **primero** la elección de celebración (`CelebrationChooser`, en el mismo lugar), con la activa marcada «La que estabas viendo» y **primera**. Elegir abre esa sección para esa celebración y la vuelve la activa.
2. Moverse **dentro** del destino (pestañas, subpantallas), **volver atrás** o un enlace con **`?c=` explícito** (compartido, aviso, tarjeta de la celebración) **no** pregunta. Con **una** sola celebración, entra directo.
3. Una vez dentro, el selector es una **barra grande** a todo el ancho («Celebración», el nombre en 2 líneas y «Cambiar», 56 px de alto) en **todas** las pantallas de los dos destinos, en web y nativo, incluido el editor «Personalizar» (`/diseno`), que antes no tenía selector. El resto de secciones conserva el botón compacto.
4. Textos nuevos en es-BO, en-US y pt-BR (`hostCelebration.chooser.previous`, `hostCelebration.bar.{label,change}`).

**Mecanismo (sin banderas globales):**

- `src/host/routes.ts`: `CHOOSE_ON_ARRIVAL = ["gifts", "invitation"]`. `hostNav` arma la dirección **del destino** sin `?c=`; sus **pestañas** siguen con `?c=`. Una dirección sin `?c=` es, por definición, una **llegada**; con `?c=`, navegación interna o enlace explícito.
- `src/host/active-celebration.tsx`: `useRouteCelebration(..., arrival)` con `arrival: "active" | "choose" | "none"` (reemplaza `activeFallback: boolean`). En `"choose"` no toma la activa mientras haya más de una para elegir. `choose(id)` guarda la elección **en esa pantalla** (estado local de la ruta, que el `Stack` conserva al volver), la vuelve la activa y la escribe en la dirección (`router.setParams`): recargar o volver atrás no pregunta otra vez.
- `src/platform/route.ts`: `useHostRoute({ arrival })` devuelve `onChooseCelebration`. Las 11 rutas de los dos destinos usan `arrival: "choose"` y lo pasan a su pantalla (`ScreenProps.onChooseCelebration`). Una prueba lee `app/(host)` y exige exactamente esas 11.
- `src/host/gate.tsx` y `celebration-switcher.tsx`: elección con `previous`; `CelebrationSwitcher({ variant: "bar" })` según `choosesOnArrival(current)`; `CelebrationBarFor`/`CelebrationChooserHere` para el editor de diseño (web: encima del editor; iPhone: bajo su barra de navegación, oculta con el teclado abierto).

Fuera de carril: corrección de un reporte del dueño. Sin cambio de contrato ni de backend. Decisión en `docs/progress/DECISIONS.md` y evidencia en `docs/progress/celebracion-primero.md`.

**Commits:** `4ae415a9` (el cambio, pruebas y evidencia), `be00e19a` (la elección del editor de diseño solo dentro del marco: lo pidió la prueba L4 de `native-design-editor.test.tsx`) y el último, solo documentación (este archivo y la nota de la suite).

## Por qué Pablo no veía el selector (build iOS 40, EAS `b222a411`)

- **El build:** `d15e96e8` es el propio merge de FE #317, y `git merge-base --is-ancestor 3a8a3774 d15e96e8` (cabeza de #317) sale con 0. Si el binario se generó de ese commit, **contiene #317**. Desde la nube no se puede leer EAS (sin `EXPO_TOKEN`; `eas-build.yml` solo corre con tag o a mano y sus corridas en GitHub son de octubre), así que el commit real del binario queda **NOT VERIFIED** (paso 1 abajo).
- **La causa fue el diseño de #317, no un fallo nativo.** Su regla 2 hacía que toda sección sin `?c=` tomara la activa recordada: la barra entraba **directo** a la última celebración y nunca preguntaba. El cambio era un botón compacto (14 px, `alignSelf: flex-start`) sobre el título, dentro del encabezado que se desplaza: al bajar en Regalos o en el editor se iba de la pantalla. En el código, `Screen` dibuja `context` igual en web y nativo (`shell.tsx`, `headRow` dentro del `ScrollView` en ancho de teléfono): no hay rama nativa que lo oculte.
- **Faltaba en una subpantalla:** «Personalizar» (`/diseno`) dibuja su propio marco (editor a pantalla completa en web; `EditorFrame` modal en el iPhone) y no usaba `CelebrationScreen`, así que ahí no había forma de ver ni cambiar la celebración.

## Causa raíz y solución de largo plazo

- **Causa raíz (no el síntoma):** la ruta no distinguía «llegar a un destino» de «moverse dentro de él»: `hostNav` ponía la celebración activa en **todas** las direcciones, incluidas las de los destinos, y toda ruta sin `?c=` tomaba la activa. No había un momento en que la app preguntara. El selector, además, era chico y faltaba en el editor de diseño.
- **Por qué es definitiva y no un parche:** la distinción vive en la **dirección** (con o sin `?c=`), que ya era la fuente de verdad de la celebración de cada pantalla, y en una regla declarada por ruta (`arrival`). No hay estado global nuevo ni banderas mutables: la elección queda en la pantalla que la hizo y en su dirección. La lista de rutas que preguntan está fijada por una prueba.
- **10× carga, datos y usuarios:** sin peticiones nuevas (la elección usa la misma lista `GET /celebrations` en caché); mientras se elige no se pide nada de Regalos ni del editor (lo comprueban jsdom y Chrome). Con muchas celebraciones la elección es una lista desplazable de radios.
- **Dependientes revisados y probados:** todas las rutas de `app/(host)` (`arrival` por defecto `"active"`, sin cambio para Inicio, Invitados, Ajustes, Perfil); alta y pantallas de cuenta pasan de `activeFallback: false` a `arrival: "none"`; marco de carga (`lazy-screen.tsx`); editor de diseño web y nativo (la prueba L4 exige que, renderizado solo, no pida nada al servidor). Suite completa del monorepo en verde.
- **Cómo se observa un fallo y quién lo mantiene:** carril del anfitrión (app universal). `test/celebracion-activa.test.tsx` y `e2e/celebracion-activa.spec.ts` fallan si la barra vuelve a entrar directo, si una pestaña pregunta o si la barra grande desaparece.
- **Prueba nueva que habría detectado el problema original:** sí. Sin el cambio (`git stash` de `src`, `app` y `packages`, dejando solo la prueba), `test/celebracion-activa.test.tsx` da **7 failed | 12 passed (19)**.

## Evidencia de regresión

Árbol de `be00e19a`, 2026-12-08, Linux (nube), Node v22, `yarn install --immutable`.

```
yarn lint                                        → exit 0 (eslint . --max-warnings 0 y turbo lint: 19 successful, 19 total)
yarn lint:code                                   → exit 0
yarn typecheck                                   → exit 0 (Tasks: 19 successful, 19 total; sin apps/universal/.expo, ver CA-2)
yarn build                                       → exit 0 (Tasks: 19 successful, 19 total)
yarn workspace @rsvp/contracts check:generated   → exit 0 (8 contratos verificados en RSVPBackend@9f40568c7a38; este PR no toca contratos)
yarn harness:validate                            → exit 0 («Harness frontend: 28 carriles, 61 skills y recarga por prompt válidos.»)
gitleaks 8.24.3 git --log-opts=origin/chore/deploy-contabo-coolify..HEAD --redact → no leaks found (exit 0)

yarn test --continue (monorepo)                  → exit 0, Tasks: 33 successful, 33 total
  @rsvp/universal       Tests 2157 passed | 1 skipped (2158)
  @rsvp/design-editor   Tests 535 passed (535)
  @rsvp/i18n            Tests 89 passed (89)
  @rsvp/ui 661 · celebration-theme 3879 · query-hooks 425 · seo-web 491 · forms 243 · auth 133 (+3 skipped) · resto en verde
  (los skipped ya estaban en la oficial; este PR no agrega ninguno)

apps/universal: npx vitest run test/celebracion-activa.test.tsx → 19 passed (19)
  sin el cambio (solo la prueba nueva)                         → 7 failed | 12 passed (19)

Playwright, Google Chrome for Testing 158.0.8127.88 (/usr/bin/google-chrome) contra el mock de contratos, 390×844 claro y oscuro:
  STATES_PORT=41391 MOCK_PORT=41392 SITE_PORT=41393 CHROMIUM_PATH=/usr/bin/google-chrome \
  STATES_EVIDENCE_DIR=../../docs/progress/evidence/celebracion-primero npx playwright test -c playwright.celebracion.config.ts --trace off
  → 4 passed (40.7s); axe sin críticos ni serios en la elección y en la barra grande
```

**Suite completa, primera corrida (antes de `be00e19a`):** falló `native-design-editor.test.tsx` › «L4 · sin celebración elegida» (real, corregido en `be00e19a`) y, por tiempo bajo carga, `guests.test.tsx` › C19 y `packages/design-editor` `basic.test.tsx:95` y `canvas-ui.test.tsx:82` («Test timed out in 5000ms»). Este PR no toca esos tres; pasan solos y en la segunda corrida completa. Registrados como **L39** en `bugs/catalogo` (no se reintentaron ni se subió el tiempo).

Pruebas nuevas (jsdom, rutas reales dentro de un `Stack`) en `test/celebracion-activa.test.tsx`:

| REQ | Prueba | Resultado |
|---|---|---|
| CA-3.1/3.2 | «A y B, activa A: Regalos desde la barra muestra la elección con A marcada y primera; elegir B abre Regalos de B y B queda activa» (la API lista B primero; no se pide nada de Regalos antes de elegir) | PASS |
| CA-3.3/3.4 | «pasar a Mi invitación vuelve a preguntar (con B, la activa, marcada); dentro de Mi invitación cambiar de pestaña no pregunta; volver atrás tampoco» | PASS |
| CA-3.5 | «un enlace con ?c= explícito … abre directo, aunque la activa sea otra» (Regalos y Reservas) | PASS (también en la oficial: no-regresión) |
| CA-3.6 | «con una sola celebración no pregunta: Regalos y Mi invitación desde la barra entran directo» | PASS |
| CA-3.7 | «dentro, el selector … es una barra grande con «Celebración», el nombre y «Cambiar»; en las demás secciones sigue el botón compacto» (Regalos, Reservas, Contenido, Galería; Inicio compacto) | PASS |
| CA-3.8 | «las rutas de Mi invitación y Regalos piden la elección al llegar (y solo ellas)» | PASS |

Pruebas existentes ajustadas a la decisión, **sin quitar aserciones**: la primera ahora confirma A en la elección antes de seguir y mantiene «ninguna petición de B» y «todo enlace del marco con `c=c-a`» (los dos destinos que preguntan se excluyen de esa lista porque, por diseño, no llevan `?c=`; sus pestañas sí se comprueban); la de pantallas de cuenta comprueba Inicio, Invitados y las pestañas de Regalos con `c=c-a` y la entrada de Regalos sin `?c=`; la de «sección sin `?c=` toma la activa» usa Inicio (Regalos ahora pregunta, cubierto arriba). El e2e agrega los pasos 4 a 7 (pregunta en Regalos con A marcada, barra grande ≥ 44 px, pregunta en Mi invitación con B marcada, pestaña Galería y `goBack` sin preguntar, `?c=` explícito directo) y el paso 8 recarga Inicio sin `?c=`.

Capturas (Chrome real, 390×844): `docs/progress/evidence/celebracion-primero/` en la rama (el proxy rompe las `<img>`):
- `4-regalos-pregunta-primero-{claro,oscuro}.png`: la elección al llegar a Regalos, A «La que estabas viendo» primera.
- `5-regalos-de-B-barra-{claro,oscuro}.png`: Regalos de B con la barra grande.
- `6-mi-invitacion-pregunta-{claro,oscuro}.png`: Mi invitación vuelve a preguntar, B marcada.
- `7-mi-invitacion-de-B-{claro,oscuro}.png`: Mi invitación de B con la barra grande.
- `1`–`3`: elección sin nada recordado, Regalos de B y el diálogo del selector.

**Accesibilidad:** la elección es un `radiogroup` con nombre («¿En qué celebración quieres seguir?»), cada opción un `radio` con el nombre de la celebración y `aria-checked`, «La que estabas viendo» como texto visible y como pista. La barra es un `button` cuyo nombre empieza con el texto visible y contiene «Cambiar» (WCAG 2.5.3), con `aria-haspopup="dialog"`, `aria-expanded` y foco que vuelve al cerrar (prueba de teclado existente: Enter abre, Escape cierra). Objetivos ≥ 44 px medidos en Chrome (opciones y barra). axe sin críticos ni serios. **Movimiento:** no se agrega animación (el diálogo conserva su `fade` ya existente con movimiento reducido); `rsvp-motion-design`: N/A.

- [x] Revisé el diff completo: sin artefactos, secretos, datos personales ni archivos ajenos al propósito.
- [x] Lint, typecheck, build, validación de contratos, `harness:validate` y gitleaks pasan (código de salida 0).
- [ ] Pruebas del área y de los consumidores/vecinos pasan, con integración contra servicios reales y no solo mocks. **Suite completa en verde; integración solo contra el mock de contratos (sin backend real desde la nube).**
- [ ] Probé en un entorno real (Playwright con Chrome real contra el backend real). **Chrome real contra el mock de contratos; backend real/TEST: NOT VERIFIED.**
- [x] Probé casos negativos y de frontera: una sola celebración, `?c=` explícito, recordada que ya no existe, otra cuenta, volver atrás, editor renderizado solo.
- [ ] Frontend: 360/768/1280, claro/oscuro, es-BO/en-US, axe y comparación visual. **Hecho: 390×844 claro/oscuro, es-BO (Chrome) y en-US (jsdom), axe. Pendiente: 360/768/1280 y la puerta visual completa en macOS.**
- [x] Contratos compatibles (no se tocan); sin migraciones.
- [x] No debilité aserciones, no añadí skip/only, ignores, TODO ni soluciones temporales.
- [x] Registré evidencia y decisiones en `docs/progress/` y no afirmo un nivel de verificación que no observé.

## Reversión

- `git revert` de los commits de este PR. No hay datos ni contratos que revertir: lo único que se guarda en el dispositivo sigue siendo el id de la celebración activa de FE #317, con la misma clave. Al revertir, la barra vuelve a entrar directo a la activa.

## Lista específica del carril (previa a esta puerta)

## Carril y alcance

- Carril `FNN` o motivo de cambio fuera de carril: fuera de carril, reporte del dueño (CA-3), sobre CA-1 / FE #317.
- REQs, pantallas y plataformas afectadas: CA-3.1 a CA-3.11 (`docs/progress/celebracion-primero.md`). Anfitrión: Mi invitación (Contenido, Galería, Idiomas, Estilo, Personalizar, Vista previa) y Regalos (Mi lista, Reservas, agregar regalo). Web, iOS y Android (mismo código; solo web verificado).

### Evidencia obligatoria

- [x] Apliqué `AGENTS.md`, `$rsvp-frontend-lane` (no aplica: fuera de carril) y `docs/engineering/convenciones.md`.
- [x] Apliqué `$rsvp-frontend-visual-proof` (capturas 390×844 claro/oscuro; la puerta completa de macOS queda para el Mac).
- [x] Recargué el catálogo y apliqué `$rsvp-evidence`; usé `$rsvp-accessible-states` y `$rsvp-motion-design` (N/A: sin animación nueva).
- [x] Registré por REQ `PASS` o `NOT VERIFIED`, con comando/artefacto y resultado observado.
- [x] Verifiqué estados de carga (espera de la lista), vacío (sin celebraciones: «Crear una celebración»), error (reintentar) y éxito.
- [x] Revisé i18n (es-BO, en-US, pt-BR) y accesibilidad. Zona horaria y `/r/{listingId}`: no aplican.
- [x] Distinguí evidencia web (Chrome y jsdom) de iOS, Android y backend real (no verificados).

Comandos ejecutados y resultados: arriba, en «Evidencia de regresión».

Bloqueos y verificación pendiente (**NOT VERIFIED**, pasos exactos):

1. **Build 40:** en expo.dev › proyecto › Builds › `b222a411`, comprobar que «Commit» es `d15e96e8` (o un descendiente). Si es anterior, el iPhone no tenía #317.
2. **iPhone (TestFlight con este PR), cuenta con 2 celebraciones A y B, abierta A en Inicio:** tocar «Regalos» en la barra inferior → aparece «¿En qué celebración quieres seguir?» con A primera, marcada y «La que estabas viendo». Tocar B → Regalos de B con la barra «Celebración · B · Cambiar» arriba. Tocar «Mi invitación» → vuelve a preguntar con B marcada; elegir B. Tocar la pestaña «Galería» → no pregunta. Gesto de volver (borde izquierdo) dos veces → Contenido y Regalos de B, sin preguntar. Desplazarse hacia abajo en Regalos: la barra se va con el encabezado (igual que el título). Abrir «Personalizar»: la barra «Celebración · B · Cambiar» bajo «Atrás»; se oculta al abrir el teclado. VoiceOver: la barra se lee «B, celebración que estás viendo. Cambiar de celebración, botón»; las opciones, «A, botón de opción, seleccionado, La que estabas viendo». Letra grande (Ajustes › Accesibilidad › Texto más grande, máximo): la barra crece sin cortar «Cambiar».
3. **Cuenta con una sola celebración:** tocar Regalos y Mi invitación entra directo, sin elección ni barra.
4. **Android:** los mismos pasos 2 y 3 con el botón atrás del sistema.
5. **Backend real o TEST:** el mismo recorrido contra `GET /celebrations` real.
6. **macOS (Claude en el Mac):** puerta visual completa (`CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --trace off`), porque cambia `host/gate.tsx`. Las referencias usan una sola celebración (`visual-fixtures.ts`), así que no se espera ninguna diferencia; 360/768/1280.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01PRq4RgrrWbik1zMGcEsQyx
