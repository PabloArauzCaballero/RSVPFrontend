# Regalos libres en la app y la web (carril B, D-11)

Rama `feat/b-regalos-libres` contra `integra/anfitrion-libre`. Contratos: Gift List 1.23.0 y Provider Catalog 3.22.0 (`packages/contracts/backend.lock.json`). Decisiones: `DECISIONS.md`, «Regalos libres».

| Punto del encargo | Dónde | Prueba | Estado |
|---|---|---|---|
| 8 · catálogo con buscador, filtros y productos; un toque; varios sin salir | `host/gifts/catalog-screen.tsx`, `use-quick-add.ts` | `test/free-gifts.test.tsx` B8; recorrido `host`: 4 toques para 3 regalos desde la lista | PASS |
| 9 · «Agregar algo mío» | `external-screen.tsx`, `own-gift*.ts(x)` | B9; recorrido `host`: 2 toques más el nombre | PASS, salvo subir la foto a un almacén real |
| 10 · detalle: editar, quitar, ordenar | `gift-detail-screen.tsx`, `gift-order.tsx`, `remove-gift.tsx` | B10; recorrido `host` | PASS |
| 11 · lista del invitado, app y web | `guest/gifts-screen.tsx`, `apps/seo-web/components/gift/` | B11, `apps/seo-web/tests/gifts.test.tsx`; recorridos `guest` y `web` | PASS |
| 12 · listas largas | `platform/windowed-rows.tsx`, `gift-slot.tsx` | B12; 200 regalos reales: 20 filas montadas (anfitrión), 10 (invitado y web) | PASS |

## Cómo se reproduce contra el backend real

En RSVPBackend: `e2e/gateway/regalos-libres-stack.mjs` (pila local con Kong 3.9.1) y `regalos-libres-live.mjs`. Aquí: `apps/universal/scripts/live/regalos-libres.mjs <live.json> host|matrix|guest|web`; las instrucciones están al principio de cada archivo.

- Matriz de siete pantallas del anfitrión a 390×844 y 360×780, claro y oscuro, es-BO y en-US: axe 0 (WCAG 2.2 AA), sin desborde lateral, ningún control de menos de 44 px.
- A 195 px de ancho (equivale a 200 % de zoom): sin desborde.
- Sin red: el toque falla al momento, lo dice y el reintento no duplica. El borrador se conserva y salir con cambios pregunta antes.
- Capturas: `docs/progress/evidence/regalos-libres/`. Las fotos de producto son dibujos del guion: la pila local no tiene almacén de imágenes.

## Fallos que encontró el recorrido real y ya no están

1. Al quitar un regalo, la pantalla se quedaba en «ya no está en la lista»: la respuesta esperaba a releer la lista.
2. Sin red, el botón giraba en silencio y agregaba al volver la conexión.
3. En la web, las filas se montaban al entrar en pantalla y no antes.

## NOT VERIFIED

- iOS y Android en dispositivo o simulador (solo el paquete de Android). El detector de desplazamiento nativo y el selector de fotos no se vieron correr en un teléfono.
- Subir una foto contra Template/Media y MinIO reales.
- Lector de pantalla real y «texto grande» del sistema operativo.
- Las referencias visuales de regalos se renovaron en Linux; las demás son de macOS. `host-invitados` ya difería antes de esta rama (le falta el dibujo del 7 de diciembre) y no se tocó.
