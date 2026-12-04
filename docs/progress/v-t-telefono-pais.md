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
| Componente `PhoneField` | `apps/universal/test/phone-field.test.tsx` (6) | PASS |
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
- **gitleaks** no está instalado en este entorno; corre en la CI del PR.
- **Los números viejos guardados sin `+`** se muestran como bolivianos y no se reescriben al abrir y guardar el perfil; los esquemas que copian la regla del backend siguen aceptándolos.
