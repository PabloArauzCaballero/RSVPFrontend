# Segunda ola · P3 · Web pública (V33, V34, V35, V36)

Fecha: 2026-12-04. Rama `fix/v-ola2-p3-web-publica` desde `chore/deploy-contabo-coolify` (`a022252e`). Seguimiento: issue FE #288.
Fichas: `docs/bugs/CATALOGO.md` › «Barrido visual 04-12» (rama `docs/v-a-barrido-visual-04-12` del BE, PR BE #219 aún abierto).

## Resultado por ID

| ID | Estado | Qué se ve ahora | Prueba |
|---|---|---|---|
| V33 | PASS (web, Chromium) | En el teléfono la cabecera muestra «Ingresar» (en-US «Sign in») junto a «Crear mi celebración»; solo «Proveedores» sale de la barra. El pie también tiene «Ingresar». Cabe en una fila desde 360 px; con letra grande o a 320 px los enlaces bajan a una segunda fila, sin scroll horizontal | `tests/web-publica-v33-v36.test.tsx` (3) y `evidence/v-ola2-p3-web-publica/cabecera-medidas.mjs` |
| V34 | WRITTEN + RUNS (Chromium con zona segura simulada); iPhone pendiente | `viewport-fit=cover` **solo en seo-web** (`layout.tsx`). Las reglas de zona segura que ya existían (barra fija de la invitación, botones fijos del RSVP) pasan a tener efecto. La cabecera suma `safe-area-inset-top`, el cuerpo los costados y el espacio bajo la barra fija suma el inset inferior. En la web de la app (`apps/universal`) **no** se activa: ahí `SafeFrame` y las barras fijas (pestañas del anfitrión, `StickyActions`) sumarían el inset inferior dos veces (revisión de FE #293). Hace falta decidir quién se encarga de ese margen; se coordina con P1 en #288 | `tests/web-publica-v33-v36.test.tsx` (2), `apps/universal/test/web-shell.test.ts` (impide `cover` en la app), `evidence/v-ola2-p3-web-publica/zona-segura-simulada.mjs` |
| V35 | PASS | La página de error de `/r/{id}` usa `?locale` del enlace y, si no hay, `Accept-Language`: en-US, pt-BR (pt-*) o es-BO. Textos pt-BR nuevos de `partner.redirect` | `tests/web-publica-v33-v36.test.tsx` (6), `packages/i18n/test/pt-br.test.ts` |
| V36 | PASS | «Ir al inicio» de «Celebración no disponible» es el mismo botón sólido de «Esta página no existe». La página sigue el idioma del navegador, portugués incluido, como su cabecera (revisión de FE #293) | `tests/web-publica-v33-v36.test.tsx` (4) |

Sin el arreglo (`git stash` de las fuentes) fallan 9 de las 12 pruebas de la primera ronda; las 3 que pasan son fronteras que ya funcionaban (es-ES → es-BO, `?locale` manda, sin cabecera → es-BO). Ronda 1 de revisión: 3 pruebas más del idioma de «Celebración no disponible»; la de pt-BR falla sin el arreglo.

## Comandos

```
corepack yarn lint                       # exit 0 · Tasks 19 successful
corepack yarn typecheck                  # exit 0 · Tasks 19 successful
corepack yarn turbo run test --filter=@rsvp/seo-web --filter=@rsvp/universal --filter=@rsvp/i18n --filter=@rsvp/celebration-theme
  @rsvp/seo-web            47 files · 436 passed
  @rsvp/i18n               7 files · 64 passed
  @rsvp/celebration-theme  27 files · 3870 passed
  @rsvp/universal          1.ª pasada: 1 failed (celebration-load-retry, plazo bajo carga en paralelo) · 2.ª pasada sola: 129 files · 1749 passed | 1 skipped (el skip ya existía)
corepack yarn harness:validate           # exit 0
next build (NEXT_DIST_DIR=.next-before y .next-after) + next start contra scripts/fixture-api.mjs
node evidence/v-ola2-p3-web-publica/capturas.mjs        # capturas antes/después 390×844
node evidence/v-ola2-p3-web-publica/cabecera-medidas.mjs  # 320/360/375/390, es-BO/en-US, letra al 130 %: overflow false en todos
node evidence/v-ola2-p3-web-publica/zona-segura-simulada.mjs   # Emulation.setSafeAreaInsetsOverride, vertical 47/34 y horizontal 47/47/21
  invitación sin insets: el botón de la barra queda 8 px sobre el borde · con insets: 34 px (una sola vez); padding-bottom del body 88 → 122 px
  inicio con insets: la cabecera baja 47 px · horizontal: los costados de la barra quedan a 67 px (20 + 47); sin scroll horizontal
  /mapa/incrustado horizontal con insets: el mapa sigue en 0,0,844×390 y el pin en el centro (422): el padding del body no mueve el mapa fijo
node evidence/v-ola2-p3-web-publica/axe.mjs             # 6 rutas × claro/oscuro × 390/768/1280: 0 violaciones críticas o serias
```

## No probado

- **iPhone real (V34):** la simulación de Chromium no reemplaza al iPhone (la web guardada en la pantalla de inicio, la barra de Safari). Pasos en el PR.
- **Web de la app (V34):** queda sin `cover` hasta decidir quién se encarga del margen inferior en web (`SafeFrame` o las barras fijas). Se coordina con P1 en #288.
- **gitleaks:** no se pudo descargar el binario en esta sesión, y el repositorio **no** tiene un check de gitleaks en CI. El diff se revisó a mano: no hay secretos ni datos personales. Comando para el Mac en el PR.
- **Backend real (TEST):** desde esta sesión no responde (código 000, bloqueado por el proxy). La lectura corta de `/r/{uuid inexistente}` queda para el Mac.
- **Capturas de referencia de Playwright (`e2e/__screenshots__`)**: son de macOS (sin sufijo `-linux`), así que no se regeneran en Linux. La cabecera y el pie cambian en todas las pantallas de seo-web. Pasos en el PR.
- **TEST**: no se modificó nada.
