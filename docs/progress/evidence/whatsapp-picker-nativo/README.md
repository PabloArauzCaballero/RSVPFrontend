# fix/whatsapp-picker-nativo · «Mensaje para …» en el iPhone

Fecha: 2026-12-07. Rama `fix/whatsapp-picker-nativo` sobre `chore/deploy-contabo-coolify` (`8fc834ec`, el commit de la build 38).
Backend relacionado: RSVPBackend #264 `fix/whatsapp-preview` (guest-rsvp 1.17.1), fusionado en `chore/deploy-contabo-coolify` el 2026-12-07.

## Lo que Pablo vio (TestFlight build 38) y la causa de cada punto

| # | Síntoma | Causa |
|---|---|---|
| 1 | El círculo del radio arriba y el nombre debajo; «POR DEFECTO» suelto entre opciones | La app compila JSX con NativeWind (`jsxImportSource: 'nativewind'`). En iOS y Android, react-native-css-interop 0.2.7 copia el estilo en línea de un `Pressable` con `{ ...declaration }` (`node_modules/react-native-css-interop/dist/runtime/native/native-interop.js`, `applyRules`): una función de estilo (`style={({ pressed }) => …}`) queda en `{}`. La opción pierde fila, borde, relleno y alto. La web conserva la función, por eso solo pasa en el teléfono. El commit `0b3dded6` ya lo había visto y corregido solo en `PressFeedback`. |
| 2 | «Editar este mensaje», «Confirmar de nuevo» y «Cerrar» con el ícono arriba, sin forma de botón | La misma causa en `SheetButton` (`src/platform/whatsapp-fallback.tsx`). |
| 3 | «¡Hola Pablo! Te invito a. Confirma tu asistencia aquí:» | `GuestWhatsappPicker` pasaba `values={{ nombre }}` y la cola `values={{}}`. |
| 4 | «Revisa tu conexión» | Todo fallo del preview mostraba el mismo texto. El backend responde un 503 anónimo cuando WhatsApp no está configurado (sin `GUEST_INVITATION_LINK_KEY` o sin `PUBLIC_WEB_ORIGIN`). Dato de Pablo (2026-12-07): en el servidor real `GUEST_INVITATION_LINK_KEY` está vacía desde 2026-11-29, lo que explica el 503; Pablo la carga en Coolify (`guest-rsvp-service`). Yo no leí la respuesta de api-dev (sin token). Un 401 sin token no prueba nada: `…/whatsapp/nope` también da 401, porque Kong autentica antes. Con RSVPBackend #264 (fusionado el 2026-12-07) la ventana dice «todavía no está activado en este servidor». |
| 5 | Texto editado con palabras extra | Ya funcionaba: se envía como `text` con sus `{variables}` y el servidor lo confirma. Ahora queda una prueba que lo fija. |

## Cambio

- `packages/ui/src/stateful-pressable.tsx`: `StatefulPressable` resuelve la función de estilo con su propio estado de pulsación y le pasa a
  `Pressable` un estilo plano.
- Se cambiaron los 17 `Pressable` con función de estilo de la app (12 archivos). Además de la ventana de WhatsApp, usaban el mismo patrón y
  en el teléfono también perdían su forma: barra de herramientas y botones del editor nativo (`native-editor`, `publish-tool`, `parts`,
  `editor-frame`, `templates-tool`), tarjetas de Proveedores en Inicio (`home-section`), portada (`landing-screen`), índice de la página
  legal (`legal-screen`), pantalla de error (`error-boundary`) y lista de Partners del admin (`partners-list`).
- `packages/config-eslint/base.js`: `no-restricted-syntax` prohíbe una función `style` **escrita en línea** en un `Pressable`
  (apps/universal, packages/ui y celebration-theme). No ve una función guardada antes en una constante
  (`const f = ({ pressed }) => …; <Pressable style={f} />`): ese caso lo cubren la revisión y las pruebas `*.native.test.tsx`, no el lint.
- Radio: el nombre y la insignia «Por defecto» van en una sola fila (la insignia baja bajo el nombre solo si el nombre es largo).
- `src/messages/host-values.ts`: los valores reales de la celebración (título, anfitriones, fecha y hora en su zona, lugar, fecha límite) y
  el enlace como `…/c/{slug}/rsvp/•••`, igual que `hostMessageValues` del backend. Mientras se edita, la vista previa local muestra el texto
  editado.
- `query-hooks` `whatsappPreviewProblem`: cada fallo tiene su texto (es-BO, en-US, pt-BR). Solo una falta de respuesta habla de la conexión.
  «Confirmar de nuevo» aparece solo cuando reintentar puede servir.

## Capturas 390×844 (web export con la css interop del teléfono)

`test/w6-visual/capture-picker.mjs` usa `vite.native.config.ts`, que cambia el `Pressable` de react-native-web por uno que hace lo mismo
que la css interop en iOS (`interop-react-native.tsx`). Es un modelo de ese comportamiento, no el renderizador nativo, y las capturas «antes»
salen como la foto de Pablo. Hay un `report.json` en cada carpeta.

| Medida (`report.json`) | antes/ | despues/ |
|---|---|---|
| Opciones en una fila (círculo junto al nombre) | 0 de 3 | 3 de 3 |
| Botones Editar / Confirmar de nuevo / Cerrar | 38 px, ícono sobre el texto, sin borde | 44 px, en fila, borde de 1 px |
| axe sobre la ventana | 1 `color-contrast` (oscuro, «picker») | sin violaciones en las 16 capturas |

Escenas de `test/w6-visual/capture-picker.mjs` (cada una con es-BO/en-US/pt-BR claro y es-BO oscuro):

| Archivo | Escena | Lo que muestra |
|---|---|---|
| `picker-*` | selector con el preview confirmado | las tres opciones y «Este es el texto exacto…» |
| `picker-503-*` | `&preview=503`: 503 **sin** código (servidor sin RSVPBackend #264) | «DOne no pudo preparar el texto en este momento…» con «Confirmar de nuevo» |
| `picker-disabled-*` | `&preview=disabled`: 503 `WHATSAPP_INVITATIONS_DISABLED` (apagado) | «Escribir por WhatsApp todavía no está activado en este servidor de DOne», sin reintentar |
| `picker-network-*` | sin respuesta | «Revisa tu conexión» con «Confirmar de nuevo» |

No hay captura de un invitado sin teléfono: en ese caso la ventana no se abre y el detalle muestra «Agregar número». Lo cubren
`apps/universal/test/w6-whatsapp.test.tsx:230` y `apps/universal/test/w6-8-guest-phone.test.tsx:62` (pasan en esta cabeza).

## Verificación

Ver el cuerpo del PR (comandos y salidas).
