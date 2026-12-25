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
- Puerta visual en macOS. En Linux, `admin-categorias`, `admin-geografia` y `admin-verificacion` difieren de sus referencias a 390, 768 y 1440 px. La de `admin-verificacion`, que D no toca, muestra que ya estaban viejas: les falta el dibujo de la cabecera (FE #316). Lo propio de D es la pestaña «Ideas de regalo» en el grupo Catálogo, el tipo en cada fila de Categorías y los datos de muestra. `admin-ideas-regalo` no tiene referencia. No se regeneró ninguna: la regla pide hacerlo en macOS. `admin-tipos-evento` y `admin-templates` no se corrieron.
- Lector de pantalla real; solo axe y nombres accesibles.
