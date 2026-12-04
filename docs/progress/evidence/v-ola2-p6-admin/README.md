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
