---
name: rsvp-frontend-visual-proof
description: Comprueba cambios de interfaz, responsive, accesibilidad y SEO en las superficies frontend de RSVP.
---

# Prueba visual frontend

Usa esta skill al cambiar pantallas, navegación, estilos, contenido indexable o comportamiento por plataforma.

1. Identifica la superficie y estados afectados: Next.js, Expo web, iOS o Android; carga, vacío, éxito, error y restricciones de permiso. Selecciona los tamaños que exige el carril; para web responsive, normalmente 360, 768 y 1280 px.
2. Renderiza o ejecuta la interfaz con datos representativos y los errores contractuales pertinentes. Inspecciona contenido, desbordes, foco, teclado, etiquetas y contraste. Para móvil, comprueba lector de pantalla, toque y navegación cuando el cambio los afecta.
3. Si la ruta es indexable, revisa HTML servido, metadata, canonical/robots y ausencia de tokens o datos privados. Para enlaces de partner, inspecciona el destino renderizado y su paso por `/r/{listingId}`.
4. Guarda capturas o reportes con plataforma, viewport, estado, comando y fecha. Una captura sola no prueba interacción ni accesibilidad; combina inspección con la prueba dirigida que corresponda. Si un emulador, dispositivo o servicio no está disponible, registra el bloqueo y deja el REQ sin `PASS`.

## Componente compartido: puerta visual completa en macOS

Un PR que cambia un componente o una pieza compartida (`packages/ui`, `packages/forms`, `packages/celebration-theme`, `apps/universal/src/platform/`, `host/ui.tsx`, `host/shell.tsx`, o cualquier componente que use más de una pantalla) corre `CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --trace off` **completo** en macOS, con el Chrome del sistema (sin `CHROMIUM_PATH`, Playwright usa su propio Chromium, que no es con el que se generaron las referencias) antes de fusionar. No basta con `--grep` del área que se tocó: el componente aparece también en pantallas de otros roles.

1. Las referencias **sin sufijo** de `apps/universal/e2e/__screenshots__/` son de macOS y **solo se regeneran en macOS**. Una corrida en Linux con Chromium 1243 y `CHROMIUM_PATH` sirve de indicio (en FE #298 coincidió 8/8 dentro del 0,2 %), pero no reemplaza la de macOS: no hay garantía de que el renderizado coincida en todas las pantallas. Linux usa referencias aparte, con sufijo `-linux` (`VISUAL_PLATFORM=linux`), según `docs/runbooks/visual-baselines.md`.
2. Se mira cada imagen de diferencia. Si la única diferencia es el cambio querido, se regenera **solo esa pantalla** (`CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual -g "<pantalla> " --update-snapshots`) y se pega la imagen nueva en el PR.
3. Una pantalla que ya fallaba en la rama oficial no se regenera a ciegas: se cita su ID del catálogo (`bugs/catalogo` de RSVPBackend) o se registra uno nuevo.
4. Se pega en el PR el resumen de la corrida completa (pasan, fallan y cuáles) con el sha y la fecha. Un fallo de tiempo intermitente se repite solo y se cita su ID; no se esconde con reintentos.

Origen: FE #289 cambió el campo de teléfono y solo regeneró las referencias del portal; `auth-registro` y `host-invitado-nuevo` quedaron viejas (catálogo V97, corregido en FE #298).

Si hay transición o animación, aplica también `rsvp-motion-design` y comprueba una secuencia temporal y movimiento reducido. Para foco, teclado, lector de pantalla y estados de red aplica `rsvp-accessible-states`.

No declares iOS o Android verificado a partir de Expo web ni marques un snapshot como aprobado sin inspeccionarlo.
