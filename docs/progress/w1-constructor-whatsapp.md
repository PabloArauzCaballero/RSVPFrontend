# W1 FE · Núcleo de WhatsApp (plan WhatsApp 04-12, issue #296)

Rama `feat/w1-constructor-whatsapp`, desde `origin/chore/deploy-contabo-coolify` `812d9c0a`. IDs **W1-4, W1-5, W1-6**. El PR 1 (BE #228) está fusionado en `15bffa1e`.

## Resultado observable

- El FE arma **el mismo texto y el mismo enlace** de WhatsApp que el BE: `@rsvp/forms/whatsapp` es un port exacto de `@rsvp/platform-whatsapp` @ `15bffa1e`, y `parity.test.ts` recorre los **142 casos** del fixture del BE y vuelve a serializar el archivo entero byte a byte.
- El fixture está **fijado por sha256** en `packages/contracts/backend.lock.json` (`fixtures.platform-whatsapp.parity.v1`, `82c7c882…`). `check:generated` y `check:source` lo verifican como a un spec.
- La vista previa del portal del proveedor (`renderTemplatePreview`) sale del núcleo: lo que ve el proveedor es lo que envía `/r` (hallazgo K1, W1-5).
- La app abre WhatsApp con `openWhatsapp` (solo `https://wa.me/…`, `try/catch`, nunca `whatsapp://` ni `canOpenURL`), con `MessagePicker` (selector y vista previa) y `WhatsappFallback` (copiar mensaje y número). Abrir es «Abierto en WhatsApp», nunca «enviado» (PF-2).
- La telemetría redacta los enlaces `wa.me` / `api.whatsapp.com` enteros y el valor de `text=` (PF-1).

## REQ → cambio → prueba → resultado (2026-12-05, Node v22.23.5 local; `.nvmrc` pide 24.18.1)

| ID | Cambio | Prueba | Resultado |
|---|---|---|---|
| W1-4 | `packages/forms/src/whatsapp/**` (subpath `./whatsapp`, sin tocar `src/index.ts`), `packages/contracts/{scripts/generate.mjs,backend.lock.json,fixtures/}` | `packages/forms/src/whatsapp/parity.test.ts` (145), `phone.test.ts` (3), `packages/contracts/test/w1-fixtures.test.ts` (4), `contracts.test.ts` (6) | **TESTED**. Sin el fixture, `check:generated` sale 1 («backend.lock.json pins fixtures [] …»). Mutación de prueba: borrar la regla `.replace(/[,;:]+(?=[.!?])/gu, "")` del port hace fallar 8 de 145 (7 casos y el archivo byte a byte) |
| W1-5 | `renderTemplatePreview` = `renderMessage(…, 'PROVIDER_INBOUND_PRODUCT')`; `TEMPLATE_VARIABLES` = `MESSAGE_CASES.PROVIDER_INBOUND_PRODUCT.variables` | `packages/query-hooks/test/w1-template-preview.test.ts` (6) | **TESTED**. Antes del cambio: 5 de 6 fallaban («precio ,», «el en», sin tope de 1000, `{invitado}` visible) |
| W1-6 | `apps/universal/src/platform/{whatsapp.ts,whatsapp-fallback.tsx}`, `apps/universal/src/messages/{model.ts,message-picker.tsx}`, i18n `whatsapp` (es-BO, en-US, pt-BR), `packages/telemetry/src/redact.ts` | `apps/universal/test/w1-whatsapp.test.tsx` (16, web), `w1-whatsapp.native.test.tsx` (6, `Platform.OS` ios y android), `packages/i18n/test/w1-whatsapp.test.ts` (5), `packages/telemetry/test/w1-redact.test.ts` (9) | **TESTED** en web (jsdom + react-native-web). Redacción antes del cambio: 8 de 9 fallaban (`wa.me/…?text=Hola%20Ana…` salía entero). iOS y Android reales: **NOT VERIFIED** (pasos para el Mac) |

## Evidencia visual

`docs/progress/evidence/w1-constructor-whatsapp/`: 54 capturas: 42 a **390×844** (deviceScaleFactor 2), claro y oscuro, es-BO, en-US y pt-BR, de los 7 estados: selector con vista previa (`picker`), edición para este envío (`edit`), cargando, error, vacío, «Abierto en WhatsApp» (`opened`) y «No pudimos abrir WhatsApp» (`failed`). más 12 a 360×740, 768×1024 y 1280×800 (selector y «No pudimos abrir WhatsApp», es-BO, claro y oscuro). `axe-report.json`: **0 resultados críticos o serios** y 0 errores de página en las 54.

- Arnés: `apps/universal/test/w1-visual/` (Vite + react-native-web con los mismos stubs que `vitest.config.ts`). Es solo de pruebas: no es una ruta de la app ni se publica. Comando: `cd apps/universal && node test/w1-visual/capture.mjs --chromium /opt/pw-browsers/chromium` (`--sizes` agrega 360, 768 y 1280 para `picker` y `failed`).
- Hallazgos de axe corregidos durante el carril: el `Modal` no tenía nombre (`aria-dialog-name`), el indicador de carga no tenía nombre (`aria-progressbar-name`), una región desplazable sin contenido enfocable en los estados cortos (`scrollable-region-focusable`) y el fondo con `aria-label` sin rol (`aria-prohibited-attr`).
- Movimiento (`rsvp-motion-design`): no se agrega animación nueva. La hoja usa `OverlayEnter` de `@rsvp/ui` (opacidad y desplazamiento corto en web, nada en nativo, respeta «Reducir movimiento»). Las capturas se tomaron con `reducedMotion: "reduce"`.
- Colores: solo tokens de DOne (`palette`), nunca el verde de WhatsApp. El icono es el `share` monocromo de `NAV_ICONS`, siempre junto a la palabra «WhatsApp» (no hay icono de WhatsApp en `design-tokens`, y agregarlo no es de este carril).

## Decisiones dentro del carril

- `readWhatsappNumber` se porta sin cambios (7 a 15 dígitos, como el BE) porque la paridad lo exige. El número del campo de V-T (FE #289) se lee con `whatsappPhoneOf`, que además exige `isValidPhone` (8 a 15 dígitos y el largo nacional conocido) y nunca adivina el país. `whatsappPhoneLabel` usa `parsePhone` para mostrar `+591 77377232`.
- La edición «para este envío» edita el **texto final** (lo que recibe WhatsApp), con tope de 1000 caracteres (puntos de código, como el BE) y error unido al campo con `aria-describedby`. «Guardar como plantilla» no entra en W1: necesita las API de W2 y W3 (lo agregan W4 y W6).
- `MessagePicker` y `WhatsappFallback` comparten `WhatsappSheet` (una sola hoja que cambia de contenido): en iOS no se apilan dos `Modal`. La acción principal queda fija debajo del cuerpo desplazable.
- La pista «Sale de DOne» va en `accessibilityHint` en iOS y Android y en `aria-describedby` en la web (react-native-web descarta `accessibilityHint`).

## Archivos fuera de la lista exclusiva (avisado en #296)

- `packages/query-hooks/package.json` (+ `yarn.lock`, una línea): `@rsvp/forms` como dependencia. W1-5 pide que `renderTemplatePreview` use el núcleo, que vive en `@rsvp/forms/whatsapp`; sin declararla, el import solo funciona por el hoisting de `node_modules`.
- `packages/contracts/test/contracts.test.ts`: la copia temporal del paquete incluye `fixtures/` y el backend falso del commit fijado incluye el fixture. Sin eso, la prueba existente de `--verify-source` falla (ahora el lock exige el fixture). No se debilita ninguna aserción.

## No probado (NOT VERIFIED)

- iPhone real con WhatsApp, simulador de iOS sin WhatsApp, Android: «Pasos para Claude en el Mac» del PR.
- Hermes: el núcleo usa lookbehind `(?<!…)`, `\p{L}` con `u`, `replaceAll`, `Object.hasOwn` e `Intl.DateTimeFormat` con `timeZone`. Corre en Node 22 y Chromium; en Hermes (iOS y Android) no se ejecutó.
- Playwright contra el backend real: W1 FE no llama a ningún endpoint (los flujos que usan el selector llegan con W4, W5 y W6).
- Docker: prohibido en esta sesión.
