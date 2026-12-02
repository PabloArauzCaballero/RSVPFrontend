# P3 · Fuera de la invitación: el invitado ya no ve marketplace

Fecha: 2026-12-01 · Rama: `fix/p3-sin-marketplace-invitado` · Base: `chore/deploy-contabo-coolify`.

## Decisión y alcance

Decisión del dueño: los proveedores son para el anfitrión. Los invitados no ven el marketplace en la invitación. Solo siguen viendo productos de proveedores dentro de la lista de regalos.

Lo que se quitó:

| Superficie | Antes | Después |
|---|---|---|
| `seo-web` · barra de secciones de la invitación (`/c/{slug}` y `/c/{slug}/{sección}`) | Pestaña «Proveedores para mi evento» al final, con `GUEST_MARKETPLACE=on` y catálogo con proveedores | Sin pestaña. `SectionNav` ya no tiene ese hueco (`providersHref`/`providersCurrent` eliminados de `@rsvp/celebration-theme`) |
| `seo-web` · página de respuesta (`/c/{slug}/rsvp[/{token}]`) | Bloque «Proveedores para mi evento» después de responder | Sin bloque |
| `seo-web` · `/c/{slug}/proveedores` | Página del marketplace (o 404 con el interruptor apagado) | **308** a `/c/{slug}`. Conserva `?lang=` si es un idioma válido y descarta `categoria`, `ciudad` y `pagina`. Responde con `no-store`, `no-referrer` y `noindex` |
| `universal` · `app/(guest)/c/[slug]/proveedores.tsx` | Pantalla nativa `MarketplaceScreen` | `<Redirect>` a `/c/{slug}`. La ruta estática sigue existiendo porque, sin ella, `[section]` respondería «no encontrado» |
| `universal` · invitación (cargando, sin conexión, mal configurada) | Botón «Proveedores para mi evento» junto a «Ver regalos» | Solo «Ver regalos» |
| `universal` · vista web de la invitación | Si la bandera estaba encendida, el enlace del sitio abría la pantalla nativa | Queda en la vista web y el sitio la redirige a la portada |
| i18n | `celebration.nav.providers` en es-BO, en-US y pt-BR | Eliminada |

Se conserva, documentado:

- **Sitemap:** nunca listó `/c/*/proveedores`, así que no cambia.
- **robots:** se mantiene `Disallow: /c/*/proveedores` para que los rastreadores que conocían la dirección no la sigan.
- **Lista de regalos:** no se tocó ningún archivo de regalos (`git diff --name-only | grep -ci 'gift\|regalo'` devuelve 0). Las capturas de `/c/{slug}/regalos` antes y después son idénticas byte a byte, y las suites de regalos pasan sin cambios.
- **Arte de categorías:** `apps/seo-web/public/marketplace/v1`, `apps/universal/assets/marketplace/v1` y `src/guest/marketplace-art.ts` se quedan para la pantalla del anfitrión (P2). Su prueba de paridad se mantiene.
- **Origen de atribución:** `marketplace-origin.ts` (app), `origin-remember`, `origin-links` y `back-to-invitation` (sitio) siguen como lectores en la ficha del proveedor. Ninguna superficie del invitado escribe ya el origen. Que P1/P2 decidan si lo reutilizan; si no, se borran en un PR aparte.
- **Textos `directory.guestMarketplace.*`:** se mantienen porque P2 puede reutilizarlos para «Proveedores para tu evento». Solo `back` tiene hoy un consumidor (la ficha del proveedor en la app).
- **Sin cambios por frontera de carriles:** `apps/universal/src/host/**` (incluido `guest-providers-entry.tsx`) pertenece a P2. Esa entrada del anfitrión todavía enlaza a `/c/{slug}/proveedores`, que ahora redirige a la invitación. P2 la reemplaza.

## Variables de entorno

| Variable | Dónde | Estado tras P3 | ¿Qué hace el integrador en Coolify? |
|---|---|---|---|
| `GUEST_MARKETPLACE` (servicio `seo-web`, build y runtime) | `deploy/Dockerfile.seo-web`, `docker-compose.coolify.yml` → `seo-web` | **Ya no hace falta.** El sitio no la lee: se quitó del Dockerfile y del servicio en el compose. Una prueba lo comprueba | Nada obligatorio. Si se pone `off` u `on`, no cambia nada en el sitio. **No borrarla todavía del proyecto FE de Coolify:** el compose la sigue usando como valor de `EXPO_PUBLIC_GUEST_MARKETPLACE` (fila siguiente) |
| `EXPO_PUBLIC_GUEST_MARKETPLACE` (build de `universal`, valor `${GUEST_MARKETPLACE:-off}`; `eas.json`) | `deploy/Dockerfile.universal`, compose → `universal`, `apps/universal/eas.json` | **Ya no la lee ninguna pantalla del invitado.** Su único lector es la entrada del anfitrión «Ver proveedores como mis invitados» (`src/host/guest-providers-entry.tsx`, de P2) | Nada ahora. Cuando P2 reemplace esa entrada: quitar el `ARG`, la línea del compose, los valores de `eas.json` y `guest-marketplace-flag.ts`. Después ya se puede borrar `GUEST_MARKETPLACE` del proyecto FE en Coolify |
| `GUEST_MARKETPLACE` del backend (`provider-catalog`, `docker-compose.coolify.yml` de RSVPBackend) | Backend | Este PR no la cambia. Abre `view=marketplace` en `GET /providers` y `/providers/categories`, y la entrada del anfitrión aún la consulta | Nada por P3. P2 y P4 deciden si la pantalla del anfitrión sigue usando `view=marketplace` |

En resumen para Coolify: **no hay que cambiar nada para desplegar P3.** El redespliegue de `seo-web` ignora `GUEST_MARKETPLACE`. La limpieza de variables viene después de P2.

## Evidencia

- Capturas antes y después a 390×844 y 375×667, en claro y oscuro: `docs/progress/ux/p3-sin-marketplace-invitado/`. Se tomaron con Chromium real contra `seo-web` (`next dev`) y la API de fixtures (`apps/seo-web/scripts/fixture-api.mjs`) más un proxy local que responde `/providers/categories` y `/providers/geo` con proveedores. **Es un fixture, no el backend real.** `invita-dev.doneapp.events` no es accesible desde este entorno (el proxy responde 403).
- Recorrido (`*-recorrido.json`): antes, la portada tenía 1 enlace a `/c/*/proveedores` y `/proveedores` respondía 200 con el marketplace. Después hay 0 enlaces y `/proveedores` redirige a `/c/{slug}?lang=es-BO`, con 200 en la portada.
- axe (wcag2a/aa, 21aa, 22aa) en `/c/{slug}` y `/c/{slug}/historia`, a 360, 375, 390, 768 y 1280, en claro y oscuro: 0 hallazgos de cualquier gravedad.
- Capturas «después» también a 360×800, 768×1024 y 1280×900, en claro y oscuro (`despues-*-{360x800,768x1024,1280x900}-*.webp`, `despues-recorrido-360-768-1280.json`): 0 enlaces a `/c/*/proveedores` y el 308 llega a la invitación en todos los tamaños.
- Limpieza pendiente de lo que se conservó sin consumidor: issue #283.
- Pruebas nuevas que fallan sin el cambio: `apps/seo-web/tests/guest-no-marketplace.test.tsx` (7 de 9 fallaban con el código anterior; las 2 de despliegue se añadieron después), `apps/universal/test/guest-no-marketplace.test.tsx` (7 fallaban) y `packages/celebration-theme/src/section-nav.test.tsx` y `design/sobrio.test.tsx` (4 fallaban).
- No verificado: la app nativa en iOS/Android y la exportación web de `universal`. Lo de `universal` está probado con Vitest, no con capturas.

## Reversión

Revertir el commit. No hay datos ni contratos que migrar. Para volver a ofrecer la pestaña también habría que restaurar `GUEST_MARKETPLACE` en el Dockerfile y el compose de `seo-web`.
