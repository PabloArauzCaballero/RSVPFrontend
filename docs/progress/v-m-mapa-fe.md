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

## Recorrido contra el backend real (TEST)

2026-12-05 ~00:55 UTC, Claude en el Mac, cabeza `9314b6e5` (con la rama oficial `fa045462` fusionada y la copia de contratos en `40f14d20`, provider-catalog 3.18.1). TEST tiene desplegados BE #218 y BE #223 (`40f14d20`). La prueba se hizo con Chrome real, el anfitrión de prueba, Nominatim real y los mosaicos de OpenStreetMap.
- Con la ciudad del evento («Santa Cruz de la Sierra»), la app pide `country=BO&city=santa-cruz` → 200 y el primer resultado es Avenida Mutualista en Santa Cruz de la Sierra (390 es-BO claro y 360 en-US oscuro).
- Sin ciudad, la app pide `country=BO` → 200 y los resultados salen igual en Santa Cruz de la Sierra (390 es-BO claro y 1280 es-BO oscuro).
- axe da 0 violaciones en las cuatro corridas.
- Evidencia: [`evidence/v-m-mapa/test-real/README.md`](evidence/v-m-mapa/test-real/README.md) y [`salida.jsonl`](evidence/v-m-mapa/test-real/salida.jsonl) (salida real, con el sha256 de cada captura).

## No verificado

- iPhone y Android reales: el cambio de `map-picker.native.tsx` se comprobó con typecheck y con la página que carga su WebView (`/mapa/incrustado`) en Chromium a 390 px. El WebView nativo, el teclado de iOS y `textZoom` de Android quedan para el build de TestFlight.
- TEST después del despliegue final del plan (no bloquea): repetir el recorrido de `evidence/v-m-mapa/test-real/` con la web desplegada.

## Ronda 2 · correcciones del veredicto `30c1664` (2026-12-04)

| Punto | Qué se hizo | Evidencia |
|---|---|---|
| 1 · axe crítico `aria-allowed-attr` y serio `label-content-name-mismatch` | Las filas de resultados son botones con `aria-current="true"` en la web y `accessibilityState.selected` en iOS/Android (sin `aria-selected`). Sin `aria-label`: el nombre accesible es el texto visible (nombre y dirección). Se quitó la clave `host.location.chosen`, que quedó sin uso | axe-core (wcag2a/aa, 2.1, 2.2 AA, best-practice) sobre el diálogo abierto, con resultados y con uno elegido: **0 violaciones** en 360/390/768/1280, claro y oscuro, es-BO y en-US |
| 2 · Backend 3.17 | `searchMapPlaces`: ante un 422 `INVALID_QUERY` cuyo `details.parameters` nombra solo `country`/`city`, repite **una vez** la búsqueda sin ellos. Cualquier otro 422 no se repite | 2 pruebas nuevas en `place-search.test.ts`; Playwright con `BACKEND=3.17`: 2 pedidos (`q+lang+country+city` → 422, `q+lang` → 200) y resultados a la vista |
| 4 · Evidencia reproducible | `dialog.mjs` genera el token sin firmar como `playwright.config.ts`; `tile.mjs` sirve SVG (sin `sharp` ni rutas fijas); `@axe-core/playwright` dentro del script | Comandos abajo |
| 5 · Zoom de 30 px en inglés | El selector web crea su control de zoom con `zoomInTitle`/`zoomOutTitle` de i18n («Acercar el mapa»/«Alejar el mapa», «Zoom in»/«Zoom out») y botones de 44×44 | Prueba nueva en `map-picker.test.tsx`; medido 44×44 con Playwright |
| 3 · Recorrido contra backend real | **Pendiente** (necesita BE #218 desplegado o el gateway con Docker, prohibidos en la nube) | Comando para el Mac abajo |

### Cómo repetir la evidencia (web exportada + mock de contratos)

```sh
# 1) Mock de contratos (puerto 28300)
cd apps/universal && npx vite-node scripts/visual-mock.ts &
# 2) Export de producción con API same-origin, servido con /api/* → localhost:28300 (como el nginx de la imagen web)
CI=1 EXPO_PUBLIC_API_URL=/api yarn expo export --platform web --clear --output-dir /tmp/web-dist
node docs/progress/evidence/v-m-mapa/serve.mjs /tmp/web-dist 8091 &   # fallback a index.html y /api/* → mock (MOCK_PORT=28300)
# 3) Diálogo, axe y medidas
node docs/progress/evidence/v-m-mapa/dialog.mjs http://localhost:8091 /tmp/shots light              # W=390 H=844 LOC=es-BO por defecto
W=360 H=900 node docs/progress/evidence/v-m-mapa/dialog.mjs http://localhost:8091 /tmp/shots dark
LOC=en-US node docs/progress/evidence/v-m-mapa/dialog.mjs http://localhost:8091 /tmp/shots light
BACKEND=3.17 node docs/progress/evidence/v-m-mapa/dialog.mjs http://localhost:8091 /tmp/shots light
# 4) La página del WebView del iPhone
cd apps/seo-web && npx next dev -p 3100 &
H=844 node docs/progress/evidence/v-m-mapa/embed.mjs "http://localhost:3100/mapa/incrustado?mode=pick&lat=-17.78&lng=-63.18" /tmp/shots/incrustado.png
```

`CHROMIUM_PATH` elige el Chrome (en la nube, `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`).

### Pendiente para Claude en el Mac (backend real con Docker)

Con BE #218 (`fix/v-m-busqueda-ciudad-pais`) levantado con el gateway (runbook local del backend, Kong en `http://localhost:8000`):

```sh
cd RSVPBackend && git checkout fix/v-m-busqueda-ciudad-pais && corepack yarn install --immutable && docker compose up -d --build
cd ../RSVPFrontend && git checkout fix/v-m-mapa-iphone && corepack yarn install --immutable
cd apps/universal && EXPO_PUBLIC_API_URL=http://localhost:8000 npx expo start --web --port 8081 &
# Entrar como anfitrión con una celebración en Santa Cruz, abrir «Marcar en el mapa», buscar «Av. Mutualista»:
# los resultados deben ser de Santa Cruz de la Sierra. Repetir en 360/768/1280, claro/oscuro, es-BO/en-US, con axe.
```

Nota: Nominatim real exige `GEOCODING_ENABLED=true` y `GEOCODER_USER_AGENT` en provider-catalog.

## Ronda 3 · veredicto `1ee14c9` (2026-12-04)

- Punto 3: `backend.lock.json` fijado en la cabeza nueva de BE #218, `6c89dd29` (solo docs; provider-catalog 3.18.0, sha256 igual). `check:source` y `check:generated` verificados. Tras la fusión de #218 y #223 se vuelve a fijar en el commit de la rama oficial (ver cuerpo del PR).
- Punto 4: `docs/progress/evidence/v-m-mapa/serve.mjs` en el repo (antes, en la nube).
- Puntos 1 y 2 (backend real y `test:visual`): pendientes del Mac; comandos en el cuerpo del PR.
