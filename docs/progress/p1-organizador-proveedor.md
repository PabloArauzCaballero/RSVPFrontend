# P1 · Organizador = proveedor (frontend)

Fecha: 2026-12-01. Rama: `feat/p1-organizador-proveedor` (FE y BE). Base: `chore/deploy-contabo-coolify`.

## Decisión y problema

El dueño decidió que quien se registra con «Ayudo a organizar» (rol `PLANNER`) es un **proveedor profesional** de la categoría
`WEDDING_PLANNER` («Organizadores de eventos»). Aparece en el marketplace después de la verificación, recibe cotizaciones y además sigue
llevando las celebraciones de sus clientes. Antes quedaba como un anfitrión más: entraba a `/celebraciones` y no tenía portal de proveedor.

## Qué cambia en la app

| Superficie | Cambio |
|---|---|
| Registro (4 pasos y heredado) | La opción «Ayudo a organizar» dice, en primera persona como las otras dos, que es un servicio profesional del marketplace. Al elegirla aparece un aviso breve: «Tu cuenta será de proveedor en «Organizadores de eventos». Cuando verifiquemos tu ficha…». |
| `@rsvp/auth` | Se agregan `isOrganizer(roles)` (`PLANNER` + `PROVIDER`) y `mayBecomeOrganizerProvider(roles)` (`PLANNER` sin `PROVIDER`). `homeGroupFor` lleva al organizador al portal. Para el resto de las cuentas no cambia nada. |
| Rutas | `firstStepFor(organizador)` = `/portal/alta`. `homeFor(organizador)` = `/portal`. `destinationAfterSignIn` sigue respetando `returnTo` (por ejemplo `/celebraciones`). |
| Alta de la ficha (`/portal/alta`) | El organizador ve «Tu ficha de organizador de eventos», la categoría y su ayuda. Manda `categoryCode: WEDDING_PLANNER` (Provider Catalog 3.16.0). |
| Portal | El Resumen tiene la sección «Eventos de mis clientes» con el botón «Ver eventos de mis clientes». La navegación suma ese destino al final: en el teléfono está en «Más», así la barra no pierde Clientes ni Perfil. |
| `/celebraciones` | El organizador ve «Tu portal de proveedor» con «Ir a mi portal». Una cuenta `PLANNER` anterior a Identity 2.6.0 ve «Aparece en el marketplace como organizador». El botón llama a `POST /identity/users/me/provider-enrollment`, renueva la sesión y abre `/portal/alta`. Nadie recibe `PROVIDER` sin tocar ese botón. |
| i18n | es-BO y en-US en `common`, `host` y `portal`. pt-BR en `common` (los textos del registro). `host` y `portal` no tienen archivo pt-BR en el repo. |

## Compatibilidad y orden de despliegue

- **El BE va primero** (BE `feat/p1-organizador-proveedor`). La app publicada hoy sigue funcionando con él: prioriza `host`, así que un
  organizador nuevo entra a `/celebraciones` como hasta ahora.
- **FE con un BE anterior a Identity 2.6.0:** un `PLANNER` nuevo solo tiene `PLANNER` y sigue el camino de antes (`/onboarding/1`).
  La tarjeta de `/celebraciones` le ofrece activar la ficha. Con un Identity anterior ese endpoint no existe: el botón recibe un error y la tarjeta lo muestra
  sin salir de la pantalla. Por eso hay que desplegar el BE primero.
- Un Provider Catalog anterior a 3.16.0 ignora `categoryCode`: el proveedor se crea igual, sin categoría.

## Evidencia (2026-12-01)

| Comprobación | Resultado |
|---|---|
| `corepack yarn typecheck` (turbo, 14 paquetes de universal) | PASS |
| `eslint . --max-warnings 0` (raíz) | PASS |
| `vitest` de `apps/universal` completo | PASS, 125 archivos, 1693 pruebas, 1 skip que ya existía (tras la reseña) |
| `vitest` de `packages/auth` | PASS, 133 pruebas, 3 skip que ya existían |
| Pruebas nuevas | `test/organizer-provider.test.tsx` (10, incluidos el token vencido y el 401 con reintento), más casos en `auth.test.tsx`, `register-steps.test.tsx`, `navigation.test.tsx` y `packages/auth/test/guards.test.ts` |
| Recorrido en Chromium (Playwright) sobre `expo export` web | 69 PASS después y 20 PASS antes. Sin desborde horizontal. axe sin críticos ni serios. Sin objetivos táctiles de menos de 44 px en las pantallas medidas. Ver `evidence/p1-organizador-proveedor/despues/walk-after.log` |
| Capturas 390x844 y 375x667, claro y oscuro | `evidence/p1-organizador-proveedor/antes/` y `despues/` |

**Límite de la prueba visual:** la API del recorrido la responden rutas de Playwright (`walk.cjs.txt`). TEST
(`dev.doneapp.events`, `api-dev.doneapp.events`) no es accesible desde este entorno: el proxy de salida responde 403. Las capturas prueban
la interfaz, no la integración con el servidor real. La integración del servidor se probó en el BE contra PostgreSQL y Testcontainers reales.

## Verificación pendiente del integrador

1. Desplegar el BE de P1 en TEST (identity y provider-catalog) y después este FE.
2. En `https://dev.doneapp.events/registro`, crear una cuenta con «Ayudo a organizar». Comprobar que al terminar abre `/portal/alta`, que la
   ficha se crea en «Organizadores de eventos» y que en el admin la ficha aparece `DRAFT` con esa categoría.
3. Crear una oferta `SERVICE` en `WEDDING_PLANNER`, enviarla a verificación y comprobar que **no** aparece en `/proveedores` hasta que un
   admin la verifica, y que después sí aparece.
4. Con una cuenta `PLANNER` creada antes del despliegue: entrar y ver la tarjeta en `/celebraciones`. Tocar «Crear mi ficha de proveedor»
   y comprobar que abre `/portal/alta` y que «Más → Eventos de mis clientes» vuelve a `/celebraciones`.
5. Simulador iOS (iPhone SE de 375 pt y iPhone 15 de 390 pt), en claro y oscuro: registro paso 2 con «Ayudo a organizar», `/portal/alta`,
   Resumen del portal con «Eventos de mis clientes» y la hoja «Más». Comprobar VoiceOver en el aviso del registro (región `polite`) y en
   los botones nuevos.

## Reseña de la revisora (FE #281, 2026-12-01)

- **1 (ALTA), corregido:** `enrollAsProvider` renueva un token vencido antes del POST y, si Identity responde 401, renueva y reintenta una vez. Hay dos pruebas nuevas que fallan sin el cambio: una página abierta 20 minutos y un 401 en vuelo.
- **2 (ALTA, PF-6), pendiente:** el lock de contratos del FE se re-fija cuando se fusione BE #211. Si la conformidad de Celebration (M7) lo impide, decide el dueño.
- **4, 5 y 6 (BAJA), corregidos:**
  - La pista de PLANNER va en primera persona y el aviso es más corto.
  - En en-US las comillas son “ ”.
  - La tarjeta del organizador va primero en `/celebraciones`, visible a 375x667.
  - `clientEvents` tiene su propio icono (maletín).
  - El título «Mis celebraciones» de la pantalla de destino es del carril del anfitrión y no se cambió.
