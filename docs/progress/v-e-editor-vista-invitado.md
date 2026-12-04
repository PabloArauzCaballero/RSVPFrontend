# V-E · «Tu invitación» en el editor del teléfono (V5–V10)

Carril V-E del plan visual 04-12. Rama `fix/v-e-editor-vista-invitado`, base `chore/deploy-contabo-coolify` (`a022252e`).
Evidencia visual y pasos en iPhone: [`evidence/v-e-editor-vista-invitado/`](evidence/v-e-editor-vista-invitado/README.md).

## Fallas y estado

| ID | Falla (captura de Pablo, build 31+) | Causa en el código | Cambio | Estado |
|---|---|---|---|---|
| V5 | Portada cortada arriba, marco recortado | La invitación iba dentro de `PreviewFrame`: caja de 360 px, borde, esquinas redondeadas y `overflow: hidden`, con margen alrededor | Vista previa de borde a borde (`DesignLivePreview fill`), sin marco | TESTED en react-native-web; iPhone pendiente |
| V6 | Hueco grande bajo el adorno | **Sin confirmar en iPhone.** La portada se dibujaba en una caja de 360 px escalada y de alto calculado aparte (`fitHeight`), no al ancho y alto del teléfono. En Chrome no se reprodujo un hueco con las plantillas probadas | Misma página al ancho real, sin escala. Si queda un espacio, es el que la plantilla tiene también para el invitado | PARTIAL: falta mirarlo en iPhone con la plantilla de la captura |
| V7 | «Ver regalos» tapa la tarjeta del lugar dentro del marco | Los botones fijos de la página se dibujaban dentro de la caja enmarcada | Los botones quedan en el borde inferior de la vista previa, como en el teléfono; la página reserva su alto al final (e2e) | TESTED |
| V8 | El lugar no muestra mapa con pin | La invitación deja el mapa detrás de «Ver mapa» (privacidad) | Las vistas previas de los editores piden `maps: "open"`: mapa OSM con pin, «Cómo llegar» (indicaciones de openstreetmap.org) y «Copiar dirección». El invitado no cambia | TESTED |
| V9 | Barra inferior apretada, sin reparto ni zona segura | Columnas `flex: 1` con etiqueta que crece sin tope; zona segura leída de la raíz y no del `Modal` | Cinco columnas iguales, 49 pt + indicador de inicio, etiqueta con tope 1,3, `SafeAreaProvider` dentro del `Modal` | TESTED en react-native-web; iPhone pendiente |
| V10 | La vista previa no es la del invitado | La caja escalada de 360 px | Mismo renderizador (`/vista-previa` de seo-web, `publicSiteOrigin()`) a pantalla completa con desplazamiento | TESTED |
| V-E extra 1 | Plantillas: «Minimalis-ta» partido en iPhone SE | Tarjeta de 77 pt de ancho a 667 pt de alto | Ancho mínimo de 116 pt para la palabra más larga, crece con el tamaño de letra | TESTED |
| V-E extra 2 | Estilo muestra «Arrastra tus archivos aquí» | Solo en la web (`supportsFileDrop()`); en el teléfono no aparece | Sin cambio: no es falla del teléfono | N/A |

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

## No probado

- Simulador de iOS, Android y TestFlight (Linux sin Xcode): pasos en el README de evidencia.
- Teselas reales de OpenStreetMap (el proxy de la sesión las bloquea).
- Letra grande del sistema (react-native-web no la aplica).
- gitleaks (no instalado en la sesión).
