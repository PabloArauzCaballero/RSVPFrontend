# W6 FE · Anfitrión → invitados por WhatsApp (plan WhatsApp 04-12, issue #296)

Rama `feat/w6-invitar-whatsapp`, desde `origin/chore/deploy-contabo-coolify` `cda68b49`. IDs **W6-1 a W6-7**. Dependencias fusionadas: W1 FE (#301), FE #289 (V-T), W3 BE (BE #235, merge `d6d938f7`, guest-rsvp 1.16.0), P1 (#300) y P2 (#302). **P4 (#304) sigue abierto**: este carril toca `guest-detail-screen.tsx` y `guest-list-screen.tsx`, que P4 también cambia; cuando P4 entre se trae la oficial con `git merge` (sin rebase). FE #297 (privacidad, W-legal) se fusiona junto con W6.

Fecha de la evidencia: 2026-12-05 (UTC). Node v22.23.5 en la nube (`.nvmrc` pide 24.18.1). **Sin Docker** en esta sesión.

## Resultado observable

- **W6-1** · Detalle de invitado con teléfono: «Invitar por WhatsApp» y «Recordar por WhatsApp» (este último solo si no respondió). Abre el `MessagePicker` de W1 en **flujo de servidor**: las opciones son las propias del anfitrión y las de DOne (`GET /me/message-templates`), el texto que se ve es el que confirma guest-rsvp (`…/whatsapp/preview`, con el enlace como `…/rsvp/•••`), y «Abrir WhatsApp» pide `…/whatsapp/links` (SELECTED, `Idempotency-Key` por intención) y abre el `wa.me` del invitado con su enlace personal derivado. «Editar este mensaje» edita la **plantilla** de ese envío (con `{enlace}` como variable; 600 caracteres y solo las variables del caso) y no se guarda. Sin teléfono: se dice el motivo y no hay acción (ver hallazgo W6-8).
- **W6-2** · Lista: «Invitar a los pendientes por WhatsApp» y «Recordar a los pendientes» (solo si hay pendientes). Un solo pedido de `links` con `audience=PENDING`; de a uno «Abrir WhatsApp para {nombre}»; al volver (`AppState` background → active en nativo; `visibilitychange`/`pageshow` en la web) marca `…/opened` y deja el foco en «Siguiente: {nombre}», con «Saltar» y «Terminar». Muestra quiénes quedaron fuera y por qué (`NO_PHONE`, `OPTED_OUT`, `LIMIT`, `BOUNCED`). Acción por fila «WhatsApp» solo con número.
- **W6-3** · «Mis mensajes» (`/invitados/mensajes`, entrada desde Invitados): casos Invitación, Recordatorio y Agradecimiento; propias y de DOne; «Usar por defecto»; crear, editar (`If-Match`, 412 explicado) y eliminar; texto en es-BO, en-US y pt-BR; variables insertables; aviso «{nombre} es el nombre que cargaste del invitado»; vista previa con datos de ejemplo.
- **W6-4** · Publicar: «Compartir por WhatsApp» (`https://wa.me/?text=` título + enlace público) junto a copiar; si no abre, el respaldo con el texto para copiar.
- **W6-5** · Invitado → anfitrión: junto al `tel:` (solo si `hostContact.phone` está publicado con consentimiento y es E.164), «Escribir por WhatsApp» con la plantilla `GUEST_TO_HOST` de DOne en el idioma del invitado. App: `openWhatsapp` con respaldo. seo-web: enlace en pestaña nueva con `rel="noopener noreferrer"` y `referrerpolicy="no-referrer"` (la URL de la página puede llevar la credencial del invitado, PF-1).
- **W6-6** · «Invitación: abierto en WhatsApp el …» (fecha en la zona de la celebración) en la lista y el detalle, desde `whatsappStatus`. Nunca «Enviado» (PF-2; una prueba recorre el namespace en los tres idiomas).
- **W6-7** · `packages/contracts` regenerado con `generate --ref d6d938f7` (solo cambia guest-rsvp 1.15.1 → 1.16.0) y simulador `contract-mock` de las rutas nuevas de guest-rsvp, con el núcleo compartido **inyectado** (no copiado).

## REQ → cambio → prueba → resultado

| ID | Cambio | Prueba | Nivel |
|---|---|---|---|
| W6-1 | `host/guests/guest-detail-screen.tsx`, `host/guests/whatsapp-queue.tsx` (`GuestWhatsappPicker`), `query-hooks/src/guest/whatsapp-invitations.ts`, extensión aditiva `server` de `messages/message-picker.tsx` | `test/w6-whatsapp.test.tsx` (3 de detalle: positivo, edición y negativos: sin teléfono, 409 no publicada, openURL rechazado y reintento con la misma clave) | **TESTED** (web, simulador) |
| W6-2 | `guest-list-screen.tsx`, `whatsapp-queue.tsx` (`WhatsappQueueSheet`), cola pura en `whatsapp-invitations.ts` | `w6-whatsapp.test.tsx` (3 de cola + 2 puros), `w6-whatsapp.native.test.tsx` (ios y android: `inactive` no cuenta, background → active marca una sola vez) | **TESTED** (web y cableado `Platform.OS`); iPhone/Android reales **NOT VERIFIED** |
| W6-3 | `host/guests/messages-screen.tsx`, ruta `app/(host)/invitados/mensajes.tsx`, `query-hooks/src/guest/message-templates.ts` | `w6-whatsapp.test.tsx` (crear, validar, por defecto; 412 con `If-Match "1"`) | **TESTED** |
| W6-4 | `host/publish-checklist.tsx` | `test/w6-publish-guest.test.tsx` (2) | **TESTED** |
| W6-5 | `guest/rsvp-screen.tsx`, `seo-web/components/rsvp/rsvp-status.tsx`, `guestToHostMessage` | `w6-publish-guest.test.tsx` (1), `apps/seo-web/tests/w6-guest-to-host.test.tsx` (5: es-BO, en-US, pt-BR, sin número) | **TESTED** |
| W6-6 | `WhatsappStatusLine` en lista y detalle | `w6-whatsapp.test.tsx` | **TESTED** |
| W6-7 | `packages/contracts/**`, `packages/testing/src/contract-mock.ts` | `check:generated` (exit 0), todas las pruebas de arriba usan el simulador | **TESTED** (capa FE). Contra guest-rsvp real: **NOT VERIFIED** |

**Fallan sin el cambio:** con las cinco pantallas devueltas a la base (`git show origin/chore/deploy-contabo-coolify:<archivo>`), `w6-whatsapp*.test.tsx` + `w6-publish-guest.test.tsx` dan `11 failed | 10 passed (21)` (las 10 que pasan son las puras, de i18n y de «Mis mensajes», que es pantalla nueva) y `w6-guest-to-host.test.tsx` da `4 failed | 1 passed (5)`.

## Evidencia visual

`docs/progress/evidence/w6-invitar-whatsapp/` (corrida del 06-12 sobre la corrección del VEREDICTO 6bcdfb6): **86 capturas** del arnés (deviceScaleFactor 2, `reducedMotion: reduce`), Chromium 1243 de Linux:
- 390×844 claro y oscuro, es-BO y en-US: detalle, selector, edición, «Comprobando…» (`picker-checking`, guest-rsvp lento), pestaña bloqueada (`blocked`), «Abierto en WhatsApp», estado «abierto el …», sin teléfono, no publicada, lista, selector de la cola, «Siguiente», resumen, «Mis mensajes», editor, Publicar («Compartir por WhatsApp») y su respaldo;
- invitado → anfitrión en la app en es-BO, en-US y pt-BR, claro y oscuro;
- 360×740, 768×1024 y 1280×800 de la lista y de «Mis mensajes» (es-BO, claro y oscuro).

`axe-report.json`: **0 resultados críticos o serios, 0 errores de página y 0 elementos fuera de la pantalla** en las 86. El arnés usa el mismo reset de página que Expo Router. Arnés: `apps/universal/test/w6-visual/` (Vite + react-native-web + simulador; `&block=1` bloquea las pestañas nuevas, `&slow=1` hace lenta la vista previa). Comando: `cd apps/universal && node test/w6-visual/capture.mjs --chromium /opt/pw-browsers/chromium`.

`web/`: **8 capturas** de la RSVP pública de seo-web (W6-5) sobre el **build de producción** (`next build` exit 0) contra el fixture (`scripts/fixture-api.mjs` + `tests/w6-visual/fixture.mjs`, que publica un teléfono de ejemplo): es-BO, en-US y pt-BR a 390×844 claro y oscuro, y es-BO a 360×740. `web/axe-report.json`: 0 críticos o serios, enlace dentro de la pantalla, 44 px de alto, `target="_blank"`, `rel="noopener noreferrer"` y `referrerpolicy="no-referrer"`. Es un fixture: prueba la presentación, no el backend.

- **Referencias de la puerta visual de macOS:** no se regeneraron (son de macOS y solo se regeneran en macOS). Las pantallas cambiadas que tienen referencia (`host-invitados*`, detalle, publicar, RSVP cerrado) están en los pasos para el Mac.
- **Movimiento:** sin animación nueva. Las hojas son las de W1 (`OverlayEnter`, respeta «Reducir movimiento»). Foco al volver de WhatsApp en «Siguiente» (probado).
- **Colores:** solo tokens de DOne; icono `share` monocromo junto a la palabra «WhatsApp».

## Decisiones dentro del carril

1. **`MessagePicker` con flujo de servidor (archivo de W1, fuera de §3.2).** En (b) el enlace y el texto final los arma guest-rsvp (la credencial nunca pasa por el cliente, §2.1 b). El selector armaba el enlace localmente, así que se agregó una prop opcional `server` (`onSelection`, `confirmed`, `open`, `editProblem`, `labels`). Sin ella el comportamiento de W1 no cambia (sus 22 pruebas siguen verdes). Alternativa descartada: copiar el selector en W6 (prohibido copiar-pegar).
2. **Enlaces vencidos → clave nueva.** El prompt pide «si vencen, pedirlos con la misma clave», pero el contrato de 1.16.0 y el código de W3 (`whatsapp-invitations.ts`: la repetición devuelve la primera respuesta, con el mismo `expiresAt`) hacen que la misma clave devuelva los mismos enlaces vencidos. Se usa la misma clave en cada reintento de la misma intención y **una clave nueva** cuando los enlaces vencieron (nueva intención). Un invitado con un enlace sin abrir y válido recibe el mismo envío igual (regla del BE), así que no se duplica.
3. **`opened` al volver.** Se informa `…/opened` cuando la persona vuelve a DOne (o toca «Siguiente»/«Terminar»/«Cerrar» después de abrir, por si un navegador de escritorio no ocultó la pestaña). Nunca antes de que el sistema tome el enlace y nunca como «enviado».
4. **Privacidad:** la respuesta de `links` y la vista previa no van a ninguna caché persistente (`gcTime: 0`, solo estado del componente) y ninguna clave de consulta lleva texto, teléfono ni URL (un texto editado va como largo + hash FNV-1a). Nada se registra.
5. **«Mis mensajes» no va en el menú ⋯**: la prueba de la reorganización fija ese menú; la entrada es un enlace discreto junto a las acciones de WhatsApp.

## Archivos fuera de §3.2 (se pide aceptación en #296)

- `apps/universal/src/messages/message-picker.tsx` (W1): prop opcional `server` (decisión 1).
- `apps/universal/src/host/{routes.ts,screens.ts}` y `apps/universal/src/platform/loading-profiles.ts`: una línea cada uno para registrar `/invitados/mensajes` en la zona perezosa del anfitrión (regla M13; sin eso falla `test/lazy-zones.test.tsx`).
- `packages/query-hooks/src/guest/index.ts`: dos `export *` de los archivos nuevos.
- `apps/universal/src/platform/whatsapp.ts` (W1, corrección del 06-12): la función nueva `reserveWhatsapp`, aditiva; `openWhatsapp` no cambia (las pruebas de W1 siguen verdes). Va junto a `openWhatsapp` porque es la misma responsabilidad (la única forma en que la app abre WhatsApp).

## Hallazgo nuevo

- **W6-8** · No hay ruta para agregar o cambiar el teléfono de un invitado existente: `PATCH /celebrations/{id}/guests/{guestId}` de guest-rsvp 1.16.0 solo acepta `groupId` (`ChangeGuestGroup`). El «Agregar número» del plan no se puede hacer sin un cambio de contrato. El detalle dice solo el motivo («{nombre} no tiene un número de WhatsApp en tu lista, así que no hay un chat para abrir») y no pide una acción que no existe; la clave `detail.addPhone`, que nadie usaba, se quitó de los tres idiomas. PF-2. Se registra en `bugs/catalogo`.

## Corrección del VEREDICTO 6bcdfb6: NO LISTO (06-12, correctora del integrador)

| Punto | Causa raíz | Cambio | Prueba |
|---|---|---|---|
| 1 · la fila de WhatsApp de la lista se salía de la pantalla | Una fila con `flexWrap` dentro de otra fila con `flexWrap`: la interna toma el ancho de su contenido, así que «Recordar a los pendientes» no bajaba de línea (terminaba a 618 px en 390 y en 360). | `guest-list-screen.tsx`: una sola fila que envuelve; cada botón es hijo directo, limitado al ancho de la fila (`maxWidth: 100%`), así una etiqueta larga baja dentro del botón. | El arnés mide ahora, en cada captura, que nada que se pueda tocar quede fuera de la pantalla, y falla si pasa (`offscreen` en `axe-report.json`). Con el código anterior la medición da `whatsapp-queue-remind [367, 618]`; con el nuevo, `[20, 271]` a 360 y a 390. |
| 1 (nota) · «la lista ya se desbordaba antes de W6» (496 px) | **No es un bug del producto: era el arnés.** `index.html` ponía `body { display: flex }`, y así `#root` crecía hasta la línea más ancha del contenido. La app web real usa el reset de Expo Router (`#root,body,html{height:100%} body{overflow:hidden} #root{display:flex}`, `expo-router/build/static/html.js`), con `body` como bloque. | El arnés usa ahora ese mismo reset. | Con el reset real, a 360 y a 390 ningún elemento pasa el ancho de la pantalla (también con el archivo de la oficial). Se registra en `bugs/catalogo` como W6-9 descartado, con la medición. |
| 2 · en la web podía marcar «Abierto en WhatsApp» con la ventana bloqueada (PF-2) | `openWhatsapp` se llamaba después de esperar `…/links`; react-native-web abre con `window.open(url, "_blank", "noopener")`, que devuelve `null` siempre, abra o no. Safari solo deja abrir una pestaña en el instante del toque. | `platform/whatsapp.ts` · `reserveWhatsapp()`: en la web reserva una pestaña vacía **en el toque**, antes de cualquier `await`; si el navegador la bloquea (`null`) el resultado es «failed» y se ve el respaldo con el texto; si llega el enlace, corta el `opener` y la manda a `wa.me`; si no hay enlace (problema o nadie a quien escribir), la cierra. iPhone y Android siguen con `Linking.openURL`. Lo usan el selector de un invitado, el inicio de la cola, «Abrir WhatsApp para {nombre}» y «Reintentar». | `w6-whatsapp.test.tsx`: la pestaña se reserva dentro del toque (antes de la respuesta), `opener` en `null`; pestaña bloqueada → respaldo y **nunca** `…/opened` aunque la persona vuelva (detalle y cola); sin enlace → la pestaña se cierra; `w6-whatsapp.native.test.tsx`: en iOS y Android no se reserva ninguna. Capturas `w6-blocked-*`. |
| 3 · la evidencia era de `701c9fe1` | — | Capturas, axe y salidas de nuevo sobre la cabeza nueva. | Ver «Evidencia visual». |
| 4 / G · choques con W4, W5 y #297 | — | Orden escrito en el cuerpo del PR (el de la orquestadora): #307 entra después de #305 y #306, hace `git merge` de la oficial, resuelve `message-picker.tsx` conservando las props de W5 y las de W6, y regenera el lock con `generate --ref ab4c7f0b`. | — |
| A · axe «serious» `aria-progressbar-name` mientras se comprueba el texto | El `ActivityIndicator` de «Comprobando…» era un `progressbar` sin nombre. Las palabras al lado ya lo dicen. | `message-picker.tsx` (`ServerLine`): el indicador queda oculto para los lectores de pantalla (`aria-hidden`, `accessibilityElementsHidden`, `importantForAccessibility`). | Prueba con axe mientras la vista previa carga (`w6-whatsapp.test.tsx`) y escena `w6-picker-checking-*` del arnés con guest-rsvp lento (`&slow=1`). |
| B · después de un 412 en «Mis mensajes» no se podía volver a guardar | El borrador guardaba la versión de cuando se abrió el editor y nadie la actualizaba. | `messages-screen.tsx`: ante `TEMPLATE_VERSION_MISMATCH` el editor vuelve a leer la lista y toma la versión guardada ahora (nombre, textos y versión). El aviso «Lo cargamos de nuevo: revísalo y vuelve a guardar» ahora es cierto. | La prueba del 412 sigue hasta el segundo «Guardar»: `If-Match` `"1"` y luego `"2"`, y la plantilla queda en la versión 3. |
| C · el texto pedía una acción que no existe | — | `detail.noPhone` dice solo el motivo en es-BO, en-US y pt-BR; `detail.addPhone` se quitó. | La prueba exige el texto y que no diga «agrega/añade». |
| D · archivos fuera de §3.2 | — | Se pide otra vez la aceptación en #296, con la lista exacta (incluye `platform/whatsapp.ts`, nuevo en esta corrección). | — |
| E · faltaban capturas | — | Publicar («Compartir por WhatsApp» y su respaldo) en el arnés; la RSVP de seo-web sobre el **build de producción** (`next build` en 0) contra el fixture. | `w6-publish-*`, `w6-publish-fallback-*` y `web/w6-web-rsvp-guest-to-host-*` (es-BO, en-US, pt-BR; 390 y 360). |
| F · paso de Safari con bloqueador | — | En «Pasos para Claude en el Mac» del PR. | NOT VERIFIED aquí (no hay Safari en la nube). |
| No bloqueantes | — | «Terminar» de la hoja informa `opened` como el del resumen; «Saltar» también en el último invitado; mientras se escribe una edición, «Comprobando…» y «Abrir WhatsApp» apagado (antes se veía el texto confirmado anterior y se podía abrir). | Tres pruebas nuevas en la cola y la de axe del selector. |

**Fallan sin la corrección:** con los ocho archivos de código e i18n devueltos a `6bcdfb6`, `w6-whatsapp.test.tsx` + `w6-whatsapp.native.test.tsx` dan `12 failed | 12 passed (24)`.

## No verificado (pasos para Claude en el Mac, en el PR)

Backend real con W3 (Playwright con Chrome real), iPhone real con WhatsApp, simulador sin WhatsApp, Android, Safari (red lenta y bloqueador de ventanas), TEST (`GUEST_INVITATION_LINK_KEY`, `PUBLIC_WEB_ORIGIN`) y referencias visuales de macOS.
