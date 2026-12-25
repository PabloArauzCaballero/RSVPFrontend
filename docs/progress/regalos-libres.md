# Regalos libres en la app y la web (carril B, D-11)

Rama `feat/b-regalos-libres` contra `integra/anfitrion-libre`. Contratos: Gift List 1.24.0 y Provider Catalog 3.22.0 (`packages/contracts/backend.lock.json`). Decisiones: `DECISIONS.md`, «Regalos libres».

| Punto del encargo | Dónde | Prueba | Estado |
|---|---|---|---|
| 8 · catálogo con buscador, filtros y productos; un toque; varios sin salir | `host/gifts/catalog-screen.tsx`, `use-quick-add.ts` | `test/free-gifts.test.tsx` B8; recorrido `host`: 4 toques para 3 regalos desde la lista | PASS |
| 9 · «Agregar algo mío» | `external-screen.tsx`, `own-gift*.ts(x)` | B9; recorrido `host`: 2 toques más el nombre | PASS, salvo subir la foto a un almacén real |
| 10 · detalle: editar, quitar, ordenar | `gift-detail-screen.tsx`, `gift-order.tsx`, `remove-gift.tsx` | B10; recorrido `host` | PASS |
| 11 · lista del invitado, app y web | `guest/gifts-screen.tsx`, `apps/seo-web/components/gift/` | B11, `apps/seo-web/tests/gifts.test.tsx`; recorridos `guest` y `web` | PASS |
| 12 · listas largas | `platform/windowed-rows.tsx`, `gift-slot.tsx` | B12; 200 regalos reales: 20 filas montadas (anfitrión), 10 (invitado y web) | PASS |

## Cómo se reproduce contra el backend real

En RSVPBackend: `e2e/gateway/regalos-libres-stack.mjs` (pila local con Kong 3.9.1) y `regalos-libres-live.mjs`. Aquí: `apps/universal/scripts/live/regalos-libres.mjs <live.json> host|matrix|avisos|guest|web`; las instrucciones están al principio de cada archivo.

- Matriz de siete pantallas del anfitrión a 390×844 y 360×780, claro y oscuro, es-BO y en-US: axe 0 (WCAG 2.2 AA), sin desborde lateral, ningún control de menos de 44 px.
- A 195 px de ancho (equivale a 200 % de zoom): sin desborde en `/regalos`; el recorrido `avisos` lo exige. Las cinco pestañas de abajo miden ahí 39 px de ancho por 69 de alto; desde 220 px de ventana, 44 o más.
- Un precio pegado con el símbolo de otra moneda («US$ 100» en Bs): el recorrido `avisos` comprueba que el error sale junto al campo y no se guarda.
- Sin red: el toque falla al momento, lo dice y el reintento no duplica. El borrador se conserva y salir con cambios pregunta antes.
- Capturas: `docs/progress/evidence/regalos-libres/`. Las fotos de producto son dibujos del guion: la pila local no tiene almacén de imágenes.

## Fallos que encontró el recorrido real y ya no están

1. Al quitar un regalo, la pantalla se quedaba en «ya no está en la lista»: la respuesta esperaba a releer la lista.
2. Sin red, el botón giraba en silencio y agregaba al volver la conexión.
3. En la web, las filas se montaban al entrar en pantalla y no antes.
4. Un regalo que el anfitrión quitaba mientras se reservaba: la fila desaparecía al refrescarse la lista y con ella el aviso. Ahora el aviso sube al principio.
5. En escritorio, la línea de estado de `Screen` se iba con el contenido aunque el botón quedaba fijo. Ahora va en el encabezado fijo, en todas las pantallas que guardan.

## Correcciones a la revisión de `40323c1e`

Recorrido `avisos` (390×844 claro y oscuro, 360×780 claro y oscuro, 1280×800): mide que cada resultado quede entero dentro de la ventana (guardado, 503, conflicto 409, campo mal escrito, sin nombre), corta y devuelve la red, y sigue a una invitada solo con teléfono hasta que lee en la app y en la web qué regalo se quitó.

## NOT VERIFIED

- iOS y Android en dispositivo o simulador (solo el paquete de Android). El detector de desplazamiento nativo y el selector de fotos no se vieron correr en un teléfono.
- Subir una foto contra Template/Media y MinIO reales.
- Lector de pantalla real y «texto grande» del sistema operativo.
- Las referencias visuales de regalos se renovaron en Linux; las demás son de macOS. `host-invitados` ya difería antes de esta rama (le falta el dibujo del 7 de diciembre) y no se tocó. `host-configuracion` y la transición «sections of the editor» fallan igual en `integra/anfitrion-libre`.
- Puerta visual en Linux: 205 pruebas fuera de regalos, 118 difieren de sus referencias de macOS. Las mismas 118 difieren en `integra/anfitrion-libre`, con el mismo número de píxeles salvo dos pantallas de admin (17 y 1 píxeles).
