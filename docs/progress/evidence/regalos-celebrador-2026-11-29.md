# Evidencia: Regalos del celebrador en RSVPFrontend (M43 · ref. A32, D-10)

- **Fecha:** 2026-11-29
- **Rama frontend:** `fix/celebrador-catalogo-regalos`
- **Base frontend (`origin/chore/deploy-contabo-coolify`):** `0a1986b4d4d8868fd63d6b2b1385b2e841e438cb` (incluye FE #247)
- **Base backend (`origin/chore/deploy-contabo-coolify`):** `ae1aac13849898ef1de8aef9e1cdb8492be6728b`
- **Base catálogo (`origin/bugs/catalogo`):** `dc3aff631844065eb9aa0269749d976b51c7855c`
- **Entorno de verificación:** Local en Windows 11 + Docker Desktop (stack real completo `rsvp-regalos`: PostgreSQL 16, Redis 7, RabbitMQ 3, MinIO, Kong 3.9, `identity-service`, `celebration-site-service`, `guest-rsvp-service`, `gift-list-service`, `gift-list-workers`, `provider-catalog-service`, `provider-marketplace-workers`) + build web de producción de `@rsvp/universal` (`EXPO_PUBLIC_API_URL=/api`) + Google Chrome real (`C:\Program Files\Google\Chrome\Application\chrome.exe`) vía Playwright y `@axe-core/playwright`.
- **Clasificación:** `TESTED` (stack local completo + Chrome real + inspección pública de API TEST).

---

## 1. Resumen del cambio aplicado

Archivos modificados/creados (9 archivos de producto/pruebas + este documento de evidencia):

1. `apps/universal/src/platform/safe-https.ts` (nuevo): helper compartido `isSafeHttps(url)` que acepta únicamente URLs `https:` bien formadas (rechaza `http:`, `javascript:`, `data:`, cadenas vacías o malformadas).
2. `apps/universal/src/guest/gifts-screen.tsx`: reutiliza `isSafeHttps` para `GiftPhoto` (elimina implementación duplicada).
3. `apps/universal/src/host/gifts/assistant/assistant.tsx`: pasa `listed={listedIdeas}` (`giftIdeaCode` de regalos ya en la lista) a `IdeasStep` y deshabilita el botón de envío si la idea elegida ya está en la lista; controla el estado `scope` (`"recommended"` | `"all"`).
4. `apps/universal/src/host/gifts/assistant/ideas-step.tsx`: incorpora conmutador accesible «Ver todas las ideas» / «Ver recomendadas» (`testID="wizard-idea-scope"`), ordena las ideas recomendadas primero en modo «todas», y marca las ideas ya agregadas con «Ya en tu lista» (`testID="idea-listed-<code>"`, tarjeta deshabilitada).
5. `apps/universal/src/host/gifts/gifts-screen.tsx`: agrega `GiftThumbnail` (miniatura 48×48 `https://` con `aria-hidden` y respaldo automático a monograma inicial cuando falta foto, falla la carga 404 o la URL no es `https://`) y respeta `showRequesterToHost` (`PF-1`) al mostrar u ocultar el nombre del invitado tanto en «Mi lista» (`gift-by-<id>`) como en el diálogo de confirmación de «Liberar regalo» (`releaseTarget`).
6. `packages/i18n/locales/es-BO/gifts-wizard.ts` y `packages/i18n/locales/en-US/gifts-wizard.ts`: agrega claves `allIdeas`, `recommendedIdeas`, `listed` y `allHint` en ambos idiomas.
7. `apps/universal/test/gift-assistant.test.tsx` y `apps/universal/test/gifts-portal.test.tsx`: pruebas unitarias de regresión para alcance de ideas, «Ya en tu lista», miniaturas `https://`, respaldo a monograma ante error/esquema inseguro y privacidad en el diálogo de liberar reserva.

---

## 2. Verificación automatizada en `RSVPFrontend`

| Comando | Código de salida | Resultado |
| --- | ---: | --- |
| `git apply --check regalos.patch` y `git diff --check` | `0` | Parche aplicado limpio sobre `0a1986b4`, sin errores de espacios ni conflictos |
| `git apply --reverse --check` (reversibilidad) | `0` | Reversión limpia verificada sin conflictos |
| `corepack yarn install --immutable` | `0` | Lockfile inmutable íntegro |
| `corepack yarn hooks:install` | `0` | Hooks de Git (`pre-commit` / `pre-push`) activos |
| `corepack yarn workspace @rsvp/universal vitest run test/gift-assistant.test.tsx test/gifts-portal.test.tsx test/gift-assistant-city.test.ts test/gift-unavailable-r7.test.tsx test/gift-sold-out-held.test.tsx --maxWorkers=2` | `0` | **5/5 archivos, 151/151 pruebas en verde** (44,50 s) |
| `corepack yarn workspace @rsvp/contracts check:generated` | `0` | 8 contratos verificados contra `ccb5f74b5702` |
| `corepack yarn harness:validate` | `0` | 28 lanes, 61 skills, prompt reload válidos |
| `corepack yarn build` | `0` | **19/19 paquetes en verde** |
| `corepack yarn lint` (`eslint . --max-warnings 0 && turbo run lint`) | `0` | **19/19 paquetes en verde (0 warnings)** |
| `corepack yarn typecheck` | `0` | **19/19 paquetes en verde** |
| `corepack yarn assets:check` | `0` | Activos íntegros |
| Gitleaks sobre diff completo (incluyendo `safe-https.ts`) vía `zricethezav/gitleaks:latest` | `0` | **0 secretos filtrados** (~36,7 KB escaneados) |
| Suites completas de workspace (`@rsvp/auth`, `@rsvp/query-hooks`, `@rsvp/design-editor`, `@rsvp/ui`, `@rsvp/api-client`, `@rsvp/forms`, `@rsvp/design-tokens`, `@rsvp/i18n`, `@rsvp/telemetry`, `@rsvp/ui-web`, `@rsvp/config-eslint`, `@rsvp/contracts`) | `0` | **100 % en verde** (1.293+ pruebas; `@rsvp/auth`: 119 passed / 3 skipped preexistentes) |
| `@rsvp/universal` (suite completa, `--maxWorkers=2`) | `1` (preexistente ICU Windows) | **109/110 archivos (1.506/1.507 pruebas)**; único fallo en `test/email-invitations.test.tsx:57` (archivo no tocado: formato ICU de Node 22 en Windows `10:30 p.\u00a0m.` vs `p. m.`) |
| `@rsvp/seo-web` y `@rsvp/celebration-theme` (suites completas) | `1` (preexistente ICU Windows) | **38/39** (406/407) y **24/25** (3.854/3.860); mismos fallos preexistentes de ICU Windows (`7:00 p.m.` vs `7:00 p. m.`) en `seo.test.tsx:145` y `renderer.test.tsx` (archivos no tocados) |

---

## 3. Verificación end-to-end contra stack Docker real y Google Chrome real

Script de ejecución: corrida `mx1yrkvy` contra stack Docker local (`ae1aac13`, 13 contenedores sanos + proxy HTTPS local `:8443` para `https://localhost:8443/provider-media/public/...` de MinIO sin alterar código de producción + SPA exportado con `EXPO_PUBLIC_API_URL=/api`).

### Flujo 2 — Asistente del catálogo («Agregar regalo → Del catálogo»)
- Celebración `BIRTHDAY` creada y publicada; proveedor `VERIFIED` con productos elegibles en `CAKE` (`PASTRY`), `COOKWARE` (`KITCHENWARE`, dos ciudades: `santa-cruz` y `la-paz`) y `DINNERWARE_SET` (`TABLEWARE`).
- Agregado producto desde la idea recomendada «Torta o repostería» (`CAKE`).
- Al volver al catálogo: «Torta o repostería» aparece deshabilitada con etiqueta **«Ya en tu lista»** (`idea-listed-CAKE`).
- Activación con teclado (`Enter`) de **«Ver todas las ideas»** (`wizard-idea-scope`): expone el resto de ideas elegibles (`COOKWARE`, `DINNERWARE_SET`).
- Cambio de ciudad en `wizard-city` (`santa-cruz` ↔ `la-paz`): invierte el orden de prioridad en resultados (`Batería de cocina Santa Cruz` primero en Santa Cruz; `Batería andina La Paz` primero en La Paz).
- Vuelta a **«Ver recomendadas»** y alta efectiva del producto de `COOKWARE`: ambos regalos aparecen en «Mi lista».

### Flujo 3 — Panel «Mi lista», miniaturas, privacidad, reservas y R7 real
- **Miniatura `https://` real:** `gift-thumbnail-<id>` en «Mi lista» y `gift-photo-<id>` en vista de invitado cargan y decodifican `card.webp` real desde MinIO vía HTTPS (`complete: true`, `480×360`, `aria-hidden="true"`).
- **Monograma inicial:** regalo externo sin foto (`Cafetera de tienda`) muestra monograma **`C`** y no monta `gift-thumbnail-*`.
- **Respaldo ante error 404:** al interceptar `card.webp` con `404` sobre `Batería de cocina Santa Cruz`, desmonta la imagen y cae automáticamente al monograma **`B`**.
- **Reserva de invitado + aprobación + liberación del anfitrión:** la invitada `Marta Rojas` confirma RSVP (`CONFIRMED`) y reserva la torta desde su enlace personal; el anfitrión aprueba la reserva en `Reservas` (`COMMITTED`), ve **«Reservado por Marta Rojas»** en `gift-by-<id>` y dentro del diálogo de «Liberar regalo», y al confirmar liberación el regalo vuelve a `Disponible`.
- **Privacidad (`PF-1`, `showRequesterToHost`):** al apagar «Ver el nombre en mi panel» (`visibility-showRequesterToHost`), el nombre desaparece simultáneamente de «Mi lista» y del diálogo de confirmación de «Liberar regalo».
- **Cancelación por el invitado:** `Marta Rojas` reserva `Batería de cocina Santa Cruz` y cancela su propia reserva (`cancel-reservation-<id>` → `reservation-cancelled` → vuelve `reserve-<id>`).
- **No disponible real vía RabbitMQ (R7):** el proveedor marca `Copa / Juego de vajilla` como `OUT_OF_STOCK` (`PATCH /providers/{id}/listings/{lid}`); `gift-list-workers` procesa el evento real y pasa el regalo a `availability: "UNAVAILABLE"`, apareciendo en la sección `gift-unavailable-section` con chip **«No disponible»** y motivo **«Se agotó.»**.

### Flujo 4 — Diagnóstico de `giftEligible: false` en «Ternos» y «ternos negros»
- **Inspección de la API pública de TEST (`https://rsvp-api.161.97.85.216.sslip.io`):**
  - `Ternos` (`listingId: 6eb5b42d-69be-46f0-af13-bc2ccb0eba53`, proveedor `PatitasDePollo`, `72c410e6-20d3-49ed-9c30-cda36ffb04e7`, categoría `CLOTHING`) y `ternos negros` (`listingId: f8aa2af1-2998-4370-8b6e-901e2811d25d`, proveedor `ternos americanos`, `275e9f73-fd71-450d-9bfa-aeb44e491a96`, categoría `CLOTHING`) tienen ambos `verified: true`, `published: true`, `capReached: false`, `variants: []`, `destinationTypes: ["WHATSAPP"]`, pero **`giftEligible: false`**.
  - Contrastado con el código del backend (`eligibility-sql.ts:29-32` y `completeness.ts:31-73`): ambos fallan `PHOTO` (sin foto `READY` en `provider-media`; su `imageUrl` cae a URLs externas heredadas `https://encrypted-tbn0.gstatic.com/...`, a diferencia de los 3 productos `giftEligible: true` que sirven `.../provider-media/public/.../card.webp`) y fallan `DESCRIPTION` (sin `summary` ni descripción `es-BO` ≥ 30 caracteres), además de eventuales faltantes de `GIFT_IDEA`/`STOCK` visibles solo en la ficha autenticada del dueño.
- **Reproducción autorizada en stack local (`GET /providers/{providerId}/listings/{listingId}`):**
  - Ficha incompleta (`listingId: 34147599-3040-41a6-bd81-e1e66f54507e`): devuelve `completeness: "INCOMPLETE"`, `missing: ["DESCRIPTION", "GIFT_IDEA", "PHOTO"]`, `published: false`.
  - Ficha completa marcada agotada (`listingId: 65d28658-e111-4baa-8a2a-139bbbaad221`): devuelve `completeness: "COMPLETE"`, `stock: "OUT_OF_STOCK"` y la API pública `GET /listings/{id}` expone `giftEligible: false`.
- **Conclusión:** la exclusión de «Ternos» y «ternos negros» es comportamiento esperado por reglas vigentes de elegibilidad y completitud (`D-10`, R2/R3); no se debilita ninguna regla en backend ni frontend.

---

## 4. Matriz visual y accesibilidad (`@axe-core/playwright`) en Chrome real

Se capturaron 29 capturas de página completa y se ejecutaron **24 auditorías `axe-core`** cubriendo las **12 combinaciones** (`360`, `768`, `1280` px × `light`/`dark` × `es-BO`/`en-US`) en **Mi lista** (`/regalos`) y **Asistente de regalos — Todas las ideas** (`/regalos/catalogo`):

- **Violaciones `critical` o `serious`:** **0 / 24**.
- **Errores de consola y `pageerror`:** **0**.
- **Desbordamiento horizontal (`scrollWidth - innerWidth`):** **≤ 2 px en las 24 vistas**.
- **Nota menor de `axe` en 1280 px:** 1 aviso `minor/moderate` preexistente de estructura de landmarks del shell lateral de escritorio (0 `critical`, 0 `serious`).
- **Nota visual en 360 px (`en-US`):** en el bloque superior de contadores `GiftFigures` (no modificado en este cambio), cuando existen los 4 contadores a la vez (`Gifts`, `Available`, `Reserved`, `To review`), las etiquetas `Available` y `Reserved` se parten en dos líneas dentro de sus tarjetas de ancho estrecho.

---

## 5. Límites observados (honestidad técnica)

1. **Credenciales de proveedor en TEST:** no disponemos de credenciales autenticadas de los dueños de `PatitasDePollo` ni `ternos americanos` en el entorno TEST, por lo que `missing[]` exacto en TEST se infirió desde los campos públicos + código fuente de `completeness.ts` y se comprobó con una llamada autenticada `GET /providers/{id}/listings/{lid}` sobre el stack Docker local.
2. **Imagen local de `identity-service`:** la compilación Gradle desde cero de `identity-service` en Docker Desktop encontró timeout de descarga de 10 s; se reutilizó la imagen local `rsvp-a23-20261121-identity-service:latest` (mismo contrato JWKS/auth), mientras el resto de los servicios (`celebration-site`, `guest-rsvp`, `gift-list`, `provider-catalog`, workers y migradores) corrieron construidos desde `ae1aac13`.
3. **ICU de Node 22 en Windows:** 3 archivos de pruebas no tocados por este cambio (`email-invitations.test.tsx`, `seo.test.tsx`, `renderer.test.tsx`) fallan en Windows por el formato regional `p.m.` / `p.\u00a0m.` frente al ICU de Linux (`p. m.`).
4. **Dispositivos nativos iOS/Android:** no se ejecutó prueba en hardware iOS/Android físico; la verificación visual/E2E se realizó en web de producción sobre Google Chrome real.
