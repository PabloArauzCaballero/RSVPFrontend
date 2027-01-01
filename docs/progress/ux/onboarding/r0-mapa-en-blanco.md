# Onboarding paso 2: mapa en blanco (r0)

Causa raíz: `MapPicker` no creaba el mapa hasta que la llamada `GET /providers/geo/map-config` terminaba (`settled`). En el onboarding es la primera
llamada en frío; si tarda, el diálogo mostraba solo el pin (sin mapa, sin botones +/−). En el editor la config ya estaba en caché.

Reproducción: Chromium 1280x900, mock de contrato, `map-config` con 8 s de retraso, teselas OSM interceptadas.
- Antes: `.leaflet-tile` = 0 (sin mapa). Ver `r0-mapa-antes-1280.png`.
- Después: el mapa abre tras 1,5 s con OpenStreetMap y cambia a las teselas del backend si difieren; 12 teselas. Ver `r0-mapa-despues-1280.png`.

Prueba: `apps/universal/test/map-picker.test.tsx` ("un map-config lento no deja el mapa en blanco"); falla sin el arreglo.
