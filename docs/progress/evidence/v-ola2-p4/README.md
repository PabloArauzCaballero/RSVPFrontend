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
| V49 | «Código de partner (opcional)» como texto libre | Selector «Proveedor de DOne (opcional)» con los proveedores de la ciudad (`view=host`); el enlace sigue por `/r/{listingId}` | `test/host-requirements.test.tsx` › C11 |
| V50 | «America/La Paz», «(America/La_Paz)», «hasta el 2026-12-10 18:00» | «La Paz», «(La Paz)», «hasta el 10 de diciembre de 2026, 14:00 (hora de Bolivia)» | › V50 y `test/host-requirements.test.tsx` › C10 |
| V51 | «Idioma: es-BO» | «Idioma: Español» | › V51 |
| V52 | Solo se escribe `#RRGGBB` | Muestras para tocar (colores de las paletas curadas, nombradas por su paleta, radios con nombre); el código queda tras «Otro color (código)» | `test/native-design-editor.test.tsx` › Estilo y › V52 |
| V53 | «El servidor no aceptó el diseño para publicar (CÓDIGO)» | La frase del editor para ese código o «Todavía no se puede publicar este diseño…»; nunca el código | `test/native-design-editor.test.tsx` › V53 |
| V54 | «Sin textos» negro sobre negro en oscuro (axe `color-contrast` serio) | Con `palette.text` | › V54 (claro y oscuro) |
| V55 | «Desde (hora, 0–23)» con teclado numérico | Selector de las 24 horas («22:00»); misma hora en ambos = sin horario, dicho en pantalla | `test/guests.test.tsx` › REQ-F18-06 y › V55 |
| V56 | «Volver» de la ficha pierde categoría y ciudad | La dirección de la ficha lleva `categoria` y `ciudad`; «Volver» las devuelve | `test/host-providers.test.tsx` › P2 y › V56 |
| V57 | «Móvil · 360 px / Tableta · 768 px / Escritorio · 1280 px»; escritorio al 27 %; «Personalizar» fijo abajo bajo la barra fija | «Teléfono / Tableta» en un teléfono (lo que no se lee al ≥ 40 % no se ofrece, con una frase); «Personalizar» en el flujo, sobre la invitación | `test/host.test.tsx` › REQ-F12-03 y › V57 |
| V58 | Aviso rojo de error «Hay cambios sin reflejar…» y «Actualizar» subrayado | Aviso informativo con frase tranquila y botón «Actualizar» | `test/guests.test.tsx` › C6 |
| V59 | — | **No se reproduce:** `PressFeedback` ya da 44 pt (`minTarget`); medido 44 px antes y después | medidas `previewToggleHeight` |
| V60 | Miembro sin correo como UUID | «Persona sin correo visible»; uno mismo, «Tú» | › V60 |
| V61 | «Detalle: DeviceNotRegistered: "ExponentPushToken[…]"…» | «Este teléfono ya no está registrado…» o una frase general | › V61 |
| V62 | «Filtrar por precio» texto subrayado | Botón con borde, 44 pt y chevron dibujado; «Quitar filtros» también botón | capturas `proveedores--390-*` |

La prueba nueva `test/v-ola2-p4-anfitrion.test.tsx`, corrida sobre la base `3234c907` (solo las partes de pantalla; las demás importan
funciones que no existen en la base): 9 de 10 fallan. La que pasa es «descargado» en web, que solo cambia de texto (la base resolvía los
textos i18n de esta rama por el enlace del workspace).

Además: los botones de paleta, pares de letras y familias del editor nativo usaban `aria-selected` en un `button` (axe `aria-allowed-attr`
en la captura «antes»); ahora `aria-pressed`.

## No probado

- iPhone y Android reales: selector de archivo, hoja de compartir con el archivo, carpeta de Android, Dynamic Type. Falta en dispositivo.
- Backend real: todo contra el simulador de contratos y pruebas con cliente falso.
- pt-BR: los espacios de nombres `host`, `guests` y `design-editor` no existen en pt-BR (el anfitrión no está en portugués, L7).
