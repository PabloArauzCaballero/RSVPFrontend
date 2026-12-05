# P1 · Piezas compartidas y puerta visual (segunda ola del plan visual 04-12)

Issue FE #288. Rama `fix/v-ola2-p1-piezas-compartidas`, desde `chore/deploy-contabo-coolify` (`812d9c0a`). IDs: V37, V38, V39, V40, V41, V42, V43 (solo `Field`), V44 y V4-c.
Fecha: 2026-12-05. Plataforma de las capturas: Chromium 1243 (Linux, Playwright 1.62.1), Expo web contra el simulador de contratos de la puerta visual (`apps/universal/scripts/visual-mock.ts`). **No es iOS ni Android, ni el backend real.**

## Cómo se tomaron

```
# simulador y Expo web con sesión (los mismos que arranca playwright.config.ts)
MOCK_PORT=28300 npx vite-node apps/universal/scripts/visual-mock.ts
CI=1 EXPO_PUBLIC_API_URL=http://localhost:28300 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token sin firma de playwright.config.ts> npx expo start --web --port 8310
# antes (base 812d9c0a, con los cambios guardados en git stash) y después (esta rama)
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
| V40 | Aviso ante un 400/422 sin texto propio | «Revisa este dato: Request body failed validation» | «Un dato no es válido. Revisa lo que escribiste e inténtalo de nuevo.» (es-BO, en-US y pt-BR ya existían) | › V40 y `test/error-states.test.tsx` |
| V41 | Barra de pestañas con letra grande | «Mi invitaci…» cortado (`host-resumen--390-letra-grande--antes.png`) | Etiqueta de 12 px en hasta dos líneas, alineada arriba; `maxFontSizeMultiplier` 1,6 en nativo (`--despues.png`, 0 etiquetas cortadas) | › V41 |
| V42 | «Agregar invitado» a 375×667 | 477 px de contenido (667 − logo 56 − botón 69 − pestañas 65) | 598 px (667 − botón 69): sin barra del logo por debajo de 700 pt de alto y sin pestañas en las pantallas con «Volver». A 390×844 no cambia nada | › V42 (y `host-invitado-nuevo--375-claro--*.png`) |
| V43 | `Field` | Sin `autoComplete` ni `textContentType`; solo el correo apagaba la mayúscula | Propiedades `autoComplete`, `textContentType` y `autoCapitalize`; por teclado: correo, web (`url`: sin mayúscula ni corrector) y teléfono | › V43 |
| V44 | Puerta visual | «Métricas» del portal y `/admin/productos` en pantalla de error; Inicio con «Pronto habrá proveedores»; referencias en inglés | Métricas, Productos e Inicio con categorías y «Destacados»; `locale: es-BO` y `timezoneId: America/La_Paz` en las 4 specs; `/admin/productos` en la lista; segunda captura de la sección de proveedores de Inicio | `test/visual-gate-v44.test.ts` (0/6 en la base, 6/6 aquí) |
| V4-c | Enlace «Volver» (`BackRow`) | Nombre accesible «Volver a la lista» con el texto visible «Quién viene» | «Quién viene, volver a la lista» (si el nombre ya contiene el texto visible, se deja igual) | › V4-c y `test/l6-screen-layout.test.tsx` |

## Puerta visual

Las cuatro specs (`authed`, `anon`, `authed-dark` y `anon-dark`) se corrieron a 390 px en Linux con `VISUAL_PLATFORM=linux` y `--update-snapshots`. Las referencias `-linux` no se suben. Resultado: **76/76**. Ninguna pantalla cae en error, no hay desborde horizontal y axe no marca críticos ni serios. Las 8 sin sesión pasaron en una segunda corrida: en la primera, el Expo que arranca Playwright todavía compilaba. La corrida a tres anchos se cortó por tiempo a las 56 pruebas, con 56/56 en verde. Las referencias del repositorio son de macOS: con `es-BO` cambian **todas** (los textos pasan del inglés al español), así que hay que regenerarlas en el Mac, mirándolas, en este mismo PR.

## Lo que no cubre

- iPhone y Android reales: zona segura (V37, V39), teclado sobre el diálogo (V38), Dynamic Type de verdad (V41) y autocompletar del sistema (V43). Pasos para el Mac en el PR.
- Backend real: los títulos que manda cada servicio en un 400/422 (V40) no se miraron en TEST.
