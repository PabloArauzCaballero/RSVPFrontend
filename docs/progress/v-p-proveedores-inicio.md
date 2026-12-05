# V-P · Proveedores en Inicio del anfitrión (V16–V22)

Plan visual 04-12 (issue #288). Rama `fix/v-p-proveedores-inicio`, sale de `chore/deploy-contabo-coolify` (`a022252e`). Fecha: 2026-12-04. **Al día con la oficial `4bc2f93b`** (FE #289 y FE #291 ya fusionados) por merge en `984a59d0` (2026-12-05). Copia de contratos en `40f14d20` (provider-catalog 3.18.1).

## Qué se vio en la captura de Pablo

En Inicio, la tarjeta «Proveedores para tu evento» tenía tarjetas de categoría de alto desigual, nada indicaba que la fila se desliza, «Ver todos los proveedores» y «Mis cotizaciones» eran palabras subrayadas, no había ningún proveedor con foto y, cuando la ciudad no tenía proveedores, había que tocar «Ver en todo el país» para ver algo. Encima, la tarjeta «Cómo vas» decía «Cuando agregues invitados verás aquí quién responde» junto a «Aún no hay datos procesados · Actualizar», que no tiene sentido sin invitados.

## Backend: BE #223 (provider-catalog 3.18.1), fusionado (`40f14d20`) y desplegado en TEST el 2026-12-05

Decisión 3 de Pablo (2026-12-04, #288): la foto de una oferta es solo una portada subida como archivo. Hasta 3.17.0 el catálogo devolvía, cuando no había portada subida, la dirección escrita a mano guardada antes de las subidas, y la app no puede distinguirla. **BE #223** (`fix/v-p-solo-fotos-subidas`) hace que ninguna lectura la devuelva (búsqueda en todas sus vistas, `view=host` incluida; `GET /listings`; `GET /listings/{id}`; ofertas del dueño). No se borra nada en la base. Contrato **3.18.1**, compatible (solo descripciones). **Fusionado** (`40f14d20`, después de BE #218) y desplegado en TEST el 2026-12-05. La copia de contratos de este PR está en `40f14d20`.

Lo demás ya lo daba 3.17.0 (BE #213): categorías con conteo por ciudad y sin las vacías, y una tarjeta por proveedor con `sponsored`, `imageUrl`, `category` y `city`, `pageSize` de 1 a 50.

## Cambios en el frontend

| ID | Qué cambia | Dónde |
|---|---|---|
| V16 | Todas las tarjetas de categoría tienen el mismo ancho y el mismo alto; el nombre ocupa siempre dos líneas como máximo, centrado bajo la imagen, y el conteo queda a la misma altura en todas. | `apps/universal/src/host/providers/home-section.tsx` (`CategoryCard`) |
| V17 | El ancho de las tarjetas se calcula con el espacio disponible para que siempre se vea un 40 % de la siguiente (`peekCardWidth`). A 390 pt: 2 tarjetas enteras de 126 pt y un trozo de la tercera. Lo mismo en la fila de destacados. **Cada tarjeta** lleva la pista «Desliza para ver más»: en web, `aria-describedby` a un texto oculto (el navegador la lee como descripción); en iOS y Android, `accessibilityHint` en la tarjeta (VoiceOver y TalkBack leen la pista del elemento enfocado; en la lista, que no es elemento accesible, no se leía). | `home-section.tsx` |
| V18 | «Ver todos los proveedores» y «Mis cotizaciones» son filas completas con icono, una línea de ayuda y flecha, de 68 pt de alto (mínimo 52), con el mismo componente que las filas de Perfil. | `home-section.tsx` (usa `SettingsRow`) |
| V19 | Nueva fila **«Destacados»** (decisión 2 de Pablo): solo proveedores con plan pagado (`sponsored: true`) y foto subida de su trabajo, hasta 6, en el orden del catálogo, con nombre, categoría y ciudad. Primero en la ciudad; si ahí no hay ninguno, del país; si tampoco hay en el país, la fila no aparece. Al tocar se abre su ficha dentro de la app. Una tarjeta sin `providerSlug` (el contrato admite `null`) se descarta al leer, en Inicio y en la lista completa (`withSlug`), así que nada abre `/evento/proveedores/null`. | `packages/query-hooks/src/provider/host-providers.ts` (`useHostFeaturedProviders`, `featuredWithPhoto`, `withSlug`), `home-section.tsx` |
| V20 | El servicio ya no manda categorías vacías; la app además descarta cualquier categoría con 0 proveedores. | `home-section.tsx` |
| V21 | Se busca primero en la ciudad de la celebración: «Proveedores en Cochabamba». Si ahí no hay nadie, la app pasa sola a todo el país y lo dice: «Aún no hay proveedores en Cochabamba. Te mostramos los de toda Bolivia: muchos viajan para atender eventos.» «Ver todos» abre la lista con ese mismo alcance. Sin ciudad conocida: «Proveedores de toda Bolivia». | `home-section.tsx` |
| Siempre visible | La sección de proveedores se ve **siempre** (decisión 4 de Pablo): borrador y publicada, con o sin invitados, y también mientras el panel de invitados carga o falla. Antes, publicada y sin invitados, Inicio mostraba solo la bienvenida y ocultaba los proveedores. | `apps/universal/src/host/guests/summary-screen.tsx` (`SummaryBody` → `GuestsPanel` + `HostProvidersSection`) |
| V22 | Sin invitados, «Cómo vas» dice «Todavía no tienes invitados», explica qué se verá ahí y ofrece «Agregar invitados». Desaparecen «Aún no hay datos procesados» y «Actualizar» (siguen cuando hay invitados o cambios en camino). | `apps/universal/src/host/guests/summary-screen.tsx` |

### Título «Destacados»

Pablo decidió (2026-12-04) que la fila muestre solo plan pagado y se titule «Destacados». Como todas las tarjetas son de plan pagado, se quitó la etiqueta «Destacado» de cada tarjeta (repetía el título); en la lista completa y en la ficha sigue.

### Textos

Nuevos en `es-BO` y `en-US` (`host.providers.home.*`, `guests.summary.steps.answersEmpty*`). **pt-BR no aplica:** por diseño (L7, `packages/i18n/src/server.ts`), pt-BR es idioma del invitado; las pantallas del anfitrión toman el texto es-BO en el recurso pt-BR. Se retiraron las claves que quedaron sin uso (`home.widen`, `home.onlyCity`, `home.emptyCity*`, `steps.answersNone`).

### Movimiento (rsvp-motion-design)

Sin animación nueva. Es una superficie de trabajo (Operate): las filas solo se mueven bajo el dedo; nada entra, se desliza ni late solo.

## Prueba vecina corregida

`test/celebration-load-retry.test.tsx` buscaba `/Revisa tu conexión/` para comprobar que el mensaje de la puerta de carga desaparece. Esa expresión también coincide con el error propio de la sección de proveedores, que aparece porque el mock de contrato de esa prueba no sirve el catálogo `view=host`. Con el código anterior la prueba pasaba solo porque la sección todavía estaba cargando en ese instante (comprobado: con el código de `a022252e`, 1,5 s después aparece el mismo texto). Ahora la prueba toma el texto exacto del mensaje de la puerta y comprueba que ese texto desaparece: es más estricta, no más débil.

## Evidencia

| ID | Prueba | Nivel |
|---|---|---|
| V16, V17 | `test/host-providers.test.tsx` «V16 · V17 · equal cards…» (`peekCardWidth` a 390 pt) y `geometria.json` medido en Chrome | TESTED + VERIFIED web |
| V17 pista | Ronda 3: la pista solo donde la fila se desliza (`rowSlides`; la sección medida decide; sin medir se asume que se desliza). Pruebas: «V17 · web: every card…», `host-providers-swipe-hint.native.test.tsx` (nativo) y `host-providers-swipe-fit.test.tsx` (sección medida con un ResizeObserver de prueba: a 390 pt cinco categorías se deslizan y llevan la pista; dos categorías y un destacado, o todo a 1280, no la llevan). Las de la ronda 3 fallan con `8d77ac2b`. En Chrome: `ronda3-resultados.json` (`pocas-categorias-caben` y 1280 sin pista; 768 con pista en categorías) | TESTED + VERIFIED web; iPhone sin verificar |
| V18 | «V18 · … full rows» y `geometria.json` | TESTED + VERIFIED web |
| V19 | «V19 · «Destacados»: only paid plans…», «V19 · no paid provider in the city…», «a card without a slug…» y `packages/query-hooks/test/host-providers.test.ts` «V19 · «Destacados»…» (plan pagado, sin slug, paso al país, lista completa) | TESTED + VERIFIED web |
| V20 | «V20 · a category that arrives with no providers is not drawn» | TESTED |
| V21 | «V21 · …» (3 pruebas) y captura `ciudad-sin-proveedores-*` | TESTED + VERIFIED web |
| Siempre visible | «V-P · the providers show ALWAYS…» (publicada sin invitados, borrador sin invitados, resumen caído); falla con el código de `c21fe850`. Capturas `publicada-sin-invitados-*` y `borrador-sin-invitados-*` | TESTED + VERIFIED web |
| V22 | `test/guests.test.tsx` «empty celebration explains itself; error offers retry» | TESTED + VERIFIED web |

Capturas en `docs/progress/ux/v-p-proveedores-inicio/` (escala 2):

- 390×844 claro y oscuro: `ciudad-con-destacados-*`, `destacados-del-pais-*` (la ciudad solo tiene plan gratis → destacados de La Paz y Santa Cruz), `sin-destacados-*` (sin fila), `ciudad-sin-proveedores-*` (V21), `publicada-sin-invitados-*`, `borrador-sin-invitados-*`, y `celebracion-sin-invitados-*` (V22, ronda 1).
- `ciudad-con-destacados` también a 360×844, 768×900 y 1280×900, claro y oscuro, y a 390×844 en en-US.
- `ronda3-resultados.json`: por captura, las peticiones a `/providers`, el título, el nombre accesible de cada tarjeta y fila (sin `aria-label`: es su texto visible), la pista que lee cada tarjeta, la ausencia de scroll horizontal y **axe-core 4.14.0 (la de `node_modules/axe-core` del repo, inyectada en la página; wcag2a/aa, 21a/aa): 0 hallazgos críticos o serios en las 21 capturas**. La ronda 2 había usado el axe 4.11 que trae `@axe-core/playwright`, que no ejecuta `label-content-name-mismatch`; con 4.14 esa regla salía seria en las tarjetas y en las filas de acción, y la ronda 3 la corrige (ver abajo).

Cómo se hicieron (rondas 2 y 3): `expo start --web` de `apps/universal` con `EXPO_PUBLIC_API_URL` al mock de contrato (`scripts/visual-mock.ts`) y el token de prueba sin firma de `playwright.config.ts`, Chromium de Playwright; catálogo, resumen de invitados y celebración (estado y dirección en Cochabamba) fijados por caso con rutas de Playwright. Las «fotos» son las ilustraciones de categoría del repo servidas como si fueran portadas subidas.

## Ronda 3 (veredicto `8d77ac2`)

- **Destacados del país con su categoría:** `useHostFeaturedProviders` dice si amplió al país (`widened`); entonces la sección pide las categorías del país solo para nombrar las tarjetas (la fila de categorías sigue siendo la de la ciudad). «Dulce La Paz · Pastelería · La Paz» aunque Cochabamba no tenga pastelerías. Prueba «V19 · a «Destacado» from the whole country keeps its category…».
- **Nombres accesibles = texto visible (WCAG 2.5.3):** las tarjetas de categoría y de destacados, y `SettingsRow` (filas «Ver todos» y «Mis cotizaciones», y las de Perfil que usan el mismo componente) ya no llevan `aria-label`/`accessibilityLabel`: el nombre es su propio texto. axe concatena el texto visible de las vistas de react-native-web sin espacios («eventos4 proveedores»), así que cualquier etiqueta escrita aparte chocaba con `label-content-name-mismatch`. Se retiraron las claves `home.openCategory` y `home.openProvider`.
- **Pista solo si la fila se desliza** (arriba) y **tarjetas al ancho máximo cuando todas caben** (`peekCardWidth` con `count` y `fit`): a 1280 las categorías miden 140 y ya no cortan el nombre.

## Prueba de axe reproducible (2026-12-04, sobre `2d0c2d9f`)

`apps/universal/scripts/evidence/v-p-home-axe.mjs` inyecta el axe-core de `node_modules/axe-core` (4.14.0; falla si la página corre otra versión) en `/inicio`, con la sección a la vista, y comprueba en cada ancho, tema e idioma: 0 hallazgos críticos o serios (wcag2a/aa, 21a/aa), ninguna tarjeta con `aria-label`, y que la pista «Desliza para ver más» / «Swipe to see more» la tengan todas las tarjetas de una fila que de verdad se desliza (`scrollWidth > clientWidth`) y ninguna de una fila que cabe. Sale con código 1 ante cualquier fallo. Sirve contra el backend real (`APP`, `CELEBRATION`, `EMAIL`, `PASSWORD`) y contra el mock (`STUB=1`, catálogo fijo: 5 categorías y 2 destacados).

- Mock + `expo start --web` (sin Docker), Chromium de Playwright: `STUB=1 OUT=docs/progress/ux/v-p-proveedores-inicio/axe-4.14-inicio.json node apps/universal/scripts/evidence/v-p-home-axe.mjs` → **8 páginas (390 y 1280 × claro y oscuro × es-BO y en-US), 0 críticos o serios; a 390 las dos filas se deslizan y todas las tarjetas llevan la pista; a 1280 caben y ninguna la lleva.** Exit 0. Resultado en `ux/v-p-proveedores-inicio/axe-4.14-inicio.json`.
- Casos negativos (cambio temporal, revertido): con un `aria-label` «Foto Andina, Fotografía. Ver la ficha» en las tarjetas de destacados, el script sale con 1 (axe `label-content-name-mismatch` serio y la comprobación de nombre); con `rowSlides` siempre verdadero, sale con 1 a 1280 («description «Desliza para ver más», expected «» (row fits)»).

## Lo que no se probó

- TEST con la web desplegada, después de fusionar este PR (no bloquea): repetir el recorrido de abajo con `APP=https://dev.doneapp.events`.
- **iPhone y Android:** no hay simulador aquí. La pista nativa se comprueba con el prop que recibe `Pressable`, no en un dispositivo. Pasos en el PR.
- **Letra grande:** la web no reproduce el tamaño de letra del sistema.
- **Línea base visual:** ver «Comparación visual en macOS» abajo. `host-resumen-*` pasa sin regenerar nada.
- **pt-BR:** no aplica. Por la decisión L7 (`packages/i18n/src/server.ts`), pt-BR es idioma del invitado y las pantallas del anfitrión no tienen `host.ts` ni `guests.ts` en pt-BR.


## Ronda del Mac (2026-12-05, Claude, cabeza `984a59d0`)

### Backend real en TEST (paso 1)

La web exportada de `984a59d0` con `EXPO_PUBLIC_API_URL=/api` se sirve con `docs/progress/evidence/v-m-mapa/test-real/proxy-test.mjs` (`/api/*` → `https://api.dev.doneapp.events`, como el nginx de la imagen). TEST tiene BE #223 desplegado (`40f14d20`). Se entra con el login de la app, como el anfitrión de prueba.

- `v-p-home-axe.mjs`, celebración **publicada** (`4abeb0a3…`) → `OK: 8 pages, 0 critical/serious, hint only where the row slides`. Salida en `ux/v-p-proveedores-inicio/test/publicada/axe-4.14-inicio-test.json`.
- Lo mismo con una celebración **en borrador** (`11d4751d…`) → `OK: 8 pages …`. Salida en `ux/v-p-proveedores-inicio/test/borrador/`. La sección aparece en las dos.
- 390: 5 categorías, la fila se desliza y lleva la pista. 1280: entran sin pista. «Destacados» no aparece. **Es lo correcto:** `GET /providers?view=host&groupBy=provider` en TEST devuelve, con `country=BO`, 2 proveedores; con `city=santa-cruz`, 2; con `city=la-paz`, 1; con `city=cochabamba`, 0. Ninguno tiene `sponsored: true`, y todas las `imageUrl` salen del almacenamiento propio (`rsvp-api…sslip.io`).
- Capturas de 390×844 (es-BO y en-US, claro y oscuro) en `ux/v-p-proveedores-inicio/test/{publicada,borrador}/`. El texto dice «Proveedores de toda Bolivia» porque la celebración de prueba no tiene ciudad.

### Comparación visual en macOS (paso 2)

`test:visual --trace off` sobre `984a59d0`: 229 pasan y 38 fallan, con la máquina ocupada por el recorrido de TEST. Repetidas solas, las pantallas que fallaron dan 24 fallos en este PR y 28 en la oficial `4bc2f93b`.
- **`host-resumen-*` (Inicio, lo único que cambia este PR) pasa en todas las corridas.** No hubo que regenerar ninguna referencia.
- 21 fallan igual en la oficial (`auth-registro`, `host-invitado-nuevo`, `host-editor-traducciones`, `host-configuracion`, `portal-metricas`, …). No son de este PR. `auth-registro` y `host-invitado-nuevo` son las pantallas del campo de teléfono de FE #289, cuyas referencias no se regeneraron allí: va en un PR aparte.
- 3 fallaron solo en la primera corrida de esta rama: `authed.visual.spec.ts/host-editor-galeria-1440.png`, `authed.visual.spec.ts/portal-inicio-768.png` y `authed.dark.visual.spec.ts/admin-resumen-dark-1440.png`. Este PR cambia `SettingsRow` (`account/profile/rows.tsx`), que usan las cuentas del anfitrión, del admin y del portal, así que se repitieron **solas** en las dos ramas (`test:visual -g …`, macOS, Chrome real, 2026-12-05 ~04:30 UTC):

  | Corrida | Esta rama `c6e9f5d7` | Oficial `4bc2f93b` |
  |---|---|---|
  | las 3 juntas, 1 | fallan las 3 | falla `admin-resumen` oscuro 1440 |
  | las 3 juntas, 2 | falla `host-editor-galeria` 1440 (espera de carga `aria-busy`) | fallan `host-editor-galeria` 1440 y `portal-inicio` 768 |
  | las 3 juntas, 3 | falla `host-editor-galeria` 1440 (`page.goto` 30 s) | pasan las 3 |
  | `host-editor-galeria` 1440 sola, `--workers 1`, ×4 | **3 pasan**, 1 se corta por tiempo (`page.evaluate` 30 s) | **2 pasan**, 2 fallan por diferencia de imagen |

  `admin-resumen` oscuro 1440 y `portal-inicio` 768 pasan en esta rama en las corridas 2 y 3, y fallan también en la oficial. Las fallas de `host-editor-galeria` 1440 en esta rama son siempre de tiempo (la galería tarda en cargar), nunca de imagen, y en la oficial esa pantalla falla más. **No hay regresión:** son intermitentes que también están en la oficial (aparte).
- Otras 7 fallaron solo en la oficial (`admin-resumen` 390 y oscuro 390, `portal-inicio` oscuro 390 y 1440, `host-celebraciones` 768 y 1440, `portal-agenda` 390). Ninguna otra pantalla falla solo en esta rama.
