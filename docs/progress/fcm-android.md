# Push en Android con FCM v1 (F19) · pasos para Pablo · 2026-12-06

Decisión de Pablo (2026-12-06): activar las notificaciones push en Android con Firebase Cloud Messaging (FCM v1) a través de Expo, como recomienda Expo, **sin subir nunca `google-services.json` al repositorio**. Paquete Android: **`com.arauzsoftware.done_mobile`** (así se registró la app Android en el proyecto Firebase `done-32990`; decisión de Pablo del 2026-12-06 en FE #312, antes de que existiera ningún build Android en EAS). El bundle iOS **depende del perfil de EAS** (tabla de abajo): con `--profile testflight`, el que usa este documento, es `com.pablo28809.done`.

Este documento no contiene valores secretos. Los pasos que necesitan cuentas (Firebase, Expo, Coolify) o un teléfono físico quedan **NOT VERIFIED** hasta que Pablo guarde la evidencia.

## Qué hace ya el código (FE #312)

| Pieza | Estado | Dónde |
| --- | --- | --- |
| Paquete Android `com.arauzsoftware.done_mobile` por defecto; `EXPO_ANDROID_PACKAGE` lo sigue pudiendo cambiar | TESTED | `apps/universal/app.config.ts` (`ANDROID_PACKAGE`), `apps/universal/test/app-config-fcm.test.ts` |
| `android.googleServicesFile` sale de la variable de EAS `GOOGLE_SERVICES_JSON` (tipo archivo; EAS Build la entrega como ruta). Sin la variable el campo no existe y `expo config` sigue funcionando | TESTED | `app.config.ts` (`resolveGoogleServicesFile`), `app-config-fcm.test.ts` |
| `google-services.json` y `GoogleService-Info.plist` están en `.gitignore` | WRITTEN | `.gitignore` |
| El canal de Android `default` (Android 8+) se crea **antes** de leer o pedir el permiso: en Android 13+ el aviso del sistema `POST_NOTIFICATIONS` no aparece si la app no tiene ningún canal. Nombre traducido (es-BO/en-US), importancia alta | TESTED | `apps/universal/src/push/register.ts` (`ensureAndroidChannel`), `apps/universal/test/push.test.ts` |
| Permiso `android.permission.POST_NOTIFICATIONS` en el manifiesto | Lo declara la librería `expo-notifications` 0.32.17 (`node_modules/expo-notifications/android/src/main/AndroidManifest.xml:3`); el merge de Gradle lo copia a la app. No se compiló un APK aquí | WRITTEN (inspección) |
| El token se pide con `getExpoPushTokenAsync({ projectId })`, donde `projectId` es `extra.eas.projectId` del build, y se registra con `platform: "android"` | TESTED (con stubs, sin teléfono) | `register.ts`, `push.test.ts` |

## Ya hecho por Pablo fuera del repositorio (según su comentario en FE #312, 2026-12-06 21:18 UTC)

No lo comprobé: no tengo acceso a esas cuentas. Queda **NOT VERIFIED** hasta ver la evidencia.

- Firebase `done-32990`: app Android `com.arauzsoftware.done_mobile` y su `google-services.json`.
- EAS, proyecto `@pablo28809/rsvp`, entornos `production`, `preview` y `development`: `GOOGLE_SERVICES_JSON` (tipo archivo, secreta) y `EXPO_ANDROID_PACKAGE=com.arauzsoftware.done_mobile`.
- Coolify (backend, notification-service): `NOTIFICATION_ENABLED_CHANNELS=EMAIL,PUSH`, `NOTIFICATION_PUSH_PROVIDER=expo`, `EXPO_PROJECT_ID` (decisión: `addd43ee-7779-4dfa-bf74-b7bd0f1ca1f7`).

Para comprobarlo sin mostrar secretos (desde `RSVPFrontend\apps\universal`, con las variables del apartado siguiente puestas): `npx eas-cli env:list production` debe listar `GOOGLE_SERVICES_JSON` (archivo, secreta) y `EXPO_ANDROID_PACKAGE`. Si la copia local de `google-services.json` sigue en disco, bórrala; `git status` no debe mostrar ningún archivo de Firebase (están en `.gitignore`).

## Importante: qué proyecto EAS

Las variables de EAS y las credenciales FCM son **por proyecto EAS**, y el backend acepta **un solo** `EXPO_PROJECT_ID`. Las variables están en `@pablo28809/rsvp` (`addd43ee-…`). En `apps/universal/app.config.ts`, sin variables, la app apunta al **otro** proyecto (`@pablo28809s-team/rsvp`, `a7c4435b-…`); solo el perfil `testflight` de `eas.json` cambia a `addd43ee-…` (`EXPO_PUBLIC_EAS_OWNER=pablo28809`, `EXPO_PUBLIC_EAS_PROJECT_ID=addd43ee-…`).

Salida real de `npx expo config --type public --json` (desde `apps/universal`, 2026-12-06, con las variables de `env` de cada perfil de `apps/universal/eas.json`; `GOOGLE_SERVICES_JSON` apuntando a una ruta ficticia, sin leer ningún archivo de Firebase). Todos con exit 0:

| Perfil de `eas.json` | `owner` | `extra.eas.projectId` | `ios.bundleIdentifier` | `android.package` |
| --- | --- | --- | --- | --- |
| `development`, `preview`, `production` (y sin variables) | `pablo28809s-team` | `a7c4435b-6494-458c-b142-83b2b0705ef1` | `com.arauzsoftware.done` | `com.arauzsoftware.done_mobile` |
| `testflight` (`eas.json:52-60`) | `pablo28809` | `addd43ee-7779-4dfa-bf74-b7bd0f1ca1f7` | **`com.pablo28809.done`** (`EXPO_IOS_BUNDLE_IDENTIFIER`, `eas.json:57`) | `com.arauzsoftware.done_mobile` |

`android.googleServicesFile` solo aparece cuando existe `GOOGLE_SERVICES_JSON`, en cualquier perfil. Las variables que EAS añade desde el servidor (`EXPO_ANDROID_PACKAGE`, `GOOGLE_SERVICES_JSON`) no cambian el bundle iOS.

Consecuencia para iOS: la clave APNs se configura para **`com.pablo28809.done`** en el proyecto que use el build (con `testflight`, `@pablo28809/rsvp`). Un build iOS de `production` saldría como `com.arauzsoftware.done` en `@pablo28809s-team/rsvp`, con otro `projectId`.

Por eso:

- los comandos `eas` se ejecutan con esas dos variables puestas, para que actúen sobre `@pablo28809/rsvp`;
- el build Android se hace con `--profile testflight`. Con `--profile production`, `preview` o `development`, EAS usaría `@pablo28809s-team/rsvp`, donde no están `GOOGLE_SERVICES_JSON` ni `EXPO_ANDROID_PACKAGE`, y el token se pediría para `a7c4435b-…`, que el backend rechaza.

> Ojo: la fila A33 del catálogo (`bugs/catalogo`) todavía dice `EXPO_PROJECT_ID=a7c4435b-…` para iOS. Con un solo `EXPO_PROJECT_ID`, iOS y Android tienen que usar el mismo proyecto; con `addd43ee-…`, el build de iOS también debe salir del perfil `testflight` (que ya apunta ahí, con el bundle `com.pablo28809.done`). Esa elección es tuya.

En CMD (Windows), desde la carpeta `RSVPFrontend\apps\universal` de tu copia:

~~~bat
set "EXPO_PUBLIC_EAS_OWNER=pablo28809"
set "EXPO_PUBLIC_EAS_PROJECT_ID=addd43ee-7779-4dfa-bf74-b7bd0f1ca1f7"
npx eas-cli whoami
npx eas-cli project:info
~~~

`project:info` debe mostrar `@pablo28809/rsvp` y el id `addd43ee-…`. Si muestra otro, no sigas.

## Lo que falta

### 1. Clave de cuenta de servicio para FCM v1 · NOT VERIFIED (cuenta)

Expo envía a FCM con la API v1, que exige una clave de cuenta de servicio de Google (no la "server key" heredada).

1. Firebase `done-32990` › ⚙ Configuración del proyecto › **Cuentas de servicio** › **Generar nueva clave privada**. Se descarga un JSON. Es un secreto: no lo subas a ningún repositorio ni lo pegues en un chat.
2. Súbela a EAS, en el proyecto `@pablo28809/rsvp`, de una de estas dos formas:
   - En expo.dev › proyecto `@pablo28809/rsvp` › **Credentials** › Android › `com.arauzsoftware.done_mobile` › **FCM V1 service account key** › subir el JSON.
   - O con la CLI (variables del apartado anterior puestas): `npx eas-cli credentials -p android` › perfil `testflight` › **Google Service Account** › **Manage your Google Service Account Key for Push Notifications (FCM V1)** › **Set up a Google Service Account Key for Push Notifications (FCM V1)** › **Upload a new service account key** › ruta del JSON.
3. Borra el JSON local cuando EAS confirme la carga.

### 2. assetlinks del seo-web en Coolify · NOT VERIFIED (cuenta)

Las App Links de Android (`/.well-known/assetlinks.json` del seo-web) deben nombrar el mismo paquete. En Coolify, aplicación seo-web: `RSVP_ANDROID_PACKAGE=com.arauzsoftware.done_mobile` y `RSVP_ANDROID_SHA256_FINGERPRINTS` = huella SHA-256 de la firma del build (EAS › Credentials › Android › Keystore; o Play Console › Integridad de la app si Google firma). Sin las dos, la ruta responde 404 a propósito (`deploy/render-well-known.sh`). No afecta al push, solo a que los enlaces `https://…` abran la app.

### 3. Build Android y prueba en un teléfono · NOT VERIFIED (teléfono físico)

1. Build (con las variables del apartado "Importante" puestas):

~~~bat
npx eas-cli build -p android --profile testflight
~~~

   En el log del build en expo.dev debe aparecer que se cargó `GOOGLE_SERVICES_JSON` (nunca su contenido) y el paquete `com.arauzsoftware.done_mobile`. Si falla con "google-services.json is missing", la variable no está en el entorno `production` del proyecto `@pablo28809/rsvp`.
2. Instala el build en un Android físico (el emulador sin Google Play no recibe FCM). El perfil `testflight` genera un `.aab` (súbelo a Play Console › prueba interna); para un APK directo haría falta un perfil con `android.buildType: "apk"` que también fije `addd43ee-…`, que hoy no existe.
3. En Android 13+: inicia sesión como anfitrión › Avisos › **Activar avisos push**. Debe aparecer el diálogo del sistema "¿Permitir que DOne te envíe notificaciones?". Acepta.
4. En Ajustes › Apps › DOne › Notificaciones debe existir el canal **"Avisos de tus celebraciones"** (en inglés: "Notices from your celebrations").
5. En la misma pantalla de la app aparece el dispositivo; el botón **Enviar aviso de prueba** llama a `POST /notifications/celebrations/{celebrationId}/devices/{deviceId}/test` (cabecera `Idempotency-Key` UUID obligatoria; respuesta `202`). Con curl:

~~~bat
set "API=https://DOMINIO_DE_TEST/notifications"
set "CEL=UUID_DE_LA_CELEBRACION"
set "DEV=UUID_DEL_DISPOSITIVO"
for /f %G in ('powershell -NoProfile -Command "[guid]::NewGuid().ToString()"') do set "KEY=%G"
curl -i -X POST "%API%/celebrations/%CEL%/devices/%DEV%/test" -H "Authorization: Bearer %JWT%" -H "Idempotency-Key: %KEY%"
~~~

   `%JWT%` es tu token de anfitrión, puesto antes con `set "JWT=…"` en la misma ventana (no lo guardes en archivos). La `Idempotency-Key` es un UUID nuevo por cada prueba. El estado por dispositivo se ve en `GET %API%/celebrations/%CEL%/push-deliveries?notificationId=…` (`TICKETED` → `ACCEPTED`). `ACCEPTED` solo dice que FCM lo aceptó: la prueba real es la notificación en la pantalla del teléfono.
6. Alternativa: `yarn workspace @rsvp/notification-service push:smoke` del backend con `PUSH_SMOKE_PLATFORM=android` (ver `RSVPBackend/apps/notification-service/docs/PUSH.md`, "Prueba real").

Evidencia a guardar en `docs/progress/evidence/lane-F19/`: captura del diálogo de permiso, del canal en Ajustes y de la notificación recibida; versión del build; hora; `notificationId`. Oculta tokens, correos y nombres.

## Referencia: subir de nuevo `google-services.json`

Solo si hay que reemplazarlo (por ejemplo, otra app en Firebase). `eas-cli` 28.2.0 marca `env:create` como obsoleto y recomienda `env:set`, con los mismos parámetros (comprobado el 2026-12-06 con `--help`):

~~~bat
npx eas-cli env:set --name GOOGLE_SERVICES_JSON --type file --value .\google-services.json --visibility secret --environment production --environment preview --environment development
del .\google-services.json
~~~

## Fallos esperables

| Síntoma | Causa probable |
| --- | --- |
| No aparece el diálogo de permiso en Android 13+ | Build anterior a FE #312 (el canal se creaba después de pedir el permiso) |
| Entrega `FAILED` con `InvalidCredentials` | Falta la clave FCM V1 (paso 1) en `@pablo28809/rsvp` para `com.arauzsoftware.done_mobile` |
| Registro rechazado por `projectId` | Build hecho con un perfil que no es `testflight` (pide el token para `a7c4435b-…`) |
| `getExpoPushTokenAsync` falla en el teléfono | Build sin `GOOGLE_SERVICES_JSON`, o `google-services.json` de otro paquete |
| Los enlaces `https://…` abren el navegador y no la app | `RSVP_ANDROID_PACKAGE`/huella del seo-web sin poner o distintos (paso 2) |

## Reversión

Volver `NOTIFICATION_ENABLED_CHANNELS` a `EMAIL` en Coolify apaga el push sin tocar la app. El cambio de código se revierte con un PR de reversión; el paquete Android no se puede cambiar una vez publicado un build en Google Play.
