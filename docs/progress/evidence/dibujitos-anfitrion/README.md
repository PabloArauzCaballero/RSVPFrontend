# C1 · Dibujos minimalistas en las pantallas del anfitrión (2026-12-07)

Rama `feat/dibujitos-anfitrion` → `chore/deploy-contabo-coolify` (base `8fc834ec`). Pedido de Pablo del 7-12: «necesito que en la mayoría de pantallas tengamos dibujitos minimalistas; así se siente muy simplista, tanto en mobile como en web».

**Nivel:** TESTED en web (Expo web + Chromium 1243 de Linux contra el simulador de contratos `scripts/visual-mock.ts`). **No** verificado en iPhone ni Android: el dibujo nativo es el mismo `ArtSvg` (react-native-svg) y `screen-art.native.test.tsx` comprueba las props de accesibilidad nativas, pero falta verlo en un teléfono real (pasos en el PR). No se usó el backend real (sin Docker en este entorno): las pantallas leen datos con la forma del contrato.

## Qué cambia

- 9 escenas nuevas en `packages/ui/src/illustrations-host.ts` (catálogo: `catalogo-escenas-anfitrion.png`, claro arriba y oscuro abajo), registradas en el índice único `ILLUSTRATIONS`. Construcción DOne/Cuotea; una sola pieza pastel; **ninguna amarilla** (grupos `guest` azul y `provider` verde).
- `ScreenArt` + `ScreenArtScope` (`packages/ui/src/screen-art.tsx`) y la prop `art` de `Screen` / `CelebrationScreen` / `AccountProfileScreen`: la escena va al final de la intro, 64 px en el teléfono y 72 px desde 960 px. Si la pantalla muestra un `EmptyState`, se aparta: una ilustración por pantalla.
- `EmptyState pastel`: los estados vacíos de las pantallas C1 que usaban un dibujo del grupo `host` (amarillo) pasan azul o verde. «Mis mensajes» vacío deja la mesa de invitados (`guestsEmpty`) y usa `hostMessages`.

| Pantalla | Ruta | Escena |
|---|---|---|
| Inicio (panel de la celebración) | `/inicio` | `hostHome` |
| Lista de invitados | `/invitados` | `hostGuests` (vacía: `guestsEmpty` en azul) |
| Detalle del invitado | `/invitados/{id}` | `hostGuestCard` |
| Mis mensajes | `/invitados/mensajes` | `hostMessages` (cabecera o estado vacío) |
| Regalos del anfitrión | `/regalos` | `hostGifts` (vacía: `noGifts` en verde) |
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

«Antes» se tomó con los cambios de código guardados aparte (`git stash`) y Expo reiniciado (con `CI=1` Metro no observa archivos).

## Medidas (`medidas-antes.json`, `medidas-despues.json`)

| | Antes | Después |
|---|---|---|
| Capturas | 40 | 40 |
| Pantallas con exactamente 1 dibujo | 4 (solo los estados vacíos) | **40 / 40** |
| Escena de cabecera decorativa (`aria-hidden` en el envoltorio y el SVG, sin nada enfocable) | — | 36 / 36 (las 4 vacías no la muestran: la cede al `EmptyState`) |
| Acción principal fija dentro de 390×844 | 16 / 16 | **16 / 16** |
| Desborde horizontal | 0 | 0 |
| axe críticos/serios (wcag2a/aa, 21a/aa) | 0 | 0 |
| Errores de página | 0 | 0 |

La escena ocupa y = 136–244 px en el teléfono (cabecera) y 120–252 px en 1280. En el teléfono puede pasar la intro a una línea más (≈ +26 px); la acción fija no se mueve porque está anclada abajo.

## Pruebas

| Comando | Resultado |
|---|---|
| `yarn typecheck` | exit 0 (19 tareas) |
| `yarn lint:code` | exit 0 |
| `yarn workspace @rsvp/ui test` | 487 passed (nuevas: `screen-art.test.tsx` 15, `screen-art.native.test.tsx` 1; `identity*.test.tsx` recorren las 9 escenas: gramática de escena, una sola pieza pastel, solo tokens) |
| `yarn workspace @rsvp/universal test` | 2052 passed, 1 skipped (preexistente: `invitation-email-contract` necesita el contrato publicado del backend). Nueva: `test/c1-host-art.test.tsx` (19) |
| `gitleaks git --log-opts=origin/chore/deploy-contabo-coolify..HEAD` | ver el PR |

## Puerta visual (referencias de macOS)

Corrida en Linux como indicio (Chromium 1243, `CHROMIUM_PATH=/opt/pw-browsers/chromium VISUAL_REUSE_SERVERS=1 npx playwright test --project authed --project authed-dark -g "host-(resumen|invitados|regalos|publicar|configuracion) "`): **25 de 25 difieren**, entre 2 % y 6 % de píxeles. La imagen de diferencia de `host-configuracion-390` muestra el dibujo nuevo y la intro que baja una línea; el resto son matices de la fuente de Linux contra referencias de macOS. Según `rsvp-frontend-visual-proof`, las referencias sin sufijo **solo se regeneran en macOS**: no se tocaron aquí. Pendiente para Claude en el Mac (pantallas afectadas, todas por el dibujo):

`host-resumen`, `host-invitados`, `host-regalos`, `host-publicar`, `host-configuracion` (390/768/1440 y oscuro 390/1440) y `host-resumen-proveedores` (390/768/1440, la segunda foto de Inicio se desplaza).

## Lo no cubierto

- iPhone y Android reales (VoiceOver/TalkBack, tamaño en el teléfono): pasos en el PR.
- Backend real: no hay Docker en este entorno. El cambio no toca datos ni contratos.
- El grupo `host` sigue siendo amarillo para pantallas fuera de C1 (invitado, bienvenida, selector de celebraciones): decisión de Pablo (ver el PR).

## Reversión

Revertir el commit del PR. `art` y `pastel` son props opcionales; sin ellas todo queda como antes.
