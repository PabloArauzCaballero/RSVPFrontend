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
| `vitest` de `apps/universal` completo | PASS, 125 archivos, 1697 pruebas (ronda 3) |
| `vitest` de `packages/auth` | PASS, 133 pruebas, 3 skip que ya existían |
| Pruebas nuevas | `test/organizer-provider.test.tsx` (10, incluidos el token vencido y el 401 con reintento), más casos en `auth.test.tsx`, `register-steps.test.tsx`, `navigation.test.tsx` y `packages/auth/test/guards.test.ts` |
| Recorrido en Chromium (Playwright) sobre `expo export` web | 79 PASS después (con el bloqueo del ADMIN, el 401 final y la cuenta suspendida) y 20 PASS antes. Sin desborde horizontal. axe sin críticos ni serios. Sin objetivos táctiles de menos de 44 px en las pantallas medidas. Ver `evidence/p1-organizador-proveedor/despues/walk-after.log` |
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

## Reseña, ronda 3 (FE #281)

- **El 401 final no llegaba al inicio de sesión (ALTA): corregido.** La sesión seguía abierta y la guarda real de `/login` devolvía a la persona a `/celebraciones`. Ahora la tarjeta cierra la sesión (`auth.signOut()`) y después navega. La prueba monta la guarda real (`RedirectIfSignedIn`) y el recorrido de Chromium termina en «Entra a DOne» (`despues/sesion-terminada-*.png`).
- **No todo 403 es un bloqueo (MEDIA): corregido.**
  - Solo se recuerda el 403 `…/problems/forbidden` de Identity, que para esta cuenta significa que un ADMIN revocó PROVIDER.
  - El 403 `…/problems/account-suspended` sigue el camino de sesión terminada.
  - Cualquier otro 403, por ejemplo de una regla de Kong, es un error que se puede reintentar y no queda guardado.
  - Cada caso tiene su prueba, y fallan con la tarjeta anterior.
- **Estado bloqueado compacto (BAJA):** queda un solo aviso, sin el título ni el texto que ofrecían la ficha. «Crear celebración» queda en el primer pliegue a 375x667 (`despues/organizador-bloqueado-por-admin-*.png`).

## A24 / DPA-1, opción (b) del dueño (BE #211, Identity 2.7.0)

- Con `PROVIDER_SELF_SERVICE_SIGNUP` cerrado, Identity registra al organizador solo con `PLANNER` y el enrollment responde 403 `…/problems/provider-enrollment-closed` (`code: PROVIDER_ENROLLMENT_CLOSED`).
- La tarjeta lo reconoce por el tipo o por el `code` y muestra el aviso de `auth.organizerProviderReview` (es-BO, en-US y pt-BR), sin el botón. Texto vigente desde `8ea120e5`: «Por ahora el equipo de DOne habilita las fichas de organización de eventos. Escríbenos y te avisamos cuando la tuya esté lista:», con el correo seleccionable y «Escribir a soporte». El aviso se recuerda en memoria durante la sesión de la app (ronda 5).
- **No se guarda en el dispositivo:** se termina cuando se abre el interruptor o un ADMIN aprueba. En la visita siguiente vuelve el botón. Solo el `…/forbidden` del ADMIN se sigue recordando.
- Pruebas: 2 nuevas en `apps/universal/test/organizer-provider.test.tsx`; las 2 fallan con la tarjeta anterior.
- Sin verificar: el recorrido en Chromium y en el simulador de iOS de este estado, y contra TEST con el interruptor cerrado.

## Recorrido en Chromium sobre `013ba8aa` (2026-12-02) · histórico

> **Histórico.** Describe el estado de `013ba8aa`, con el texto anterior de «en revisión». El estado vigente es el de `8ea120e5` y posteriores: las capturas de `despues/` se regeneraron ahí y la ronda 6 de la revisora lo recorrió de nuevo.

`expo export` web con el `SessionManager`, las guardas y el `api-client` reales; la API la responden rutas de Playwright (`walk.cjs.txt`). Resultado: **89 PASS, 0 FAIL** (`despues/walk-after.log`), sin desborde horizontal, sin hallazgos críticos ni serios de axe y sin controles de menos de 44 px. Cubre:
- **Interruptor cerrado** (403 `provider-enrollment-closed`, Identity 2.7.0): aviso «Tu solicitud como organizador está en revisión…», sin botón (`despues/organizador-en-revision-*.png`, a 390 y 375, claro y oscuro).
- **Bloqueo del ADMIN**: aviso con `contacto@doneapp.events` y el botón «Escribir a soporte» (`despues/organizador-bloqueado-por-admin-*.png`).
- **401 final y cuenta suspendida**: llegan a «Entra a DOne» con `returnTo=/celebraciones`, y el historial queda con 2 entradas (no se apila otro `/login`).

No verificado: TEST real con el interruptor cerrado ni el simulador de iOS.

## Reseña, ronda 5 (FE #281)

- **Textos verdaderos con el interruptor en las dos posiciones (ALTA): corregido.** En TEST y producción el valor por defecto del interruptor es `false`.
  - Registro: «Tu ficha en «Organizadores de eventos» pasa por la revisión del equipo de DOne antes de aparecer en el marketplace…». Ya no promete una cuenta de proveedor.
  - «En revisión»: «Por ahora el equipo de DOne habilita las fichas de organización de eventos. Escríbenos y te avisamos cuando la tuya esté lista:». No inventa una solicitud y trae el correo y «Escribir a soporte».
  - Se recuerda **en memoria durante la sesión de la app**: la oferta no vuelve en cada visita. Al abrir la app de nuevo se le vuelve a preguntar a Identity.
- **Género:** los textos nuevos son neutros («fichas de organización de eventos»).
- **iOS sin Mail:** el correo se muestra como texto seleccionable debajo de cada aviso (bloqueo y revisión).
- **Fronteras:** `CONTACT_EMAIL` vive en `platform/contact.ts`. `profile-screen.tsx` lo importa y lo reexporta.
- Recorrido en Chromium: 89 PASS, 0 FAIL (`despues/organizador-en-revision-*.png`).

## Lock de contratos re-fijado (H2 / PF-6), 2026-12-02

BE #211 se fusionó en `ff4eeec9`. `packages/contracts` se re-fijó ahí con `generate --ref ff4eeec9` (identity **2.7.0**, provider-catalog **3.16.0**, celebration 1.15.1). El tripwire `NotInContractYet` de `query-hooks/src/celebration/contract-conformance.ts` se sustituyó por las comprobaciones reales que él mismo describía (`TranslationStatus`, `AutoTranslatedLocale` y `CelebrationAutoTranslations` coinciden con el contrato). Resultados:
- `contracts check:generated` 8/8 y vitest de contracts 6/6;
- eslint en verde, `turbo run typecheck lint test` 69/71: los 2 restantes son la prueba de design-editor, que falló por timeouts bajo carga en paralelo y pasa 535/535 aislada (con y sin este cambio).

## Reseña, ronda 6 (FE #281, head `5a911520`): LISTO PARA FUSIONAR

- Hallazgo 1 (BAJA): se borra la reexportación muerta de `CONTACT_EMAIL` en `host/profile/profile-screen.tsx`. La constante solo vive en `platform/contact.ts`.
- Hallazgo 4 (NOTA): la sección del recorrido sobre `013ba8aa` queda marcada como histórica.
- Hallazgo 2 (BAJA), decisión del dueño: si `PROVIDER_SELF_SERVICE_SIGNUP` queda en `false` en producción, el cuerpo de la oferta (`host.organizer.enroll.body`) debería avisar de la revisión, igual que el registro. No se cambia sin esa decisión.
- Hallazgo 3 (NOTA), verificación pendiente del integrador: en iOS, «en revisión» dura lo que vive el proceso. Si se abre el interruptor, la oferta vuelve solo después de cerrar la app del todo. Si se concede `PROVIDER`, el portal aparece al renovar el token.
