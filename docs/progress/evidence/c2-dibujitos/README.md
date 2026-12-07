# C2 · Dibujitos en las pantallas del invitado, el proveedor, la administración y la web pública (2026-12-07)

Pedido de Pablo (7-12): «necesito que en la mayoría de pantallas tengamos dibujitos minimalistas; así se siente muy simplista, tanto en mobile como en web».

## Qué se ve

- `catalogo-dibujos-c2-claro-oscuro.png`: los 21 dibujos nuevos (`packages/ui/src/illustrations-guest.ts`) en claro y oscuro. Disco de piedra, sombra plana, figura de tinta y **una** pieza pastel del grupo (invitado azul, proveedor verde, administración y sistema gris). Ninguno del grupo anfitrión (sin amarillo), sin texto, sin colores nuevos.
- `<pantalla>-<ancho>-<claro|oscuro>-<antes|despues>.png`: 9 pantallas a 390×844 y 1280×900, claro y oscuro, antes (base `chore/deploy-contabo-coolify` `8fc834ec`) y después (esta rama, **retomadas tras el cambio a 64/72 px** y el pastel azul del anfitrión, 2026-12-07).
- `recorrido-390-1280.txt`: recorrido de **todas** las pantallas tocadas (37 rutas) a 390×844 y 1280×900, claro y oscuro: dibujo de cabecera, **tamaño medido** (64 px a 390, 72 px a 1280 en las 124 mediciones con dibujo de cabecera), dibujos presentes, `aria-hidden`, ningún SVG amarillo y desborde horizontal. Las 24 mediciones sin dibujo de cabecera son pantallas con su propio dibujo (enlace vencido, alta, métricas vacías, operación con error, directorio del sitio sin resultados): ahí cede, como pide la regla de un dibujo por pantalla.

| Pantalla | Ruta | Dibujo |
|---|---|---|
| `app-invitado-rsvp` | `/c/{slug}/rsvp/{token}` | `rsvpAnswer` junto al título |
| `app-invitado-regalos` | `/c/{slug}/regalos/{token}` | `giftList` junto al título |
| `app-portal-ofertas` | `/portal/servicios` | `productBox` junto al título |
| `app-portal-metricas` | `/portal/metricas` | **sin dibujo de cabecera**: el informe muestra su estado vacío (`emptySearch`) y el de cabecera se retira (un solo dibujo por pantalla) |
| `app-admin-resumen` | `/admin` | `adminPanel` |
| `app-admin-usuarios` | `/admin/usuarios` | `peopleGroup` |
| `app-directorio` | `/proveedores` (app web) | `vendorMarket` |
| `web-directorio` | `/proveedores` (seo-web) | `vendorMarket`, SVG en línea |
| `web-privacidad` | `/privacidad` (seo-web) | `legalDoc`, SVG en línea |

## Antes y después

| Pantalla | 390 claro | 390 oscuro | 1280 claro | 1280 oscuro |
|---|---|---|---|---|
| Invitado · Confirmar asistencia | [antes](app-invitado-rsvp-390-claro-antes.png) · [después](app-invitado-rsvp-390-claro-despues.png) | [antes](app-invitado-rsvp-390-oscuro-antes.png) · [después](app-invitado-rsvp-390-oscuro-despues.png) | [antes](app-invitado-rsvp-1280-claro-antes.png) · [después](app-invitado-rsvp-1280-claro-despues.png) | [antes](app-invitado-rsvp-1280-oscuro-antes.png) · [después](app-invitado-rsvp-1280-oscuro-despues.png) |
| Invitado · Regalos | [antes](app-invitado-regalos-390-claro-antes.png) · [después](app-invitado-regalos-390-claro-despues.png) | [antes](app-invitado-regalos-390-oscuro-antes.png) · [después](app-invitado-regalos-390-oscuro-despues.png) | [antes](app-invitado-regalos-1280-claro-antes.png) · [después](app-invitado-regalos-1280-claro-despues.png) | [antes](app-invitado-regalos-1280-oscuro-antes.png) · [después](app-invitado-regalos-1280-oscuro-despues.png) |
| Proveedor · Ofertas | [antes](app-portal-ofertas-390-claro-antes.png) · [después](app-portal-ofertas-390-claro-despues.png) | [antes](app-portal-ofertas-390-oscuro-antes.png) · [después](app-portal-ofertas-390-oscuro-despues.png) | [antes](app-portal-ofertas-1280-claro-antes.png) · [después](app-portal-ofertas-1280-claro-despues.png) | [antes](app-portal-ofertas-1280-oscuro-antes.png) · [después](app-portal-ofertas-1280-oscuro-despues.png) |
| Proveedor · Métricas (cede ante su estado vacío) | [antes](app-portal-metricas-390-claro-antes.png) · [después](app-portal-metricas-390-claro-despues.png) | [antes](app-portal-metricas-390-oscuro-antes.png) · [después](app-portal-metricas-390-oscuro-despues.png) | [antes](app-portal-metricas-1280-claro-antes.png) · [después](app-portal-metricas-1280-claro-despues.png) | [antes](app-portal-metricas-1280-oscuro-antes.png) · [después](app-portal-metricas-1280-oscuro-despues.png) |
| Admin · Resumen | [antes](app-admin-resumen-390-claro-antes.png) · [después](app-admin-resumen-390-claro-despues.png) | [antes](app-admin-resumen-390-oscuro-antes.png) · [después](app-admin-resumen-390-oscuro-despues.png) | [antes](app-admin-resumen-1280-claro-antes.png) · [después](app-admin-resumen-1280-claro-despues.png) | [antes](app-admin-resumen-1280-oscuro-antes.png) · [después](app-admin-resumen-1280-oscuro-despues.png) |
| Admin · Usuarios | [antes](app-admin-usuarios-390-claro-antes.png) · [después](app-admin-usuarios-390-claro-despues.png) | [antes](app-admin-usuarios-390-oscuro-antes.png) · [después](app-admin-usuarios-390-oscuro-despues.png) | [antes](app-admin-usuarios-1280-claro-antes.png) · [después](app-admin-usuarios-1280-claro-despues.png) | [antes](app-admin-usuarios-1280-oscuro-antes.png) · [después](app-admin-usuarios-1280-oscuro-despues.png) |
| App web · Directorio | [antes](app-directorio-390-claro-antes.png) · [después](app-directorio-390-claro-despues.png) | [antes](app-directorio-390-oscuro-antes.png) · [después](app-directorio-390-oscuro-despues.png) | [antes](app-directorio-1280-claro-antes.png) · [después](app-directorio-1280-claro-despues.png) | [antes](app-directorio-1280-oscuro-antes.png) · [después](app-directorio-1280-oscuro-despues.png) |
| Sitio · Directorio | [antes](web-directorio-390-claro-antes.png) · [después](web-directorio-390-claro-despues.png) | [antes](web-directorio-390-oscuro-antes.png) · [después](web-directorio-390-oscuro-despues.png) | [antes](web-directorio-1280-claro-antes.png) · [después](web-directorio-1280-claro-despues.png) | [antes](web-directorio-1280-oscuro-antes.png) · [después](web-directorio-1280-oscuro-despues.png) |
| Sitio · Privacidad | [antes](web-privacidad-390-claro-antes.png) · [después](web-privacidad-390-claro-despues.png) | [antes](web-privacidad-390-oscuro-antes.png) · [después](web-privacidad-390-oscuro-despues.png) | [antes](web-privacidad-1280-claro-antes.png) · [después](web-privacidad-1280-claro-despues.png) | [antes](web-privacidad-1280-oscuro-antes.png) · [después](web-privacidad-1280-oscuro-despues.png) |

## Cómo se obtuvo

Servidores locales sin Docker: `apps/universal/scripts/visual-mock.ts` (contrato de ejemplo de `@rsvp/testing`, puerto 28300), `expo start --web` con la sesión de prueba de `playwright.config.ts` (HOST + ADMIN + PROVIDER), `apps/seo-web/scripts/fixture-api.mjs` (28100) y `next build && next start` del sitio (`NEXT_DIST_DIR=.next-visual`). Chromium de Playwright, `es-BO`, `America/La_Paz`, `reducedMotion: reduce`; la espera de cada pantalla es la de la puerta visual (`e2e/screen-ready.mjs`). Las capturas «antes» se tomaron con la base sin estos cambios (`git checkout --detach origin/chore/deploy-contabo-coolify`) y servidores recién levantados; las «después», con esta rama.

## Tamaño

64 px en el teléfono y 72 px desde 960 px en la app (`SCREEN_ART_SIZE`) y en el sitio (`.top__art`), según `identidad-visual.md` §5 y la [decisión del integrador](https://github.com/PabloArauzCaballero/RSVPFrontend/issues/288#issuecomment-7474471028).

## Límites

- Es la app **web** contra el mock del contrato, no contra el backend real (Docker prohibido en este carril). iPhone y Android no se ejecutaron aquí: el dibujo nativo usa la misma fuente (`illustration.native.tsx` y `art-svg.native.tsx`, cubiertos por `identity.native.test.tsx`).
- `/p/{slug}/catalogo`, `/p/{slug}/agenda` y `/p/{slug}/cotizar` del sitio no se abrieron en el navegador: el fixture no los sirve (como dice `docs/runbooks/visual-baselines.md`). Su dibujo está cubierto por la prueba de espejo (`state-art-sync`) y por el typecheck.
- Las líneas base de `toHaveScreenshot` del repositorio son de **macOS**; no se pueden regenerar válidas en Linux. Ver la lista en el PR.
