# M7 FE · Traducción de los textos del diseño

- Fecha: 2026-11-30. Rama `feat/m7-traducir-diseno`, creada desde `origin/chore/deploy-contabo-coolify` en `7a32528e`; tras la revisión se fusionó la base actual (`c763c60b`, incluye #265) y las suites se volvieron a correr sobre ella (ver «Revisión, ronda 1 de #266»).
- Queja del dueño (30/11): «no está funcionando lo de traducción». El PR #265 (aparte) arregla el selector de idioma de la vista
  previa y el idioma del editor del iPhone. Este carril arregla la causa de fondo: en una invitación con diseño
  (DesignDocumentV2) casi todo el texto visible sale de los bloques y no se podía traducir.
- Backend: RSVPBackend `feat/m7-traducir-diseno`, Celebration OpenAPI **1.13.0** (`translations[locale].blocks`). Este PR no
  sube `packages/contracts/backend.lock.json`: el lock fija el backend **desplegado**, y 1.13.0 aún no lo está. El tipo del
  contrato vigente (`translations: Record<string, object>`) ya admite la clave `blocks`.

## Qué cambia

| Pieza | Antes | Ahora |
|---|---|---|
| `celebration-theme/src/design/translate.ts` (nuevo) | — | `blockTranslations(content)` lee `content.blocks` con tolerancia (lo mal formado o en blanco no cuenta); `blockText(block, key, …)` prefiere la traducción y si no, el texto del diseño exactamente como antes; `translatableBlocks(document)` lista los bloques con texto en orden de lectura (página a página, de arriba abajo en el teléfono). |
| `render.tsx` | `heading`/`text`/`quote` leían `config.text`, `button`/`rsvpCta`/`giftsCta` `config.label`, sin mirar el idioma | Leen `blockText(...)` con las traducciones del idioma mostrado. Sin traducción la página es byte a byte la de antes (prueba). |
| Editor de idiomas (`translation-editor.tsx`) | Solo nombre, frase, historia, vestimenta, FAQ e itinerario | Sección «Textos del diseño» con cada título, texto, cita y botón del **borrador** del diseño, el original debajo («Original: …»), límite por campo (60 en etiquetas, 5000 en textos) con error en línea, progreso que los cuenta, y el mismo PATCH por idioma (`translations[locale].blocks`). |
| i18n | — | `host.translations.design.*` en `es-BO` y `en-US`. |

Decisiones (ajustes al diseño recomendado, por lo que dice el código):

- **Borrador, no versión publicada**: `useCelebrationDesign` devuelve el borrador (es lo que el anfitrión está editando). Las
  traducciones de bloques que ya no están en el borrador **se conservan** al guardar: la versión publicada puede seguir
  mostrando ese bloque hasta que se publique de nuevo; el backend los tolera y la página ignora los que no existen.
- **Etiqueta visible sin el id técnico**: el campo se llama «Título 1», «Texto 2», «Botón 1»… con el original debajo; el id del
  bloque va en `testID` (`translation-block-<id>`) y en la clave guardada. Un id como `b-hero` no le dice nada a un anfitrión.
- **Los botones de confirmar/regalos de la página de respuesta no se listan**: el renderer los reemplaza por el bloque de
  acciones (decisión 8) con sus etiquetas por omisión, que ya siguen el idioma del invitado. Tampoco se listan los que no tienen
  etiqueta propia ni los bloques sin elemento colocado.
- La vista previa de la app no necesitó código: `previewView` ya superpone `translations[locale]` en `content`; ahora el
  renderer lo lee.
- Movimiento: **N/A**, no se añadió animación (la sección usa los mismos `Field` y `Notice`).

## Pruebas que fallan sin el cambio (reversión comprobada)

Con `render.tsx` y `translation-editor.tsx` revertidos (y `translate.ts` presente para que el módulo cargue):

```
celebration-theme src/design/translate.test.tsx: Tests 2 failed | 4 passed (6)
  × draws the translation of every heading, text, quote, button and reply label that has one
  × keeps the design's own text for a block without a translation, a blank one or a malformed one
universal test/design-translations.test.tsx: Tests 3 failed | 3 passed (6)
  × lists each heading, text and button of the design next to its original and saves them by block id …
  × refuses to save a button label longer than the design allows …
  × without a design nothing about it is shown; a design that fails to load says so and the rest still saves
```

Las dos pruebas de la vista previa de la app pasan también sin el cambio: comprueban que `previewView` entrega
`content.blocks` del idioma (eso ya existía); el dibujo lo cubre `translate.test.tsx` y el recorrido real de abajo.

## Comandos y resultados (2026-11-30, local)

```
$ yarn lint                      # eslint . --max-warnings 0 && turbo run lint  → 19/19 tareas, exit 0
$ yarn typecheck                 # exit 0
$ yarn build                     # exit 0 (incluye next build y expo export)
$ yarn harness:validate          # Harness frontend: 28 carriles, 61 skills … válidos. exit 0
$ yarn test                      # turbo: todos los paquetes en verde salvo un timeout de 5 s en design-editor
                                 #   («Basic panel > changes a colour…», paquete no tocado) bajo la carga paralela;
                                 #   aislado: yarn workspace @rsvp/design-editor test → 18 files, 523 passed, exit 0
  celebration-theme  27 files, 3870 passed     seo-web  40 files, 409 passed
  query-hooks        32 files, 384 passed      ui       25 files, 404 passed
  universal (aislado) 116 files, 1596 passed | 1 skipped (preexistente), exit 0
$ gitleaks git --log-opts="origin/chore/deploy-contabo-coolify..HEAD"   → no leaks found
```

## Recorrido real (Playwright con Chromium contra el backend real por Kong) · `recorrido/`

Pila: la del PR del backend (Postgres, RabbitMQ, Celebration con 1.13.0, Template/Media con consumidor y relay, Kong 3.9.1 con
las rutas del repo y el plugin JWT). `seo-web` con `next start` (`RSVP_API_URL` = Kong). La app: `expo export --platform web`
con `EXPO_PUBLIC_API_URL=/api`, servida por `e2e/real/static-server.mjs` (mismo origen, `/api` → Kong).
**Identity no estaba** (no compila aquí: Maven Central 429): `app-walk.cjs` responde solo `POST /api/identity/auth/refresh`
con un token RS256 firmado por la clave de prueba que confían Kong y los servicios. Todo lo demás es real.

`recorrido/walk-public.txt` (`public-walk.cjs`, exit 0): `/c/{slug}` en 360/768/1280 × claro/oscuro × es-BO/en-US
(12 combinaciones, todas PASS): con `?lang=en-US` se ven «Welcome to our wedding», el párrafo y «See the schedule» y ningún
texto en español del diseño; sin `lang`, al revés; el título traducido es visible; axe sin violaciones críticas ni serias
(quedan 3 moderadas preexistentes del sitio: `landmark-no-duplicate-contentinfo`, `landmark-unique`, `region`). La primera
pasada midió el contraste a mitad de la animación de entrada y dio `color-contrast` serio en 3 combinaciones claras; con la
página asentada (2,5 s) es 0, también con `prefers-reduced-motion`.

`recorrido/walk-app.txt` (`app-walk.cjs`, exit 0, 10/10 PASS): en la app (es-BO, 360 px) la pantalla «Idiomas» lista los textos
del diseño con su original; una etiqueta de 61 caracteres muestra «Quita 1 carácter: el máximo es 60.»; axe sin
críticos/serios en la sección; «Guardar» envía el PATCH por Kong (200) y quedan guardados los tres bloques junto con el título y
la historia ya traducidos; la página pública con `?lang=en-US` los muestra y sin `lang` muestra el original; la vista previa de
la app en `en-US` muestra «Welcome to our wedding» y en `es-BO` «Bienvenidos a nuestra boda».

Capturas en `capturas/`: página pública 360 claro (en-US y es-BO), 768 claro en-US, 1280 oscuro en-US; pantalla de idiomas
360 es-BO; vista previa de la app 1280 en-US y es-BO.

## No probado

- iOS y Android nativos (solo web; el editor usa las mismas primitivas `Field`/`Notice`).
- Identity real en el recorrido de la app (ver arriba).
- Comparación visual contra la línea base de `e2e/__screenshots__` (no se ejecutó la suite visual; las capturas son nuevas).
- TEST/Coolify.

## Reversión

Revertir el commit. Las traducciones `blocks` ya guardadas quedan en el backend y la página vuelve a mostrar el texto del
diseño; el editor viejo, al guardar un idioma, conserva la clave `blocks` que no conoce (copia el objeto entero).

## Revisión de #207, punto 2 (2026-11-30): límite por tipo de bloque

El backend acepta 5000/60, que son el máximo de **cualquier** bloque, porque no conoce el tipo (Celebration 1.13.1 lo dice así).
El editor aplica ahora el límite del tipo según el contrato de Template/Media: título 200, texto 5000, cita 1000, botón 60, y
botón de confirmar o de regalos 40 (`TranslatableBlock.max`). Pruebas: `translate.test.tsx` comprueba los límites de cada tipo, y
`design-translations.test.tsx` comprueba que un título de 202 caracteres muestra «Quita 2 caracteres: el máximo es 200.» y no se
guarda. `celebration-theme`: 27 archivos y 3870 pruebas en verde; typecheck de `celebration-theme` y `universal` en 0; eslint de
los archivos tocados en 0.

## Revisión, ronda 1 de #266 (2026-11-30)

Base fusionada: `origin/chore/deploy-contabo-coolify` `c763c60b` (#265). Tras la fusión: `yarn typecheck` con exit 0, `yarn lint` con
exit 0, `@rsvp/i18n` 33/33, `celebration-theme` 3870/3870, y `universal` aislado con 116 archivos y 1600 pruebas pasadas (1 omitida,
preexistente).

| Punto | Resolución |
|---|---|
| 1. ¿Arregla lo que vio el dueño? | Medido: las 3 plantillas de diseño del FE y las **36 plantillas v2 sembradas** del backend (`seeds/templates/**`) no traen ningún bloque con `text`/`label`. Todo el texto visible de una plantilla sin tocar sale del contenido (ya traducible) o de i18n. Al pintar `marfil`, `pinata` y `gala` en en-US no apareció ninguna palabra de una lista de términos en español buscados. Los textos del diseño solo existen cuando el anfitrión los escribe en el editor de diseño (títulos, textos, citas, botones, etiquetas de confirmar y regalos): eso es lo que arregla este PR. **Pregunta abierta al dueño:** qué texto concreto vio en español en el build 27, para añadirlo como prueba de punta a punta. |
| 2. Límite por tipo | Hecho en `e67500ae`: título 200, texto 5000, cita 1000, botón 60, confirmar/regalos 40, con pruebas. |
| 3. Traducciones obsoletas cuando cambia el original | **Decisión de producto, elevada al dueño, sin resolver aquí**. Opciones: guardar el original junto a la traducción y marcar «el original cambió», o no hacer nada. La primera cambia el contrato (`{ text, source }`). |
| 4. Borrador frente a publicado | Aviso nuevo cuando el diseño tiene cambios sin publicar (`hasUnpublishedChanges`), con prueba. La traducción de un bloque que ya no está en el borrador se conserva pero no se puede editar desde aquí (limitación conocida). |
| 5. `INVALID_BLOCK_TRANSLATION` | Llevado a «Idiomas» con mensaje propio en es-BO y en-US (`save-problems.ts`), con prueba. |
| 6. `alt` y `lang` del texto sin traducir | No hecho. El `alt` de la imagen no está en el contrato 1.13 (solo `text`/`label`). Marcar `lang` en un bloque sin traducir necesita el idioma por omisión en `PublicCelebrationView`, que hoy no lo trae. Queda como seguimiento. |
| 7. Diseño en el teléfono | La sección va ahora **primero** (antes del nombre) y su encabezado usa el estilo de subtítulo. El «Original: …» sigue debajo del campo porque es la ayuda (`accessibilityHint`) del `Field` compartido, igual que en el resto de la pantalla; moverlo cambia el patrón de todos los campos. |
| 8. Pruebas de vista previa | De acuerdo: protegen el camino de datos (que `previewView` entregue `content.blocks`), no el dibujo. El dibujo lo protegen `translate.test.tsx` y el recorrido real. |
