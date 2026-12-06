# Push en Android con FCM v1 (F19) · pasos para Pablo · 2026-12-06

Decisión de Pablo (2026-12-06): activar las notificaciones push en Android con Firebase Cloud Messaging (FCM v1) a través de Expo, como recomienda Expo, **sin subir nunca `google-services.json` al repositorio**.

Este documento no contiene valores secretos. Los pasos que necesitan cuentas (Firebase, Expo, Coolify) o un teléfono físico quedan **NOT VERIFIED** hasta que Pablo los ejecute y guarde la evidencia.

## Qué hace ya el código (PR FE de esta rama)

| Pieza | Estado | Dónde |
| --- | --- | --- |
| `android.googleServicesFile` sale de la variable de EAS `GOOGLE_SERVICES_JSON` (tipo archivo; EAS Build la entrega como ruta). Sin la variable el campo no existe y `expo config` sigue funcionando | TESTED | `apps/universal/app.config.ts` (`resolveGoogleServicesFile`), `apps/universal/test/app-config-fcm.test.ts` |
| `google-services.json` y `GoogleService-Info.plist` están en `.gitignore` | WRITTEN | `.gitignore` |
| El canal de Android `default` (Android 8+) se crea **antes** de leer o pedir el permiso: en Android 13+ el aviso del sistema `POST_NOTIFICATIONS` no aparece si la app no tiene ningún canal. Nombre traducido (es-BO/en-US), importancia alta | TESTED | `apps/universal/src/push/register.ts` (`ensureAndroidChannel`), `apps/universal/test/push.test.ts` |
| Permiso `android.permission.POST_NOTIFICATIONS` en el manifiesto | Lo declara la librería `expo-notifications` 0.32.17 (`node_modules/expo-notifications/android/src/main/AndroidManifest.xml:3`); el merge de Gradle lo copia a la app. No se compiló un APK aquí | WRITTEN (inspección) |
| El token se pide con `getExpoPushTokenAsync({ projectId })`, donde `projectId` es `extra.eas.projectId` del build, y se registra con `platform: "android"` | TESTED (con stubs, sin teléfono) | `register.ts`, `push.test.ts` |

## Importante: qué proyecto EAS

Las variables de EAS y las credenciales FCM son **por proyecto EAS**, y el backend acepta **un solo** `EXPO_PROJECT_ID`. Tu decisión fija `EXPO_PROJECT_ID=addd43ee-7779-4dfa-bf74-b7bd0f1ca1f7`, que es el proyecto `@pablo28809/rsvp`. En `apps/universal/app.config.ts`, sin variables, la app apunta al **otro** proyecto (`@pablo28809s-team/rsvp`, `a7c4435b-…`). Solo el perfil `testflight` de `eas.json` cambia a `addd43ee-…` (`EXPO_PUBLIC_EAS_OWNER=pablo28809`, `EXPO_PUBLIC_EAS_PROJECT_ID=addd43ee-…`). El paquete Android es `com.arauzsoftware.done` en todos los perfiles.

Por eso, en este documento:

- todos los comandos `eas` se ejecutan con esas dos variables puestas, para que actúen sobre `@pablo28809/rsvp`;
- el build Android se hace con `--profile testflight`. Un build con `--profile production` o `preview` pediría el token para `a7c4435b-…` y el backend lo rechazaría por `projectId` distinto.

> Ojo: la fila A33 del catálogo (`bugs/catalogo`) todavía dice `EXPO_PROJECT_ID=a7c4435b-…` para iOS. Con un solo `EXPO_PROJECT_ID`, iOS y Android tienen que usar el mismo proyecto. Si eliges `addd43ee-…`, el build de iOS también debe salir del perfil `testflight` (que ya apunta ahí). Esa elección es tuya.

En CMD (Windows), antes de los pasos (b), (c) y (e), desde `apps\universal`:

~~~bat
cd /d "C:\Users\maria\OneDrive\Documentos\Github\RSVP\RSVPFrontend\apps\universal"
set "EXPO_PUBLIC_EAS_OWNER=pablo28809"
set "EXPO_PUBLIC_EAS_PROJECT_ID=addd43ee-7779-4dfa-bf74-b7bd0f1ca1f7"
npx eas-cli whoami
npx eas-cli project:info
~~~

`project:info` debe mostrar `@pablo28809/rsvp` y el id `addd43ee-…`. Si muestra otro, no sigas.

## (a) Firebase: app Android y `google-services.json` · NOT VERIFIED (cuenta)

1. En la [consola de Firebase](https://console.firebase.google.com/), abre (o crea) el proyecto de DOne.
2. **Agregar app** › Android. Nombre del paquete: `com.arauzsoftware.done` (exacto; no se puede cambiar después). El apodo es libre. El SHA-1 no hace falta para FCM.
3. Descarga `google-services.json`. Guárdalo **fuera** del repositorio o, como mucho, en `apps\universal\` (ya está en `.gitignore`). No lo pegues en un chat, issue ni commit.
4. Salta los pasos de "agregar el SDK de Firebase": Expo los hace en el build con `googleServicesFile`.

## (b) Subir `google-services.json` a EAS como variable de tipo archivo · NOT VERIFIED (cuenta)

`eas-cli` 28.2.0 (comprobado el 2026-12-06 con `npx eas-cli@28.2.0 env:create --help`) marca `env:create` como obsoleto y recomienda `env:set`; los dos aceptan los mismos parámetros. Los entornos que usa `eas.json` son `development`, `preview` y `production` (`testflight` y `simulator` heredan de `production`). El perfil `testflight` usa `production`.

Con las variables del apartado anterior puestas:

~~~bat
npx eas-cli env:set --name GOOGLE_SERVICES_JSON --type file --value .\google-services.json --visibility secret --environment production --environment preview --environment development
npx eas-cli env:list production
del .\google-services.json
~~~

- Si prefieres el comando del pedido original, es equivalente: `npx eas-cli env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret --environment production` (repítelo con `preview` y `development` si vas a compilar Android con esos perfiles).
- `env:list` debe listar `GOOGLE_SERVICES_JSON` con tipo archivo y visibilidad secreta, sin mostrar el contenido.
- Borra la copia local (`del`) y comprueba que `git status` no muestra ningún archivo de Firebase.

## (c) Clave de cuenta de servicio para FCM v1 · NOT VERIFIED (cuenta)

Expo envía a FCM con la API v1, que exige una clave de cuenta de servicio de Google (no la "server key" heredada).

1. Firebase › ⚙ Configuración del proyecto › **Cuentas de servicio** › **Generar nueva clave privada**. Se descarga un JSON. Es un secreto: no lo subas a ningún repositorio.
2. Con las variables del apartado "Importante" puestas:

~~~bat
npx eas-cli credentials -p android
~~~

3. Elige el perfil `testflight` cuando lo pregunte › **Google Service Account** › **Manage your Google Service Account Key for Push Notifications (FCM V1)** › **Set up a Google Service Account Key for Push Notifications (FCM V1)** › **Upload a new service account key** › ruta del JSON del paso 1.
4. Borra el JSON local cuando EAS confirme la carga. La clave queda en las credenciales del proyecto `@pablo28809/rsvp`, para `com.arauzsoftware.done`.

## (d) Coolify: notification-service · NOT VERIFIED (cuenta)

En Coolify, servicio `notification-service`, variables de entorno (las valida `env-check` del backend; ver `RSVPBackend/apps/notification-service/docs/PUSH.md`, sección "Activación en Coolify"):

| Variable | Valor |
| --- | --- |
| `NOTIFICATION_ENABLED_CHANNELS` | `EMAIL,PUSH` |
| `NOTIFICATION_PUSH_PROVIDER` | `expo` |
| `EXPO_PROJECT_ID` | `addd43ee-7779-4dfa-bf74-b7bd0f1ca1f7` |
| `EXPO_ACCESS_TOKEN` | solo si activaste la seguridad reforzada de push en el proyecto Expo (token de un usuario robot; secreto) |

Redespliega `notification-service` y revisa en sus logs que `env-check` pase.

## (e) Build Android y prueba en un teléfono · NOT VERIFIED (teléfono físico)

1. Build (con las variables del apartado "Importante" puestas):

~~~bat
npx eas-cli build -p android --profile testflight
~~~

   En el log del build en expo.dev debe aparecer que se cargó `GOOGLE_SERVICES_JSON` (nunca su contenido). Si el build falla con "google-services.json is missing", la variable no está en el entorno `production` del proyecto `@pablo28809/rsvp`.
2. Instala el `.aab`/APK en un Android físico (el emulador sin Google Play no recibe FCM). El perfil `testflight` genera un `.aab` (sube a Play Console › prueba interna); para un APK directo haría falta un perfil con `android.buildType: "apk"` que también fije `addd43ee-…`, que hoy no existe.
3. En Android 13+: inicia sesión como anfitrión › Avisos › **Activar avisos push**. Debe aparecer el diálogo del sistema "¿Permitir que DOne te envíe notificaciones?". Acepta.
4. En Ajustes › Apps › DOne › Notificaciones debe existir el canal **"Avisos de tus celebraciones"** (en inglés: "Notices from your celebrations").
5. En la misma pantalla de la app aparece el dispositivo; el botón **Enviar aviso de prueba** llama a `POST /notifications/celebrations/{celebrationId}/devices/{deviceId}/test` (cabecera `Idempotency-Key` UUID obligatoria; respuesta `202`). Con curl, con tu JWT de anfitrión sin pegarlo en ningún sitio:

~~~bat
set "API=https://DOMINIO_DE_TEST/notifications"
set "CEL=UUID_DE_LA_CELEBRACION"
set "DEV=UUID_DEL_DISPOSITIVO"
for /f %G in ('powershell -NoProfile -Command "[guid]::NewGuid().ToString()"') do set "KEY=%G"
curl -i -X POST "%API%/celebrations/%CEL%/devices/%DEV%/test" -H "Authorization: Bearer %JWT%" -H "Idempotency-Key: %KEY%"
~~~

   `%JWT%` es tu token de anfitrión, puesto antes con `set "JWT=…"` en la misma ventana (no lo guardes en archivos). La `Idempotency-Key` es un UUID nuevo por cada prueba. El estado por dispositivo se ve en `GET %API%/celebrations/%CEL%/push-deliveries?notificationId=…` (`TICKETED` → `ACCEPTED`). `ACCEPTED` solo dice que FCM lo aceptó: la prueba real es la notificación en la pantalla del teléfono.
6. Alternativa: `yarn workspace @rsvp/notification-service push:smoke` del backend con `PUSH_SMOKE_PLATFORM=android` (ver PUSH.md, "Prueba real").

Evidencia a guardar en `docs/progress/evidence/lane-F19/`: captura del diálogo de permiso, del canal en Ajustes y de la notificación recibida; versión del build; hora; `notificationId`. Oculta tokens, correos y nombres.

## Fallos esperables

| Síntoma | Causa probable |
| --- | --- |
| No aparece el diálogo de permiso en Android 13+ | Build anterior a este PR (el canal se creaba después de pedir el permiso) |
| Entrega `FAILED` con `InvalidCredentials` | Falta la clave FCM V1 del paso (c) en el proyecto `addd43ee-…` |
| Registro rechazado por `projectId` | Build hecho con un perfil que no es `testflight` (pide el token para `a7c4435b-…`) |
| `getExpoPushTokenAsync` falla en el teléfono | Build sin `GOOGLE_SERVICES_JSON` (paso b) |

## Reversión

Quitar `NOTIFICATION_ENABLED_CHANNELS=EMAIL,PUSH` (volver a `EMAIL`) en Coolify apaga el push sin tocar la app. El cambio de código se revierte con un PR de reversión; sin la variable de EAS, el build Android sale sin FCM igual que antes.
