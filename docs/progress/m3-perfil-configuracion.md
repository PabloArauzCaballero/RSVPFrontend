# M3 · Perfil y configuración (2026-11-30)

Rama `feat/m3-perfil-configuracion`, base `chore/deploy-contabo-coolify` (`0ff83288`).

## Qué cambia

- La pestaña de tres puntos («Más») de la barra inferior del anfitrión pasa a ser **Perfil**, con ícono de persona.
  La barra móvil queda así: Inicio · Invitados · Regalos · Mi invitación · Perfil. Ya no existe la hoja «Más» para el anfitrión.
  Admin y proveedor conservan su «Más»: no tienen destino de cuenta.
- Nueva ruta `/perfil`, con `?c=` igual que el resto del espacio. Muestra:
  - **Identidad:** inicial, nombre, correo y estado de verificación desde `GET /identity/users/me`. Si el correo no está verificado, aparece «Verificar correo», que abre la hoja de código existente.
  - **Cuenta:** datos personales, contraseña, dispositivos de confianza, equipo y organizaciones, invitaciones a equipos y eliminar cuenta.
  - **Preferencias:** tema (Sistema, Claro u Oscuro), idioma de la app, avisos por canal, bandeja de avisos y notificaciones de este dispositivo.
  - **Celebraciones:** mis celebraciones, ajustes de la celebración, modos de control y publicar.
  - **Ayuda y legal:** términos, privacidad y contacto.
  - **Cerrar sesión**, sola, en rojo y al final, y la versión al pie.
- Subpantallas nuevas sobre endpoints que ya estaban en el contrato `identity.openapi.json`, pero que la app no usaba:
  - `/perfil/datos`: `PATCH /users/me`, solo con las claves que cambiaron.
  - `/perfil/contrasena`: `POST /auth/password`. Guarda la sesión nueva que responde Identity.
  - `/perfil/dispositivos`: `GET /auth/devices`, `DELETE /auth/devices/{id}` y `DELETE /auth/devices` con confirmación.
  - `/perfil/eliminar-cuenta`: `DELETE /users/me` con la contraseña y una confirmación. Luego cierra la sesión local.
- Controles que estaban mal ubicados y se movieron:
  - El **tema de la app** estaba dentro de «Configuración» de una celebración, aunque es un ajuste del dispositivo. También estaba repetido como interruptor en la hoja «Más» y en la barra lateral. Ahora vive solo en Perfil.
  - El **idioma de la app** solo se podía cambiar en las pantallas de acceso. Ahora también está en Perfil.
  - **Cerrar sesión**, que antes estaba en la hoja «Más», está en Perfil. En escritorio sigue también en la barra lateral.
  - **Eliminar cuenta** no existía en la app, aunque la política de privacidad ya decía «desde la app, en tu perfil» (`legal.ts`; catálogo B6 y PF-10).
- Ninguna ruta se quitó: `/configuracion`, `/modos`, `/preferencias`, `/notificaciones`, `/permisos-push`, `/organizaciones`, `/invitaciones`, `/celebraciones`, `/publicar`, `/terminos` y `/privacidad` siguen igual. Perfil enlaza a ellas. «Avisos» y «Ajustes» siguen siendo destinos con sus pestañas. En el móvil se llega a ellos desde Perfil, y la pestaña Perfil se marca como actual mientras están abiertos. Los deep links (`src/deep-links/router.ts`) no cambian.

## Evidencia

Las capturas están en `docs/progress/evidence/m3-perfil/`. Son 28 pantallas a 390×844 y 1280×900, en claro y oscuro y en `es-BO`, más 8 capturas desplazadas del perfil. Se tomaron con Chromium headless (`/opt/pw-browsers/chromium`) contra Expo web y el **mock de contrato** `scripts/visual-mock.ts`, no contra el backend real. El detalle está en `reporte-capturas.json`:

- 0 desbordes horizontales.
- 0 violaciones axe serias o críticas (WCAG 2.1 A/AA).
- 27 objetivos táctiles medidos en la barra y las filas, todos de 44 px o más.
- La barra se ve como `Inicio | Invitados | Regalos | Mi invitación | Perfil*`.
- El tema oscuro elegido en Perfil se conserva al recargar.

Comandos, del 2026-11-30 (UTC):

| Comando | Resultado |
|---|---|
| `corepack yarn install --immutable` (con `COREPACK_NPM_REGISTRY` por el proxy) | 0 |
| `corepack yarn typecheck` | 0 (19/19) |
| `corepack yarn lint` | 0 (19/19) |
| `corepack yarn harness:validate` | 0 (28 carriles, 61 skills) |
| `apps/universal: corepack yarn build` (expo export web) | 0 |
| `apps/universal: npx vitest run` | 111 archivos, 1557 pasan, 1 omitida (preexistente) |
| `apps/universal: vitest test/profile.test.tsx` | 38/38 |
| `packages/auth · query-hooks · i18n · ui: vitest run` | 119 (+3 omitidas preexistentes) · 382 · 33 · 394 |

## No probado

- **Backend real (TEST):** el proxy de este entorno rechaza `api.dev.doneapp.events` y `dev.doneapp.events` (403 en CONNECT). `/users/me`, `/auth/password`, `/auth/devices` y `DELETE /users/me` se probaron solo con dobles que siguen el contrato.
- **iOS y Android:** no hay simulador. No se probaron TestFlight, VoiceOver, TalkBack ni la barra nativa.
- **Número de build** al pie: EAS lo guarda en remoto (`appVersionSource: "remote"`) y la app no incluye `expo-application`. Se muestra solo la versión de `app.json` (`DOne 0.1.0`).
- **Gitleaks:** no está instalado en este entorno. El diff no contiene secretos y los tokens de las pruebas son JWT sin firma inventados.
- **Línea base visual** (`e2e/__screenshots__`, generada en otra plataforma): las capturas del anfitrión a 390 px cambian porque «Más» ahora es «Perfil», y las de `/configuracion` porque ya no muestran el tema. No se regeneraron. La CI solo ejecuta la puerta visual de `seo-web`.
- **Catálogo `bugs/catalogo`** (RSVPBackend): no se actualizó, porque esta sesión no tiene escritura allí. Hay que anotar en B6 y PF-10 que la app ya ofrece eliminar la cuenta desde Perfil, cuando se fusione.

## Hallazgo lateral (no corregido)

Con el archivo de rutas tipadas que genera `expo start` (`.expo/types/router.d.ts`, ignorado por git), `src/push/lifecycle.tsx:73` deja de compilar porque `router.push(route)` recibe un `string`. En CI no aparece porque ese archivo no existe. No es de este carril.

## Ronda 2: respuesta a la revisión 6111487376

1. «Volver al perfil» ahora es un enlace compacto en la cabecera: chevron y «Perfil», con etiqueta accesible «Volver al perfil» y objetivo de 44 px. Ya no es un botón grande dentro del contenido. En `/perfil/dispositivos` a 390 px se ven los dos dispositivos en la primera pantalla.
2. Contraseña: la tarjeta ya no tiene título que repita la página o el botón. «¿No la recuerdas?…» es un enlace de texto.
3. La bandeja de avisos tiene su propia fila arriba, fuera de «Preferencias», con el número de avisos sin leer (misma consulta y caché que la bandeja). «Publicar invitación» sigue en «Celebraciones»: **la jerarquía queda pendiente de confirmación del dueño**.
4. «Verificar correo» va dentro de la tarjeta de identidad.
5. Íconos nuevos en `design-tokens`, solo trazo, sin color: `key` (contraseña) y `device` (notificaciones en este dispositivo). Dispositivos de confianza usa el escudo y avisos por canal la campana. Ya no hay íconos repetidos en la pantalla.
6. Un comentario explica por qué las fechas de los dispositivos usan la zona del dispositivo.
7. Pestañas de sección cortadas a 390 px (`shell.tsx`, pestañas de Invitados y Mi invitación): **no se tocan en este PR**. Hay que registrarlo en `bugs/catalogo`, donde esta sesión no tiene escritura.
8. El PR cita «Corrige: B6 (parcial)».

Verificación de la ronda 2: typecheck 0, lint 0, `apps/universal` vitest 111 archivos / 1559 pasan / 1 omitida, `test/profile.test.tsx` 40/40 y `design-tokens` 92/92. Capturas regeneradas: 28, con 0 desbordes, 0 errores axe serios o críticos y 0 objetivos táctiles por debajo de 44 px.
