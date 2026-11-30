# L2 · Crear evento y perfil (plan errores iPhone 30-11)

Rama `fix/l2-evento`, base `chore/deploy-contabo-coolify`. Fecha: 2026-11-30.

| Punto | Estado | Evidencia |
| --- | --- | --- |
| E5 · mapa en el iPhone («Esta página no existe») | PASS en pruebas, BLOCKED-EXTERNAL en iPhone | `apps/universal/test/map-public-origin.test.tsx` (falla sin el arreglo: 3 de 4), `apps/seo-web/tests/map-frame-ancestors.test.ts` |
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
- **Pendiente (BLOCKED-EXTERNAL).** Falta la salida de `eas env:list --environment production`, sin valores, que confirme que `EXPO_PUBLIC_SITE_URL` apunta al dominio de seo-web. También falta la prueba en el iPhone y correr gitleaks.
- **Pendiente, viene de antes.** A 375 px se corta el texto de ejemplo del lugar («Iglesia, hacienda o salón») junto al botón «Buscar». No lo cambié en este PR.
