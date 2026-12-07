> **Base real: `chore/deploy-contabo-coolify` en `8f7f37cc`, con FE #316 ya fusionado.** Esta rama integra esa base con `git merge` (sin rebase). `git diff --stat 8f7f37cc...HEAD`: 104 archivos, todos de C1: las 9 escenas del anfitrión (`illustrations-host.ts` y su registro en `illustrations.ts`), su uso en las pantallas del anfitrión (11 archivos de `apps/universal/src`), las pruebas `identity.test.tsx` («never yellow») y `c1-host-art.test.tsx`, el guion de capturas, la evidencia y docs (`identidad-visual.md`, `primitives.md`, `DECISIONS.md`). El pastel azul, la retirada de los parches del amarillo, `auth-ui.tsx`, `globals.css`, el sitio (`seo-web`) y las pruebas `landing-art` y `welcome` **no están en este diff: ya fusionado con #316 (8f7f37cc)**.

## Qué cambia y por qué

Carril **C1 (diseño, anfitrión)**, pedido de Pablo del 7-12: «necesito que en la mayoría de pantallas tengamos dibujitos minimalistas; así se siente muy simplista, tanto en mobile como en web». Rehecho según la **decisión del integrador** del 2026-12-07 ([issue #288](https://github.com/PabloArauzCaballero/RSVPFrontend/issues/288#issuecomment-7474426135)) y su **ajuste de tamaño** ([64/72 px](https://github.com/PabloArauzCaballero/RSVPFrontend/issues/288#issuecomment-7474471028)).

- **Un solo dibujo de cabecera para toda la plataforma: el de FE #316 (ya fusionado con #316, 8f7f37cc).** `ScreenArt` + `ArtScope` / `useArtClaimed` (`packages/ui/src/screen-art.tsx`, `art-scope.tsx`), **junto al título** (`headRow`), **64 px en el teléfono y 72 px desde 960 px**, y oculto ante **cualquier** otra ilustración de la página. Este diff no toca esos archivos ni trae componente propio (la primera versión de C1, con `ScreenArtScope` / `useClaimScreenArt`, se descartó antes de integrar #316).
- **9 escenas del anfitrión** en `packages/ui/src/illustrations-host.ts` (nuevo; `HOST_SET`, importa `illustration-kit.ts` como `illustrations-guest.ts`), registradas en el índice único `ILLUSTRATIONS` (`illustrations.ts`: import, tipo `HostIllustrationName`, `HOST_SET_GROUPS` y dos comentarios). Construcción DOne/Cuotea: disco de piedra, sombra de contacto, figura de tinta y **una** pieza pastel. Sin texto, caras, degradados ni URLs de imagen.
- **Uso en las pantallas del anfitrión** con la prop `art` de `Screen` (de #316): `CelebrationScreen` (`gate.tsx`) la recibe y la pasa, y la usan inicio, invitados, ficha del invitado, mensajes, regalos, proveedores, publicar y configuración; `AccountProfileScreen` (`account/profile/profile-screen.tsx`) la pasa solo para el anfitrión.
- **Nunca amarillo: solo pruebas.** El pastel azul del grupo `host` (`ILLUSTRATION_PASTEL.host = 'blue'`) y la retirada de los parches que tapaban el amarillo (`authPastel` en `auth-ui.tsx`, `EmptyState pastel`, `.art--yellow` en `globals.css` y el sitio) ya fusionado con #316 (8f7f37cc); este diff no cambia esa línea (en el diff es contexto). C1 suma en `packages/ui/src/identity.test.tsx` el bloque «never yellow» (ningún grupo amarillo, ninguna de las escenas pinta un hex amarillo de `tones` en claro ni en oscuro, y un caso negativo con `pastel="yellow"`), cambia la prueba de paleta de `'yellow'` a `'blue'`, y agrega `apps/universal/test/c1-host-art.test.tsx` (una escena por pantalla, decorativa, cede ante el estado vacío).
- **Decorativa:** `aria-hidden`, `accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`, `pointerEvents="none"`, sin foco. Sin animación.
- **Docs:** entrada nueva de C1 en `docs/progress/DECISIONS.md`; `identidad-visual.md` §7b (escenas del anfitrión) y `primitives.md` al día.

### Pantallas

| Pantalla | Ruta | Escena |
|---|---|---|
| Inicio (panel de la celebración) | `/inicio` | `hostHome`: torta, piso de arriba pastel |
| Lista de invitados | `/invitados` | `hostGuests` (vacía: `guestsEmpty`, azul del grupo) |
| Detalle del invitado | `/invitados/{id}` | `hostGuestCard`: la silla con el cojín pastel |
| Mis mensajes | `/invitados/mensajes` | `hostMessages` (cabecera, o el estado vacío) |
| Regalos del anfitrión | `/regalos` | `hostGifts` (vacía: `noGifts`, azul del grupo) |
| Proveedores para tu evento | `/evento/proveedores` | `hostVendors`: fachada con toldo pastel |
| Publicar (checklist) | `/publicar` | `hostChecklist`: portapapeles con el sello |
| Configuración | `/configuracion` | `hostSettings`: deslizadores |
| Perfil (cuenta) | `/perfil` | `hostAccount`: credencial, sin cara |

### Catálogo: todas las escenas del grupo anfitrión (claro arriba, oscuro abajo), ninguna amarilla

<img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/catalogo-escenas-anfitrion.png?raw=true" width="760">

### Antes = 8fc834ec (antes de #316); después = cabeza `a7e9d83a` (64 px a 390 y 72 px a 1280), 390×844 y 1280×800

«Antes» se capturó en `8fc834ec`, antes de que #316 entrara en la base: por eso ahí se ve el amarillo y no hay dibujo de cabecera. El paso de amarillo a azul lo trajo #316 (ya fusionado, 8f7f37cc); lo que aporta este PR es pasar de **sin dibujo** a **con la escena del anfitrión**. No se repitieron las capturas contra `8f7f37cc`.

| Pantalla | Antes 390 claro | Después 390 claro | Después 390 oscuro | Después 1280 claro y oscuro |
|---|---|---|---|---|
| inicio | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/inicio--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/inicio--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/inicio--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/inicio--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/inicio--1280-oscuro--despues.png?raw=true" width="150"> |
| invitados | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados--1280-oscuro--despues.png?raw=true" width="150"> |
| invitados-vacio | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados-vacio--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados-vacio--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitados-vacio--390-oscuro--despues.png?raw=true" width="150"> |  |
| invitado-ficha | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitado-ficha--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitado-ficha--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitado-ficha--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitado-ficha--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/invitado-ficha--1280-oscuro--despues.png?raw=true" width="150"> |
| mensajes | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes--1280-oscuro--despues.png?raw=true" width="150"> |
| mensajes-vacio | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes-vacio--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes-vacio--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/mensajes-vacio--390-oscuro--despues.png?raw=true" width="150"> |  |
| regalos | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/regalos--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/regalos--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/regalos--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/regalos--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/regalos--1280-oscuro--despues.png?raw=true" width="150"> |
| proveedores | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/proveedores--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/proveedores--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/proveedores--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/proveedores--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/proveedores--1280-oscuro--despues.png?raw=true" width="150"> |
| publicar | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/publicar--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/publicar--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/publicar--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/publicar--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/publicar--1280-oscuro--despues.png?raw=true" width="150"> |
| configuracion | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/configuracion--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/configuracion--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/configuracion--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/configuracion--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/configuracion--1280-oscuro--despues.png?raw=true" width="150"> |
| perfil | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/perfil--390-claro--antes.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/perfil--390-claro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/perfil--390-oscuro--despues.png?raw=true" width="150"> | <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/perfil--1280-claro--despues.png?raw=true" width="150"> <img src="https://github.com/PabloArauzCaballero/RSVPFrontend/blob/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion/perfil--1280-oscuro--despues.png?raw=true" width="150"> |

Todas las capturas y las medidas: [docs/progress/evidence/dibujitos-anfitrion/](https://github.com/PabloArauzCaballero/RSVPFrontend/tree/a7e9d83a29d9bcae919adc40955c130181709dbc/docs/progress/evidence/dibujitos-anfitrion).

## Causa raíz y solución de largo plazo

- **Causa raíz:** las pantallas del anfitrión solo tenían ilustración en los estados vacíos; no había escenas propias del anfitrión. (El pastel amarillo del grupo `host` ya lo corrigió #316 en su origen.)
- **Por qué es definitiva:** las escenas usan el único componente de cabecera de la plataforma (el de #316, con `ArtScope`: una ilustración por pantalla por construcción), sin componente ni parche propio. Una pantalla nueva del anfitrión solo pasa `art`.
- **10× carga/datos/usuarios:** SVG en línea de 5 a 7 trazos; ningún pedido de red ni imagen.
- **Cómo se observa un fallo:** `packages/ui/src/identity.test.tsx` › «never yellow» falla si un grupo o una escena vuelve a pintar amarillo (con caso negativo); `apps/universal/test/c1-host-art.test.tsx` falla si una pantalla pierde su escena, si aparecen dos dibujos o si deja de ser decorativa. Lo mantiene el dueño de `packages/ui`.
- **Prueba nueva que habría detectado el problema:** las dos citadas. (`apps/seo-web/tests/landing-art.test.tsx` es de #316, no de este diff.)

## Evidencia de regresión

Fecha: 2026-12-07, cabeza `a7e9d83a` (merge `07c35851` de `origin/chore/deploy-contabo-coolify` con #316 fusionado `8f7f37cc` + evidencia nueva), Linux. **El código corresponde a `a7e9d83a`** y no cambió desde entonces; las docs (`DECISIONS.md`, `README.md` de la evidencia y este cuerpo) corresponden a la cabeza actual del PR.

```
yarn typecheck                          exit 0 (19 de 19 tareas)
yarn lint:code                          exit 0
yarn harness:validate                   «28 carriles, 61 skills y recarga por prompt válidos»
yarn workspace @rsvp/ui test            29 archivos, 661 passed
yarn workspace @rsvp/universal test     154 archivos, 2138 passed, 1 skipped (preexistente: invitation-email-contract
                                        corre solo con el contrato publicado del backend)
yarn workspace @rsvp/seo-web test       57 archivos, 491 passed
gitleaks 8.24.3 git --log-opts=fa2e0044..HEAD     8 commits, no leaks found
git diff --check origin/chore/deploy-contabo-coolify..HEAD   limpio; sin .only/.skip, eslint-disable, @ts-ignore ni TODO
```

**Playwright con Chromium contra el simulador de contratos** (`scripts/visual-mock.ts` + Expo web con sesión; `apps/universal/scripts/evidence/c1-dibujitos-capturas.mjs`), 40 capturas por fase, «después» tomadas de nuevo en esta cabeza:

| | Antes | Después |
|---|---|---|
| Pantallas con exactamente 1 dibujo | 4 de 40 (solo los vacíos) | **40 de 40** |
| Escena de cabecera decorativa (aria-hidden, nada enfocable) | — | 36 de 36 (las 4 vacías la ceden al estado vacío) |
| Tamaño y lugar | — | **64 px en 390 (18 de 18) y 72 px en 1280 (18 de 18)**, junto al título |
| Acción principal fija dentro de 390×844 | 14 de 14 | **14 de 14** |
| Desborde horizontal | 0 | 0 |
| axe críticos/serios (wcag2a/aa, 21a/aa) | 0 | 0 |

**Puerta visual (referencias de macOS):** no se regeneraron aquí (`rsvp-frontend-visual-proof`: solo en macOS). Pendiente para Claude en el Mac (#316 ya está fusionado):

```
CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --trace off
# mirar cada diff; si solo cambia el dibujo de cabecera del anfitrión:
... test:visual -g "host-resumen |host-invitados |host-regalos |host-publicar |host-configuracion " --update-snapshots
```
Afectadas por C1: `host-resumen`, `host-invitados`, `host-regalos`, `host-publicar`, `host-configuracion` (390/768/1440 y oscuro 390/1440) y `host-resumen-proveedores`. Las que cambian por el pastel azul (bienvenida, selector de celebraciones, regalos del invitado, registro) son de #316 y se regeneran aparte, no en este PR.

- [x] Revisé el diff completo: sin artefactos, secretos, datos personales ni archivos ajenos al propósito.
- [x] Lint, typecheck, `harness:validate` y gitleaks pasan (código de salida 0). Sin contratos tocados.
- [x] Pruebas del área y de los vecinos pasan (ui, universal y seo-web completas).
- [ ] Probé contra el backend real: **no**. Docker está prohibido en este entorno; se usó el simulador de contratos. El cambio no toca datos, contratos ni pedidos.
- [x] Casos negativos y de frontera: estado vacío (la escena se aparta), sin plantillas, sin resultados de proveedores, escena forzada a amarillo (la prueba la detecta).
- [ ] Frontend: 390 y 1280 en claro y oscuro con axe; **falta** 768 (solo en la puerta visual), en-US (los textos no cambian) y la comparación visual en macOS.
- [x] Sin cambios de contrato ni migraciones.
- [x] No debilité aserciones: este diff solo agrega pruebas (`identity.test.tsx` «never yellow» con caso negativo, `c1-host-art.test.tsx`) y en la prueba de paleta usa `'blue'` en vez de `'yellow'` con las mismas aserciones. `landing-art` y `welcome` no están en este diff (ya fusionado con #316, 8f7f37cc). Sin skip/only, ignores ni TODO.
- [x] Evidencia en `docs/progress/evidence/dibujitos-anfitrion/README.md` y decisión en `docs/progress/DECISIONS.md`; nivel declarado: **TESTED en web**, no verificado en teléfono.

## Reversión

Revertir el merge de este PR en la base con `git revert -m 1 <merge>`: deja #316 intacto (ya fusionado antes). `art` es opcional: sin ella cada pantalla queda como antes; el pastel azul viene de #316, así que no vuelve a amarillo. No hay datos ni consumidores que revertir.

## Lista específica del carril (previa a esta puerta)

## Carril y alcance

- Carril **C1 (diseño, anfitrión)**. Usa el componente de C2 (FE #316). **Dependencia: #316 ya fusionado (8f7f37cc).**
- Pantallas: las de la tabla de arriba (iOS, Android y web, `apps/universal`). No toca `apps/seo-web`.
- Catálogo: el hallazgo del amarillo y las filas C1 se registran en **PabloArauzCaballero/RSVPBackend#268** (contra `bugs/catalogo`): C1-1, C1-2 y C1-3. PF: ninguno (regla de estilo de Pablo).

### Evidencia obligatoria

- [x] Apliqué `AGENTS.md`, `docs/engineering/convenciones.md` y el catálogo de `bugs/catalogo` (leído antes de escribir; ningún PF afectado).
- [x] Apliqué `rsvp-frontend-visual-proof` (capturas nuevas, axe, puerta de macOS pendiente).
- [x] Apliqué `rsvp-evidence`, `rsvp-accessible-states` (decorativo oculto, sin foco, estados vacíos) y `rsvp-motion-design` (decisión: **sin animación**).
- [x] Estados verificados: cargado, vacío (invitados y mensajes), sin resultados (proveedores, en prueba), sin celebración/archivada (`gate.tsx`).
- [x] i18n: no hay textos nuevos. Claro y oscuro revisados.
- [x] Distinguí evidencia web de iOS/Android: el teléfono queda pendiente.

## Preguntas para Pablo

1. Las 9 escenas heredan el pastel **azul** del anfitrión que fijó #316. Si prefieres otro de los existentes (verde, gris o rojo), es un solo valor en `ILLUSTRATION_PASTEL`, fuera de este PR.

## Cómo probarlo en el iPhone (Claude en el Mac)

1. `git fetch origin feat/dibujitos-anfitrion && git checkout feat/dibujitos-anfitrion && yarn install`.
2. Construir la app de desarrollo en el iPhone (`docs/runbooks/releases.md`; con Expo: `cd apps/universal && npx expo run:ios --device`) apuntando al backend de TEST.
3. Entrar como anfitrión con una celebración que tenga invitados y regalos.
4. Recorrer **Inicio, Invitados, un invitado, «Mis mensajes», Regalos, Proveedores, Publicar, Configuración y Perfil**. En cada una: un dibujo pequeño (64 px) a la derecha del título, junto al «⋯», y el botón principal entero abajo.
5. **Modo oscuro**: repetir dos o tres pantallas; tinta clara, pastel azul o verde, nada amarillo.
6. **VoiceOver**: deslizar por la cabecera de dos pantallas; lee el título y la frase, **nunca** el dibujo, y el dibujo no recibe foco.
7. Celebración sin invitados (o «Mis mensajes» sin plantillas propias): solo aparece el dibujo del estado vacío.
8. Correr la puerta visual (comando de arriba), revisar cada diff y regenerar solo las afectadas; pegar el resumen aquí.

## LISTO PARA REVISIÓN

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01PRq4RjmLDMvJvDvhbDxCrd
