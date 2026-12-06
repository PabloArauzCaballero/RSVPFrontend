# W4 · Portal del proveedor: mensajes de WhatsApp (Plan WhatsApp 04-12, issue FE #296)

- **Rama:** `feat/w4-portal-mensajes`, desde `origin/chore/deploy-contabo-coolify` `cda68b49`; el 05-12 se trajo la oficial con `git merge` (`75ccc1fa`, trae P4 #304), sin rebase.
- **Arranque:** decisión del integrador del 05-12 («W4 arranca ahora»). W1 FE y FE #289 están fusionados. W2 (BE #233) se **fusionó** en `ab4c7f0b` (18:54 UTC): la copia de contratos se regeneró en ese commit (provider-catalog 3.19.0, guest-rsvp 1.16.0). Entre `9232fb58` y `ab4c7f0b` los specs y el fixture no cambian (`git diff 9232fb58 ab4c7f0b -- packages/contracts-openapi/specs packages/platform-whatsapp/fixtures` vacío): solo cambia `backend.lock.json`.
- **Fecha:** 2026-12-05. **Superficie verificada:** Expo web (react-native-web) en jsdom y en Chromium 1243 (Linux), siempre contra el simulador de contratos. **No** contra el backend real, ni en iPhone o Android.

## Qué entrega cada ID

| ID | Resultado observable | Nivel |
|---|---|---|
| W4-1 | «Nueva oferta» (servicio) lleva su mensaje de WhatsApp (caso `PROVIDER_INBOUND_SERVICE`, «Partir de un mensaje» con las propias y las de DOne, vista previa). Cada servicio tiene «Contacto y mensaje» para editarlos después: `PATCH` con `If-Match`; un número vacío conserva los destinos guardados. Al apagar «Usar un mensaje propio», el texto es-BO se quita y los de en-US/pt-BR que ya estaban vuelven tal cual (el editor solo escribe es-BO): la pantalla lo dice debajo del interruptor («Tu mensaje propio en inglés sigue guardado…»); igual en el editor de productos | TESTED |
| W4-2 | Productos y servicios envían `destinations.WHATSAPP` en E.164 (`+59170012345`). Se retiran `waLink` y `waNumber`. Un número sin código de país no se adivina. **El aviso «Revisa tu número de WhatsApp» queda PARCIAL:** el contrato 3.19.0 no le dice al dueño si su valor guardado es ilegible (hallazgo W4-8) | TESTED (PARCIAL en el aviso) |
| W4-3 | «Mis mensajes» (`/portal/mensajes`, pestaña de «Mi ficha»): los seis casos, la biblioteca de DOne («Usar como base»), las propias (crear, editar con `If-Match`, 412 con «Cargar la versión nueva» sin perder lo escrito, borrar con confirmación), «Usar por defecto», «Ofrecer a mis clientes» (hasta 3), tres idiomas, vista previa con datos de ejemplo y «Probar en el selector» (MessagePicker de W1). 422 `UNKNOWN_TEMPLATE_VARIABLE` marca la variable en su idioma; `CONTACT_IN_TEXT`, `TEMPLATE_LIMIT` y `TEMPLATE_OFFER_LIMIT` tienen su texto. El «Mensaje general del negocio» se integra aquí sin cambiar lo guardado | TESTED |
| W4-4 | Cotizaciones: «Responder por WhatsApp» con el tipo de respuesta (`PROVIDER_REPLY_*`), MessagePicker con `{cliente}`, `{oferta}`, `{fecha}` (el día del evento tal como lo eligió el cliente), `{ciudad}` e `{invitados}`, en el idioma de la cotización. El enlace lo arma `whatsappLink` y lo abre `openWhatsapp`. Sin `contact.whatsapp`: el motivo, correo y llamada. Una fila con `contactName: null` dice «Contacto no disponible» | TESTED |
| W4-5 | La vista previa del producto (resumen) y la del servicio muestran el mensaje que `/r` elige: el propio de la oferta, el de por defecto del caso, el general del negocio o el de DOne | TESTED |
| W4-6 | `mailto:` y `tel:` con manejo de error: si el sistema no abre, se dice y se ofrece copiar la dirección o el número | TESTED |
| W4-7 | `generate --ref ab4c7f0b` (merge de W2) + `check:generated` + `check:source`. `contract-mock` sirve `message-templates` (CRUD, 401, 428, 412, 422), `message-library`, `contact-templates` y el detalle de cotización con `contact.whatsapp` | TESTED |

## Comandos (2026-12-05, Linux)

| Comando | Salida |
|---|---|
| `RSVP_BACKEND_REPO=../RSVPBackend corepack yarn workspace @rsvp/contracts generate --ref ab4c7f0b` | 8 contratos en `ab4c7f0ba7b0`, provider-catalog 3.19.0, guest-rsvp 1.16.0, fixture `platform-whatsapp.parity.v1` (82c7c8828661); solo cambia `backend.lock.json` |
| `… check:generated` · `… check:source` | verificados 8 contratos y 1 fixture, también contra el BE en `ab4c7f0b` |
| `corepack yarn lint:code` | exit 0 |
| `corepack yarn typecheck` | 19/19 tareas, exit 0 |
| `corepack yarn workspace @rsvp/universal test` (tras el merge de la oficial) | 141 archivos, 1911 pasan, 1 saltada (ya estaba en la oficial), exit 0 |
| `npx turbo run lint` | 19/19 tareas, exit 0 |
| `… @rsvp/query-hooks test` · `forms` · `i18n` · `contracts` · `seo-web` | 411 · 242 · 74 · 10 · 452, todas en verde |
| `node test/w4-visual/capture.mjs --chromium /opt/pw-browsers/chromium` (desde `apps/universal`) | 74 capturas, 0 con resultados críticos o serios de axe ni errores de página |
| `gitleaks git --log-opts="origin/chore/deploy-contabo-coolify..HEAD" --redact --exit-code 1 .` (v8.24.3, sha256 verificado) | ver el PR |

**Prueba que falla sin el cambio:** con las fuentes de `cda68b49`, `test/w4-portal-mensajes.test.tsx` no carga (no existen `messages-screen`, `message-templates` ni las rutas del simulador) y las tres pruebas de W4-2 de `product-editor.test.tsx` reciben `"WHATSAPP": "https://wa.me/59170012345"` en lugar de `"+59170012345"`.

## Evidencia visual

`docs/progress/evidence/w4-portal-mensajes/` (archivos subidos, nada incrustado de fuera): 15 estados a 390×844 en claro y oscuro, es-BO y en-US (lista, cargando, error de red, vacío, editor desde la biblioteca, variable desconocida, selector abierto, responder cotización, vista previa del selector, «Abierto en WhatsApp», sin WhatsApp, servicio nuevo con mensaje, contacto del servicio, mensaje del servicio apagado con el aviso de otros idiomas, vista previa del producto); «Mis mensajes» y el editor también a 360, 768 y 1280; la vista previa del selector con una cotización en pt-BR. `axe-report.json` tiene el detalle. El arnés es `apps/universal/test/w4-visual/` (solo de pruebas; la app no lo importa) y usa el mismo reset web que `src/platform/web-shell.ts`.

**Diseño (impeccable, ui-ux-pro-max, accesibilidad, movimiento):** modo *Operate*, se conserva el mundo visual del portal (tokens de `packages/design-tokens`, `Section`, `Chip`, `OverflowMenu`, `ConfirmDialog`). Colores de DOne, nunca el verde de WhatsApp; el icono va con la palabra. El selector de caso usa `FilterSelect` (seis opciones, encima de `FILTER_SELECT_THRESHOLD`). Estado nunca solo por color (chips con texto). Objetivos de 44 px. **Movimiento:** no se agrega animación nueva; las hojas y diálogos son los de W1 y `@rsvp/ui` (`OverlayEnter`, que respeta «Reducir movimiento»). Las capturas se hicieron con `reducedMotion: "reduce"`.

## Lo que no se probó (NOT VERIFIED)

- Backend real (stack Docker con W2), `/r` del servicio abriendo `wa.me` con el texto y sin UTM, iPhone, Android, TEST y las referencias visuales de macOS (`e2e/__screenshots__`). Van en «Pasos para Claude en el Mac» del PR.
- Las referencias visuales de macOS de «Contacto» (destinos) y del resumen del producto cambian con este PR; se regeneran solo esas pantallas en el Mac.
- Lector de pantalla real (VoiceOver/TalkBack).

## Hallazgos nuevos

- **W4-8** (PF-6, PF-2): el contrato no expone si el WhatsApp guardado de una oferta es ilegible (`ProductSheet`/`OwnListing` devuelven solo el nombre del destino; `/r` responde 404 y suma `whatsapp_destination_unreadable_total` sin datos). Sin esa señal el portal no puede mostrar «Revisa tu número de WhatsApp» con datos reales. Propuesta: un campo aditivo en provider-catalog (`whatsappReadable` o un `missing` `DESTINATION_UNREADABLE`). **Actualización 2026-12-06:** decisión de Pablo, `whatsappReadable` en provider-catalog 3.20.0 (BE #251); el aviso del portal está en [w4-8-aviso-whatsapp.md](w4-8-aviso-whatsapp.md).
- **W4-9** (PF-6): `PATCH /providers/{id}/listings/{lid}` reemplaza el mapa `destinations` completo y ni `GET` ni la respuesta del `PATCH` devuelven los valores guardados (solo los nombres). El portal no puede mostrar el número actual ni cambiar uno sin reescribir el otro: hoy lo avisa en pantalla («Si escribes un número o un sitio, reemplazan los contactos guardados…») y un campo vacío no envía `destinations`. La solución de raíz es de contrato (devolver los valores enmascarados al dueño o un `PATCH` por destino): decisión del dueño.

## Archivos fuera de §3.2

Pedidos en FE #296 (comentario 7443255709). **Aceptados por escrito por el integrador** el 2026-12-06 a las 02:08 UTC (FE #296, comentario [7449716317](https://github.com/PabloArauzCaballero/RSVPFrontend/issues/296#issuecomment-7449716317)), los 4:

1. `apps/universal/src/provider/screens.ts`: la línea que exporta `MessagesScreen`.
2. `apps/universal/src/platform/loading-profiles.ts`: la entrada `messages` en `PORTAL_LOADING`.
3. `apps/universal/src/provider/destinations-screen.tsx`: `BusinessTemplateSection` pasa a «Mis mensajes». P5 (#303) también toca este archivo: va primero P5 y, cuando entre, W4 trae la oficial con `git merge` y resuelve.
4. `apps/universal/test/product-editor.test.tsx`: las aserciones exigen E.164 y se mudan a la pantalla nueva, sin debilitarse.

## Mitigación de W4-8 mientras el BE no lo exponga

El integrador dejó W4-8 como hallazgo abierto que **no bloquea** W4 (mismo comentario). Hasta que provider-catalog diga si el WhatsApp guardado es ilegible:

- El portal ya no crea valores ilegibles: productos y servicios solo envían E.164 validado por `PhoneField` (W4-2), nunca un `wa.me` armado en la app.
- Los `wa.me` guardados antes de W4 los sigue leyendo el BE con `readWhatsappNumber` (plan §2.8, sin migración), así que `/r` funciona igual para ellos.
- Si un valor viejo no se puede leer, `/r` responde 404 `DESTINATION_NOT_FOUND` y el BE suma `whatsapp_destination_unreadable_total` (sin datos personales).
- El proveedor lo corrige volviendo a escribir su número: en el paso «Contacto» del producto o en «Contacto y mensaje» del servicio. Se guarda en E.164 por una acción suya.
- Falta solo el aviso proactivo «Revisa tu número de WhatsApp» con datos reales: por eso W4-2 sigue PARCIAL en el aviso.
