# Editor «Tu invitación»: barra del invitado y barra inferior (iPhone build 38)

Rama `fix/editor-barra-inferior`, carril B (corrector). Reporte de Pablo en un iPhone, TestFlight build 38 (commit `8fc834ec`).
Fecha de la evidencia: 2026-12-07. Catálogo: **V7-b** (carril V-E, `bugs/catalogo`).

## Qué se vio en el iPhone

1. La barra del invitado («Busca tu enlace personal» y «Ver regalos», el `Dock` P22 de `packages/celebration-theme/src/dock.tsx`)
   tapaba la barra de herramientas del editor.
2. La barra inferior del editor (`editor-toolbar`) mostraba «PlantillasTextosSeccionesEstiloPublicar», y «Atrás» quedaba bajo su flecha.
3. Pregunta abierta: ¿hay otros elementos fixed o absolute del tema que se salgan del marco?

## Decisión (integrador, FE #288, 2026-12-07)

Comentario https://github.com/PabloArauzCaballero/RSVPFrontend/issues/288#issuecomment-7473937207: se mantiene la decisión 4 (la
vista previa es la invitación como la ve el invitado). La barra P22 **no se oculta** en el editor: queda **visible y fija dentro del
marco de la vista previa**, abajo del área de la vista previa, nunca sobre la pantalla completa ni encima de la barra de herramientas
del editor, y el contenido termina encima de ella (lo que ya afirmaba V7, `9b19edb1`). El sitio público del invitado no cambia.

La versión anterior de este PR (`dd6659f2`) ocultaba la barra. Esa ocultación se revirtió.

## Causas y qué arregla cada PR

| Punto | Causa raíz | Lo arregla |
|---|---|---|
| 1 | La vista previa es `/vista-previa` de seo-web dentro de un WebView (iframe en web). El `Dock` es `position: fixed` al pie del viewport de esa página, que es el marco de la vista previa. Su relleno inferior, el hueco que la página le reserva (`padding-bottom`) y el `scroll-padding` suman `env(safe-area-inset-bottom)`, que es la zona segura **de la pantalla** (indicador de inicio). En el editor el marco nunca toca el borde de la pantalla: esa zona la ocupa la barra de herramientas del editor, que ya la suma (`paddingBottom: insets.bottom`) | **Este PR**: con `chrome: "bare"` (solo la vista previa de un editor) y por debajo de 900 px, la barra y su hueco usan valores fijos sin `env(...)`: `.5rem` abajo, `5.5rem` de hueco y `6rem` de `scroll-padding`. La barra sigue fija al pie del marco y el contenido termina encima. Desde 900 px queda la barra sticky de arriba del tema, también dentro del marco |
| 2 | La app compila el JSX con NativeWind (`jsxImportSource: "nativewind"`). En iOS y Android, el css interop convierte el `style` función de un `Pressable` en `{}`, así que cada pestaña pierde `flexGrow`, `minHeight`, `alignItems`, etc. | **PR #313** (`fix/whatsapp-picker-nativo`, W6-14): `StatefulPressable` de `@rsvp/ui`. Este PR no lo duplica y no toca `native-editor/` |
| 3 | Revisión de `packages/celebration-theme/styles.css` y `apps/seo-web/app/globals.css`. En la vista previa, el único fijo del tema es el `Dock`. `.site-header` (sticky) ya se oculta con `bare`. `.guest-actions` (sticky) es del formulario RSVP y `.map-embed` (fixed) es la página del mapa: ninguno se dibuja en la vista previa | Sin cambio: el `Dock` queda dentro del marco y la e2e mide su caja |

Límite honesto: en Chromium `env(safe-area-inset-bottom)` vale 0, así que en las capturas la barra se ve igual que en la base. La
parte de la zona segura la cubre la prueba unitaria (ninguna regla `bare` usa `env(...)`) y se confirma en el iPhone (pasos en el PR).

## Capturas (esta rama sola, react-native-web sin ningún parche, Chrome real, deviceScaleFactor 2)

Generadas con `capturas.cjs` sobre la cabeza del PR.

- `editor-{es-BO,en-US,pt-BR}-390x844-01-inicio.png`: el editor recién abierto. La barra del invitado está al pie del marco, encima
  de la barra de herramientas.
- `editor-{…}-390x844-02-final.png`: la invitación larga de la e2e V-E (con el lugar y su mapa) desplazada hasta el final. El bloque
  «Confirma y elige tu regalo» termina encima de la barra del invitado y la barra de herramientas queda debajo, sin tapar nada.
- `editor-es-BO-390x844-03-hoja-abierta.png`: con «Textos» abierto el marco se acorta y la barra lo sigue, encima de la hoja.
- `editor-es-BO-390x844-oscuro-*`: lo mismo en oscuro.
- `pt-BR`: un teléfono en portugués abre la app en es-BO (`supportedLocales`), así que esas capturas son idénticas a las de es-BO.
- `diseno-1280x800-{claro,oscuro}-{movil,escritorio}.png`: editor web. Lienzo «Móvil»: barra fija al pie del marco de 360 px.
  Lienzo «Escritorio»: barra sticky arriba, dentro del marco. Nunca sobre la cabecera ni sobre el panel de herramientas.
- `invitado-c-slug-es-BO-390x844.png`: control. La página del invitado `/c/ana-y-luis` conserva su barra fija abajo.

## Comandos y resultados (2026-12-07)

```sh
# servidores: mock de contrato, Expo web y seo-web (sin Docker)
MOCK_PORT=28300 npx vite-node scripts/visual-mock.ts                       # apps/universal
CI=1 EXPO_PUBLIC_API_URL=http://localhost:28300 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token sin firmar de playwright.config.ts> \
  npx expo start --web --port 8310 --clear                                 # apps/universal
NEXT_PUBLIC_APP_URL=http://localhost:8310 NEXT_PUBLIC_API_URL=http://localhost:28300 npx next dev -p 3000   # apps/seo-web
# e2e (Chrome real)
CHROMIUM_PATH=/opt/pw-browsers/chromium VISUAL_REUSE_SERVERS=1 VISUAL_ANON_PORT=8310 \
  npx playwright test --project=editor-nativo --trace off                 # apps/universal
CHROMIUM_PATH=/opt/pw-browsers/chromium VISUAL_REUSE_SERVERS=1 VISUAL_ANON_PORT=8310 \
  npx playwright test --project=diseno-layout --trace off                 # apps/universal
# capturas
CHROMIUM_PATH=/opt/pw-browsers/chromium node docs/progress/evidence/editor-barra-inferior/capturas.cjs <salida>
```

| Prueba | Resultado |
|---|---|
| e2e `editor-nativo` (servidores ya compilados) | 10/10 pasan. En el primer arranque en frío de `next dev`, la primera prueba vio `preview-error` mientras compilaba; al repetir, 10/10 |
| e2e `diseno-layout` (incluye las 2 nuevas de 1280, claro y oscuro) | 6/6 pasan |
| Inversa A: se vuelve a poner la ocultación de `dd6659f2` | V-E 375, V-E 390 y pt-BR fallan (`toBeVisible`: hidden); las 2 de `/diseno` 1280 también |
| Inversa B: sin el hueco bajo la página (`padding-bottom: 0`) | V-E 375 y 390 fallan: lo último queda 73 px bajo la barra |
| Inversa C: la barra deja de ser fija (`position: static`) | V-E 375, V-E 390 y pt-BR fallan (`fixed` esperado, `static` recibido) |
| `apps/seo-web/tests/preview-bare-chrome.test.tsx` | 3/3 pasan. El caso nuevo falla con el CSS de la base (no hay regla) y con el de `dd6659f2` (la oculta) |

## Lo que no se verificó aquí

- iPhone y Android reales: zona segura real del `Modal`, letra grande y el valor real de `env(safe-area-inset-bottom)` dentro del
  WebView. Lo hace Claude en el Mac con un build que incluya este PR y el #313 (pasos en el PR).
- Backend real: la vista previa usa el mock de contrato. Este PR no cambia ningún contrato ni dato.
