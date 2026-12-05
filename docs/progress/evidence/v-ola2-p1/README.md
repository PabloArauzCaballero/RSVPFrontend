# P1 · Piezas compartidas y puerta visual (segunda ola del plan visual 04-12)

Issue FE #288. Rama `fix/v-ola2-p1-piezas-compartidas`, desde `chore/deploy-contabo-coolify` (`812d9c0a`). IDs: V37, V38, V39, V40, V41, V42, V43 (solo `Field`), V44 y V4-c; en la segunda ronda (corrección del veredicto «NO LISTO» de `0ad6060`), también V34-b, V86-c, V88-b, V96, V98 y V100, y el diagnóstico de V92–V95; en la tercera (veredicto «NO LISTO» de `71331d2`), V99. V99 es el ID que el issue FE #288 reservó para «Elige tu plantilla» en oscuro; el destacado sin foto, que esta rama llamó V99 por error, es V100.
Fecha: 2026-12-05. Plataforma de las capturas: Chromium 1243 (Linux, Playwright 1.62.1), Expo web contra el simulador de contratos de la puerta visual (`apps/universal/scripts/visual-mock.ts`). **No es iOS ni Android, ni el backend real.**

## Cómo se tomaron

```
# simulador y Expo web con sesión (los mismos que arranca playwright.config.ts)
MOCK_PORT=28300 npx vite-node apps/universal/scripts/visual-mock.ts
CI=1 EXPO_PUBLIC_API_URL=http://localhost:28300 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token sin firma de playwright.config.ts> npx expo start --web --port 8310
# antes (base 812d9c0a, con los cambios guardados en git stash) y después (esta rama). El script espera lo mismo que la puerta
# (e2e/screen-ready.mjs): pantalla dibujada, pedidos al simulador respondidos y nada con aria-busy; nunca un tiempo fijo.
CHROMIUM_PATH=/opt/pw-browsers/chromium node apps/universal/scripts/evidence/v-ola2-p1-capturas.mjs http://localhost:8310 docs/progress/evidence/v-ola2-p1 antes
CHROMIUM_PATH=/opt/pw-browsers/chromium node apps/universal/scripts/evidence/v-ola2-p1-capturas.mjs http://localhost:8310 docs/progress/evidence/v-ola2-p1 despues
```

Navegador en `es-BO`, reloj fijo en `2026-11-04T15:00:00Z`, movimiento reducido, escala 2. La letra grande se simula como en el barrido del 04-12 (`html { zoom: 1.3 }`): se parece a Dynamic Type grande, pero no es igual. Medidas por captura en `medidas-antes.json` y `medidas-despues.json` (alto del área de contenido, barras fijas, etiquetas cortadas, claves i18n crudas, pantalla de error y axe `wcag2a/2aa/21a/21aa`).

## Resultado por ID

| ID | Qué se ve | Antes | Después | Prueba que falla sin el arreglo |
|---|---|---|---|---|
| V37 | Hoja de `FilterSelect` (hasta 8 opciones) y de `OverflowMenu` en el iPhone | Crece con sus opciones, sin desplazamiento, 24 px fijos sobre el borde | Tope del 80 % de la ventana, opciones en `ScrollView`, margen inferior = zona segura + 8 (mín. 24) | `packages/ui/src/sheet-room.native.test.tsx` (0/4 en la base, 4/4 aquí) |
| V38 | Diálogo con campo (`ConfirmDialog`) | Centrado en un `Modal` sin `KeyboardAvoidingView` | `KeyboardAvoidingView` (iOS `padding`, Android `height`) y `ScrollView`: los botones se alcanzan siempre | `test/v-ola2-p1-shared-pieces.test.tsx` › V38 |
| V39 | Hoja «Enviar invitación por correo» bajo 720 px | Relleno inferior de 20 px | 20 px + zona segura (nativo: `SafeAreaInsetsContext`; web: `env(safe-area-inset-bottom)`). Centrada (≥ 720 px) no cambia | › V39 |
| V40 | Aviso ante un 400/422 sin texto propio | «Revisa este dato: Request body failed validation» | «Un dato no es válido. Revisa lo que escribiste e inténtalo de nuevo.» (textos que ya existían en es-BO y en-US; pt-BR es solo para invitados y no tiene textos del anfitrión) | › V40 y `test/error-states.test.tsx` |
| V41 | Barra de pestañas con letra grande | «Mi invitaci…» cortado (`host-resumen--390-letra-grande--antes.png`) | Etiqueta de 12 px en hasta dos líneas, alineada arriba; `maxFontSizeMultiplier` 1,6 en nativo (`--despues.png`, 0 etiquetas cortadas) | › V41 |
| V42 | «Agregar invitado» a 375×667 | 477 px de contenido (667 − logo 56 − botón 69 − pestañas 65) | 598 px (667 − botón 69): sin barra del logo por debajo de 700 pt de alto y sin pestañas en las pantallas con «Volver». A 390×844 no cambia nada | › V42 (y `host-invitado-nuevo--375-claro--*.png`) |
| V43 | `Field` | Sin `autoComplete` ni `textContentType`; solo el correo apagaba la mayúscula | Propiedades `autoComplete`, `textContentType` y `autoCapitalize`; por teclado: correo, web (`url`: sin mayúscula ni corrector) y teléfono | › V43 |
| V44 | Puerta visual | «Métricas» del portal y `/admin/productos` en pantalla de error; Inicio con «Pronto habrá proveedores»; referencias en inglés | Métricas, Productos e Inicio con categorías y «Destacados»; `locale: es-BO` y `timezoneId: America/La_Paz` en las 4 specs; `/admin/productos` en la lista; segunda captura de la sección de proveedores de Inicio | `test/visual-gate-v44.test.ts` (0/6 en la base, 6/6 aquí) |
| V4-c | Enlace «Volver» (`BackRow`) | Nombre accesible «Volver a la lista» con el texto visible «Quién viene» | «Quién viene, volver a la lista» (si el nombre ya contiene el texto visible, se deja igual) | › V4-c y `test/l6-screen-layout.test.tsx` |

| V34-b | Margen inferior de la web de la app con la zona segura del iPhone (simulada en Chromium: 34 px abajo) | 68 px vacíos bajo las pestañas (34 del `SafeFrame` + 34 de la barra); barra fija con 34 px de relleno | 34 px bajo las pestañas (solo el `SafeFrame`); barra fija con 12 px | `test/v-ola2-p1-shared-pieces.test.tsx` › V34-b y `packages/ui/src/action-dock.web.test.tsx`; medidas en `v34b-antes.json` y `v34b-despues.json` |
| V86-c | Botón de cada denuncia (admin) | «Abrir denuncia ana-y-luis» (el slug) | Visible «Ver la denuncia»; nombre accesible «Ver la denuncia: Una imagen · Spam» | › V86-c, `test/admin-reports.test.tsx` y `e2e/admin-reports-{states,denied}.spec.ts` |
| V88-b | Acento `#FFF` en el motor de temas | `#FFF` contaba como negro: tinta blanca sobre blanco | `#FFF` = `#FFFFFF`; contraste 21 con negro; tinta oscura | `packages/celebration-theme/src/theme-short-hex.test.ts` (3/4 fallan en la base) |
| V96 | Espera de la puerta visual | `page.goto(…, { waitUntil: "networkidle" })`: la primera pantalla en frío pasaba de 30 s | `openScreen` (`e2e/screen-ready.mjs`): app dibujada, 0 pedidos al simulador en curso, 0 `aria-busy` y 0 ruedas sin valor, estables dos cuadros; fuentes e imágenes cargadas. El paquete de Metro se arma antes de la primera prueba (`e2e/warm-up.ts`) y la carga diferida de cada pantalla queda marcada con `aria-busy` (`src/platform/lazy-screen.tsx`) | `test/visual-gate-v44.test.ts` › V96 y `test/lazy-zones.test.tsx` |
| V98 | `admin-organizaciones` en la puerta | «Owner not found in the list · Members: 0» (`members: []`) | La organización llega con su dueña (`lucia.mamani@example.com`, HOST) y otro miembro (PLANNER), con la forma de `AdminOrganization` | `test/visual-gate-v44.test.ts` › V98; captura `admin-organizaciones--390-claro--despues.png` |
| V100 | «Destacados» de Inicio en la puerta | La tarjeta mostraba la inicial «F»: react-native-web volvía a codificar la portada `;utf8,` del simulador (`host-resumen-proveedores--390-claro--0ad6060.png`) | Portada dibujada en el simulador (paisaje, `data:image/svg+xml;base64,`), sin internet | `test/visual-gate-v44.test.ts` › V100; captura `host-resumen-proveedores--390-claro--despues.png` |
| V99 | `/diseno` › «Elige tu plantilla» en oscuro (celebración sin diseño) | Título y explicación en negro sobre el fondo negro: el `<Text>` no tenía color (`design-template-picker.tsx:27` y `:44`); axe `color-contrast` serio | Título con `palette.text` y explicación con `palette.textMuted` | `test/v99-design-template-picker.test.tsx` (oscuro falla en la base: `rgb(0, 0, 0)`); capturas `diseno-plantilla--390-oscuro--{antes,despues}.png` (axe antes: `color-contrast` serio en 2 elementos; después: 0) y medidas en `medidas-{antes,despues}-diseno-plantilla.json` |

## Puerta visual

Las cuatro specs (`authed`, `anon`, `authed-dark` y `anon-dark`) se corrieron a 390 px en Linux con `VISUAL_PLATFORM=linux` y `--update-snapshots`. Las referencias `-linux` no se suben. Resultado: **76/76**. Ninguna pantalla cae en error, no hay desborde horizontal y axe no marca críticos ni serios. Las 8 sin sesión pasaron en una segunda corrida: en la primera, el Expo que arranca Playwright todavía compilaba. La corrida a tres anchos se cortó por tiempo a las 56 pruebas, con 56/56 en verde. Las referencias del repositorio son de macOS: con `es-BO` cambian **todas** (los textos pasan del inglés al español), así que hay que regenerarlas en el Mac, mirándolas, en este mismo PR.

## Lo que no cubre

- iPhone y Android reales: zona segura (V37, V39), teclado sobre el diálogo (V38), Dynamic Type de verdad (V41) y autocompletar del sistema (V43). Pasos para el Mac en el PR.
- Backend real: los títulos que manda cada servicio en un 400/422 (V40) no se miraron en TEST.
