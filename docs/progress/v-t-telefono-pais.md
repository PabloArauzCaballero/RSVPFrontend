# V-T · Teléfono con país (V1–V4, y V66) · 2026-12-04

Rama `feat/v-t-telefono-pais`, sale de `chore/deploy-contabo-coolify` (`a022252e`). Seguimiento: issue «Plan visual 04-12» (#288).

## Qué cambia

- **V1.** Un solo campo de teléfono en toda la app: botón de país (bandera y código, hoja con buscador por nombre en cualquier idioma, código ISO o código de marcación; Bolivia primero y elegido) y el número en su propio campo. 12 campos de la app + el de cotizar del sitio público:
  invitado (`host/guests/guest-form-screen.tsx`), registro y registro anterior (`auth/register-screen.tsx`, `auth/legacy-register-screen.tsx`), datos personales (`account/profile/account-screens.tsx`), solicitud de proveedor (`account/partner-request-screen.tsx`), cotizar desde el evento (`host/providers/quote-screen.tsx`), cotizar en la ficha del partner (`partner/partner-screens.tsx`), perfil público del proveedor (`provider/microsite-screen.tsx`), producto nuevo y contacto del producto (`provider/product-editor/steps.tsx` ×2), alta de partner en admin (`admin/partners/partner-steps.tsx` ×2), **nueva oferta** (`provider/services-screen.tsx`, pedía un enlace `https://wa.me/…`: es V66 del barrido V-A) y seo-web `components/provider/quote-cart.tsx`.
- **V2.** Ningún campo de teléfono muestra error mientras se escribe: al escribir se oculta el mensaje de ese campo y vuelve al salir del campo o al guardar. En el formulario de invitado vale para todos sus campos.
- **V3.** Textos de ayuda y errores sin «con código de país» repetido (es-BO, en-US; pt-BR en `common`, que es el único espacio de nombres de la app traducido a pt-BR: las pantallas del anfitrión no se ofrecen en portugués, ver `packages/i18n/src/server.ts`).
- **V4.** `77377232` con Bolivia elegido se guarda como `+59177377232`.
- **Backend:** no hace falta PR. Guest (`^\+[1-9]\d{7,14}$`), Identity (`^\+[1-9][0-9]{6,14}$`), cotización (`^\+?[0-9 ()-]{6,24}$`), solicitud de proveedor (`^\+?[0-9]{7,20}$`), partner (`^\+?[0-9][0-9 ]{6,19}$`), micrositio (`^\+?[0-9]{6,15}$`) y el enlace `wa.me` del producto aceptan todos un E.164 de 8 a 15 dígitos, que es lo único que manda el campo. Leído en BE `chore/deploy-contabo-coolify` `bd736938`. No se migran datos.

## Evidencia

| REQ | Prueba | Resultado |
|---|---|---|
| V4 `toE164`, `parsePhone`, `isValidPhone`, lista de países | `packages/forms/src/phone.test.ts` (21 pruebas) | PASS |
| Esquemas (invitado, cotización, solicitud, partner) | `packages/forms` 94 pruebas | PASS |
| `SearchableSelect` con bandera, palabras de búsqueda y texto corto | `packages/ui` 418 pruebas | PASS |
| Componente `PhoneField` (incluye bloqueo del país al enviar y error unido con `aria-describedby`) | `apps/universal/test/phone-field.test.tsx` (8) | PASS |
| Hoja del selector: margen de la zona segura (V37) y `disabled` | `packages/ui/src/searchable-select.native.test.tsx` (6, con `Platform.OS = "ios"`) | PASS |
| Pantallas (invitado, registro, perfil, solicitud, producto) | `apps/universal` suite completa | PASS (ver abajo) |
| `PhoneInput` de seo-web | `apps/seo-web/tests/phone-input.test.tsx` (5) | PASS |
| Formulario de invitado en Chromium real, 390×844, claro y oscuro | `apps/universal/scripts/evidence/v-t-phone-field.mjs` contra la web exportada (`EXPO_PUBLIC_API_URL=/api expo export`) y el mock de contratos | PASS: botón «Código de país: Bolivia (+591)», hoja con Bolivia primero, `+54` → Argentina, sin error mientras se escribe `7737723`, error al salir, POST con `phone: "+59177377232"` |

Capturas en `docs/progress/evidence/v-t-telefono-pais/` (`1-formulario-bolivia`, `2-select-abierto`, `3-select-buscar-codigo`, `4-escribiendo-sin-error`, `5-error-al-salir`, `6-guardado`, en `light` y `dark`) y `resultado.json`.

Comandos (2026-12-04, Node 22.23.5):

```
packages/forms   npx vitest run   -> 7 archivos, 94 pruebas, exit 0;  npx tsc --noEmit -> exit 0
packages/ui      npx vitest run   -> 26 archivos, 418 pruebas, exit 0; npx tsc --noEmit -> exit 0
packages/auth    npx vitest run   -> 9 archivos (1 omitido: identity-live, necesita Identity real), 133 pruebas, exit 0; tsc exit 0
packages/i18n    npx vitest run   -> 7 archivos, 63 pruebas, exit 0;  tsc exit 0
apps/universal   npx vitest run   -> 130 archivos, 1756 pruebas (1 omitida, preexistente), exit 0; npx tsc --noEmit -> exit 0
apps/seo-web     npx vitest run   -> 47 archivos, 429 pruebas, exit 0; npx tsc --noEmit -> exit 0
raíz             npx eslint . --max-warnings 0 -> exit 0
raíz             node scripts/validate-harness.mjs -> exit 0
```

## Límites y lo no probado

- **iPhone (nativo):** no hay macOS ni simulador en este entorno. El campo no tiene archivo `.native.tsx`: usa `SearchableSelect`, que en iOS ya abre su hoja sin animación de opacidad y con el teclado (prueba `searchable-select.native.test.tsx`, que corre con `Platform.OS = "ios"`). La bandera es un emoji (letras regionales), que iOS dibuja. Falta mirarlo en un iPhone.
- **Letra grande:** en la web de la app los tamaños son en px; la letra grande de iOS (Dynamic Type) solo se ve en el teléfono.
- **Backend real:** sin Docker en este entorno (y las suites con Docker están prohibidas para este carril). El recorrido usa el mock de contratos; el cuerpo del POST se comparó con la regla del Guest service leída en el código.
- **Líneas base visuales de la app** (`apps/universal/e2e/__screenshots__`, tomadas en macOS): cambian `portal-producto-nuevo`, `portal-producto-contacto`, `portal-servicios` y, si muestran el WhatsApp, `portal-perfil`. Hay que regenerarlas en macOS (`yarn workspace @rsvp/universal test:visual --update-snapshots`) y mirarlas.
- **Los números viejos guardados sin `+`** se muestran como bolivianos y no se reescriben al abrir y guardar el perfil; los esquemas que copian la regla del backend siguen aceptándolos.

## Ronda de corrección tras el veredicto `f6d199e` (2026-12-04)

Evidencia nueva con `apps/universal/scripts/evidence/v-t-phone-field-more.mjs` (Chromium real, web exportada de la app + mock de contratos; seo-web en `next dev` con `scripts/fixture-api.mjs` y las dos lecturas de proveedor que la cotización necesita). Resultado en `evidence/v-t-telefono-pais/resultado-mas.json`:

| Qué | Resultado |
|---|---|
| 360×800, 768×1024 y 1280×800, claro y oscuro (`7-formulario-*`, `8-select-abierto-*`) | Sin desborde horizontal. A 768 la hoja va de lado a lado (por debajo de 960 px no hay panel). En 1280 la hoja es un panel centrado (`compactOnDesktop`), no una hoja de lado a lado |
| en-US a 390×844 (`9-…`, `10-…`, `11-…`) | «Country code: Bolivia (+591)», lista en inglés, error «Check the number: digits are missing or there are too many.» |
| axe 4.14 (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`), formulario, hoja abierta y error, claro y oscuro | Campo de teléfono: 0 críticos/serios. Queda 1 serio **previo**, ajeno al PR: `label-content-name-mismatch` en el enlace «Volver» (`host/shell.tsx:476`), registrado en BE #221 para P1 |
| Error unido al número | `aria-describedby` del número apunta al texto «Revisa el número: faltan o sobran dígitos.» |
| Lista al final (`12-lista-al-final-*`) | Zimbabue entera; margen inferior 24 px en Chromium (sin zona segura) |
| seo-web, cotización a 390×844 (`13-…`, `14-…`, `15-…`) | Botón «Código de país: Bolivia, +591»; `7737723` → error al salir; `77377232` → `+59177377232`; axe 0 críticos/serios (antes: `label-content-name-mismatch` serio en el botón de país, corregido) |

**gitleaks 8.24.3** sobre los commits del PR: «no leaks found», exit 0 (salida en el PR). No hay gitleaks en `.github/workflows/`: lo que decía «corre en la CI» era falso y se quitó.

### Pendiente para Claude en el Mac (no se puede desde la nube)

1. **iPhone (TestFlight o simulador iOS):** abrir Invitados › Agregar invitado, tocar el botón de país, desplazar hasta Zimbabue con el teclado abierto y con él cerrado: la última fila debe quedar entera por encima de la raya de inicio. Mirar que las banderas se dibujen y repetir con Ajustes › Accesibilidad › Texto más grande al máximo. Guardar `docs/progress/evidence/v-t-telefono-pais/iphone-*.png`.
2. **Backend real en TEST** (desde esta sesión `dev.doneapp.events` responde 403 del proxy): con Chrome real y una cuenta de prueba ya existente, crear un invitado con `77377232`, guardar el teléfono en Perfil › Datos personales, pedir una cotización desde una ficha y crear una oferta con WhatsApp `77377232`. Pegar en el PR el estado HTTP y el `phone`/`whatsapp` de cada respuesta (esperado `+59177377232`). No tocar datos ajenos ni la configuración de TEST.
3. **Líneas base visuales en macOS:** `yarn workspace @rsvp/universal test:visual --update-snapshots` y mirar una por una `portal-producto-nuevo`, `portal-producto-contacto`, `portal-servicios` y `portal-perfil` (claro y oscuro). Subir solo esas, en este PR.
