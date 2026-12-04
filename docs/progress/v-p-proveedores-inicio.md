# V-P · Proveedores en Inicio del anfitrión (V16–V22)

Plan visual 04-12 (issue #288). Rama `fix/v-p-proveedores-inicio`, sale de `chore/deploy-contabo-coolify` (`a022252e`). Fecha: 2026-12-04.

## Qué se vio en la captura de Pablo

En Inicio, la tarjeta «Proveedores para tu evento» tenía tarjetas de categoría de alto desigual, nada indicaba que la fila se desliza, «Ver todos los proveedores» y «Mis cotizaciones» eran palabras subrayadas, no había ningún proveedor con foto y, cuando la ciudad no tenía proveedores, había que tocar «Ver en todo el país» para ver algo. Encima, la tarjeta «Cómo vas» decía «Cuando agregues invitados verás aquí quién responde» junto a «Aún no hay datos procesados · Actualizar», que no tiene sentido sin invitados.

## Backend: no hizo falta cambiarlo

Provider Catalog 3.17.0 (BE #213, ya fusionado) ya da lo que pide el carril, así que **no hay PR de backend** y no se tocó `CONTRATOS.md`:

- `GET /providers/categories?view=host&city=…` cuenta proveedores por categoría en la ciudad pedida y solo devuelve categorías con al menos un proveedor (`listMarketplaceCategories`, `apps/provider-catalog-service/src/marketplace/application/query/marketplace-categories.ts`).
- `GET /providers?view=host&groupBy=provider&city=…&pageSize=…` devuelve una tarjeta por proveedor en el orden del catálogo (plan FEATURED o PREMIUM primero, marcado con `sponsored`), con `imageUrl`, `category` y `city`. `pageSize` admite de 1 a 50.

## Cambios (solo frontend)

| ID | Qué cambia | Dónde |
|---|---|---|
| V16 | Todas las tarjetas de categoría tienen el mismo ancho y el mismo alto; el nombre ocupa siempre dos líneas como máximo, centrado bajo la imagen, y el conteo queda a la misma altura en todas. | `apps/universal/src/host/providers/home-section.tsx` (`CategoryCard`) |
| V17 | El ancho de las tarjetas se calcula con el espacio disponible para que siempre se vea un 40 % de la siguiente (`peekCardWidth`). A 390 pt: 2 tarjetas enteras de 126 pt y un trozo de la tercera. Lo mismo en la fila de recomendados. El lector de pantalla oye «Desliza para ver más». | `home-section.tsx` |
| V18 | «Ver todos los proveedores» y «Mis cotizaciones» son filas completas con icono, una línea de ayuda y flecha, de 68 pt de alto (mínimo 52), con el mismo componente que las filas de Perfil. | `home-section.tsx` (usa `SettingsRow`) |
| V19 | Nueva fila «Recomendados para tu evento»: hasta 6 proveedores con foto, en el orden del catálogo, con nombre, categoría y ciudad; los de plan pagado llevan «Destacado». Al tocar se abre su ficha dentro de la app. Los que no tienen foto de su trabajo no entran. | `packages/query-hooks/src/provider/host-providers.ts` (`useHostFeaturedProviders`, `featuredWithPhoto`), `home-section.tsx` |
| V20 | El servicio ya no manda categorías vacías; la app además descarta cualquier categoría con 0 proveedores. | `home-section.tsx` |
| V21 | Se busca primero en la ciudad de la celebración: «Proveedores en Cochabamba». Si ahí no hay nadie, la app pasa sola a todo el país y lo dice: «Aún no hay proveedores en Cochabamba. Te mostramos los de toda Bolivia: muchos viajan para atender eventos.» «Ver todos» abre la lista con ese mismo alcance. Sin ciudad conocida: «Proveedores de toda Bolivia». | `home-section.tsx` |
| V22 | Sin invitados, «Cómo vas» dice «Todavía no tienes invitados», explica qué se verá ahí y ofrece «Agregar invitados». Desaparecen «Aún no hay datos procesados» y «Actualizar» (siguen cuando hay invitados o cambios en camino). | `apps/universal/src/host/guests/summary-screen.tsx` |

### Por qué «Recomendados» y no «Destacados» como título

En la app, «Destacado» ya es la etiqueta de un proveedor con plan pagado (lista completa, ficha). La fila muestra los primeros del orden del catálogo, que incluye proveedores sin plan; titularla «Destacados» diría algo falso de ellos. Por eso el título es «Recomendados para tu evento» y la etiqueta «Destacado» queda solo en los que pagan.

### Textos

Nuevos en `es-BO` y `en-US` (`host.providers.home.*`, `guests.summary.steps.answersEmpty*`). **pt-BR no aplica:** por diseño (L7, `packages/i18n/src/server.ts`), pt-BR es idioma del invitado; las pantallas del anfitrión toman el texto es-BO en el recurso pt-BR. Se retiraron las claves que quedaron sin uso (`home.widen`, `home.onlyCity`, `home.emptyCity*`, `steps.answersNone`).

### Movimiento (rsvp-motion-design)

Sin animación nueva. Es una superficie de trabajo (Operate): las filas solo se mueven bajo el dedo; nada entra, se desliza ni late solo.

## Prueba vecina corregida

`test/celebration-load-retry.test.tsx` buscaba `/Revisa tu conexión/` para comprobar que el mensaje de la puerta de carga desaparece. Esa expresión también coincide con el error propio de la sección de proveedores, que aparece porque el mock de contrato de esa prueba no sirve el catálogo `view=host`. Con el código anterior la prueba pasaba solo porque la sección todavía estaba cargando en ese instante (comprobado: con el código de `a022252e`, 1,5 s después aparece el mismo texto). Ahora la prueba toma el texto exacto del mensaje de la puerta y comprueba que ese texto desaparece: es más estricta, no más débil.

## Evidencia

| ID | Prueba | Nivel |
|---|---|---|
| V16, V17 | `test/host-providers.test.tsx` «V16 · V17 · equal cards…» (`peekCardWidth` a 390 pt) y `geometria.json` medido en Chrome: 5 tarjetas de 126×168 pt | TESTED + VERIFIED web |
| V18 | «V18 · … full rows» (rol `link`, nombre accesible con ayuda) y `geometria.json`: filas de 340×68 pt | TESTED + VERIFIED web |
| V19 | «V19 · recommended providers…» (orden, sin foto fuera, petición pública sin sesión con `pageSize=12`, abre la ficha) y `packages/query-hooks/test/host-providers.test.ts` «V19 · …» | TESTED + VERIFIED web |
| V20 | «V20 · a category that arrives with no providers is not drawn» | TESTED |
| V21 | «V21 · with no provider in the city it falls back…», «V21 · a celebration without a known city…», «nothing anywhere…» | TESTED + VERIFIED web |
| V22 | `test/guests.test.tsx` «empty celebration explains itself; error offers retry» | TESTED + VERIFIED web |

Capturas en `docs/progress/ux/v-p-proveedores-inicio/` (390×844, escala 2, claro y oscuro):

- `ciudad-con-proveedores-*`: Cochabamba con proveedores (arriba, filas de acción y la fila deslizada).
- `ciudad-sin-proveedores-*`: Cochabamba vacía → todo el país con la frase honesta.
- `celebracion-sin-invitados-*`: estado vacío de «Cómo vas» con «Agregar invitados».

Cómo se hicieron: `expo export --platform web --clear` de `apps/universal` con `EXPO_PUBLIC_API_URL=/api` (igual que la imagen web detrás de nginx), servido en un servidor estático que pasa `/api` al mock de contrato (`apps/universal/scripts/visual-mock.ts`), y Chromium de Playwright a 390×844. El catálogo de proveedores, el resumen de invitados y la dirección de la celebración se sustituyen por caso con rutas de Playwright; la renovación de sesión responde con un token de prueba sin firma (el mock no tiene Identity). Las «fotos» de los proveedores son las ilustraciones 3D de categorías del propio repo, usadas como imagen de muestra.

## Lo que no se probó

- **Backend real:** no se recorrió contra el gateway Docker. El contrato consumido (3.17.0) no cambia; la petición nueva es la misma `GET /providers` que ya usa la lista completa, con `pageSize=12`.
- **iOS y Android:** no hay simulador en este entorno. No se cambió ningún archivo `.native.tsx`; `SettingsRow`, `ScrollView` y `Pressable` son los mismos componentes que ya usa la app nativa. Hay que mirarlo en el build de iPhone de la ronda final.
- **Letra grande:** la web no reproduce el tamaño de letra del sistema. Las tarjetas se estiran al alto de la más alta de la fila (`flex: 1` dentro de la fila), así que con letra grande siguen parejas, pero no hay captura.
- **gitleaks:** no se pudo descargar el binario en este entorno; el diff se revisó a mano (no hay secretos; el único token es el de prueba sin firma de las capturas, que no se guarda en el repo).
- **Línea base visual** (`e2e/__screenshots__/authed*/host-resumen-*`): la captura de 390 solo muestra la parte de arriba de Inicio, que no cambia. No se regeneró; el issue #284 ya sigue las líneas base de P2.
