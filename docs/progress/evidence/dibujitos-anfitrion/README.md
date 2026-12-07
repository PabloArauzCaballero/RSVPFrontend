# C1 · Dibujos minimalistas en las pantallas del anfitrión (2026-12-07)

Rama `feat/dibujitos-anfitrion` → `chore/deploy-contabo-coolify` (base `8fc834ec`). Pedido de Pablo del 7-12: «necesito que en la mayoría de pantallas tengamos dibujitos minimalistas; así se siente muy simplista, tanto en mobile como en web».

**Nivel:** TESTED en web (Expo web + Chromium 1243 de Linux contra el simulador de contratos `scripts/visual-mock.ts`). **No** verificado en iPhone ni Android: el dibujo nativo es el mismo `ArtSvg` (react-native-svg); falta verlo en un teléfono real (pasos en el PR). No se usó el backend real (sin Docker en este entorno): las pantallas leen datos con la forma del contrato.

## Qué cambia

Rehecho el 2026-12-07 sobre FE #316 (C2) según la decisión del integrador (issue #288): **un solo `ScreenArt`** para toda la plataforma. #316 ya está fusionado en la base (`8f7f37cc`) y esta rama lo integra con `git merge origin/chore/deploy-contabo-coolify`.

- El dibujo de cabecera es el de C2 (`packages/ui/src/screen-art.tsx` + `art-scope.tsx`): junto al título, 64 px en el teléfono y 72 px desde 960 px (ajuste del integrador, issue #288: 64 es el mínimo de escena de `identidad-visual.md` §5), y se retira ante **cualquier** otra ilustración de la página (`ArtScope` / `useArtClaimed`). C1 ya no tiene componente propio (se eliminaron `ScreenArtScope`, `useClaimScreenArt` y `SCREEN_ART_SIZES`).
- 9 escenas en `packages/ui/src/illustrations-host.ts` (catálogo: `catalogo-escenas-anfitrion.png`, claro arriba y oscuro abajo, con **todas** las escenas del grupo `host`), registradas en el índice único `ILLUSTRATIONS`. Las pantallas del anfitrión las pasan con la prop `art` de `Screen` / `CelebrationScreen` / `AccountProfileScreen`.
- **Nunca amarillo:** `ILLUSTRATION_PASTEL.host` pasa de `yellow` a `blue` (tono existente; el mismo cambio llegó con #316 y este PR suma las pruebas de sus escenas). Alcanza a toda pantalla con dibujos del grupo `host` (bienvenida, selector de celebraciones, regalos del invitado, registro, anfitrión) y a las mismas escenas del sitio público (`art--blue`; `.art--yellow` eliminada). Se quitaron `EmptyState pastel` y `authPastel`.

| Pantalla | Ruta | Escena |
|---|---|---|
| Inicio (panel de la celebración) | `/inicio` | `hostHome` |
| Lista de invitados | `/invitados` | `hostGuests` (vacía: `guestsEmpty`, azul del grupo) |
| Detalle del invitado | `/invitados/{id}` | `hostGuestCard` |
| Mis mensajes | `/invitados/mensajes` | `hostMessages` (cabecera o estado vacío) |
| Regalos del anfitrión | `/regalos` | `hostGifts` (vacía: `noGifts`, azul del grupo) |
| Proveedores para tu evento | `/evento/proveedores` | `hostVendors` (sin resultados: el estado propio) |
| Publicar (checklist) | `/publicar` | `hostChecklist` |
| Configuración | `/configuracion` | `hostSettings` |
| Perfil (cuenta) | `/perfil` | `hostAccount` |

## Capturas

`{pantalla}--{390|1280}-{claro|oscuro}--{antes|despues}.png` (390×844 a escala 2; 1280×800 a escala 1). Estados vacíos: `invitados-vacio` y `mensajes-vacio` (390, claro y oscuro). Comando:

```
MOCK_PORT=28300 npx vite-node apps/universal/scripts/visual-mock.ts
CI=1 EXPO_PUBLIC_API_URL=http://localhost:28300 EXPO_PUBLIC_DEV_ACCESS_TOKEN=<token de la puerta visual> npx expo start --web --port 8310 --clear
CHROMIUM_PATH=/opt/pw-browsers/chromium node apps/universal/scripts/evidence/c1-dibujitos-capturas.mjs http://localhost:8310 docs/progress/evidence/dibujitos-anfitrion antes|despues
```

«Antes» es la base `8fc834ec` (sin dibujos). «Después» se volvió a tomar tras integrar FE #316 ya fusionado (`8f7f37cc`, tamaño 64/72), en la cabeza de este PR.

## Medidas (`medidas-antes.json`, `medidas-despues.json`)

| | Antes | Después |
|---|---|---|
| Capturas | 40 | 40 |
| Pantallas con exactamente 1 dibujo | 4 (solo los estados vacíos) | **40 / 40** |
| Escena de cabecera decorativa (`aria-hidden` en el envoltorio y el SVG, sin nada enfocable) | — | 36 / 36 (las 4 vacías no la muestran: la cede al estado vacío) |
| Tamaño de la escena | — | **64 px en 390 (18 de 18), 72 px en 1280 (18 de 18)**, junto al título |
| Acción principal fija dentro de 390×844 | 14 / 14 | **14 / 14** |
| Desborde horizontal | 0 | 0 |
| axe críticos/serios (wcag2a/aa, 21a/aa) | 0 | 0 |
| Errores de página | 0 | 0 |

## Pruebas (cabeza del PR)

| Comando | Resultado |
|---|---|
| `yarn typecheck` | exit 0 (19 de 19 tareas) |
| `yarn lint:code` | exit 0 |
| `yarn workspace @rsvp/ui test` | 29 archivos, 661 passed (incluye «never yellow» en `identity.test.tsx`: ningún grupo amarillo y ninguna escena pinta un hex amarillo de `tones`, en claro y oscuro, con caso negativo) |
| `yarn workspace @rsvp/universal test` | 154 archivos, 2138 passed, 1 skipped (preexistente: `invitation-email-contract` necesita el contrato publicado del backend). `test/c1-host-art.test.tsx` recorre todas las escenas |
| `yarn workspace @rsvp/seo-web test` | 57 archivos, 491 passed (`landing-art.test.tsx`: ninguna `art--yellow`) |

## Puerta visual (referencias de macOS)

Corrida en Linux como indicio (Chromium 1243, `CHROMIUM_PATH=/opt/pw-browsers/chromium VISUAL_REUSE_SERVERS=1 npx playwright test --project authed --project authed-dark -g "host-(resumen|invitados|regalos|publicar|configuracion) "`): **25 de 25 difieren**, entre 2 % y 6 % de píxeles. La imagen de diferencia de `host-configuracion-390` muestra el dibujo nuevo y la intro que baja una línea; el resto son matices de la fuente de Linux contra referencias de macOS. Según `rsvp-frontend-visual-proof`, las referencias sin sufijo **solo se regeneran en macOS**: no se tocaron aquí. Pendiente para Claude en el Mac (pantallas afectadas, todas por el dibujo):

`host-resumen`, `host-invitados`, `host-regalos`, `host-publicar`, `host-configuracion` (390/768/1440 y oscuro 390/1440) y `host-resumen-proveedores` (390/768/1440, la segunda foto de Inicio se desplaza).

## Lo no cubierto

- iPhone y Android reales (VoiceOver/TalkBack, tamaño en el teléfono): pasos en el PR.
- Backend real: no hay Docker en este entorno. El cambio no toca datos ni contratos.
- Bienvenida y selector de celebraciones no tienen captura propia (el simulador con sesión redirige la bienvenida y el selector con datos no muestra dibujo); el cambio de pastel se ve en el catálogo y lo cubren las pruebas.

## Reversión

Revertir los commits del PR (el merge con `git revert -m 1`). `art` es una prop opcional; sin ella la pantalla queda como antes. El pastel vuelve con el revert.
