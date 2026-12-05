# V-E · «Tu invitación» en el editor del teléfono: evidencia

Fecha: 2026-12-04. Rama `fix/v-e-editor-vista-invitado` (base `chore/deploy-contabo-coolify` `a022252e`).

## Qué es cada imagen

| Archivo | Qué muestra |
|---|---|
| `antes-despues-<tamaño>-<tema>.png` | De izquierda a derecha: editor **antes**, editor **después**, lugar **antes**, lugar **después** (mapa abierto con pin) y final de la invitación **después** (lo último queda encima de «Ver regalos»). |
| `paneles-antes-<tamaño>-<tema>.png` | Los cinco paneles (Plantillas, Textos, Secciones, Estilo, Publicar) en la base. |
| `paneles-despues-<tamaño>-<tema>.png` | Los mismos cinco paneles con este cambio. |

Tamaños: 390×844 (iPhone 13 a 16) y 375×667 (iPhone SE), en claro y oscuro.

### Estado final en oscuro (cabeza `21d3c9e5`, mismo código que `8244469a`)

Las tiras `antes-despues-*-dark.png` y `paneles-despues-*-dark.png` son de la ronda 1 (un solo botón abajo). Estas cuatro son del
estado final, con los dos botones del invitado. Tomadas el 2026-12-05 (~06:53 UTC) en Linux, Chromium 1243, es-BO, con el mock (28300),
Expo web (8310) y seo-web `next dev` (3000) de «Repetir». Las miré todas.

| Archivo | Cómo salió | Qué muestra |
|---|---|---|
| `final-390x844-dark-01-editor.png` | e2e `editor-nativo` con `EDITOR_SHOTS` (9 passed) | Invitación de borde a borde en oscuro; abajo «Busca tu enlace personal» y «Ver regalos» (fijos y en «Confirma y elige tu regalo»); barra de 5 pestañas iguales. |
| `final-375x667-dark-01-editor.png` | la misma e2e | Lo mismo en un iPhone SE. |
| `final-390x844-dark-02-lugar.png` | `capturas.cjs <salida> 390x844-dark` con `TILE=` (gris liso) | El lugar en oscuro: «Ocultar mapa» abierto, «Cómo llegar», «Copiar dirección», mapa con pin y una sola atribución; abajo «Busca tu enlace personal» y «Ver regalos». |
| `final-375x667-dark-02-lugar.png` | `capturas.cjs <salida> 375x667-dark` | Lo mismo en un iPhone SE. |

La e2e solo guarda el lugar en claro (`*-light-10-lugar-mapa`), por eso el lugar en oscuro sale del script de capturas, que usa la
misma ruta, el mismo mock y el mismo lugar. El círculo «N» sobre el primer botón es el indicador de desarrollo de Next.js.

## Cómo se tomaron (y qué NO prueban)

- **Superficie:** la pantalla nativa del editor (`design-editor-screen.native.tsx` y `src/host/native-editor/`) dibujada por
  **react-native-web en Chromium 1243**, en la ruta de desarrollo `/editor-nativo`. Es el mismo código de componentes que corre en el
  iPhone, pero **no es el simulador de iOS ni un iPhone**: esta sesión corre en Linux, sin Xcode.
- **La invitación** dentro del editor es la página real `/vista-previa` de seo-web (`next dev` local), la misma que el WebView del
  iPhone carga desde `publicSiteOrigin()`. En la web va en un `iframe`; en el iPhone, en un `WKWebView`.
- **Datos:** el mock de contrato (`scripts/visual-mock.ts`) con la celebración «Ana y Luis», más un lugar con punto marcado
  («Salón Los Tajibos», Av. Mutualista) y las secciones Historia, Itinerario, Lugares, Regalos y Confirmación, puestos por la prueba.
- **Teselas del mapa:** el proxy de esta sesión bloquea `tile.openstreetmap.org` (403). En las capturas cada tesela se sustituye por
  un **gris liso de prueba** (`TILE=`); el pin, los botones de zoom y la atribución de OpenStreetMap son los reales. En el iPhone se
  ven las calles.
- **El círculo «N»** abajo a la izquierda es el indicador de desarrollo de Next.js; no existe en TEST ni en producción.
- **Letra grande:** react-native-web no aplica el tamaño de texto del sistema, así que no hay captura con letra grande. El tope de
  crecimiento de las etiquetas de la barra (`maxFontSizeMultiplier`, 1,3) y el ancho de las tarjetas con `fontScale` se prueban en
  código (`test/native-design-editor.test.tsx`) y quedan para el recorrido en iPhone.
- **El panel Estilo** muestra «Arrastra tus archivos aquí» porque en la web hay arrastrar y soltar. En iOS y Android
  `supportsFileDrop()` es falso y se ve solo «Agregar archivos» y «Tomar foto»: no es una falla del teléfono.

## Repetir

```sh
# 1) servidores (desde apps/universal y apps/seo-web)
MOCK_PORT=28300 npx vite-node scripts/visual-mock.ts
CI=1 EXPO_PUBLIC_API_URL=http://localhost:28300 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token sin firmar del playwright.config.ts> npx expo start --web --port 8310 --clear
NEXT_PUBLIC_APP_URL=http://localhost:8310 NEXT_PUBLIC_API_URL=http://localhost:28300 npx next dev -p 3000
# 2) prueba de geometría (Chrome real)
VISUAL_REUSE_SERVERS=1 CHROMIUM_PATH=<chromium> yarn workspace @rsvp/universal exec playwright test --project=editor-nativo --trace off
# 3) capturas
CHROMIUM_PATH=<chromium> TILE=<png de 256×256> node docs/progress/evidence/v-e-editor-vista-invitado/capturas.cjs <salida>
```

## Pasos en el iPhone (los hace el integrador con el build de TestFlight)

1. Abrir una celebración con un lugar marcado en el mapa, ir a «Tu invitación».
2. La invitación ocupa todo el ancho, sin marco ni bordes redondeados; el título de la portada no toca el borde de arriba.
3. Desplazar hasta «Lugares»: el mapa está abierto, con el pin, «Ocultar mapa», «Cómo llegar» y «Copiar dirección». Mover el mapa con
   un dedo lo desplaza; para seguir bajando la página, tocar fuera del mapa.
4. Bajar hasta el final: lo último de la invitación queda encima de «Ver regalos».
5. Barra de abajo: cinco botones del mismo ancho, con icono y nombre separados, y la franja del indicador de inicio en el mismo color
   que la barra (nada blanco suelto debajo). Repetir con Ajustes › Pantalla y brillo › Tamaño del texto al máximo.
6. Abrir cada panel en un iPhone SE: en Plantillas ningún nombre se parte a media palabra.

## Ronda 2: pasos para Claude en el Mac (no se pueden hacer desde la nube)

Con el build de TestFlight que incluya este PR, en un iPhone 13–16 (390×844) y en un iPhone SE (375×667), claro y oscuro:

1. «Tu invitación» de una celebración con lugar marcado: abajo se ven **dos** botones, «Busca tu enlace personal» y «Ver regalos», como en
   `https://<sitio de TEST>/c/<slug>` abierto en Safari del mismo iPhone. El bloque «Confirma y elige tu regalo» también tiene los dos.
   Tocar los botones no navega.
2. **V6 (no está en este PR):** con la plantilla de la captura de Pablo, mirar el espacio entre el último adorno de la portada y las
   pestañas, y compararlo con la misma invitación en Safari (`/c/<slug>`): debe ser el mismo. El arreglo está en la rama
   `fix/v6-portada-sin-hueco` y espera la decisión de Pablo.
3. **V5 y V9 con letra grande:** Ajustes › Pantalla y brillo › Tamaño del texto al máximo. La barra sigue con cinco botones iguales y
   los nombres enteros; la franja del indicador de inicio es del color de la barra.
4. **Arrastre sobre el mapa (V28 del barrido, no es de este PR):** con el mapa abierto, arrastrar con un dedo sobre él mueve el mapa y no
   la página. Anotar si molesta en un iPhone SE; el arreglo va en `packages/celebration-theme/src/map/leaflet-map.tsx`, coordinado con FE #291.
5. Repetir 1 y 2 con el iPhone en inglés (Ajustes › General › Idioma): «Find your personal link» y «See gifts».
6. gitleaks 8.24.3 en la rama: `gitleaks git --log-opts="origin/chore/deploy-contabo-coolify..HEAD" .`. Hecho sobre `8244469a` (Claude en el Mac, darwin_arm64, y la correctora, linux_x64): «4 commits scanned, no leaks found». Hay que repetirlo sobre la cabeza final.
7. Líneas base visuales de macOS (las referencias sin sufijo; sin `VISUAL_PLATFORM`, que buscaría archivos `-darwin.png` que no existen): `CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --trace off`. Este PR ya no toca el renderizador
   de la invitación pública, así que no deberían moverse; si alguna cambia, **mirarla** antes de regenerarla.
