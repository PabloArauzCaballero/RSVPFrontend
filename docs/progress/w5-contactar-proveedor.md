# W5 · Contactar al proveedor por WhatsApp (Plan WhatsApp 04-12, issue FE #296)

- **Rama:** `feat/w5-contactar-proveedor`, creada desde `origin/chore/deploy-contabo-coolify` @ `cda68b49` (2026-12-05).
- **Arranque:** por la [decisión del integrador](https://github.com/PabloArauzCaballero/RSVPFrontend/issues/296) del 05-12 («W4, W5 y W6 arrancan ahora»). W1 FE, FE #292, FE #293 (P3), P1 (#300) y P2 (#302) ya estaban en la oficial. **P4 (FE #304) sigue abierto**: W5 solo tocó `host/providers/provider-sheet-screen.tsx` de esa carpeta (exclusivo de W5); cuando P4 entre, se trae la oficial con `git merge`.
- **Contratos:** primero se generó con `generate --ref 9232fb58` (W2 en revisión). **W2 (BE #233) se fusionó a las 18:54 UTC en `ab4c7f0b`**, y la copia se volvió a generar con `generate --ref ab4c7f0ba7b064a688f522c2638468c02f90837e`: provider-catalog **3.19.0**, guest-rsvp 1.16.0 (W3 ya estaba en la oficial), fixture de paridad sin cambios (`82c7c882…`). Los specs son idénticos a los de `9232fb58`; solo cambia la referencia del lock. `check:generated` y `check:source` en 0. La oficial del FE no se movió desde `cda68b49`, así que no hizo falta `git merge`.
- **Plataforma verificada:** web (Chromium de Playwright, react-native-web para la app). **iOS, Android, TEST y el backend real: NOT VERIFIED** (ver «Pasos para Claude en el Mac» del PR).

## Resultado observable

Quien toca «Escribir por WhatsApp» (micrositio, ficha de oferta, ficha del proveedor del anfitrión, `/p/{slug}` de la app) o «Pedir por WhatsApp» (regalos, app y web):

1. ve los mensajes que ofrece el proveedor (y el de DOne), con el de por defecto marcado «Por defecto»;
2. lee el texto final en su idioma (es-BO, en-US o pt-BR en regalos), armado por el núcleo compartido con los mismos valores públicos que usa `/r`, incluida la celebración del anfitrión con la fecha en la zona de la celebración;
3. abre WhatsApp **por `/r`** con `template` (y `messageCase=PROVIDER_INBOUND_GENERAL` en la tarjeta y el micrositio). Nunca se arma un `wa.me` directo hacia un proveedor;
4. si no se abre, ve «No pudimos abrir WhatsApp» con el mensaje para copiar y «Abrir WhatsApp otra vez». Abrir nunca se presenta como «enviado» (PF-2).

## IDs → cambio → prueba → nivel

| ID | Cambio | Prueba | Nivel |
|---|---|---|---|
| W5-1 | `apps/seo-web/components/whatsapp/message-choice.tsx` (+ `.css`): `<details>` con radiogroup, vista previa (`aria-live`), contador, «Abrir WhatsApp» (`PartnerLink` a `/r` con `template`) y «Copiar mensaje». Micrositio (`PROVIDER_INBOUND_GENERAL`) y ficha `/p/[slug]/catalogo/[sku]` (caso de la oferta). `locale` en todos los contactos. Sin JS, el enlace a `/r` funciona con la plantilla por defecto. Conserva la atribución de la pestaña de origen (`CELEBRATION_SITE`, `celebrationId`, `celebrationSlug`) | `apps/seo-web/tests/w5-message-choice.test.tsx` (6), `tests/partner.test.tsx` | TESTED (jsdom) + RUNS (build de producción, capturas) |
| W5-2 | Ficha del proveedor del anfitrión: `celebrationId`, `celebrationSlug`, `eventType` y `ctx` (lectura de miembro de la lista de regalos, R6a) en cada `/r`; `ProviderWhatsappPicker` (selector + vista previa) y error visible. `/p/{slug}` y la oferta en la app, igual (con la celebración de la pestaña cuando existe) | `apps/universal/test/w5-contact.test.tsx` (W5-2), `host-providers.test.tsx`, `guest-no-marketplace.test.tsx` | TESTED (jsdom) |
| W5-3 | Regalos app (`gifts-screen.tsx`) y web (`gift-experience.tsx`): selector y vista previa entre lo que ofrece el proveedor, `locale=pt-BR`; «¿Compraste…?» se conserva (se registra al abrir) | `w5-contact.test.tsx` (pt-BR), `w5-message-choice.test.tsx` (pt-BR), `guest-gifts-*.test.tsx`, `gifts*.test.tsx` | TESTED (jsdom) |
| W5-4 | `partnerRedirectUrl` (app), `partnerRedirectHref`/`PartnerLink` (ui-web) y `lib/redirect.ts` aceptan y reenvían `template` (`done:<id>` u `own:<uuid>`, ≤ 120) y `messageCase` (solo los casos de entrada); un valor mal formado no se envía. Prueba contra el contrato copiado: `DESTINATIONS`, casos de `ContactTemplates.messageCase`, `maxLength` y ejemplos de `template` | `apps/seo-web/tests/w5-redirect.test.ts` (6), `w5-contact.test.tsx` (W5-4) | TESTED |
| W5-5 | `openPartnerLink` / `openPartnerWhatsapp` (try/catch, solo URLs `/r` del sitio público); WhatsApp → respaldo con el mensaje para copiar; otros destinos → alerta junto a los botones; regalos: alerta por fila (incluido «Ver en la tienda») | `w5-contact.test.tsx` («W5-5 · WhatsApp refused…») | TESTED (jsdom). iOS/Android: NOT VERIFIED |
| W5-6 | `partner.destination.LANDING` y `PRODUCT_PAGE` en es-BO y en-US; en pt-BR, `partnerDestinationPtBR` (los siete) y `partnerContactPtBR`, tipados contra es-BO | `@rsvp/i18n` 74/74 (paridad de claves) | TESTED |

**Pruebas que fallan sin el cambio** (las pruebas W5 copiadas sobre el commit base `acd0c1a1`, con los paquetes resueltos por el `node_modules` del repo): universal `w5-contact.test.tsx` → 9 de 12 fallan; seo-web `w5-redirect` + `w5-message-choice` → 7 de 8 fallan (en el archivo de componente, todas). Las que pasan en la base son las que solo ejercitan `packages/*`, que se resuelven a la copia nueva.

## Verificación local (2026-12-05, Linux, nube, sin Docker)

| Comando | Resultado |
|---|---|
| `corepack yarn lint` (eslint `--max-warnings 0` + `turbo run lint`, 19 paquetes) | exit 0 |
| `corepack yarn typecheck` (19 paquetes) | exit 0 |
| `corepack yarn test --concurrency=2` | exit 0, 33/33 tareas. universal 1869 ✓ (1 omitida, preexistente), seo-web 464 ✓, query-hooks 411 ✓, ui-web 26 ✓, i18n 74 ✓, forms 242 ✓ |
| `corepack yarn workspace @rsvp/contracts check:generated` | exit 0 (8 contratos y 1 fixture; primero en `9232fb58`, después en `ab4c7f0b`) |
| `RSVP_BACKEND_REPO=../RSVPBackend corepack yarn workspace @rsvp/contracts check:source` | exit 0 |
| `corepack yarn harness:validate` | exit 0 |
| `corepack yarn next build` (seo-web, producción) | exit 0 |
| gitleaks **8.24.3** oficial (`linux_x64`, sha256 `9991e0b2903da4c8f6122b5c3186448b927a5da4deef1fe45271c3793f4ee29c` comprobado con `sha256sum -c`) `git --log-opts="origin/chore/deploy-contabo-coolify..HEAD" --redact --exit-code 1 .` | exit 0, «no leaks found» (5 commits, cabeza `5d090dd5`) |

En esta sesión `apps/universal/.expo/types` no existe y typecheck/lint pasaron igual (V44-c no se manifestó); no se generó.

## Evidencia visual (`docs/progress/evidence/w5-contactar-proveedor/`)

- `app/`: 54 capturas del selector de la app (react-native-web, Chromium) con `test/w5-visual/capture.mjs --sizes`: flujos anfitrión (es-BO, en-US) y regalo (es-BO, pt-BR) × estados selector, elegido, cargando, error, abierto y no abierto × claro y oscuro a 390×844, más 360, 768 y 1280. `axe-report.json`: 0 resultados críticos o serios, 0 errores de página.
- `web/`: 40 capturas del **build de producción** de seo-web contra `scripts/fixture-api.mjs` + `tests/w5-visual/fixture.mjs` (FIXTURE, no el backend): micrositio (cerrado, selector, elegido, cargando, error) y ficha (selector, elegido) en es-BO y en-US, claro y oscuro, 390×844, y el selector a 360, 768 y 1280. `axe-report.json`: 0 críticos o serios. Cada entrada registra el `href` a `/r` resultante.
- **No** se regeneraron las referencias visuales de macOS (`e2e/__screenshots__`): las pantallas tocadas no tienen referencia propia en la puerta visual; queda en los pasos del Mac.

## Diseño (impeccable, ui-ux-pro-max, estados y movimiento)

- Modo **Operate**: el patrón conocido (radios + vista previa + acción principal) de W1, sin estética nueva. Colores de DOne (`--primary`, `--surface-muted`, tokens de la app); ningún verde de WhatsApp; la palabra «WhatsApp» siempre escrita.
- Estados: cerrado, cargando, error con reintento (y el enlace a `/r` sigue disponible en la web), listo, elegido, abierto, no abierto. Objetivos de 44 px. Radiogroup con nombre (leyenda en la web), vista previa `aria-live="polite"`, contador anunciado cada 100.
- Movimiento: la hoja de la app es la de W1 (`OverlayEnter`, respeta «Reducir movimiento»). En la web, el panel entra con opacidad y 4 px en 180 ms solo con `prefers-reduced-motion: no-preference`; sin animación, todo funciona igual.

## Límites conocidos (documentados, no ocultos)

1. **`{version}` en la vista previa de un regalo:** la oferta pública no publica el nombre de la versión, así que la vista previa la omite (el núcleo quita los paréntesis) y lo dice con una nota («En WhatsApp el mensaje nombra también la versión que elegiste»). `/r` sí la escribe. Hallazgo nuevo propuesto: **W5-7** (exponer la etiqueta de la versión en `ListingDetail.variants` o en `contact-templates`), para decidir en FE #296.
2. **Título de la celebración:** `/r` lee `content.title` de la página pública sin idioma; la vista previa usa la vista pública que ya tiene la pantalla (en regalos, la del idioma del invitado). Si el anfitrión tradujo el título, la vista previa puede mostrar la traducción y WhatsApp el original.
3. **Número para copiar:** en el flujo (a) el número del proveedor nunca llega al cliente (§2.1), así que el respaldo ofrece «Copiar mensaje» y no «Copiar número»; el texto lo explica.
4. **App sin plantillas:** si `contact-templates` no responde, la hoja de la app muestra el error y «Intentar de nuevo» (comportamiento de W1); la web, además, deja el enlace a `/r` con el mensaje por defecto.

## Archivos fuera de §3.2 (se pide aceptación en FE #296)

- `apps/universal/src/messages/message-picker.tsx` y `apps/universal/src/platform/whatsapp-fallback.tsx` (W1): props opcionales `opener`, `ownHeading`, `previewNote`, `fallbackNotes` y `note`. Aditivo; sin ellas el comportamiento de W1 no cambia (sus pruebas pasan).
- `apps/universal/src/messages/provider-contact.tsx` (nuevo): el selector del flujo (a) compartido por las tres pantallas de la app.
- `packages/query-hooks/src/provider/index.ts`: una línea (`export * from "./contact-templates.js"`).
- `packages/i18n/src/server.ts`: la línea `partner` de pt-BR suma `destination` y `contactMessage` (W5-6 y pt-BR de regalos).
- `packages/contracts/**`: regeneración autorizada por el integrador (W4 no la había subido).
- Pruebas existentes actualizadas al comportamiento nuevo, sin debilitar aserciones: `apps/universal/test/{guest-gifts-mirror,guest-gifts-r5,guest-no-marketplace,host-providers}.test.tsx` y `apps/seo-web/tests/{gifts-r5,gifts-r7,gifts-sold-out-held,gifts,partner}.test.tsx`. El cambio de fondo es que WhatsApp ahora pasa por el selector; `host-providers` invertía una aserción («sin c-1») que W5-2 vuelve obligatoria.
- Arneses de evidencia: `apps/universal/test/w5-visual/**` y `apps/seo-web/tests/w5-visual/**` (solo pruebas; la app no los importa).

## Corrección del VEREDICTO `bf788ae` (2026-12-05, correctora automática)

- **Oficial con P4:** `git merge origin/chore/deploy-contabo-coolify` (`75ccc1fa`, FE #304), sin rebase y sin conflictos (commit `91691fe6`). `git merge-base --is-ancestor 75ccc1fa HEAD` → verdadero.
- **Sobre el árbol fusionado** (Linux, nube, sin Docker): `corepack yarn lint` 19/19, `corepack yarn typecheck` 19/19, `check:generated` 8 contratos en `ab4c7f0ba7b0`, `corepack yarn test` 33/33 (universal 1900 ✓ + 1 omitida preexistente, seo-web 464, query-hooks 411, i18n 74, ui-web 26, forms 242, contracts 10).
- **Archivos fuera de §3.2:** la aceptación del integrador sigue pendiente (pedida en FE #296 a las 19:11 y recordada por la correctora). El código no cambia hasta que decida.
- **Choques** (orden escrito por la orquestadora en FE #296 y en cada PR, 19:45 UTC): orden P5 #303 → W4 #305 → W5 #306 → W6 #307. W5 resuelve #303 × #306 (`apps/universal/src/partner/partner-screens.tsx`, `packages/i18n/src/server.ts`) y #305 × #306 (`packages/contracts/backend.lock.json`) cuando entren esos PRs; W6 (#307) resuelve #306 × #307 (`apps/universal/src/messages/message-picker.tsx` y el lock), conservando `opener`/`ownHeading`/`previewNote`/`fallbackNotes` de W5 y probando W1, W5 y W6.
- **Puerta visual de piezas compartidas:** el PR cambia `message-picker.tsx`, `platform/whatsapp-fallback.tsx`, `platform/partner-link.ts` y `PartnerLink` de `packages/ui-web`; los pasos del Mac incluyen ahora `test:visual` completo de `@rsvp/universal` además del de `@rsvp/seo-web`.

## Reversión

`git revert` del merge del PR. No hay migraciones ni datos. La copia de contratos vuelve a la del commit anterior.

**Orden de despliegue (obligatorio):** W5 se despliega **después** de W2 (provider-catalog 3.19.0). Leído en `origin/chore/deploy-contabo-coolify` (`interface/http/server.ts`, `GET /r/:lid`): un 3.18 ignora `template` y `messageCase` (lee solo las claves que conoce), así que `/r` sigue llegando; pero `GET /providers/{slug}/contact-templates` no existe en 3.18, y la hoja de la app quedaría en «No pudimos cargar los mensajes» (la web mantiene el enlace a `/r`). Con W2 desplegado no hay dependencia.
