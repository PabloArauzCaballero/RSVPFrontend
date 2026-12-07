# Editor «Tu invitación»: barra del invitado y barra inferior (iPhone build 38)

Rama `fix/editor-barra-inferior`, carril B (corrector). Reporte de Pablo en un iPhone, TestFlight build 38 (commit `8fc834ec`).
Fecha de la evidencia: 2026-12-07.

## Qué se vio en el iPhone

1. La barra del invitado («Busca tu enlace personal» y «Ver regalos», el `Dock` P22 de `packages/celebration-theme/src/dock.tsx`)
   quedaba fija al pie de la vista previa, tapaba la invitación y quedaba pegada a la barra del editor.
2. La barra inferior del editor (`editor-toolbar`) mostraba «PlantillasTextosSeccionesEstiloPublicar», y «Atrás» quedaba bajo su flecha.
3. Pregunta abierta: ¿hay otros elementos fixed o absolute del tema que se salgan del marco?

## Causas y qué arregla cada PR

| Punto | Causa raíz | Lo arregla |
|---|---|---|
| 1 | La vista previa del editor es la página `/vista-previa` de seo-web dentro de un WebView. El `Dock` es `position: fixed` al pie del viewport, y en el WebView ese viewport es la caja de la vista previa, cuyo borde inferior toca la barra del editor. Además, el tema reserva `padding-bottom: 5.5rem` y `scroll-padding` para esa barra | **Este PR**: con `chrome: "bare"` (que solo usa la vista previa de un editor) la barra no se dibuja y no queda hueco reservado. Los mismos dos botones siguen en el flujo de la página, en el bloque «Confirma y elige tu regalo» |
| 2 | La app compila el JSX con NativeWind (`jsxImportSource: "nativewind"`). En iOS y Android, el css interop convierte el `style` función de un `Pressable` en `{}`, así que cada pestaña pierde `flexGrow`, `minHeight`, `alignItems`, etc. react-native-web sí aplica la función, y por eso ninguna prueba web lo detectó | **PR #313** (carril A, `fix/whatsapp-picker-nativo`): `StatefulPressable` de `@rsvp/ui`, la regla de lint y la conversión de todos los `Pressable` de `host/native-editor/`. Este PR **no** lo duplica: el WIP traía un `Tap` local equivalente y se retiró |
| 3 | Revisión de `packages/celebration-theme/styles.css` y `apps/seo-web/app/globals.css`. Dentro de la vista previa, el único fijo del tema es el `Dock`. `.site-header` (sticky) ya se ocultaba con `bare`. `.guest-actions` (sticky) es del formulario RSVP y `.map-embed` (fixed) es la página del mapa: ninguno de los dos se dibuja en la vista previa. `min-height: 100vh` y `100dvh` se miden con el viewport del WebView, no con el de la pantalla | **Este PR**: la e2e comprueba que, con la página al final, no queda ningún elemento `fixed` ni `sticky` visible en la vista previa |

### Decisión del punto 1 (y por qué no «fija dentro del marco»)

- En el teléfono ya estaba «fija solo dentro del marco»: el marco es el WebView. Aun así tapaba la invitación porque el marco termina
  justo sobre la barra del editor y la hoja de herramientas lo achica.
- La decisión 4 (la vista previa muestra la invitación como la ve el invitado) se refiere al contenido. El `Dock` es el chrome del
  renderizador, igual que la cabecera y el pie del sitio, que `bare` ya oculta (L4). En el flujo de la página, los dos botones se ven
  igual que en `/c/{slug}`.
- Paridad con seo-web: la vista previa del editor web usa el mismo `/vista-previa` con `bare`, así que la regla vale igual en web, iOS
  y Android. La pantalla «Vista previa» del anfitrión (`preview-stage.tsx` sin `bare`) y la página del invitado `/c/{slug}` conservan
  la barra fija tal cual (captura `invitado-c-slug-es-BO-390x844.png`, `position: fixed`, abajo a 844 px).
- En escritorio (≥ 900 px) el `Dock` es sticky arriba. En la vista previa con `bare` también se oculta, y el `scroll-padding-top`
  vuelve a 0. Los botones siguen en el bloque de respuesta.

## Capturas 390×844 (Chrome real, react-native-web)

- `antes-*`: base `8fc834ec` con el `Pressable` de react-native-web parcheado **solo en esa copia local** para que haga lo mismo que
  el interop nativo (un `style` función se vuelve `{}`). Así se reproduce en el navegador lo que vio Pablo en el iPhone.
- `despues-*`: esta rama fusionada **localmente** con el PR #313 (`f9dda9ed`), con el mismo parche de emulación. Muestra el resultado
  cuando entren los dos PR. Esta rama sola deja la barra inferior igual que la base en el teléfono, porque sus archivos de
  `native-editor/` son los de la base.
- `pt-BR`: un teléfono en portugués abre la app en es-BO, porque la app solo se ofrece en es-BO y en-US (`supportedLocales`). La
  invitación de prueba está en es-BO.
- `-01-inicio`: el editor recién abierto. `-02-final`: la invitación desplazada hasta el final.

## Comandos y resultados (2026-12-07)

```sh
# servidores: mock de contrato, Expo web y seo-web (sin Docker)
MOCK_PORT=28300 npx vite-node scripts/visual-mock.ts                       # apps/universal
CI=1 EXPO_PUBLIC_API_URL=http://localhost:28300 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token sin firmar de playwright.config.ts> \
  npx expo start --web --port 8310 --clear                                 # apps/universal
NEXT_PUBLIC_APP_URL=http://localhost:8310 NEXT_PUBLIC_API_URL=http://localhost:28300 npx next dev -p 3000   # apps/seo-web
# e2e del editor (Chrome real)
CHROMIUM_PATH=/opt/pw-browsers/chromium VISUAL_REUSE_SERVERS=1 VISUAL_ANON_PORT=8310 \
  npx playwright test --project=editor-nativo --trace off                 # apps/universal
# capturas
CHROMIUM_PATH=/opt/pw-browsers/chromium node docs/progress/evidence/editor-barra-inferior/capturas.cjs <salida> <origen-antes> <origen-después>
```

| Prueba | Resultado |
|---|---|
| e2e `editor-nativo`, esta rama, web | 10/10 pasan |
| e2e `editor-nativo`, esta rama + #313, interop emulado | 10/10 pasan |
| e2e `editor-nativo`, base `8fc834ec`, interop emulado | 6/9 fallan: pestañas de 40 pt (< 44), anchos desiguales (15,7 y 18,7 px de diferencia), «preview-error» en la primera carga en frío. Es el síntoma del iPhone |
| e2e nuevas sin el cambio de CSS | `guestDock` (barra oculta) y «sin barra fija encima» fallan sobre la base: la barra es visible y `position: fixed` |
| `apps/seo-web/tests/preview-bare-chrome.test.tsx` | 3/3 pasan. El caso nuevo falla sin la regla CSS: no hay regla que oculte `.cdesign-dock` |

## Lo que no se verificó aquí

- iPhone y Android reales: lo hace Claude en el Mac con el build de TestFlight que incluya este PR y el #313 (pasos en el PR).
- Zona segura inferior real del `Modal` (`paddingBottom: insets.bottom`): no cambia en este PR y solo se mide en el teléfono.
- Backend real: la vista previa usa el mock de contrato. Este PR no cambia ningún contrato ni dato.
