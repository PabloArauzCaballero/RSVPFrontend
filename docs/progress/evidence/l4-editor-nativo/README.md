# L4 · Editor nativo en el teléfono: evidencia

Fecha: 2026-11-30 (UTC). Rama `feat/l4-editor-nativo`, base `chore/deploy-contabo-coolify`.

## Qué se verificó y en qué superficie

| REQ | Qué | Estado | Cómo |
|---|---|---|---|
| L4-1 | En iOS y Android, el editor es una pantalla nativa, no la web en un WebView | TESTED (jsdom + react-native-web) | `test/native-design-editor.test.tsx`: no se carga `design-editor-webview` y la única vista web es la vista previa del sitio |
| L4-2 | Una sola cabecera nativa con atrás estándar (chevron y «Atrás»), sin la cabecera web «DOne» del editor ni el botón «Volver» grande | TESTED + medido en Chrome | prueba de componentes y `e2e/editor-nativo.spec.ts` (`editor-back` aparece una sola vez). El nombre accesible es «Atrás», la palabra visible (WCAG 2.5.3). La vista previa de los editores pide `chrome: "bare"` y `/vista-previa` no dibuja la cabecera ni el pie del sitio. **Solo en los editores:** el admin de plantillas y la vista previa del anfitrión («así lo verán») los conservan, como los verá el invitado (`tests/preview-bare-chrome.test.tsx`, capturas) |
| L4-3 | Vista previa real arriba: el renderizador del sitio con el borrador en memoria | TESTED + capturas | `DesignLivePreview`, igual que la web; capturas `despues/*-01-editor.png` |
| L4-4 | Barra inferior con Plantillas, Textos, Secciones, Estilo y Publicar, cada una de 44 pt o más | TESTED + medido | prueba «los botones… miden al menos 44 pt» y la geometría en Chrome a 375 y 390 px |
| L4-5 | Cada herramienta en una hoja desde abajo de media altura, con la invitación visible encima | Medido en Chrome | hoja ≤ 55 % del alto y la vista previa termina antes de la hoja (375×667 y 390×844, claro y oscuro) |
| L4-6 | Plantillas con miniatura real | TESTED + capturas | cada tarjeta dibuja `preview-frame-mobile` (el sitio) con los datos de la celebración, oculta al lector. La primera tarjeta cabe entera en la hoja del iPhone SE. Sin conexión, la miniatura es un fondo del color de la plantilla, sin mensajes ni botones (prueba). Solo se montan las cercanas (`windowSize` 2); **sin medición de memoria en un dispositivo** |
| L4-7 | Secciones: activar/desactivar y ordenar con botones de 44 pt; regalos siempre visible | TESTED | sin interruptor para Regalos; con todo apagado, el botón de regalos sigue visible en el documento guardado |
| L4-8 | Estilo: colores, foto de portada y letras mostradas con su fuente real | TESTED (web) / no verificado en iOS | en el teléfono la fuente se baja de Google Fonts como TTF (`catalogue-fonts.native.ts`). Comprobé con `curl` que, con un user agent de app, el servicio responde `format('truetype')`. `createCatalogueLoader` baja tres a la vez como máximo y olvida los fallos. La lista completa de letras solo se carga a pedido. La foto de portada se elige mirándola, se sube o se quita (`setCoverPhoto`, como la web) |
| L4-9 | Guardado automático con estado visible | TESTED | «Sin guardar» → «Guardado» en la cabecera; `If-Match` con la versión del borrador |
| L4-10 | Teclado que no tapa el campo | WRITTEN, no verificado | `KeyboardAvoidingView` en iOS, la barra se oculta y la hoja crece mientras escribes; `automaticallyAdjustKeyboardInsets` en la hoja. **No se probó con el teclado real de iOS ni de Android** |
| L4-14 | Historial de versiones y restaurar en el teléfono | TESTED (componentes, `Alert` simulado) | En react-native-web `Alert.alert` no hace nada, así que en Chrome no se puede confirmar una restauración; en iOS no se probó. | prueba «Publicar: el historial en la zona de la celebración y restaurar con confirmación, sin publicar». `restoreDraft` es compartido con la web |
| L4-15 | Camino a lo que el teléfono aún no tiene | TESTED | «Abrir el editor en la web» en Publicar abre `${EXPO_PUBLIC_APP_URL}/diseno?c=` en el navegador. Dibujos, variante de portada, animaciones, espaciado y el nivel Avanzado siguen solo allí: **decisión del dueño pendiente** |
| L4-11 | El documento guardado es idéntico al de la web para las mismas acciones | TESTED | prueba «las mismas acciones en la web y en el teléfono guardan un documento idéntico»: plantilla, paleta, letras, sección apagada y movida, y texto del botón de regalos |
| L4-12 | Diseños guardados y editor web intactos | TESTED + medido en Chrome | 116 archivos y 1606 pruebas de `apps/universal` en verde, y 535 en `packages/design-editor`. El editor web usa los mismos módulos extraídos. `playwright --project=diseno-layout`: 4/4 (360×780, 390×844, 768×1024, 1280×800), 2026-12-01. La prueba del v2 rico tiene código propio, monograma, un elemento oculto a mano, un bloque desconocido, foto y dibujo de portada, una animación de entrada y un lienzo de escritorio: abrir no guarda nada y un cambio guarda exactamente la operación |
| L4-16 | La vista previa sigue a la sección que se mueve o se apaga | TESTED + medido en Chrome | `focus: { section, seq }` en el mensaje de vista previa: el contador sube en cada gesto, así que mover dos veces la misma sección la sigue dos veces, y escribir en otra parte no hace saltar la página. e2e «la vista previa va a la sección que se movió…» mide `#story` dentro del iframe después de cada movimiento (capturas `390x844-light-09-*`) |
| L4-13 | iOS en simulador / dispositivo | BLOCKED-EXTERNAL | esta sesión corre en Linux, sin Xcode ni simulador. Las capturas son de react-native-web en Chromium, **no de iOS** |

## Pruebas que fallarían sin el cambio

Sobre el código base (pantalla nativa con WebView), restaurando `design-editor-screen.native.tsx` y `embedded-editor-model.ts`:

```
npx vitest run test/native-design-editor.test.tsx   →  12 failed | 1 passed (13)
```

Con la rama pasan todas (25 en la punta). La memoria m2 del nativo tiene su propia prueba: si se cambia por `setSectionVisible`, esa prueba falla.

## Comandos

Punta de la rama, 2026-12-01 (UTC):

```
corepack yarn install --immutable                       exit 0  (COREPACK_NPM_REGISTRY=https://registry.npmjs.org)
corepack yarn lint:code                                  exit 0
corepack yarn typecheck                                  exit 0  Tasks: 19 successful, 19 total (sin .expo/types generado por el servidor de desarrollo)
packages/design-editor      npx vitest run               Test Files 20 passed · Tests 535 passed
packages/celebration-theme  npx vitest run               Tests 3866 passed
apps/seo-web                npx vitest run               Test Files 41 passed · Tests 412 passed
apps/universal              npx vitest run               Test Files 116 passed · Tests 1606 passed | 1 skipped (el skip ya estaba en la base)
packages/i18n | design-tokens | ui  npx vitest run       33 · 92 · 404 passed
apps/universal  playwright --project=editor-nativo       5 passed (375×667 y 390×844, claro y oscuro, y la vista previa que sigue a la sección; Chromium real)
apps/universal  playwright --project=diseno-layout       4 passed (editor web tras el refactor: 360, 390, 768 y 1280)
```

Servidores para las capturas: mock de contrato (`scripts/visual-mock.ts`, puerto 28300), `apps/seo-web` con `next dev` (puerto 3000, `NEXT_PUBLIC_APP_URL=http://localhost:8310`) para la vista previa real, y Expo web en el 8310 con el token de desarrollo. El círculo «N» de las capturas es el indicador de desarrollo de Next.js, que no existe en producción. En `390x844-light-09-*` dice «4 Issues»: son avisos de la consola de desarrollo del sitio. No los reproduje en una carga limpia y no los investigué en este carril.

En las capturas de Estilo, la zona de subida dice «Arrastra tus archivos aquí o elígelos» porque es react-native-web. En iOS y Android no se ofrece arrastrar (`supportsFileDrop()`), solo elegir o tomar una foto.

## Capturas

- `antes/`: el editor web en un ancho de teléfono. Es lo que cargaba el WebView del build 29; la app ponía encima su propia barra y el botón «Volver». Script: `captura-antes.cjs`.
- `despues/`: la pantalla nativa dibujada por react-native-web en `/editor-nativo` (ruta solo de desarrollo), con cada herramienta abierta. Los archivos se generan con `EDITOR_SHOTS=<dir>` en `e2e/editor-nativo.spec.ts`.

## No probado

- iOS (simulador o iPhone) y Android: ni VoiceOver, ni TalkBack, ni el teclado real, ni la carga de fuentes con `expo-font`, ni el `Modal` a pantalla completa con sus áreas seguras.
- TEST real (`dev.doneapp.events`, `api-dev.doneapp.events`): el proxy de esta sesión bloquea esos hosts (403). Todo corrió contra el mock de contrato.
- Dibujos, variante de portada, animaciones, espaciado y el nivel Avanzado: siguen en el editor web, al que lleva el enlace de Publicar. El documento que tocan se conserva tal cual (prueba con un v2 con código propio, monograma, un elemento oculto a mano y un bloque desconocido: abrir no guarda nada y un cambio guarda exactamente la operación).
- El retiro del protocolo con los builds ≤ 29 queda en el issue #275.
