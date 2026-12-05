# P4 · Anfitrión (segunda ola del plan visual 04-12)

Issue FE #288. Rama `fix/v-ola2-p4-anfitrion`, desde `chore/deploy-contabo-coolify` (`3234c907`). IDs: V45–V62.
Fecha: 2026-12-05. Plataforma de las capturas: Chromium 1243 (Linux, Playwright 1.62.1), Expo web contra el simulador de contratos de la
puerta visual (`apps/universal/scripts/visual-mock.ts`). **No es iOS ni Android, ni el backend real.**

## Cómo se tomaron

```
MOCK_PORT=28300 npx vite-node apps/universal/scripts/visual-mock.ts
CI=1 EXPO_PUBLIC_API_URL=http://localhost:28300 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token sin firma de playwright.config.ts> npx expo start --web --port 8310 --clear
# antes: servidor arrancado sobre la base 3234c907 (con CI=1 Metro no vigila archivos, así que sirve la base aunque después se edite)
CHROMIUM_PATH=/opt/pw-browsers/chromium node apps/universal/scripts/evidence/v-ola2-p4-capturas.mjs http://localhost:8310 docs/progress/evidence/v-ola2-p4 antes
# después: servidor reiniciado con --clear sobre esta rama
CHROMIUM_PATH=/opt/pw-browsers/chromium node apps/universal/scripts/evidence/v-ola2-p4-capturas.mjs http://localhost:8310 docs/progress/evidence/v-ola2-p4 despues
```

390×844, `es-BO`, `America/La_Paz`, reloj fijo en `2026-11-04T15:00:00Z`, movimiento reducido, escala 2. Letra grande simulada con
`html { zoom: 1.3 }` (no es Dynamic Type). Los estados que el simulador no da (colaborador, lista vacía, datos atrasados, regalo borrado,
miembro sin correo, envío push con error, diseño sin textos) se fijan interceptando la respuesta del simulador con la forma del contrato.
Medidas (UUID visibles, claves i18n crudas, axe `wcag2a/2aa/21a/21aa` crítico/serio) en `medidas-antes.json` y `medidas-despues.json`.

## Resultado por ID

| ID | Antes | Después | Prueba |
|---|---|---|---|
| V45 | Equipo pide «Identificador de la persona (UUID)» y lista UUID | **Sin cambio: bloqueado por el backend (BE #239).** El contrato solo acepta `userId` y buscar cuentas por correo es solo ADMIN (PF-6) | — |
| V46 | iPhone: sin selector de archivo; encabezado técnico y «groupId es opcional»; lista vacía con enlace subrayado | «Elegir archivo CSV» con el selector del sistema (`expo-document-picker`), «Archivo elegido: …», columnas en palabras; la primera fila técnica solo viaja en la plantilla copiada; lista vacía con botón | `test/v-ola2-p4-anfitrion.test.tsx` › V46; `test/files.test.ts` › pickTextFile |
| V47 | iPhone: comparte el CSV como texto del mensaje y dice «Archivo … listo» (PF-2) | Escribe un `.csv` real (BOM UTF-8) con `expo-file-system`; iOS comparte el archivo, Android lo guarda en la carpeta elegida; el aviso dice qué pasó (descargado, compartido o guardado) | `test/files.test.ts` (iOS/Android, cancelación y fallo) y › V47 |
| V48 | «Regalo: g-3» (pedazo del id) | «Un regalo que ya no está en tu lista» / «Un regalo de tu lista» + reintentar / «Cargando el nombre del regalo…» | › V48 |
| V49 | «Código de partner (opcional)» como texto libre | Selector «Proveedor de DOne (opcional)» con los proveedores de la ciudad (`view=host`), con búsqueda por nombre y «Cargar más proveedores» hasta la última página («Ves 12 de 15…»); el enlace sigue por `/r/{listingId}` | `test/host-requirements.test.tsx` › C11; › V49 (15 proveedores: página 2, elegir y guardar el 14; búsqueda) |
| V50 | «America/La Paz», «(America/La_Paz)», «hasta el 2026-11-09 14:00» | Con la función única `timeZoneName` de `@rsvp/i18n` (FE #302). Editor y registro guiado: «Escribe las horas en la zona del evento: hora de Bolivia.». Plazo: «Escribe la fecha y la hora en la zona del evento: hora de Bolivia.» y «hasta el 9 de noviembre de 2026, 14:00 (hora de Bolivia)», el mismo nombre en las dos líneas. Los selectores de zona siguen listando ciudades (`zoneLabel`, como en la base; pregunta abierta al integrador en FE #288) | › V50 (tarjeta del plazo) y `test/host-requirements.test.tsx` › C10 |
| V51 | «Idioma: es-BO» | «Idioma: Español» | › V51 |
| V52 | Solo se escribe `#RRGGBB` | Muestras para tocar (colores de las paletas curadas, nombradas por su paleta, radios con nombre); el código queda tras el botón secundario «Otro color (código)» (borde y 44 pt) | `test/native-design-editor.test.tsx` › Estilo (rol, borde, 44 px) y › V52 |
| V53 | «El servidor no aceptó el diseño para publicar (CÓDIGO)» | La frase del editor para ese código o «Todavía no se puede publicar este diseño…»; nunca el código | `test/native-design-editor.test.tsx` › V53 |
| V54 | «Sin textos» negro sobre negro en oscuro (axe `color-contrast` serio) | Con `palette.text` | › V54 (claro y oscuro) |
| V55 | «Desde (hora, 0–23)» con teclado numérico | Selector de las 24 horas («22:00»); misma hora en ambos = sin horario, dicho en pantalla | `test/guests.test.tsx` › REQ-F18-06 y › V55 |
| V56 | «Volver» de la ficha pierde categoría y ciudad | La dirección de la ficha lleva `categoria` y `ciudad`; «Volver» las devuelve | `test/host-providers.test.tsx` › P2 y › V56 |
| V57 | «Móvil · 360 px / Tableta · 768 px / Escritorio · 1280 px»; escritorio al 27 %; «Personalizar» fijo abajo bajo la barra fija | «Teléfono / Tableta» en un teléfono (lo que no se lee al ≥ 40 % no se ofrece, con una frase); «Personalizar» en el flujo, sobre la invitación. Sin selector (lienzo «Computadora» del editor de diseño) se muestra el tamaño pedido | `test/host.test.tsx` › REQ-F12-03 y › V57 (ventana de 390, con y sin selector) |
| V58 | Aviso rojo de error «Hay cambios sin reflejar…» y «Actualizar» subrayado | Aviso informativo con frase tranquila y botón «Actualizar» | `test/guests.test.tsx` › C6 |
| V59 | — | **No se reproduce:** `PressFeedback` ya da 44 pt (`minTarget`); medido 44 px antes y después | medidas `previewToggleHeight` |
| V60 | Miembro sin correo como UUID | «Persona sin correo visible»; uno mismo, «Tú» (claves `org.memberYou` y `org.memberNoEmail`, en es-BO, en-US y pt-BR) | › V60 |
| V61 | «Detalle: DeviceNotRegistered: "ExponentPushToken[…]"…» | «Este teléfono ya no está registrado…» o una frase general | › V61 |
| V62 | «Filtrar por precio» texto subrayado | Botón con borde, 44 pt y chevron dibujado; «Quitar filtros» también botón | capturas `proveedores--390-*` |

La prueba nueva `test/v-ola2-p4-anfitrion.test.tsx`, corrida sobre la base `3234c907` (solo las partes de pantalla; las demás importan
funciones que no existen en la base): 9 de 10 fallan. La que pasa es «descargado» en web, que solo cambia de texto (la base resolvía los
textos i18n de esta rama por el enlace del workspace).

Además: los botones de paleta, pares de letras y familias del editor nativo usaban `aria-selected` en un `button` (axe `aria-allowed-attr`
en la captura «antes»); ahora `aria-pressed`.

## Capturas (390×844)

Las mismas capturas que lista la tabla del cuerpo de FE #304, aquí como imágenes. Desde la nube no se pueden incrustar en el cuerpo
del PR: el proxy de salida reescribe toda URL de imagen que se manda a la API de GitHub (quita el `!` y envuelve la URL en acentos
graves). Este archivo llega por `git push`, así que GitHub las muestra con su ruta relativa.

| Pantalla | Antes | Después |
|---|---|---|
| Importar (V46) | ![Importar antes](invitados-importar--390-claro--antes.png) | ![Importar después](invitados-importar--390-claro--despues.png) |
| Importar, letra grande (V46) | ![Importar, letra grande antes](invitados-importar--390-letra-grande--antes.png) | ![Importar, letra grande después](invitados-importar--390-letra-grande--despues.png) |
| Lista vacía (V46) | ![Lista vacía antes](invitados-vacio--390-claro--antes.png) | ![Lista vacía después](invitados-vacio--390-claro--despues.png) |
| Regalo borrado (V48) | ![Regalo borrado antes](regalos-bandeja-sin-regalo--390-claro--antes.png) | ![Regalo borrado después](regalos-bandeja-sin-regalo--390-claro--despues.png) |
| Zona en el selector (V50) | ![Zona en el selector antes](configuracion-formato--390-claro--antes.png) | ![Zona en el selector después](configuracion-formato--390-claro--despues.png) |
| Lo básico (V50) | ![Lo básico antes](editor-general--390-claro--antes.png) | ![Lo básico después](editor-general--390-claro--despues.png) |
| Ficha del invitado (V51) | ![Ficha del invitado antes](invitado-ficha--390-claro--antes.png) | ![Ficha del invitado después](invitado-ficha--390-claro--despues.png) |
| Colores (V52) | ![Colores antes](editor-nativo-colores--390-claro--antes.png) | ![Colores después](editor-nativo-colores--390-claro--despues.png) |
| Sin textos, oscuro (V54) | ![Sin textos, oscuro antes](editor-nativo-sin-textos--390-oscuro--antes.png) | ![Sin textos, oscuro después](editor-nativo-sin-textos--390-oscuro--despues.png) |
| Horario de silencio (V55) | ![Horario de silencio antes](preferencias-silencio--390-claro--antes.png) | ![Horario de silencio después](preferencias-silencio--390-claro--despues.png) |
| Vista previa, claro (V57) | ![Vista previa, claro antes](vista-previa--390-claro--antes.png) | ![Vista previa, claro después](vista-previa--390-claro--despues.png) |
| Vista previa, oscuro (V57) | ![Vista previa, oscuro antes](vista-previa--390-oscuro--antes.png) | ![Vista previa, oscuro después](vista-previa--390-oscuro--despues.png) |
| Invitados atrasado (V58) | ![Invitados atrasado antes](invitados-atrasado--390-claro--antes.png) | ![Invitados atrasado después](invitados-atrasado--390-claro--despues.png) |
| Respuestas atrasado (V58) | ![Respuestas atrasado antes](respuestas-atrasado--390-claro--antes.png) | ![Respuestas atrasado después](respuestas-atrasado--390-claro--despues.png) |
| Registro, paso 2 (V59) | ![Registro, paso 2 antes](onboarding-paso2--390-claro--antes.png) | ![Registro, paso 2 después](onboarding-paso2--390-claro--despues.png) |
| Organizaciones (V60) | ![Organizaciones antes](organizaciones--390-claro--antes.png) | ![Organizaciones después](organizaciones--390-claro--despues.png) |
| Envíos push (V61) | ![Envíos push antes](permisos-push-envios--390-claro--antes.png) | ![Envíos push después](permisos-push-envios--390-claro--despues.png) |
| Proveedores (V62) | ![Proveedores antes](proveedores--390-claro--antes.png) | ![Proveedores después](proveedores--390-claro--despues.png) |
| Proveedores, letra grande (V62) | ![Proveedores, letra grande antes](proveedores--390-letra-grande--antes.png) | ![Proveedores, letra grande después](proveedores--390-letra-grande--despues.png) |
| Equipo (V45, sin cambio) | ![Equipo antes](configuracion-equipo--390-claro--antes.png) | ![Equipo después](configuracion-equipo--390-claro--despues.png) |
| Recomendaciones, 15 proveedores (V49) | — (en la base era texto libre) | ![V49 después](editor-secciones-proveedor--390-claro--despues.png) |
| Plazo de Configuración (V50) | — (ver fila V50) | ![V50 plazo después](configuracion-plazo--390-claro--despues.png) |

## Corrección del veredicto 18401d4 (commits 81bb4c29, c9e2a7e7, merge 77fe9c90 con FE #302 y b1c42e6c)

Capturas nuevas, mismo método (`SOLO=… node apps/universal/scripts/evidence/v-ola2-p4-capturas.mjs … despues`), medidas en
`medidas-despues-correccion.json` (sin UUID, sin claves crudas, axe sin críticos ni serios):

- `editor-secciones-proveedor--390-claro--despues.png` (V49): 15 proveedores en la ciudad, «Ves 12 de 15…» y «Cargar más proveedores».
  No hay «antes»: en la base el campo era texto libre (ver la fila V49).
- `editor-nativo-colores--390-claro--despues.png` (V52): «Otro color (código)» como botón secundario con borde.
- `configuracion-plazo--390-claro--despues.png` (V50): un solo nombre de zona en la tarjeta del plazo.
- `editor-general--390-claro--despues.png` (V50), retomada: la ayuda del horario con `timeZoneName`.
- Quité `configuracion--390-claro--antes.png` y `--despues.png`: eran el mismo archivo byte a byte porque la parte de arriba de
  Configuración no cambia (V45 sigue bloqueado). La toma del plazo los reemplaza.

En las capturas de la vista previa y del editor nativo el simulador responde «No pudimos cargar la vista previa», antes y después: la
invitación misma no se ve en esa evidencia (registrado como V101). Lo que sí se ve es lo que rodea a la vista previa.

## Corrección del veredicto 6d7aba1

- V53 completo: el editor web tampoco muestra el código del servidor. `refusalWords` (`packages/design-editor/src/save/refusal-words.ts`)
  es la única función que convierte un rechazo en palabras y la usan el aviso de guardado y la publicación del editor web y la
  publicación del editor nativo. La clave `designEditor.publish.notPublishable` ya no lleva `({{code}})` en es-BO ni en en-US, y la
  clave aparte del editor nativo se quitó. Prueba: `packages/design-editor/src/test/versions.test.tsx` › V53 (falla sin el arreglo:
  la web mostraba «GIFTS_BLOCK_COVERED»).
- Sin copias: se borró `apps/universal/src/host/local-time.ts`. El plazo usa `formatWallClock` y el horario de silencio usa
  `formatClock`, los dos de `packages/ui/src/date-format.ts` (exportados por `@rsvp/ui`), con su prueba en `date-format.test.ts`.

## No probado (y cómo probarlo en el Mac)

- Backend real: todo contra el simulador de contratos y pruebas con cliente falso (TEST da 403 desde la nube; Docker prohibido).
- pt-BR: los espacios de nombres `host`, `guests` y `design-editor` no existen en pt-BR (el anfitrión no está en portugués, L7).
  Organizaciones sí está en pt-BR y sus dos textos nuevos también.
- Selectores de zona: siguen listando la ciudad («La Paz», `zoneLabel`, que ya existía en `onboarding.tsx`) hasta que el integrador
  responda en FE #288 si deben usar `timeZoneName` o una función de ciudad compartida.

### Pasos exactos para Claude en el Mac

1. Rama y dependencias:
   ```
   git fetch origin fix/v-ola2-p4-anfitrion && git checkout fix/v-ola2-p4-anfitrion && git pull --ff-only
   export COREPACK_NPM_REGISTRY=https://registry.npmjs.org && yarn install --immutable
   ```
2. Puerta visual de las pantallas del anfitrión, con Chrome real:
   ```
   CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --project authed --project authed-dark -g "host-"
   ```
   Si solo difieren las 8 referencias que se regeneraron en Linux (`host-invitados-importar-{390,768,1440}`,
   `host-vista-previa-{390,768,1440}`, `host-configuracion-1440` y `host-configuracion-dark-1440`), regenerarlas mirando cada imagen antes de aceptarla:
   ```
   CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --project authed --project authed-dark -g "host-(invitados-importar|vista-previa|configuracion)" --update-snapshots
   ```
   Después, la puerta completa: `CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual`.
   Cualquier otra diferencia es un hallazgo, no se regenera.
3. iPhone (con la build de desarrollo de DOne ya instalada en el teléfono o en el simulador de Xcode; luego `yarn workspace @rsvp/universal ios`, que corre `expo start --ios`):
   - V46: Invitados › Importar › «Elegir archivo CSV». Elegir un CSV exportado de Numbers y otro de Excel, desde Archivos y desde iCloud
     Drive: debe decir «Archivo elegido: …» y mostrar las filas. Cerrar el selector sin elegir: no pasa nada. Elegir un archivo que no es
     CSV (un PDF): no se importa. Elegir un CSV de más de 1 MB: «El archivo supera 1 MB.».
   - V47: Respuestas › «Exportar CSV»: la hoja de compartir ofrece un **archivo** `.csv`. «Guardar en Archivos», abrirlo en Numbers y
     comprobar los acentos. Cerrar la hoja sin elegir: no sale ningún aviso.
   - V49: Editor › Secciones › Recomendaciones › «Proveedor de DOne». Buscar un proveedor por su nombre y ver que la lista se acota;
     borrar la búsqueda y tocar «Cargar más proveedores» hasta que el botón desaparezca (llega al final); elegir un proveedor que solo
     aparece en la página 2; guardar, abrir la invitación y tocar la recomendación: abre `/r/{listingId}` de ese proveedor.
   - V52: editor nativo › Estilo: tocar muestras, deshacer; «Otro color (código)» se ve como botón con borde.
   - V53: editor nativo › Publicar con un diseño que el servidor rechace (por ejemplo, el botón de regalos tapado): sale la frase del
     editor, nunca el código del servidor entre paréntesis. Lo mismo en el editor web.
   - V54: editor nativo › Textos en modo oscuro con un diseño sin textos: el aviso se lee.
   - V57: Vista previa: «Personalizar» visible y no tapado por la barra fija.
   - V62: Proveedores con Dynamic Type al máximo (Ajustes › Accesibilidad › Pantalla y tamaño de texto › Texto más grande).
   - V50 y V55 en Hermes: el plazo dice «(hora de Bolivia)» y nunca `America/La_Paz`; el horario de silencio dice «22:00» en español y
     «10:00 PM» en inglés (`formatClock` y `formatWallClock` de `@rsvp/ui`, la misma función que los campos de hora; su rama `catch`
     solo se probó en Node y Chromium).
4. Android (con la build de desarrollo instalada en el emulador o el teléfono; luego `yarn workspace @rsvp/universal android`):
   - V47: «Exportar CSV» › elegir una carpeta: aviso «Guardamos … en la carpeta que elegiste» y el archivo está ahí. Repetir y cancelar
     el selector de carpeta: ningún aviso de éxito.
   - V46: elegir un CSV desde Descargas (se lee con `expo-file-system`, no con `fetch`).
5. Anotar el resultado de cada paso (pasa o no, con captura) en un comentario de FE #304.
