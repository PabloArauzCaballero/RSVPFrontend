# M6 · Editar cómodo en el teléfono: evidencia (2026-11-30)

Rama `feat/m6-editor-telefono`, base `chore/deploy-contabo-coolify`. Queja del dueño tras el build 27 en su iPhone: «en la versión
móvil es extremadamente difícil de editar, es muy incómodo». En el iPhone el editor es la web dentro de la app
(`design-editor-screen.native.tsx` abre `/diseno?c=<id>` en un WebView). El área útil real es de ~390×620, o 375×560 en un iPhone SE.

## Cómo se observó (y qué no)

- **Playwright 1.62.1 con Chromium real**, emulando el WebView: táctil, `isMobile`, con el puente `window.ReactNativeWebView` y la
  señal explícita que ahora inyecta la app (`window.__RSVP_EMBEDDED__ = "app"`), sin la cabecera web. Viewports 390×620 y 375×560,
  en claro y en oscuro. Para el teclado se emula una pantalla 290 px más baja.
- App real (Expo web, `expo start --web`, puerto 8310) contra el mock de contrato del repo (`apps/universal/scripts/visual-mock.ts`).
  Las rutas `/media/**` del diseño responden con el fixture `apps/universal/e2e/fixtures/design-document.json`. En «Elige tu
  plantilla» responden 404, es decir, sin diseño todavía. La vista previa real es `apps/seo-web` en `next dev` (puerto 3100).
- Script: `captura.cjs`. Se lanza con `node captura.cjs <carpeta> <etiqueta>`. ANTES = código base (`git stash` de `src`) y DESPUÉS =
  esta rama. Las métricas están en `antes/*-metrics.json` y `despues/*-metrics.json`.
- **No probado:** el iPhone real, el WebView de iOS (WKWebView) y Android. Tampoco el teclado real de iOS: se emuló encogiendo la
  pantalla visible, y en un WKWebView real el teclado solo encoge `visualViewport`, caso que el código atiende pero nadie vio en un
  dispositivo. Tampoco se probaron el backend real, `dev.doneapp.events` (el proxy de esta sesión lo rechaza, igual que en M4),
  VoiceOver ni TalkBack. La fila nativa de «Volver» solo se probó con la prueba unitaria del componente nativo (jsdom), no en pantalla.
- El botón «N» de las capturas es el indicador de desarrollo de Next (`next dev`); no forma parte de la app.

## ANTES (código base, WebView emulado)

| # | Problema | Medida |
|---|---|---|
| A1 | La barra del editor ocupaba **115 px** en dos filas: nombre, estado, deshacer/rehacer, lienzo y «Publicar». A eso se suma la fila nativa de «Volver», un botón con borde dentro de una banda con relleno de unos 68 pt, que esta captura no muestra. | `antes/*-metrics.json` → `editor.bar.h = 115` |
| A2 | «Elige tu plantilla» mostraba **botones de texto** sin miniatura. Su vista previa terminaba en y=588 en un SE de 560: «Usar esta plantilla» quedaba **fuera de la primera pantalla**. | `antes/antes-375x560-light-01-elige-plantilla.png`, `picker.preview` |
| A3 | Con una herramienta abierta, la invitación era una franja de 183 px (147 en el SE) con **la parte de arriba** de la página: cabecera y comienzo del título, tapados por el botón fijo «Ver regalos». | `antes/antes-390x620-light-04-colores.png` |
| A4 | La tira de herramientas era de píldoras de texto que se desplazaban de lado: «Textos», «Secciones», «Estilo» y «Publicar» quedaban fuera de la vista. No tenía íconos. | `antes/antes-390x620-light-02-editor-abre.png` |
| A5 | La hoja no tenía tirador ni gestos: se cerraba con un botón de texto «Ver invitación». | idem |
| A6 | Teclado en el SE: el campo que se escribía quedaba **debajo del borde visible** (bottom 301 > 270). | `antes/antes-375x560-*-metrics.json` → `keyboard.fieldVisible: false` |
| A7 | Los campos escribían a 15 px, y iOS agranda la página al enfocar un campo de menos de 16 px. | `editor.css` (base) |
| A8 | La detección del modo «dentro de la app» se basaba solo en la presencia del puente de la librería del WebView, no en una señal de la app. | `embedded-session.ts` (base) |

## Qué cambió (tres pasadas)

1. **Pasada 1 · espacio para la invitación.**
   - La web dentro de la app se reconoce por una **señal explícita de la app**. El mismo script que entrega la sesión antes de cargar
     la página, y solo en el origen de la app, pone `__RSVP_EMBEDDED__ = "app"`. La señal queda recordada aunque se navegue dentro de
     la página. Nunca se usa el user agent.
   - Los builds ya instalados no inyectan la señal y se siguen reconociendo por el puente de su WebView. Este respaldo puede
     retirarse cuando el build mínimo soportado inyecte la señal.
   - Dentro de la app no se dibuja ni el marco web ni el «Volver» web. La fila nativa de «Volver» pasa de un botón con borde en una
     banda con relleno a **una fila fina de 44 pt** con flecha y texto.
   - En el teléfono, la barra del editor queda en **una línea de 53 px**: estado del guardado en una palabra (la frase entera queda
     para el lector de pantalla), deshacer, rehacer y «Publicar». El nombre del diseño queda como `h1` solo para el lector.
   - **Siete herramientas abajo, todas a la vista**, cada una con su ícono y su nombre completo: Plantilla, Colores, Letras, Fotos,
     Textos, Secciones y Estilo. «Publicar» es el botón de la barra y abre su panel como región con nombre.
   - El selector Móvil/Escritorio pasa a «Estilo», junto a Básico/Avanzado.
2. **Pasada 2 · la hoja y elegir mirando.**
   - La hoja nunca pasa de **la mitad**. Tiene dos alturas: «half», el 50 %, y «low», el 34 %. Tiene **tirador** de 44 pt: se
     arrastra con el dedo, se toca o se mueve con las flechas, y un arrastre hacia abajo desde «low» la cierra. También se cierra con
     el botón de flecha o con **Escape**, y en ese caso el foco vuelve a la pestaña.
   - Mientras hay una herramienta abierta, **la invitación se aleja**: se ve más chica pero entera, en lugar de una franja de su
     parte de arriba. Así un cambio de color o de letra se ve en toda la página.
   - **«Elige tu plantilla» es una cuadrícula de 2** (3 desde 600 px). Cada tarjeta lleva una **miniatura real de TU invitación**
     en esa plantilla: es el renderizador del sitio, con tus nombres y tu fecha. La miniatura es decorativa: sin tabulación, oculta
     al lector, sin toques y con carga diferida.
   - «Usar esta plantilla» va en una barra fija abajo. La tarjeta elegida y su acción quedan en la primera pantalla a 375×560.
   - Al abrir «Publicar», el panel ya no queda escondido bajo la cabecera de la hoja, porque el foco entra sin desplazar.
   - Deshacer, rehacer y plegar conservan su borde de 3:1 (WCAG 1.4.11, comprobado por `editor.spec.ts`).
3. **Pasada 3 · el teclado.**
   - En el teléfono los campos escriben a 16 px: iOS ya no agranda la página al enfocar.
   - La altura del editor se corta por el `visualViewport`, que es lo que encoge el teclado en iOS.
   - Con el teclado arriba, la barra de herramientas se aparta y la hoja puede crecer hasta el 62 %: con 270 px visibles en un SE,
     la mitad no alcanza para mostrar la etiqueta y el campo.
   - El campo enfocado, con su etiqueta, se trae a la vista dentro de la hoja.
   - El WebView nativo ya no rebota ni hace zoom: `bounces=false`, `overScrollMode="never"` y sin controles de zoom.

Movimiento ([`rsvp-motion-design`](../../../../.agents/skills/rsvp-motion-design/SKILL.md)): no se agregó ninguna animación. La hoja
sigue al dedo durante el arrastre, que es manipulación directa, y al soltar se asienta sin transición. La entrada de la hoja, de
180 ms, ya existía desde M4 y respeta `prefers-reduced-motion`.

Sin dependencias nuevas. **El formato guardado del diseño no cambia** (`DesignDocumentV2`): solo cambian la interfaz y la
presentación. No se cambian colores de marca: solo se usan los tokens existentes del editor.

## DESPUÉS (esta rama, WebView emulado)

| Medida | 390×620 | 375×560 |
|---|---|---|
| Marco web / «Volver» web | 0 / 0 | 0 / 0 |
| Barra del editor | 53 px, antes 115 | 53 px, antes 115 |
| Invitación sin herramienta abierta | 489 px (79 % del alto), antes 431 | 429 px (77 %), antes 371 |
| Hoja abierta, máximo | 50 % | 50 % |
| Invitación con hoja abierta | 179 px, entera y reducida | 149 px, entera y reducida |
| Controles visibles de menos de 44×44 | 0 (todas las herramientas) | 0 |
| Campo visible con el teclado | sí (bottom 278 ≤ 330) | sí (bottom 255 ≤ 270), antes no |
| Cambio en vivo + guardado automático visible + deshacer | sí («Sin guardar» → «Guardado», 2 guardados, deshacer habilitado) | sí |
| Scroll horizontal | 0 | 0 |

Capturas por combinación, en `despues/` y en `antes/` con el mismo nombre:

| Archivo | Muestra |
|---|---|
| `-01-elige-plantilla` | Elige tu plantilla |
| `-02-editor-abre` | El editor al abrir |
| `-03-plantilla` a `-11-publicar` | Cada herramienta, del 03 al 11 |
| `-05-color-cambiado` | Cambio en vivo |
| `-08b-texto-con-teclado` | Texto con el teclado arriba |

## Requisitos y resultado

| REQ | Resultado | Cómo |
|---|---|---|
| (a) Sin cabecera web ni «Volver» web en el WebView; señal explícita de la app | PASS (web emulada + unidad) | `e2e/diseno-layout.spec.ts` M6 ×4 combinaciones; `test/embedded-editor.test.tsx` (señal, origen, no por navegador, respaldo de builds instalados) |
| (b) Tarjetas con miniatura real de tu invitación, cuadrícula de 2, elegida y acción sin desplazar | PASS | `diseno-layout.spec.ts` «Elige tu plantilla» ×4; `test/design-editor.test.tsx`; `test/invitation-preview.test.tsx` (miniatura decorativa web y nativa) |
| (c) Invitación grande arriba, barra inferior con íconos y nombre, hoja ≤ ½ con tirador, gestos y cierre, 44 pt | PASS (web emulada) | `diseno-layout.spec.ts` M6; `tool-panel.test.tsx` (7 herramientas, tirador, flechas, arrastre, Escape, «Publicar» como región) |
| (d) En vivo, deshacer, guardado automático visible | PASS (mock) | `diseno-layout.spec.ts` «a change shows live…» ×4; `tool-panel.test.tsx` (estado en una palabra + frase para el lector) |
| (e) Teclado: el campo queda sobre el teclado | PASS (emulado) / **no probado en iOS real** | `diseno-layout.spec.ts`; métricas `keyboard.fieldVisible` |
| Las pruebas nuevas detectan el problema original | PASS | Las 16 pruebas M6 corridas sobre el código base: **16 failed** |
| Sin pérdida de funciones ni del formato guardado | PASS | Suites existentes del paquete y de la app sin aserciones debilitadas (cambios en las pruebas explicados en el PR) |
| iPhone real, WKWebView, Android, VoiceOver/TalkBack | BLOCKED-EXTERNAL | Sin dispositivo en esta sesión |
| `dev.doneapp.events` / API real | BLOCKED-EXTERNAL | Proxy 403 |

## Notas abiertas para el dueño

- La barra «DOne» dentro de la vista previa es la cabecera del sitio público, la que también ven los invitados (`apps/seo-web`, fuera
  de este carril). Con la invitación reducida ocupa menos, pero sigue ahí. Quitarla solo en la vista previa haría que la vista previa
  y la página publicada difieran, así que es una decisión de producto.
- Sobre el editor nativo sigue la barra superior de la app (logo DOne) y su barra de pestañas (`src/host/shell.tsx`, fuera de la zona
  de este carril). Ocultarlas mientras se edita daría unos 110 pt más.
- La pantalla «Plantillas» (`templates.tsx`, `TemplateGallery`) sigue con la lista de nombres. Puede reutilizar las mismas tarjetas en
  otro PR.
