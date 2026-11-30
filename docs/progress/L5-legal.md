# L5 · Política de privacidad y Términos de uso (E8)

Rama `fix/l5-legal`, base `chore/deploy-contabo-coolify`. Fecha: 2026-11-30. Bug del catálogo: B6 (PF-10).

## Qué cambió

- `packages/i18n/locales/{es-BO,en-US}/legal.ts`: los dos textos se reescribieron completos a partir de lo que hace el código (FE y BE en la rama base). La privacidad tiene 15 secciones y los términos 21. Están en español de tú y tienen su versión en-US. No existe catálogo pt-BR en la base, así que no hay versión pt-BR.
- `packages/i18n/src/legal-content.ts`:
  - nuevo orden de secciones (cada nombre es también el ancla);
  - subtítulos `### ` dentro de una sección;
  - `isDraftLegalVersion` compartido por las dos superficies;
  - `legalPlaceholders` y `legalSegments` para encontrar y resaltar los datos legales que faltan.
- `apps/seo-web/components/legal-document.tsx` y `globals.css`:
  - índice numerado con anclas (en dos columnas desde 768 px) y secciones numeradas;
  - subtítulos `h3` y marcadores `[…]` resaltados con `<mark>`;
  - línea de versión y vigencia, «Volver al índice» y un interlineado de 1,7.
- `apps/universal/src/legal/legal-screen.tsx`, la misma página en la app (web, iOS y Android):
  - el índice salta a cada sección: desplaza la pantalla y lleva el foco del lector de pantalla al título;
  - no anima si la persona pidió movimiento reducido;
  - subtítulos, marcadores resaltados, aviso de borrador con el color de advertencia (antes usaba el de peligro) y «Volver al índice».
- `apps/universal/src/platform/move-focus*.ts`: nueva opción `preventScroll`, opcional y aditiva, para que el desplazamiento propio del índice no se corte en la web.
- Los enlaces del registro, el perfil, el formulario de RSVP y el pie del sitio ya apuntaban a `/privacidad` y `/terminos`; se comprobó que siguen así.

## Versión

`2026-11-30-borrador`. El texto tiene marcadores y no lo revisó un abogado, así que las dos superficies muestran el aviso de borrador y seo-web lo sirve con `noindex`. Una prueba impide publicar una versión sin `-borrador` mientras quede un marcador. Esa versión es la que se envía a Identity al registrarse (`termsVersion`; el BE solo exige `[A-Za-z0-9._-]{1,64}`).

## Evidencia (2026-11-30, sandbox en la nube)

| Comprobación | Comando | Resultado |
|---|---|---|
| ESLint | `yarn eslint . --max-warnings 0` | exit 0 |
| Lint, typecheck y pruebas | `yarn turbo run lint typecheck test --filter=@rsvp/i18n --filter=@rsvp/seo-web --filter=@rsvp/universal --force` | exit 0. i18n 36/36, universal 1593 (1 skip que ya estaba en la base), seo-web 412/412 |
| Build de seo-web | `yarn next build` | exit 0 |
| Harness | `yarn harness:validate` | exit 0 |
| axe (WCAG 2.2 AA) | Chromium a 360 px: `/privacidad` y `/terminos` en seo-web (`next dev`) y en la app web (`expo start --web`), claro y oscuro, es-BO y en-US | 0 críticas y 0 serias en las 16 combinaciones |
| Salto del índice en la app web | Playwright | la sección queda 16 px bajo el borde superior, con y sin movimiento reducido. El foco queda en el título («9. Tus derechos y cómo ejercerlos») |
| Desborde horizontal | 1280 px | `scrollWidth` = 1280 |

Las capturas de antes y después están en `docs/progress/evidence/l5-legal/`.

Nota: `src/push/lifecycle.tsx(73)` falla en typecheck solo cuando existe `apps/universal/.expo/types` (lo genera `expo start` y git lo ignora). Con el árbol limpio, el typecheck da 0 errores. No tiene relación con este cambio.

## Lo que no se probó

- iOS y Android reales: el sandbox no tiene macOS, Xcode ni emulador. La pantalla nativa solo se vio en la web (react-native-web). En nativo, el salto usa `ScrollView.scrollTo` y `AccessibilityInfo.setAccessibilityFocus`.
- TEST (`dev.doneapp.events`, `invita-dev.doneapp.events`): el proxy de esta sesión responde 403, así que no hubo recorrido contra el despliegue ni contra el backend real. Las páginas legales no llaman al backend.
- La revisión de un abogado boliviano: queda pendiente (P6, Pablo).

## Datos que se tomaron del dueño y no del código

- La región del alojamiento (Francia): el código solo muestra Contabo.
- La traducción automática propia en el servidor: L3 (BE #207) todavía no está fusionado.
