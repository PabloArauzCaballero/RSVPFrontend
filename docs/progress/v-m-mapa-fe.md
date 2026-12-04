# Carril V-M · Mapa (frontend) · V11–V15

Fecha: 2026-12-04. Rama `fix/v-m-mapa-iphone` desde `chore/deploy-contabo-coolify`. Depende de BE #218 (provider-catalog 3.18.0). Seguimiento: issue #288.

## Causas encontradas

| ID | Qué se veía | Causa en el código |
|---|---|---|
| V11 | «Av. Mutualista» devolvía calles de Brasil | La app no enviaba ni país ni ciudad, y el backend no los aceptaba (BE #218) |
| V12 | El mapa del iPhone pintaba solo la parte de arriba | En `/mapa/incrustado` el lienzo lleva también `.celebration-map`, cuya altura es la de la invitación (`clamp(14rem, 55vw, 20rem)`). Las dos reglas pesaban lo mismo y ganaba la hoja que cargaba última: Chromium a 390×520 midió 224 px. Además, Leaflet solo se medía una vez al crearse |
| V12 (hallazgo) | — | Con el lienzo de 224 px, el pin fijo en el centro de la página **no estaba sobre el centro que se guarda**: había unos 150 px de diferencia, unos 180 m con zoom 17 |
| V13 | Atribución enorme y repetida | La de Leaflet (12 px, banda ancha) más el enlace «© OpenStreetMap» bajo la lista de resultados. En Android, además, `textZoom` escalaba el texto del WebView |
| V14 | La lista empujaba el mapa fuera de la vista | Lista y mapa dentro del mismo ScrollView del diálogo |
| V15 | Pin grande | Pin de 26 px más un palo de 14 px, distinto del de la invitación (gota de 28 px). La punta quedaba 2 px por debajo del centro |

## Evidencia

Ver el cuerpo del PR: pruebas unitarias (fallan sin el arreglo), lint, typecheck, capturas 390×844 de la web exportada y de `/mapa/incrustado`.

## No verificado

- iPhone y Android reales: el cambio de `map-picker.native.tsx` se comprobó con typecheck y con la página que carga su WebView (`/mapa/incrustado`) en Chromium a 390 px. El WebView nativo, el teclado de iOS y `textZoom` de Android quedan para el build de TestFlight.
- Backend real: las capturas usan el mock de contratos del repo y un sustituto de `GET /providers/geo/search` con la forma del contrato 3.18.0. Nominatim y los tiles de OpenStreetMap están bloqueados en esta sesión; los tiles de las capturas son de prueba y lo dicen.
