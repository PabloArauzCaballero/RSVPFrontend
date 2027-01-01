# M4 · Editor de plantillas: evidencia (2026-11-30)

Rama `feat/m4-editor-plantillas`, base `chore/deploy-contabo-coolify`. Zona: `packages/design-editor`, `apps/universal/app/(host)/diseno.tsx`,
`src/host/design-editor-screen*`, `src/host/design-live-preview.tsx`, `src/host/preview-stage.tsx` (solo una prop opcional nueva),
textos en `packages/i18n/locales/*/design-editor.ts`.

## Cómo se observó (y qué NO)

- **No** se pudo usar `https://dev.doneapp.events`: el proxy de salida de esta sesión lo rechaza (`CONNECT tunnel failed, response 403`).
  Tampoco hubo backend real. Todo el recorrido se hizo en local con **Chromium real (Playwright 1.62.1)**:
  - App real (Expo web, `expo start --web`, puerto 8310) contra el mock de contrato del repo (`apps/universal/scripts/visual-mock.ts`)
    con las rutas `/media/**` de diseño respondidas con el fixture `apps/universal/e2e/fixtures/design-document.json`.
  - Vista previa real: `apps/seo-web` en `next dev` (puerto 3100), con `NEXT_PUBLIC_APP_URL=http://localhost:8310` para que su
    `frame-ancestors` deje enmarcar `/vista-previa`.
  - Harness del paquete (`packages/design-editor/e2e`, Vite).
- **No probado:** iPhone real ni la web view nativa (`design-editor-screen.native.tsx` no cambió; la web móvil a 390 px es lo que
  muestra), Android, backend real, guardado contra la API desplegada, subida real de fotos, VoiceOver/TalkBack. El botón «N» de las
  capturas es el indicador de desarrollo de Next (`next dev`), no es parte de la app.
- Scripts de captura: `captura-antes.cjs` y `captura-despues.cjs` (métricas en `antes/*-metrics.json` y `despues/*-metrics.json`).

## Problemas encontrados ANTES (por severidad)

| # | Severidad | Problema observado | Evidencia |
|---|---|---|---|
| P1 | Crítica | En el teléfono la invitación y los controles estaban apilados en una página de **5.665 px**; al cambiar un color la invitación quedaba fuera de la pantalla: el cambio «en vivo» no se veía. | `antes/390-light-04-color-cambiado.png`, `antes/390-light-metrics.json` (`liveVisibleWhileEditing: false`, panel de 4.638 px) |
| P2 | Alta | Cambiar «Acento» no cambiaba el relleno de los botones (regalos, confirmar): solo los enlaces. Parecía que el control no respondía. | `despues/` muestra el botón ya recoloreado; prueba `tool-panel.test.tsx` «changing «Acento» repaints…» |
| P3 | Alta | Un solo panel con ~10 grupos sin orden (plantilla, textos, fotos, 10 selects de animación, dibujos, 10 colores, letras, espaciado, secciones, contraste, publicar). Publicar quedaba al final de todo. | `antes/1280-light-07-publicar.png` |
| P4 | Alta | La plantilla se cambiaba con un `<select>` de nombres, sin ver cómo quedaría. | `antes/1280-light-01-abre.png` |
| P5 | Media | Sin paletas sugeridas: solo 10 selectores de color crudos (claro y oscuro). Sin combinaciones de letras. | `antes/390-light-03-colores.png` |
| P6 | Media | Columna «Páginas» de solo lectura (10 filas «1 elemento») y textos técnicos («Vista móvil · 390 px») en el nivel Básico. | `antes/1280-light-01-abre.png` |
| P7 | Media | «Volver» fuera del editor, en una fila propia; barra de 3 filas en el teléfono. | `antes/390-light-01-abre.png` |
| P8 | Baja | Deshacer/rehacer sin pista de atajo. Estado de guardado poco visible en escritorio. | — |

## Qué cambió (tres pasadas)

1. **Pasada 1 · la invitación siempre a la vista.** En el nivel Básico el editor ocupa exactamente la pantalla (`useFitHeight`):
   escritorio = invitación al centro + panel de herramientas a la derecha; teléfono = invitación arriba + barra de herramientas
   abajo con hoja plegable (empieza plegada). Herramientas: Plantilla, Colores, Letras, Fotos, Textos, Secciones, Estilo, Publicar
   (patrón de pestañas WAI-ARIA con flechas/Inicio/Fin). La vista previa recibe la altura libre del escenario (`fitHeight`). «Volver»
   pasa a la barra. «Acento» ahora mueve también el relleno de los botones y elige de nuevo la tinta legible (`setBasicColour`,
   misma derivación que `convertV1ToV2`). La columna «Páginas» y el rótulo «390 px» quedan solo en Avanzado.
2. **Pasada 2 · elegir mirando.** Plantillas como tarjetas con una mini portada en los colores y letras de cada plantilla y **el título
   y la fecha de la propia celebración** (zona horaria de la celebración). Paletas sugeridas por tipo de evento
   (`model/palettes.ts`: boda, quinceañera, cumpleaños, bautizo, aniversario, corporativo; 4 cada una), derivadas con el conversor y
   **todas sin avisos P19 en claro y oscuro** (prueba). Combinaciones de letras del catálogo (6). Cada aplicación = un paso de deshacer.
3. **Pasada 3 · guardar y publicar claros.** «Publicar» primario en la barra (abre la herramienta y se oculta mientras está abierta),
   indicador de guardado como píldora, `aria-keyshortcuts` en deshacer/rehacer, las 10 animaciones por página plegadas en una línea
   con el número de activas, en el teléfono el selector Básico/Avanzado vive en «Estilo» (en Avanzado vuelve a la barra), la hoja
   entra con 180 ms de opacidad/desplazamiento solo si no se pidió menos movimiento, y cada herramienta abre desde arriba.

Sin dependencias nuevas. El formato guardado no cambia (`DesignDocumentV2`); las operaciones nuevas producen documentos v2 válidos y
los diseños/plantillas existentes se abren igual (las 16 plantillas «golden» del contrato siguen en las pruebas).

## Requisitos y resultado

| REQ | Resultado | Cómo |
|---|---|---|
| Invitación visible mientras se edita (390 y 1280, claro/oscuro) | PASS (web local) | `despues/*-metrics.json`: todos los pasos `visible: true`, `scrollOverflow: 0`; `e2e/diseno-layout.spec.ts` 4/4; `live.spec.ts` 6/6 |
| Controles agrupados, hoja inferior móvil / panel lateral escritorio | PASS | `tool-panel.test.tsx`, capturas `despues/` |
| Cambios en vivo | PASS | `live-preview.test.tsx`; captura `despues/390-light-04-color-cambiado.png` |
| Guardado automático con indicador | PASS (mock) | `editor.spec.ts` (If-Match, estados guardando/409/422/401/403/offline) |
| Deshacer / rehacer | PASS | `shell.test.tsx`, `editor.spec.ts` |
| Plantillas con miniaturas de TU invitación | PASS | `palettes.test.tsx`, `apps/universal/test/design-editor.test.tsx` |
| Paletas por tipo de evento | PASS | `palettes.test.tsx` (contraste P19 de las 24) |
| 44 px, teclado, etiquetas, axe sin serios/críticos | PASS (web) | `editor.spec.ts` (44 px + axe + contraste de bordes a 360/768/1280 × claro/oscuro), `tool-panel.test.tsx` (teclado) |
| Compatibilidad con diseños v2 guardados y plantillas | PASS | suites existentes sin aserciones debilitadas |
| iPhone real / web view | BLOCKED-EXTERNAL | sin dispositivo |
| dev.doneapp.events / API real | BLOCKED-EXTERNAL | proxy 403 |

## Comandos (resultados en el PR)

```
corepack yarn install --immutable            # con COREPACK_NPM_REGISTRY=https://registry.npmjs.org (repo.yarnpkg.com bloqueado por el proxy)
corepack yarn lint:code                      # eslint
corepack yarn typecheck                      # ver nota de .expo/types en el PR
(cd packages/design-editor && corepack yarn test)
(cd packages/design-editor && CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --trace off)
(cd apps/universal && corepack yarn test)
(cd apps/universal && VISUAL_REUSE_SERVERS=1 CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test --project=diseno-layout --trace off)
```

Nota: las e2e del paquete escriben capturas en `docs/progress/evidence/plantillas-f5` y `lienzo-invitacion-real`; esas carpetas se
restauraron después de cada corrida y este PR no las modifica.
