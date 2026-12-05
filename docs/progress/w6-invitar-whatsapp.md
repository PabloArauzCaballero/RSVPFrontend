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

`docs/progress/evidence/w6-invitar-whatsapp/`: **70 capturas** (deviceScaleFactor 2, `reducedMotion: reduce`), Chromium 1243 de Linux:
- 390×844 claro y oscuro, es-BO y en-US: detalle, selector, edición, «Abierto en WhatsApp», estado «abierto el …», sin teléfono, no publicada, lista, selector de la cola, «Siguiente», resumen, «Mis mensajes» y editor;
- invitado → anfitrión en es-BO, en-US y pt-BR, claro y oscuro;
- 360×740, 768×1024 y 1280×800 de la lista y de «Mis mensajes» (es-BO, claro y oscuro).

`axe-report.json`: **0 resultados críticos o serios y 0 errores de página** en las 70. Arnés: `apps/universal/test/w6-visual/` (Vite + react-native-web + simulador). Comando: `cd apps/universal && node test/w6-visual/capture.mjs --chromium /opt/pw-browsers/chromium`.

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

## Hallazgo nuevo

- **W6-8** · No hay ruta para agregar o cambiar el teléfono de un invitado existente: `PATCH /celebrations/{id}/guests/{guestId}` de guest-rsvp 1.16.0 solo acepta `groupId` (`ChangeGuestGroup`). El «Agregar número» del plan no se puede hacer sin un cambio de contrato; el detalle dice el motivo y no ofrece una acción falsa. PF-2 (no ofrecer lo que no ocurre). Se registra en `bugs/catalogo`.

## No verificado (pasos para Claude en el Mac, en el PR)

Backend real con W3 (Playwright con Chrome real), iPhone real con WhatsApp, simulador sin WhatsApp, Android, TEST (`GUEST_INVITATION_LINK_KEY`, `PUBLIC_WEB_ORIGIN`) y referencias visuales de macOS.
