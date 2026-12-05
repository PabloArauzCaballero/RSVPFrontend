# W4 · Portal del proveedor: mensajes de WhatsApp (Plan WhatsApp 04-12, issue FE #296)

- **Rama:** `feat/w4-portal-mensajes`, desde `origin/chore/deploy-contabo-coolify` `cda68b49`.
- **Arranque:** decisión del integrador del 05-12 («W4 arranca ahora»). W1 FE y FE #289 están fusionados. W2 (BE #233) sigue **sin fusionar**: la copia de contratos sale de su cabeza `9232fb58` (provider-catalog 3.19.0; trae guest-rsvp 1.16.0 porque W3 ya está en la oficial). P5 (FE #303) sigue abierto.
- **Fecha:** 2026-12-05. **Superficie verificada:** Expo web (react-native-web) en jsdom y en Chromium 1243 (Linux), siempre contra el simulador de contratos. **No** contra el backend real, ni en iPhone o Android.

## Qué entrega cada ID

| ID | Resultado observable | Nivel |
|---|---|---|
| W4-1 | «Nueva oferta» (servicio) lleva su mensaje de WhatsApp (caso `PROVIDER_INBOUND_SERVICE`, «Partir de un mensaje» con las propias y las de DOne, vista previa). Cada servicio tiene «Contacto y mensaje» para editarlos después: `PATCH` con `If-Match`; un número vacío conserva los destinos guardados | TESTED |
| W4-2 | Productos y servicios envían `destinations.WHATSAPP` en E.164 (`+59170012345`). Se retiran `waLink` y `waNumber`. Un número sin código de país no se adivina. **El aviso «Revisa tu número de WhatsApp» queda PARCIAL:** el contrato 3.19.0 no le dice al dueño si su valor guardado es ilegible (hallazgo W4-8) | TESTED (PARCIAL en el aviso) |
| W4-3 | «Mis mensajes» (`/portal/mensajes`, pestaña de «Mi ficha»): los seis casos, la biblioteca de DOne («Usar como base»), las propias (crear, editar con `If-Match`, 412 con «Cargar la versión nueva» sin perder lo escrito, borrar con confirmación), «Usar por defecto», «Ofrecer a mis clientes» (hasta 3), tres idiomas, vista previa con datos de ejemplo y «Probar en el selector» (MessagePicker de W1). 422 `UNKNOWN_TEMPLATE_VARIABLE` marca la variable en su idioma; `CONTACT_IN_TEXT`, `TEMPLATE_LIMIT` y `TEMPLATE_OFFER_LIMIT` tienen su texto. El «Mensaje general del negocio» se integra aquí sin cambiar lo guardado | TESTED |
| W4-4 | Cotizaciones: «Responder por WhatsApp» con el tipo de respuesta (`PROVIDER_REPLY_*`), MessagePicker con `{cliente}`, `{oferta}`, `{fecha}` (el día del evento tal como lo eligió el cliente), `{ciudad}` e `{invitados}`, en el idioma de la cotización. El enlace lo arma `whatsappLink` y lo abre `openWhatsapp`. Sin `contact.whatsapp`: el motivo, correo y llamada. Una fila con `contactName: null` dice «Contacto no disponible» | TESTED |
| W4-5 | La vista previa del producto (resumen) y la del servicio muestran el mensaje que `/r` elige: el propio de la oferta, el de por defecto del caso, el general del negocio o el de DOne | TESTED |
| W4-6 | `mailto:` y `tel:` con manejo de error: si el sistema no abre, se dice y se ofrece copiar la dirección o el número | TESTED |
| W4-7 | `generate --ref 9232fb58` + `check:generated`. `contract-mock` sirve `message-templates` (CRUD, 401, 428, 412, 422), `message-library`, `contact-templates` y el detalle de cotización con `contact.whatsapp` | TESTED |

## Comandos (2026-12-05, Linux)

| Comando | Salida |
|---|---|
| `RSVP_BACKEND_REPO=../RSVPBackend corepack yarn workspace @rsvp/contracts generate --ref 9232fb58` | 8 contratos, provider-catalog 3.19.0, guest-rsvp 1.16.0, fixture `platform-whatsapp.parity.v1` (82c7c8828661) |
| `corepack yarn workspace @rsvp/contracts check:generated` | verificados 8 contratos y 1 fixture |
| `corepack yarn lint:code` | exit 0 |
| `corepack yarn typecheck` | 19/19 tareas, exit 0 |
| `corepack yarn workspace @rsvp/universal test` | 140 archivos, 1878 pasan, 1 saltada (ya estaba), exit 0 |
| `… @rsvp/query-hooks test` · `forms` · `i18n` · `contracts` · `seo-web` | 411 · 242 · 74 · 10 · 452, todas en verde |
| `node test/w4-visual/capture.mjs --chromium /opt/pw-browsers/chromium` (desde `apps/universal`) | 70 capturas, 0 con resultados críticos o serios de axe ni errores de página |
| `gitleaks git --log-opts="origin/chore/deploy-contabo-coolify..HEAD" --redact --exit-code 1 .` (v8.24.3, sha256 verificado) | ver el PR |

**Prueba que falla sin el cambio:** con las fuentes de `cda68b49`, `test/w4-portal-mensajes.test.tsx` no carga (no existen `messages-screen`, `message-templates` ni las rutas del simulador) y las tres pruebas de W4-2 de `product-editor.test.tsx` reciben `"WHATSAPP": "https://wa.me/59170012345"` en lugar de `"+59170012345"`.

## Evidencia visual

`docs/progress/evidence/w4-portal-mensajes/` (archivos subidos, nada incrustado de fuera): 14 estados a 390×844 en claro y oscuro, es-BO y en-US (lista, cargando, error de red, vacío, editor desde la biblioteca, variable desconocida, selector abierto, responder cotización, vista previa del selector, «Abierto en WhatsApp», sin WhatsApp, servicio nuevo con mensaje, contacto del servicio, vista previa del producto); «Mis mensajes» y el editor también a 360, 768 y 1280; la vista previa del selector con una cotización en pt-BR. `axe-report.json` tiene el detalle. El arnés es `apps/universal/test/w4-visual/` (solo de pruebas; la app no lo importa) y usa el mismo reset web que `src/platform/web-shell.ts`.

**Diseño (impeccable, ui-ux-pro-max, accesibilidad, movimiento):** modo *Operate*, se conserva el mundo visual del portal (tokens de `packages/design-tokens`, `Section`, `Chip`, `OverflowMenu`, `ConfirmDialog`). Colores de DOne, nunca el verde de WhatsApp; el icono va con la palabra. El selector de caso usa `FilterSelect` (seis opciones, encima de `FILTER_SELECT_THRESHOLD`). Estado nunca solo por color (chips con texto). Objetivos de 44 px. **Movimiento:** no se agrega animación nueva; las hojas y diálogos son los de W1 y `@rsvp/ui` (`OverlayEnter`, que respeta «Reducir movimiento»). Las capturas se hicieron con `reducedMotion: "reduce"`.

## Lo que no se probó (NOT VERIFIED)

- Backend real (stack Docker con W2), `/r` del servicio abriendo `wa.me` con el texto y sin UTM, iPhone, Android, TEST y las referencias visuales de macOS (`e2e/__screenshots__`). Van en «Pasos para Claude en el Mac» del PR.
- Las referencias visuales de macOS de «Contacto» (destinos) y del resumen del producto cambian con este PR; se regeneran solo esas pantallas en el Mac.
- Lector de pantalla real (VoiceOver/TalkBack).

## Hallazgo nuevo

- **W4-8** (PF-6, PF-2): el contrato no expone si el WhatsApp guardado de una oferta es ilegible (`ProductSheet`/`OwnListing` devuelven solo el nombre del destino; `/r` responde 404 y suma `whatsapp_destination_unreadable_total` sin datos). Sin esa señal el portal no puede mostrar «Revisa tu número de WhatsApp» con datos reales. Propuesta: un campo aditivo en provider-catalog (`whatsappReadable` o un `missing` `DESTINATION_UNREADABLE`).
