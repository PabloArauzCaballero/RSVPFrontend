# Evidencia: Catálogo público de proveedores en Next.js (M45 · ref. REQ-F25-03)

- **Fecha:** 2026-11-29
- **Rama frontend:** `fix/catalogo-publico-proveedor-seo-web`
- **Base frontend (`origin/chore/deploy-contabo-coolify`):** `afae58512be852e57147e5973af0ffe546caf3fb` (incluye FE #254)
- **Base backend (`origin/chore/deploy-contabo-coolify`):** `ae1aac13849898ef1de8aef9e1cdb8492be6728b`
- **Base catálogo (`origin/bugs/catalogo`):** `36e518c8cca84aa26635e848308d67b3330c4056`
- **Entorno de verificación:** Local en Windows 11 + Docker Desktop (stack real `rsvp-logo`: PostgreSQL 16, Redis 7, RabbitMQ 3, MinIO, Kong 3.9, `identity-service`, `provider-catalog-service`, `provider-marketplace-workers`) + Next.js 15 standalone (`@rsvp/seo-web`) + Google Chrome real vía Playwright y `@axe-core/playwright`, además de reproducción e inspección de solo lectura contra TEST (`rsvp-api`, `rsvp-web` y `dev.done.arauzsoftware.com`).
- **Clasificación:** `TESTED` (stack local real + Chrome real + diagnóstico en vivo en TEST).

---

## 1. Reproducción y causa raíz

- Al abrir `https://rsvp-web.161.97.85.216.sslip.io/p/multicenter-59388c/catalogo` (proveedor Katering Grecia, 6 ofertas), la página reutilizaba `<ul className="directory-results">` sin las clases `.result__thumb` / `.result__body` / `.result__side`, por lo que `<h2>` quedaba atrapado en la primera columna de `5.5rem` (`88 px`) reservada a la miniatura y no mostraba fotos (`imgsInList: 0`). Además, el encabezado pintaba `listing.summary ?? listing.name` en lugar de `listing.name`, y los enlaces «Ver condiciones y precio» carecían de un nombre accesible que identificara cada oferta.

## 2. Cambio implementado (aislado en la ruta Next.js)

1. `apps/seo-web/app/p/[slug]/catalogo/page.tsx`:
   - Sustituye `ul.directory-results` por la cuadrícula propia `ul.catalog-list > li.catalog-row` (`.catalog-row__media`, `.catalog-row__body`, `.catalog-row__side`).
   - Reutiliza `ProviderImage` con `src={listing.imageUrl}`, `alt=""`, `name={listing.name}` y `loading="lazy"`, manteniendo el monograma existente para fotos ausentes o con error `404`.
   - Usa `listing.name` como `<h2>` y `listing.summary` como descripción opcional; conserva `formatMinor` para el precio, responsable y cobertura de entrega, y el enlace «Ver condiciones y precio» con `aria-label="${t("catalog.open")}: ${listing.name}"`.
2. `apps/seo-web/components/provider/provider.css`:
   - Añade estilos propios del catálogo con los tokens de DOne (`--border`, `--surface-muted`, `--text`, `--text-muted`, `--font-head`, `--font-mono`, `--radius-inner`, `--focus`), 3 columnas en escritorio (`>= 48rem`: miniatura izquierda, cuerpo centro, precio y acción derecha) y 2 filas en móvil (`< 48rem`: precio y acción debajo, ajuste limpio de títulos largos).
3. `apps/seo-web/tests/catalog-page.test.tsx`:
   - Prueba unitaria de regresión cubriendo cuadrícula propia, foto propia por oferta, `alt=""`, `loading="lazy"`, respaldo a monograma ante error `404` o imagen ausente, precio formateado, entrega y etiqueta accesible con el nombre de la oferta.

---

## 3. Verificación automatizada en `RSVPFrontend`

| Comando / Gate | Código de salida | Resultado |
| --- | ---: | --- |
| `corepack yarn install --immutable` & `corepack yarn hooks:install` | `0` | Lockfile íntegro y hooks activos |
| `corepack yarn workspace @rsvp/seo-web vitest run tests/catalog-page.test.tsx tests/provider-image.test.tsx tests/partner.test.tsx tests/partner-page.test.tsx tests/search-page.test.tsx` | `0` | **5/5 archivos, 30/30 pruebas en verde** (9,85 s) |
| `corepack yarn workspace @rsvp/contracts check:generated` | `0` | **8/8 contratos** validados contra `ccb5f74b5702` |
| `corepack yarn harness:validate` | `0` | 28 carriles, 61 skills y recarga por prompt válidos |
| `corepack yarn assets:check` | `0` | Activos íntegros |
| `corepack yarn build` | `0` | **19/19 paquetes en verde** (Next.js standalone 125/125 rutas) |
| `corepack yarn lint` | `0` | **19/19 paquetes en verde (0 warnings)** |
| `corepack yarn typecheck` | `0` | **19/19 paquetes en verde** |
| `git diff --check` & Gitleaks (`zricethezav/gitleaks:latest`) | `0` | Sin errores de formato, **0 secretos** |

---

## 4. Verificación en Google Chrome real contra backend real

Corrida `27bcqf` contra stack Docker local (`ae1aac13`) y Next.js 15 standalone (`@rsvp/seo-web`) con proveedor ficticio verificado `Casa Botánica 27bcqf` y 3 ofertas publicadas con fotos distintas en MinIO:
- Servicio con título largo (`Servicio integral de banquete botánico y montaje de mesas imperiales para bodas numerosas en Santa Cruz`, `Bs 4.500,00`, foto verde).
- Producto (`Torta artesanal de tres pisos con flores comestibles`, `Bs 320,00`, foto ámbar, cobertura Santa Cruz y La Paz).
- Producto cuya foto se interceptó con `404` (`Vajilla dorada de colección para recepción`, `Bs 890,00`) para validar el respaldo a monograma **`V`** (`aria-hidden="true"`).

Resultados:
- **12 combinaciones (`360`, `768`, `1280` px × `light`/`dark` × `es-BO`/`en-US`):** `0 px` de desbordamiento horizontal en las 12 vistas, geometría verificada (3 columnas en `>= 768 px`, 2 filas en `360 px` con ajuste de título largo), `formatMinor` en `Bs`/`BOB`, foto propia en cada oferta y monograma ante `404`.
- **Accesibilidad (`@axe-core/playwright`):** **13/13 auditorías** (12 de catálogo + 1 de regresión en `/proveedores/buscar`) con **0 violaciones totales** (0 `critical`, 0 `serious`, 0 `minor`/`moderate`).
- **Navegación por teclado:** `Tab` alcanza `.catalog-row__action` con `aria-label="Ver condiciones y precio: Vajilla dorada de colección para recepción"` y `Enter` navega al detalle `/p/{slug}/catalogo/{listingId}`.
- **Regresión en `/proveedores/buscar`:** `.directory-results` intacta con las 3 fotos propias, `0 px` de desbordamiento y `0` violaciones de `axe`.
- **Errores de consola y `pageerror`:** `0`.

---

## 5. Verificación de la portada de Katering Grecia y desplegables en `dev.done` (TEST)

1. **Despliegue de #254 (`afae5851`):** sin token de Coolify disponible localmente para consultar el historial administrativo de despliegues, se verificaron las huellas en vivo del build servido: `rsvp-web.161.97.85.216.sslip.io` sirve la regla CSS `img:not(.partner-logo)` sin `.partner-logo--initial`, y `dev.done.arauzsoftware.com` sirve `data-testid="partner-hero"` en el bundle `entry-e920c9de9bedcc1732192c39ea99e8ef.js`. Ambas instancias tienen #254 desplegado.
2. **Consultas anónimas en TEST (`rsvp-api` y `dev.done/api`):**
   - `GET /providers?slug=multicenter-59388c` devuelve 6 ofertas de `Katering Grecia` (`providerId: 59388ccc-5413-41d0-ba10-c854be716f68`), todas con `logoUrl: null` y con `imageUrl` propia en `provider-media`.
   - `GET /providers/59388ccc-5413-41d0-ba10-c854be716f68/microsite` (directo y vía `/api/` en Expo) devuelve `200`, `version: 4`, `logo: null`, `gallery: []`.
3. **Causa:** ambas fuentes llegan vacías aun con #254 desplegado; el logo no se ha guardado y/o aprobado mediante el flujo de moderación `MICROSITE`. En consecuencia, Next.js y Expo muestran el respaldo esperado a la foto de oferta y no montan `.partner-logo`.
4. **Desplegables en `dev.done.arauzsoftware.com/proveedores/buscar`:** no falla ningún recurso ni hoja CSS (`200` en las 4 hojas, `0` `pageerror`). La causa es de componente: `SearchForm` (`apps/universal/src/directory/directory-screens.tsx:127,128,132`) usa `Select` de `@rsvp/ui` (`packages/ui/src/index.tsx:120-138`), que renderiza un `radiogroup` siempre expandido en vertical con todas las opciones abiertas en lugar de un desplegable colapsado (`SearchableSelect` o `<select>`). Fuera del alcance de este PR (mantenido estrictamente dentro de Next.js).
