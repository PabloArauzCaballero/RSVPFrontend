# Catalogar desde el admin, frontend (carril D, D-11, brecha G4)

Rama `feat/d-admin-catalogo`, apilada sobre `feat/b-regalos-libres`, contra `integra/anfitrion-libre`. Contratos del backend `feat/d-admin-catalogo` (Provider Catalog 3.30.0, Gift List 1.30.0). Sin dependencias nativas nuevas. Decisiones: `DECISIONS.md`, «Catalogar desde el admin».

| Punto del encargo | Dónde | Prueba | Estado |
|---|---|---|---|
| 1 · ideas de regalo | `/admin/ideas-regalo` (`src/admin/gift-ideas.tsx`) | `test/admin-gift-ideas.test.tsx`; recorrido real | PASS en web |
| 2 · tipo de categoría | `/admin/categorias` (`src/admin/catalog.tsx`) | misma suite; recorrido real | PASS en web |
| 3 · cola de «Otro» | `/admin/ideas-regalo`, «Escritas por anfitriones» | misma suite; recorrido real | PASS en web |
| 4 · nunca rígido | `src/host/gifts/own-gift-fields.tsx` | `test/own-gift-kinds.test.tsx`; recorrido real | PASS en web |

Recorrido en Chromium contra Kong y los servicios reales: `apps/universal/scripts/live/admin-catalogo.mjs` (`admin`, `matrix`, `host`). `matrix`: cuatro vistas en 360 claro es-BO, 390 oscuro en-US, 768 claro en-US y 1280 oscuro es-BO; axe WCAG 2.2 AA sin hallazgos, sin desborde lateral y controles de 44 px o más. En el teléfono, una fila de la lista puede quedar a medias bajo la barra fija: el script la cuenta aparte. Capturas en [`evidence/admin-catalogo`](evidence/admin-catalogo/).

Animación: no se agregó ninguna. Los diálogos usan la entrada que ya tenía `EditorDialog`.

## NOT VERIFIED

- iPhone y Android.
- Puerta visual en macOS: la pestaña «Ideas de regalo» cambia las pantallas del grupo Catálogo (`admin-categorias`, `admin-geografia`, `admin-tipos-evento`, `admin-templates`) y `admin-ideas-regalo` es nueva. Sus referencias solo se regeneran en macOS.
- Lector de pantalla real; solo axe y nombres accesibles.
