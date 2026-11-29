# Evidencia: Logo en la portada del proveedor en RSVP (M44 · ref. REQ-F25-01)

- **Fecha:** 2026-11-29
- **Rama frontend:** `fix/logo-portada-proveedor`
- **Base frontend (`origin/chore/deploy-contabo-coolify`):** `090c054ae9e0fe66491bcdb422c7ad7ea22f50de` (incluye FE #253)
- **Base backend (`origin/chore/deploy-contabo-coolify`):** `ae1aac13849898ef1de8aef9e1cdb8492be6728b`
- **Base catálogo (`origin/bugs/catalogo`):** `36e518c8cca84aa26635e848308d67b3330c4056`
- **Entorno de verificación:** Local en Windows 11 + Docker Desktop (stack real `rsvp-logo`: PostgreSQL 16, Redis 7, RabbitMQ 3, MinIO, Kong 3.9, `identity-service`, `provider-catalog-service`, `provider-marketplace-workers`) + servidor Next.js 15 standalone de `@rsvp/seo-web` + build web de producción de `@rsvp/universal` (`EXPO_PUBLIC_API_URL=/api`) + Google Chrome real (`C:\Program Files\Google\Chrome\Application\chrome.exe`) vía Playwright y `@axe-core/playwright`.
- **Clasificación:** `TESTED` (pila local real completa + Chrome real en web y espejo).

---

## 1. Resumen del cambio aplicado

Archivos modificados (5 archivos de producto/pruebas + este documento de evidencia):

1. `apps/seo-web/app/globals.css`: evita aplicar el filtro desaturado/sepia a `.partner-hero__media img.partner-logo` (en claro y oscuro), aplica `object-fit: contain` con padding responsive al logo en portada y retira los estilos huérfanos de la antigua miniatura separada `.partner-logo--initial`.
2. `apps/seo-web/components/partner-microsite.tsx`: usa `partner.logoUrl ?? partner.imageUrl` como única imagen principal en `.partner-hero__media` (con `className="partner-logo"` y `alt` dedicado cuando hay logo aprobado) y elimina la miniatura duplicada del texto del encabezado; mantiene la oferta principal como respaldo cuando no existe logo y la galería aprobada en «Fotos» (`ProviderGallery`).
3. `apps/universal/src/partner/partner-screens.tsx`: aplica el mismo comportamiento en el espejo web/app (`heroImage = partner.logoUrl ?? partner.imageUrl`, `resizeMode="contain"` con padding cuando es logo y `"cover"` en respaldo, respaldo a `<Avatar>` con la inicial ante fallo de carga).
4. `apps/seo-web/tests/provider-image.test.tsx` y `apps/universal/test/partner-mirror.test.tsx`: pruebas unitarias de regresión cubriendo portada con logo único, foto propia por oferta en resultados de búsqueda, respaldo ante ausencia o fallo 404 y galería publicada.

---

## 2. Verificación automatizada en `RSVPFrontend`

| Comando | Código de salida | Resultado |
| --- | ---: | --- |
| `git apply --check`, `git apply`, `git diff --check` | `0` | Parche aplicado limpio sobre `090c054a` |
| `git apply --reverse --check` (reversibilidad) | `0` | Reversión limpia sin conflictos |
| `corepack yarn install --immutable` | `0` | Lockfile inmutable íntegro |
| `corepack yarn hooks:install` | `0` | Hooks de Git activos |
| `corepack yarn workspace @rsvp/seo-web vitest run tests/provider-image.test.tsx tests/partner.test.tsx tests/partner-page.test.tsx tests/search-page.test.tsx` | `0` | **4/4 archivos, 29/29 pruebas en verde** (6,90 s) |
| `corepack yarn workspace @rsvp/universal vitest run test/partner-mirror.test.tsx` | `0` | **1/1 archivo, 17/17 pruebas en verde** (10,39 s) |
| `corepack yarn workspace @rsvp/contracts check:generated` | `0` | 8 contratos validados contra `ccb5f74b5702` |
| `corepack yarn harness:validate` | `0` | 28 carriles, 61 skills y recarga por prompt válidos |
| `corepack yarn assets:check` | `0` | Activos íntegros |
| `corepack yarn build` | `0` | **19/19 paquetes en verde** (incl. Next.js standalone 125/125 rutas) |
| `corepack yarn lint` | `0` | **19/19 paquetes en verde (0 warnings)** |
| `corepack yarn typecheck` | `0` | **19/19 paquetes en verde** |
| Gitleaks sobre diff completo (`zricethezav/gitleaks:latest`) | `0` | **0 secretos** |

---

## 3. Verificación end-to-end contra stack Docker real, Next.js standalone, SPA y Google Chrome real

Corrida `22ugts` con proveedor ficticio verificado `Estudio Botánico 22ugts` (`estudio-botanico-22ugts-04456f`) y dos ofertas publicadas con fotos distintas procesadas por `provider-marketplace-workers` en MinIO:
- Servicio (`CATERING`): `Servicio Banquete Botánico 22ugts` (foto verde esmeralda con rayas diagonales).
- Producto (`PASTRY`): `Torta Botánica Artesanal 22ugts` (foto ámbar dorado con bandas horizontales).

### Etapa 1 — Antes de subir logo
- `GET /providers/{id}/microsite` anónimo: `logo: null`, `gallery: []`.
- En Next.js (`/p/{slug}`) y en el espejo (`/p/{slug}`): la portada muestra la foto de respaldo de la oferta (1 imagen, sin `.partner-logo` y sin sección de galería).

### Etapa 2 — Subida desde el portal (`/portal/perfil`) y guardado (pendiente de moderación)
- En Google Chrome autenticado como el proveedor en `/portal/perfil`, se subieron un logo apaisado (`600×280`) y dos fotos de galería distintas (arcos cian y rombo violeta con descripciones distintas) y se guardó el perfil (`version: 1`).
- En sesión anónima de visitante: `GET /providers/{id}/microsite` siguió respondiendo `logo: null` y `gallery: []`. Ni Next.js ni el espejo expusieron el logo ni las fotos pendientes antes de moderación.

### Etapa 3 — Aprobación por moderación, navegación desde ambos resultados y respaldo ante 404
- El administrador aprobó el ítem `MICROSITE` (`441607ff-527c-4d03-8a1b-41953764d842`) vía `POST /providers/admin/moderation/{id}/approve`.
- `GET /providers/{id}/microsite` anónimo devolvió el `logo.url` aprobado (`480×224` WebP) y las 2 fotos de galería aprobadas en orden exacto.
- Desde `/proveedores/buscar` (en Next.js y en el espejo), cada tarjeta de oferta conservó su propia foto (verde esmeralda para el servicio, ámbar para el producto; ninguna sustituida por el logo).
- Al abrir `/p/{slug}` desde ambos resultados:
  - Una sola imagen principal en `.partner-hero` / `partner-hero` con `src === logoUrl`, `object-fit: contain` y `filter: none` (colores originales preservados en claro y oscuro).
  - Ambas fotos aprobadas presentes y decodificadas en orden en «Fotos» / `partner-gallery`.
- Al forzar `404` sobre `logoUrl`: Next.js mostró `.partner-hero__media .monogram` (`"E"`, `aria-hidden="true"`, manteniendo el `<h1>`) y el espejo mostró `<Avatar>` con la inicial `"E"` dentro de `partner-hero`.

---

## 4. Matriz visual y accesibilidad (`@axe-core/playwright`) en web y espejo

Se capturaron 30 capturas de página completa y se ejecutaron **24 auditorías `axe-core`** en las **12 combinaciones** (`360`, `768`, `1280` px × `light`/`dark` × `es-BO`/`en-US`) en **Next.js (`@rsvp/seo-web`)** y en el **espejo (`@rsvp/universal`)**:

- **Next.js (`@rsvp/seo-web`, 12/12):** **0 violaciones totales** (0 `critical`, 0 `serious`, 0 `minor`/`moderate`), `object-fit: contain`, `filter: none`, `2` fotos en galería, `0 px` desbordamiento horizontal.
- **Espejo (`@rsvp/universal`, 12/12):** **0 violaciones `critical` o `serious`** (1 aviso `minor`/`moderate` preexistente del shell SPA), `2` fotos en galería, `0 px` desbordamiento horizontal.
- **Errores de consola y `pageerror`:** **0**.

---

## 5. Límites observados

1. **Imagen local de `identity-service`:** se reutilizó `rsvp-a23-20261121-identity-service:latest` (mismo contrato JWKS/auth) por timeout de descarga Gradle en Docker Desktop; `provider-catalog-service`, `provider-marketplace-workers` y `provider-migrate` corrieron compilados desde `ae1aac13`.
2. **Dispositivos nativos iOS/Android:** no se ejecutó prueba en hardware iOS/Android físico; la verificación visual/E2E cubrió Next.js standalone y el espejo web en Google Chrome real.
3. **Suite completa de `yarn verify` en Windows:** `build`, `lint`, `typecheck`, `harness:validate`, `check:generated`, `assets:check` y las 46 pruebas dirigidas de perfil/logo pasaron en verde; como se observó en corridas previas en Windows Node 22.18, 3 pruebas de formato de hora en archivos no tocados difieren por ICU de Windows (`p.m.` vs `p. m.` en Linux).
