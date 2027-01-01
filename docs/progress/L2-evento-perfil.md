# L2 · Crear evento y perfil (plan errores iPhone 30-11)

Rama `fix/l2-evento`, base `chore/deploy-contabo-coolify`. Fecha: 2026-11-30.

| Punto | Estado | Evidencia |
| --- | --- | --- |
| E5 · mapa en el iPhone («Esta página no existe») | PASS en pruebas, BLOCKED-EXTERNAL en iPhone | `apps/universal/test/map-public-origin.test.tsx` (con `siteOrigin()` o `appOrigin()` en los mapas nativos fallan 2 de 4; la vista web tiene su propia prueba), `apps/seo-web/tests/map-frame-ancestors.test.ts` |
| E6 · fecha y hora encimadas en iOS | PASS en pruebas (camino iOS con react-native-web), BLOCKED-EXTERNAL en iPhone | `packages/ui/src/date-field.native.test.tsx`, `time-field.native.test.tsx`, `date-format.test.ts` |
| E10 · país y ciudad | PASS en pruebas y en Chrome (web 375 px, claro y oscuro) | `apps/universal/test/country-city.test.tsx`, capturas `evidencia-l2/*perfil*` |
| Formulario de crear invitación | PASS en pruebas y en Chrome (web 375 px) | `apps/universal/test/onboarding-layout.test.tsx` (falla sin el arreglo: 2 de 3), capturas `evidencia-l2/*onboarding*`, `*mas-opciones*` |

## Causas raíz

- **E5.** `map-picker.native.tsx`, `place-view.native.tsx` y `place-view.tsx` armaban la URL del mapa con `siteOrigin()`, que es el origen de los enlaces personales. En TEST ese origen es la app web (`dev.doneapp.events`), y `/mapa/incrustado` vive en seo-web (`publicSiteOrigin()`, `invita-dev.doneapp.events`). Ahora usan `publicSiteOrigin()` y la lista blanca del WebView admite solo ese origen. Para el web view nativo, `frame-ancestors` no aplica porque el mapa es el documento principal. Para el iframe de la web, `next.config.js` ya acepta `NEXT_PUBLIC_APP_URL` y `NEXT_PUBLIC_PREVIEW_EXTRA_ORIGINS`. Una prueba nueva fija ese comportamiento.
- **E6.** En iOS, `DateField`/`TimeField` nativos pintaban el `DateTimePicker` dentro del formulario (calendario `inline` y ruedas `spinner`), cada uno con su propio estado: los dos podían quedar abiertos a la vez y el teclado no se cerraba. Ahora cada campo abre una hoja inferior modal (`PickerSheet`) con «Cancelar» y «Listo». Como la hoja es modal, no puede haber dos abiertas, y al abrirla se cierra el teclado. El campo muestra el valor en formato local (`date-format.ts`), y el «hoy» del calendario sale de la zona de la celebración. Android conserva su diálogo del sistema. No se añadió ninguna dependencia: `@react-native-community/datetimepicker` 8.4.4 ya estaba en el proyecto.
- **E10.** La ciudad del perfil era un campo de texto libre. El contrato `UpdateProfileRequest` (identity) ya admite `country` (ISO alfa-2) y el dominio lo valida (`UserProfile.EDITABLE_FIELDS`), así que no hizo falta tocar el backend. El catálogo sin red vive en `packages/auth/src/identity/places.ts`.
- **Formulario.** La barra superior de las pantallas sin secciones (`BareTopBar`) mostraba «Cerrar sesión» en cada paso. Los selectores de zona y moneda estaban dentro de columnas con `alignItems: "flex-start"`, que los encogía al ancho de su texto.

## No probado

- iPhone real, simulador de iOS o build de EAS. En este entorno no hay macOS ni Xcode. El camino iOS se ejercitó con react-native-web: `Platform.OS` vale «web» y toma la misma rama que iOS. Falta probarlo en un iPhone: buscar un lugar, mover el pin, pulsar «Listo», la hoja de fecha y hora, el área segura inferior (ahora tomada de `SafeAreaInsetsContext` de la app) y el modo oscuro del selector.
- Android: el diálogo del sistema no cambió de comportamiento. No se ejecutó.
- TEST (`dev.doneapp.events`, `invita-dev.doneapp.events`): el proxy de este entorno bloquea esos dominios (403). No se comprobaron las cabeceras desplegadas.
- Recorrido con backend real (Docker o gateway): no se levantó. Las capturas usan el mock de contrato de la suite visual (`scripts/visual-mock.ts`) y `/identity/users/me` simulado con Playwright.

## Ronda 2 (reseña de la revisora, 2026-11-30)

- **Bloqueante corregido.** La pantalla «Acceso denegado» del onboarding y la pantalla de invitación lista ya no se marcan como flujo enfocado, así que conservan «Cerrar sesión». Prueba negativa en `onboarding-layout.test.tsx`: una cuenta `PROVIDER` ve 1 botón; sin el arreglo ve 0 y la prueba falla.
- **Nunca dos hojas a la vez.** Ya no depende de que el modal tape el formulario: `PickerSheet` guarda la hoja abierta y, al abrirse otra, cancela la anterior. La prueba abre la hora con la fecha todavía abierta. Si se quita la coordinación, la prueba falla.
- **Área segura.** El margen inferior de la hoja sale de `SafeAreaInsetsContext` (`react-native-safe-area-context` 5.6.2, la misma versión que ya usa la app, ahora declarada también en `@rsvp/ui`). Sin proveedor, el margen es de 16 px. Hay una prueba con un inset de 34.
- **Perfil.** «Intro» en «Otra ciudad» vuelve a guardar. El error de `country` que devuelve el servidor aparece bajo «País».
- **Normalización a propósito.** Si una ciudad guardada a mano coincide con una de la lista (sin importar mayúsculas ni tildes), al guardar cualquier cambio se reescribe con el nombre de la lista (por ejemplo, «santa cruz de la sierra» pasa a «Santa Cruz de la Sierra»).
- **Pendiente (BLOCKED-EXTERNAL) en la ronda 2.** Lo de EAS y gitleaks se cerró en la ronda 3. La prueba en el iPhone pasa al integrador.
- **Pendiente, viene de antes.** A 375 px se corta el texto de ejemplo del lugar («Iglesia, hacienda o salón») junto al botón «Buscar». No lo cambié en este PR.

## Ronda 3 (cierre para fusionar, 2026-12-01)

- **`EXPO_PUBLIC_SITE_URL` en EAS: confirmado por el dueño.** El entorno `production` de EAS define `EXPO_PUBLIC_SITE_URL=https://invita-dev.doneapp.events`, que sirve `/mapa/incrustado`, y `EXPO_PUBLIC_APP_URL=https://dev.doneapp.events`.
- **Prueba del mapa nativo reforzada.** `map-public-origin.test.tsx` usa ahora tres orígenes distintos, como el build de EAS: los enlaces personales (`EXPO_PUBLIC_RSVP_ORIGIN`), la app (`EXPO_PUBLIC_APP_URL`) y el sitio público (`EXPO_PUBLIC_SITE_URL`). La vista de lugar nativa comprueba su lista blanca sin condiciones. Mutaciones hechas: con `siteOrigin()` o con `appOrigin()` en `map-picker.native.tsx` y `place-view.native.tsx`, fallan 2 de 4.
- **País en el contrato.** `PATCH /users/me` de identity recibe `UpdateProfileRequest`, que admite `country` (`"type": "string", "pattern": "^[A-Za-z]{2}$"`). Está en `packages/contracts-openapi/specs/identity.openapi.json:3258` de RSVPBackend, en `chore/deploy-contabo-coolify` (`88136c04`). La app lo sigue enviando solo si cambió.
- **gitleaks 8.24.3**: `gitleaks git --log-opts="origin/chore/deploy-contabo-coolify..fix/l2-evento"`, 7 commits, sin fugas.
- **Cruce con L6 (#274) y L1 (#271).** Se fusionan antes que este PR. `fix/l6-pantallas` + esta rama y `fix/l1-acceso` + esta rama se fusionan sin conflictos, con `tsc` de universal en verde. Universal da 1616/1616 en el primer caso y 1628/1628 en el segundo. L2 no añade ningún «atrás» propio, así que no hay nada que pasar a `ScreenBack`/`BackRow`. L1 y L6 chocan entre sí en `account-screens.tsx` y `shell.tsx`, pero ese conflicto lo resuelve L1 al traer la base.

### Verificación pendiente del integrador (después de fusionar)

No se puede hacer desde la nube: aquí no hay macOS, Xcode, EAS ni Docker, y el proxy bloquea los dominios de TEST.

1. **Build:** `eas build --profile production --platform ios` desde `chore/deploy-contabo-coolify` con este PR fusionado, y luego subirlo a TestFlight.
2. **E5, mapa (iPhone):** Crear invitación → paso del lugar → «Marcar en el mapa». Debe cargar el mapa, nunca «Esta página no existe». Busca «Salón», mueve el pin y pulsa «Listo»: el punto queda guardado. Después, en la vista del evento, abre «Ver mapa»: también carga.
3. **E6, fecha y hora (iPhone):** en Crear invitación, toca «Fecha». Se abre una hoja inferior, el teclado se cierra, «Listo» guarda y «Cancelar» no cambia nada. Con la hoja de fecha abierta, la de hora no puede quedar encima. Repite con «Hora», con el fin del evento y con un momento del programa. La fila de botones debe quedar sobre la barra de inicio. Si hay un iPhone SE a mano, comprueba que no sobra espacio debajo. Revisa también el modo oscuro.
4. **E10, perfil (iPhone y web):** Perfil → Datos personales. Elige país y ciudad con el buscador, prueba «Otra ciudad» y guarda. Al recargar, los valores siguen ahí. Contra TEST, `PATCH /identity/users/me` con `country` responde 200 (comprobar en el registro de identity o en la pestaña de red de la web).
5. **Onboarding:** con una cuenta sin rol de anfitrión, `/onboarding` muestra «Cerrar sesión».
6. **Recorrido Playwright contra el backend real** (`rsvp-pr-gate`): los pasos 4 y 5 en Chrome contra el gateway de TEST.
