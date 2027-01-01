# M5 · Bienvenida: evidencia

Fecha: 2026-11-30. Web real de Expo (`expo start --web`, modo desarrollo) contra el mock de contrato (`scripts/visual-mock.ts`), Chromium de Playwright sin GPU. **Ninguna captura es de iOS ni de Android.**

| Carpeta / archivo | Qué es |
|---|---|
| `antes/` | Antes del cambio: `/`, `/login` y `/bienvenida` (404) a 390×844 y 1280×800, claro y oscuro. |
| `pasada1/` | Primera versión: la pantalla paginada y la cortina (dibujos nuevos con el toldo que salía del disco). |
| `pasada2/` | Dibujos corregidos dentro del disco, gota sin brillo, deslizamiento con el dedo y cuadro a mitad de arrastre. |
| `pasada3/` | Final: modo compacto para pantallas bajas, cada página con su propio desplazamiento vertical y las 5 páginas en 390 y 1280, claro y oscuro (`despues-*` son `/`, `/login` y `/bienvenida`). |
| `pequenos/` | 360×640 (es-BO y en-US) y 768×1024 sin texto recortado (`pequenos.cjs` mide `scrollHeight` de cada página). |
| `gif/arranque-390-{claro,oscuro}.gif` | Cortina de arranque. Se reproduce en `/arranque?listo=250`, una demo solo de desarrollo, porque la web no tiene cortina. |
| `gif/arranque-390-*-cuadros.png` | La misma cortina en cuadros cada 100 ms. |
| `gif/arranque-390-claro-reducir-movimiento.gif` | Con Reducir movimiento la cortina desaparece sin animación. |
| `gif/deslizar-390-{claro,oscuro}.gif` | Cuatro deslizamientos con el dedo (eventos táctiles CDP) y uno de vuelta. |
| `pasada*/recorrido-*.json` | Destinos de Saltar y de terminar, «Página N de 5», tamaños de los objetivos, cuadros por segundo y tiempos de la cortina. |

Medidas de la pasada 3 (`pasada3/recorrido-p3.json`):

- Saltar lleva a `/login`; Crear mi cuenta, a `/registro`; Saltar no aparece en la última página. Las 4 combinaciones de tamaño y tema dan lo mismo.
- La región viva y los puntos anuncian «Página 1 de 5» … «Página 5 de 5».
- Objetivos táctiles: Saltar 66×44 y los botones 342×44 (390) o 512×44 (1280).
- Deslizamiento: 60 fps con 0 o 1 cuadros de más de 20 ms (Chromium sin GPU: es indicativo, no es una medida en un teléfono).
- Cortina: con «listo» a los 250 ms desaparece a los 823 y 854 ms (250 de espera + 560 de salida). Con Reducir movimiento desaparece a los 268 ms, sin fase de salida.

Scripts: `captura.cjs` (fotos fijas), `recorrido.cjs` (recorrido, videos y medidas) y `pequenos.cjs`. Se usan con `node <script> <carpeta> <etiqueta>` con el servidor en `:8411`.
