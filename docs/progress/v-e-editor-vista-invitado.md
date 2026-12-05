# V-E · «Tu invitación» en el editor del teléfono (V5–V10)

Carril V-E del plan visual 04-12. Rama `fix/v-e-editor-vista-invitado`, base `chore/deploy-contabo-coolify` (`a022252e`).
Evidencia visual y pasos en iPhone: [`evidence/v-e-editor-vista-invitado/`](evidence/v-e-editor-vista-invitado/README.md).

## Fallas y estado

| ID | Falla (captura de Pablo, build 31+) | Causa en el código | Cambio | Estado |
|---|---|---|---|---|
| V5 | Portada cortada arriba, marco recortado | La invitación iba dentro de `PreviewFrame`: caja de 360 px, borde, esquinas redondeadas y `overflow: hidden`, con margen alrededor | Vista previa de borde a borde (`DesignLivePreview fill`), sin marco | TESTED en react-native-web; iPhone pendiente |
| V6 | Hueco grande bajo el adorno, antes de las pestañas | **No era el marco** (medido igual en la base con marco, sin marco y en la página del invitado, 36 plantillas). En un lienzo `flow` cada fila tiene un mínimo de `rowHeight`: el último adorno de la portada (8 filas, 64 px) dibujado a 20 px dejaba 32 a 44 px vacíos | **Fuera de este PR (ronda 3).** El arreglo (`coverTailRows`) cambia la página del invitado y Pablo decidió que #290 no la cambia; quedó en la rama `fix/v6-portada-sin-hueco` (sin PR) a la espera de su visto bueno | Relacionado: pendiente de decisión de Pablo |
| V7 | «Ver regalos» tapa la tarjeta del lugar dentro del marco | Los botones fijos de la página se dibujaban dentro de la caja enmarcada | Los botones quedan en el borde inferior de la vista previa, como en el teléfono; la página reserva su alto al final (e2e) | TESTED |
| V8 | El lugar no muestra mapa con pin | La invitación deja el mapa detrás de «Ver mapa» (privacidad) | Las vistas previas de los editores piden `maps: "open"`: mapa OSM con pin, «Cómo llegar» (indicaciones de openstreetmap.org) y «Copiar dirección». El invitado no cambia (decisión de Pablo, issue FE #288) | TESTED (es-BO y en-US) |
| V9 | Barra inferior apretada, sin reparto ni zona segura | Columnas `flex: 1` con etiqueta que crece sin tope; zona segura leída de la raíz y no del `Modal` | Cinco columnas iguales, 49 pt + indicador de inicio, etiqueta con tope 1,3, `SafeAreaProvider` dentro del `Modal` | TESTED en react-native-web; iPhone pendiente |
| V10 | La vista previa no es la del invitado | La caja escalada de 360 px; además `/vista-previa` no recibía la respuesta del invitado, así que faltaba «Busca tu enlace personal» abajo y en «Confirma y elige tu regalo» | Mismo renderizador (`/vista-previa` de seo-web, `publicSiteOrigin()`) a pantalla completa; la respuesta sale de `guestReplyLinks`, la misma función que usa `/c/{slug}` | TESTED (unitaria de paridad `preview-guest-parity.test.tsx` y e2e con los dos botones) |
| V10-b | Plantillas: «Minimalis-ta» partido en iPhone SE | Tarjeta de 77 pt de ancho a 667 pt de alto | Ancho mínimo de 116 pt para la palabra más larga, crece con el tamaño de letra | TESTED |
| — (no es falla) | Estilo muestra «Arrastra tus archivos aquí» | Solo en la web (`supportsFileDrop()`); en el teléfono no aparece | Sin cambio: no es falla del teléfono | N/A |

Textos, Secciones y Publicar se revisaron a 375 y 390, claro y oscuro: sin cortes ni solapes (`nothingCut` de la e2e).

## Comandos (2026-12-04)

| Comando | Resultado |
|---|---|
| `npx vitest run` en `packages/celebration-theme` | 27 archivos, 3872 pruebas, exit 0 |
| `npx vitest run` en `apps/seo-web` | 47 archivos, 425 pruebas, exit 0 |
| `npx vitest run` en `apps/universal` | 129 archivos, 1753 pruebas (1 omitida, preexistente), exit 0 |
| `playwright test --project=editor-nativo` (Chromium 1243, mock + seo-web local) | 7 passed, exit 0 |
| La misma e2e con el código de la base | 6 failed, 1 passed |
| Pruebas unitarias nuevas con el código de la base | 6 de 7 fallan (la de miniaturas es una guarda) |
| `tsc --noEmit` en universal, celebration-theme y seo-web | exit 0 |
| `eslint --max-warnings 0` sobre los archivos tocados | exit 0 |
| `node scripts/validate-harness.mjs` | exit 0 |

## Ronda 2 (corrección del veredicto NO LISTO de `9b19edb`)

| Comando | Resultado |
|---|---|
| `npx vitest run` en `packages/celebration-theme` | 28 archivos, 3875 pruebas, exit 0 (ronda 2; en la ronda 3 sale `cover-rows.test.tsx` con V6) |
| `npx vitest run` en `apps/seo-web` | 48 archivos, 426 pruebas, exit 0 |
| `npx vitest run` en `apps/universal` | 129 archivos, 1753 pruebas (1 omitida, preexistente), exit 0 |
| `tsc --noEmit` en celebration-theme, seo-web y universal (universal sin `.expo/types` del servidor de desarrollo, como en CI) | exit 0 |
| `eslint --max-warnings 0` sobre los `.ts/.tsx` tocados | exit 0 |
| `playwright test --project=editor-nativo` (Chromium 1243, mock + seo-web local) | 13 passed en la ronda 2; 9 en la ronda 3, sin las 4 de V6 (incluye axe sin críticos ni serios en en-US, a 375 y 390) |
| Las 8 e2e nuevas o cambiadas (V-E, V6 y en-US) con el renderizador y `/vista-previa` de antes | 8 failed |
| `preview-guest-parity.test.tsx` con `preview-receiver.tsx` de antes | 1 failed («Busca tu enlace personal» falta en la vista previa) |

Capturas: `ronda2-invitado-v6-<tamaño>-light.png` (botones y V6, antes y después) y `ronda2-en-US-<tamaño>-light.png`.
Estado final en oscuro (2026-12-05, cabeza `21d3c9e5`): `final-<tamaño>-dark-01-editor.png` (e2e `editor-nativo` con `EDITOR_SHOTS`) y `final-<tamaño>-dark-02-lugar.png` (`capturas.cjs`), con «Busca tu enlace personal» y «Ver regalos».

## No probado

- Simulador de iOS, Android y TestFlight (Linux sin Xcode): pasos en el README de evidencia.
- Teselas reales de OpenStreetMap (el proxy de la sesión las bloquea).
- Letra grande del sistema (react-native-web no la aplica).
- gitleaks (ya no está pendiente): la sesión en la nube no pudo descargar el binario, pero se corrió después con el binario oficial 8.24.3 sobre `8244469a`, tanto la correctora (linux_x64) como Claude en el Mac (darwin_arm64): `gitleaks git --log-opts="origin/chore/deploy-contabo-coolify..HEAD" .` → «4 commits scanned, no leaks found» (comentarios «## gitleaks» del PR).
