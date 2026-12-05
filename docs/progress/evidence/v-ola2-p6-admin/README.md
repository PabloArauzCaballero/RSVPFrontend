# P6 · Administración (segunda ola del Plan visual 04-12)

Rama `fix/v-ola2-p6-admin`, desde `chore/deploy-contabo-coolify` (`a022252e`). Corrige V81 a V91 del catálogo (`docs/bugs/CATALOGO.md` › «Barrido visual 04-12», rama `docs/v-a-barrido-visual-04-12` del BE, PR BE #219).

Fecha: 2026-12-04. Entorno: contenedor Linux en la nube, Node 22, Chromium 1243 de Playwright. Sin Docker (prohibido en este paquete), sin TEST (403 desde esta red y fuera de alcance) y sin simulador de iOS.

## Capturas

Cada hoja muestra **antes** (código base) a la izquierda y **después** a la derecha, en web a 390×844, claro, es-BO. Las pantallas se sirven contra el mock del contrato (`scripts/visual-mock.ts`) y, para las listas que el mock no trae (organizaciones con miembros, partners, productos, denuncias, verificación con códigos de ciudad), con datos de ejemplo inyectados por Playwright (`page.route`). Son evidencia **web**; no prueban iOS ni Android.

| ID | Hoja | Qué se ve |
|---|---|---|
| V81 | [usuarios](V81-usuarios-390x844-antes-despues.jpg) | «HOST · PLANNER · PROVIDER» pasan a «Anfitrión · Organizador · Proveedor» |
| V82 | [organizaciones](V82-organizaciones-390x844-antes-despues.jpg) | Sin campo de UUID; responsable y miembros por correo y rol |
| V83 | [productos](V83-productos-390x844-antes-despues.jpg), [buscador](V83-productos-buscar-390x844-despues.jpg) | «FOTOGRAFIA» pasa a «Fotografía»; el proveedor se busca por nombre |
| V84 | [nueva ciudad](V84-geografia-nueva-390x844-antes-despues.jpg) | Ayuda de coordenadas; el teclado se prueba en el iPhone (abajo) |
| V85 | [partners 390](V85-partners-390x844-antes-despues.jpg), [375](V85-partners-375x667-antes-despues.jpg) | «KYP» pasa a «Documentos»; ayuda del buscador sin jerga |
| V86 | [denuncias 390](V86-denuncias-390x844-antes-despues.jpg), [375](V86-denuncias-375x667-antes-despues.jpg) | Título «Una imagen · Spam», sin UUID, «Con decisión» en una línea |
| V87 | [tipos de evento](V87-tipos-evento-390x844-antes-despues.jpg) | Campos obligatorios como casillas |
| V88 | [plantillas](V88-plantillas-390x844-antes-despues.jpg) | Tipos de evento por nombre y muestra de color |
| V89 | [menú de partner 390](V89-partners-menu-390x844-antes-despues.jpg), [375](V89-partners-menu-375x667-antes-despues.jpg) | Sin «Cambiar dueño · … (F4)» |
| V90 | [verificación](V90-verificacion-390x844-antes-despues.jpg) | «santa-cruz» pasa a «Santa Cruz de la Sierra» |
| V91 | [estado operativo](V91-operacion-390x844-antes-despues.jpg) | «celebration-site-service» pasa a «Invitaciones y páginas públicas» |

## Comandos y resultados

| Comando | Resultado |
|---|---|
| `yarn typecheck` | 0 · 19/19 tareas |
| `yarn lint:code` (ESLint, `--max-warnings 0`) | 0 |
| `yarn workspace @rsvp/universal vitest run` | 0 · 129 archivos, 1752 pruebas, 1 omitida (ya existía en la base) |
| `yarn test` (turbo, todo el monorepo) | Todo verde salvo un *timeout* de 5 s en `@rsvp/design-editor` bajo carga; aislado pasa 535/535 con y sin este cambio |
| `CHROMIUM_PATH=… VISUAL_REUSE_SERVERS=1 npx playwright test --project authed --project authed-dark --grep "admin-"` | 37/37, con axe sin críticos ni serios, después de regenerar las 9 referencias que cambian |
| `gitleaks protect --staged` 8.21.2 | sin hallazgos |

Antes de regenerar, comprobé que las referencias del admin que este cambio no toca (Categorías, Métricas, Moderación) coinciden en este entorno (9/9): las 9 nuevas no traen ruido de fuentes.

## No verificado y pasos para Claude en el Mac

1. **V84 en el iPhone.** En la app nativa (build de desarrollo o Expo Go), Admin › Geografía › Nueva ubicación › Ciudad: tocar «Latitud» y comprobar que el teclado tiene el signo menos y la coma. Escribir `-17,7833` y `-63,1821`, elegir «Pertenece a» y guardar: la ciudad queda en el mapa con su pin en Santa Cruz. En Android, el teclado numérico también debe tener el menos.
2. **V85 con VoiceOver.** En Admin › Partners, a 375×667 con la letra al máximo, tocar el nombre de un partner y su enlace «/p/…» con el dedo: cada uno abre al primer toque.
3. **Recorrido vivo contra el backend real.** Con el stack Docker levantado en el Mac: `node apps/universal/scripts/live/provider-admin-buttons.mjs`. El paso «Organizaciones» ahora comprueba que la lista muestra correos y ningún id, y los pasos de roles usan «Dar el rol de Organizador» y «Dar el rol de Proveedor».
4. **Capturas de referencia de macOS**, si se usan (`VISUAL_PLATFORM`): regenerar y **mirar** solo `admin-templates`, `admin-organizaciones`, `admin-operacion` y `admin-tipos-evento`.

## Pedidos al backend (PF-6), sin bloquear este PR

- `GET /identity/admin/organizations` no admite buscar ni paginar. Hoy se listan todas; con muchas organizaciones hará falta `?q=` y paginación en Identity.
- `AdminReport` y `ReportDetail` no traen el título de la celebración. Por eso la denuncia se titula con lo denunciado y el motivo, y la dirección `/c/{slug}` queda como contexto. Para mostrar el nombre real de la invitación hace falta ese campo en Celebration.

## Ronda 1 (veredicto NO LISTO sobre `c95b18a`)

| Punto | Qué se hizo |
|---|---|
| 1 | `scripts/live-e2e.mjs`, paso E4: los campos se buscan por `testID` (`event-type-roles`, `event-type-tags`, `event-type-name-es-BO`), no por etiqueta. Además, `live/provider-admin-buttons.mjs`: el «Cancelar» del diálogo de roles usa el texto nuevo y el paso de salud busca «Plantillas, fotos y música: No responde» y que no haya ningún «-service». Revisé los demás pasos del admin: usan `testID` |
| 2 | `templates.tsx`: `HEX` acepta `#RGB` y `#RRGGBB`, como `Theme.palette` del contrato; `sixDigits` amplía `#RGB` para el selector del sistema. Prueba: `#fff` en «Fondo» no da error y se envía tal cual |
| 3 | «Guardar» con un color incompleto ya no queda en silencio: muestra «Revisa el código de estos colores antes de guardar: Acento.» (`role=alert`), lleva el foco al primer color mal escrito y, en la web, lo centra en pantalla, porque la barra fija lo tapaba. Comprobado en Chromium: el campo pasa de `top=731` (debajo de la barra) a `top=393`. [Captura](V88-ronda1-paleta-y-guardar-invalido-390x844.jpg), a la derecha |
| 4 | En iPhone, Android y web, la muestra de cada color es un botón que abre 10 colores con nombre para tocar (Marfil, Blanco, Carbón, Cacao, Terracota, Dorado, Salvia, Azul noche, Rosa empolvado, Borgoña). La web añade el selector del sistema («Otro color para …»). [Captura](V88-ronda1-paleta-y-guardar-invalido-390x844.jpg), a la izquierda |
| 7 | Quitado el comentario repetido de `products-screen.tsx` |
| 8 | Organizaciones: si el responsable no está en la lista, se lee «Responsable no encontrado en la lista» en lugar de «Cuenta sin correo». El nombre del botón «Abrir denuncia {slug}» es `moderation.admin.open`, de `locales/*/moderation.ts`, que no es de este paquete: queda anotado y no se cambia aquí |

Comandos: `yarn typecheck` → 0 (19/19); `yarn lint:code` → 0; `vitest run test/admin` → 156/156; Playwright admin claro y oscuro con axe → 37/37, sin referencias nuevas: la muestra del color se ve igual.

Paso añadido para el Mac: en el iPhone, Admin › Plantillas › Nueva plantilla, tocar la muestra de «Acento», elegir «Terracota» y comprobar que el código pasa a `#B5643C` y la vista previa cambia; con VoiceOver, cada color se anuncia por su nombre.

### Complemento de la ronda 1 (`d1685e73`, 2026-12-04)

- **Anuncio en iPhone y Android (punto 3).** VoiceOver y TalkBack no leen un `role="alert"` que aparece. «Guardar» con un color mal escrito llama ahora a `AccessibilityInfo.announceForAccessibility` en cada toque (`templates.tsx:182`), igual que la lista de regalos del invitado. Prueba en `admin.test.tsx`: dos toques dan dos anuncios con el texto del aviso. Sin esa línea la prueba falla (comprobado).
- **Referencias visuales.** `admin-organizaciones-{390,768,1440}` mostraban todavía «Account without e-mail» y `admin-templates-1440` la muestra anterior al botón de paleta: pasaban porque la diferencia (1700 y 380 píxeles) cabía en el margen de 0,2 %. Se regeneraron con `--update-snapshots=all` y se miraron. **Esa regeneración fue en Linux, y las referencias sin sufijo son solo de macOS (`docs/runbooks/visual-baselines.md`).** Por eso Claude en el Mac volvió a generar los 9 archivos del admin que este PR había generado en Linux: `admin-operacion-{390,768}`, `admin-organizaciones-{390,768,1440}`, `admin-templates-{390,768,1440}` y `admin-tipos-evento-1440`. Usó el Chrome del sistema, con `CHROMIUM_PATH` y sin `VISUAL_PLATFORM`, después de fusionar la oficial `94d50b9d`. Después corrió `-g "admin-" --repeat-each=3` sin actualizar: 111 de 111 en verde. Las de `admin-organizaciones` muestran «Owner not found in the list · Members: 0», porque el simulador (`scripts/visual-fixtures.ts:111`, de P1) devuelve la organización sin miembros. El contrato lo permite (`AdminOrganization.members` es un array sin `minItems`), pero el dominio de identity garantiza que el dueño siempre es miembro (`OrganizationService.java:64`), así que el simulador muestra un caso que la API real no produce. Registrado como **V98** en `bugs/catalogo` (BE #232, fusionado el 05-12 a las 10:26 UTC, `ac2cbfde`). Cuando P1 lo arregle, Claude en el Mac las regenera de nuevo y las mira.
- **Hallazgos registrados en el catálogo (BE #225, `94dfb4a`):** **V88-b**: `packages/celebration-theme/src/theme.ts:124` lee `#FFF` como negro (`contrastRatio("#FFF","#000000")` = 1; con `#FFFFFF`, 21), así que un acento `#FFF` deja texto blanco sobre blanco en la vista previa y en la invitación pública. Fuera de P6. **V86-c**: el botón «Abrir denuncia {slug}» (`moderation.ts`, P1).
- Comandos: `yarn typecheck` → 0 (19/19); `yarn lint:code` → 0; `vitest run test/admin test/provider-admin-buttons.test.tsx` → 185/185; `@rsvp/i18n test` → 63/63; Playwright `--project authed --project authed-dark --grep "admin-"` → 37/37 (antes de regenerar las 4 referencias); gitleaks **8.24.3** (binario oficial, sha256 `9991e0b2…ee29c` verificado) `protect --staged` y `git --log-opts=origin/chore/deploy-contabo-coolify..HEAD` → sin hallazgos.

### Punto 5 del veredicto: pasos exactos para Claude en el Mac

1. `git fetch origin fix/v-ola2-p6-admin && git checkout fix/v-ola2-p6-admin && corepack yarn install`; backend en `../RSVPBackend`, rama `chore/deploy-contabo-coolify` al día, stack Docker levantado según su `README.md`.
2. Botones del admin contra el backend real con Chrome real: `CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" WIDTH=390 node apps/universal/scripts/live/provider-admin-buttons.mjs admin` (y otra vez con `WIDTH=1280`). Esperado: «Usuarios › grant» con «¿Dar el rol de Organizador a …?» (Cancelar no envía; Confirmar → `PUT` 200); «Organizaciones» con correos y ningún id; «Operacion (salud)» con «Plantillas, fotos y música: No responde» y sin «-service». Pegar en el PR la tabla y la línea `Resumen:`.
3. Recorrido completo: `CHROMIUM_PATH=… node apps/universal/scripts/live-e2e.mjs`. Esperado: E4 llena los campos por `testID`, guarda y el tipo aparece en `/onboarding/1`; E12 lee «Invitaciones y páginas públicas: Disponible». Pegar la salida.
4. iPhone (V84): pasos 1 de «No verificado» más abajo. iPhone con VoiceOver (V85): paso 2.
5. iPhone y Android (V88): Admin › Plantillas › Nueva plantilla. Escribir `#3` en «Texto» y tocar «Guardar»: VoiceOver/TalkBack dice «Revisa el código de estos colores antes de guardar: Texto.» y el campo queda enfocado y visible sobre el teclado; tocarlo otra vez lo repite. Luego tocar la muestra, elegir «Blanco» y guardar: `POST /media/templates` sale con `#FFFFFF`. No hay selector del sistema en el teléfono (solo en la web).

## Ronda 2 (veredicto NO LISTO sobre `df3630e`)

| Punto | Qué se hizo |
|---|---|
| 1 | `templates.tsx`: al escribir se acepta `#RGB`, pero la vista previa y lo que se guarda llevan `#RRGGBB` (`sixDigits`), porque el motor de temas solo lee 6 cifras. Prueba: `#fff` en «Fondo» se envía como `canvas: "#FFFFFF"`. V88-b sigue abierto para el motor (`celebration-theme`), que también lee lo que llega por la API |
| 2 | V87, `event-types.tsx` (`TokenList`): los roles de anfitrión y las etiquetas de plantillas son listas. Se escribe uno, se toca «Agregar» y aparece como ficha; la ficha se quita con «Quitar {nombre}». Las etiquetas que ya usan las plantillas (`GET /media/admin/templates`) se ofrecen para tocar. Lo que quede escrito en el campo también cuenta al guardar, así que no se pierde un rol que no se agregó. Prueba nueva en `admin.test.tsx`. [Captura](V87-ronda2-roles-y-etiquetas-390x844.jpg) |
| 3 | Enlaces de las capturas del cuerpo del PR rehechos como `…?raw=true`, fijados en la cabeza nueva |
| 4 | `npx expo export --platform web` → 0 (2087 módulos, 11 bundles) · `node scripts/validate-harness.mjs` → 0 |

Comandos: `yarn typecheck` → 0 (19/19) · `yarn lint:code` → 0 · `vitest run test/admin test/provider-admin-buttons` → 186/186 · Playwright admin claro y oscuro con axe → 37/37. Regeneré solo `admin-tipos-evento-1440.png`: las fichas de rol y etiqueta cambian la columna ancha.
