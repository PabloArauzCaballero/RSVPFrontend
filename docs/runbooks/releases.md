# Release móvil y actualizaciones OTA

## Requisitos

Los secretos `EXPO_TOKEN`, credenciales de Apple/Google y `EXPO_ASC_APP_ID` se configuran en GitHub/EAS, nunca en el repositorio. El proyecto de Expo debe estar enlazado desde `apps/universal/app.config.ts`.

Configurar estas variables de despliegue en EAS/GitHub, nunca en el repositorio: `EXPO_PUBLIC_EAS_PROJECT_ID`, `EXPO_PUBLIC_LINK_DOMAIN`, `EXPO_IOS_BUNDLE_IDENTIFIER`, `EXPO_ANDROID_PACKAGE`, `RSVP_APPLE_APP_ID`, `RSVP_ANDROID_PACKAGE` y `RSVP_ANDROID_SHA256_FINGERPRINTS`.

La app (nativa, EAS y la imagen web de Coolify) necesita dos orígenes distintos, ambos incrustados al compilar:

- `EXPO_PUBLIC_SITE_URL`: el sitio público (seo-web). Ahí viven el redirector de proveedores `/r/{listingId}` y las páginas indexables. Es **obligatoria** cuando el sitio no está en el mismo dominio que la app; sin ella, los enlaces a proveedores usan `EXPO_PUBLIC_RSVP_ORIGIN`, lo que solo es correcto si un único dominio sirve las dos cosas. En TEST: `https://rsvp-web.161.97.85.216.sslip.io`.
- **Editor de diseño en la app (L4, decisión del dueño del 30-nov):** iOS y Android dibujan un editor **nativo** (`design-editor-screen.native.tsx`) sobre los mismos datos, operaciones y API que el editor web; ya no abren `/diseno` en una vista web. `EXPO_PUBLIC_APP_URL` (la app web; en EAS producción vale `https://dev.doneapp.events`) queda solo para el enlace «Abrir el editor en la web» de Publicar, que abre `/diseno` en el navegador para las herramientas que el teléfono aún no tiene (dibujos, variante de portada, animaciones, espaciado y Avanzado, decisión del dueño del 1-dic). Falla cerrado: si el build no la trae, la fila no aparece y no hay reserva hacia el sitio público, que no tiene `/diseno`; se puede borrar de EAS cuando el editor nativo las tenga todas. Los builds instalados hasta el 29 siguen abriendo el editor web, que conserva su protocolo con la app (`embedded-session.ts`) hasta que el build mínimo tenga el editor nativo. Necesita un build nuevo de EAS. Probar en el simulador de iPhone y en Android: abrir Estilo → Personalizar, cada herramienta (Plantillas, Textos con el teclado arriba, Secciones, Estilo con las letras reales, Publicar), deshacer y Atrás (con cambios sin guardar debe avisar).
- **Invitación en la app (P10):** el invitado, la vista previa del anfitrión y el admin cargan el sitio público en una vista web, así que `EXPO_PUBLIC_SITE_URL` es obligatoria también para ellos, y el sitio debe construirse con `NEXT_PUBLIC_APP_URL` igual al origen de la app web: es el origen que `/vista-previa` deja embeber (`frame-ancestors`) y al que le habla. Si la app se sirve desde más de un dominio, `NEXT_PUBLIC_PREVIEW_EXTRA_ORIGINS` (variable de build en Coolify) admite una lista explícita separada por comas de orígenes adicionales, p. ej. `https://dev.doneapp.events`; sin comodines (una entrada con `*`, ruta, credenciales o esquema no http(s) se descarta). `react-native-webview` es un módulo nativo: llega con un build nuevo de EAS, no con una actualización OTA; una versión instalada sin él no abre la invitación hasta actualizarse.
- `EXPO_PUBLIC_RSVP_ORIGIN`: el dominio de los enlaces personales de RSVP. En TEST: `https://dev.done.arauzsoftware.com`.

El sitio SEO sirve `/.well-known/apple-app-site-association` y `/.well-known/assetlinks.json` de forma dinámica. Ambos responden 404 hasta contar con los identificadores verificados: publicar valores de ejemplo puede dejar los enlaces universales invalidados por caché.

## Preview para QA

En Actions, ejecutar **EAS build** con perfil `preview`. EAS entrega un APK Android instalable y una build iOS interna. Compartir el enlace de artefacto con QA.

## Producción

Crear y publicar el tag `mobile-vX.Y.Z`. El workflow usa el perfil `production`, firma ambos binarios y los deja disponibles para envío a TestFlight e Internal Testing. Ejecutar `eas submit --platform all --profile production --latest` después de aprobar los artefactos.

### Textos legales (L5)

Privacidad y términos todavía muestran `[RAZÓN SOCIAL]`, `[NIT]` y `[DOMICILIO]`, y un abogado tiene que revisar el texto antes de producción (`docs/progress/L5-legal.md`). TEST puede publicarlos así; producción no:

- `yarn workspace @rsvp/i18n check:legal-release` falla con `RSVP_RELEASE_CHANNEL=production` mientras quede un marcador, y en cualquier canal si `legal.version` no es una fecha (`AAAA-MM-DD`, nunca `-borrador`).
- Lo ejecutan las dos imágenes de Coolify (argumento de build `RSVP_RELEASE_CHANNEL`; vacío = `test`, en producción hay que fijarlo en `production`) y EAS en el perfil `production` (`eas-build-post-install`). `testflight` lo fija en `test`.
- Una actualización OTA no pasa por ese hook: antes de `eas update --channel production`, ejecutar el chequeo a mano con `RSVP_RELEASE_CHANNEL=production`.

## Parche JavaScript

Para un cambio que no altere permisos, dependencias nativas ni configuración de Expo, ejecutar desde `apps/universal`:

```sh
yarn eas update --channel production --message "Descripción del parche"
```

O desde Actions: workflow **EAS update** (`.github/workflows/eas-update.yml`), con canal y mensaje. Requiere `EXPO_TOKEN` y `EXPO_PUBLIC_EAS_PROJECT_ID`; hasta tenerlos, no se ha ejecutado.

Si cambia código nativo, se requiere una nueva build de producción, no una actualización OTA.

## iOS · TestFlight (F12 / A8)

- Proyecto EAS por defecto (perfiles `development`, `preview`, `production`): `@pablo28809s-team/rsvp` (`a7c4435b-6494-458c-b142-83b2b0705ef1`), bundle iOS `com.arauzsoftware.done`. El perfil `testflight` cambia a `@pablo28809/rsvp` (`addd43ee-7779-4dfa-bf74-b7bd0f1ca1f7`) y al bundle iOS `com.pablo28809.done` (`eas.json:57`); la salida de `expo config` por perfil está en `docs/progress/fcm-android.md`. Paquete Android, en todos los perfiles: `com.arauzsoftware.done_mobile` (decisión de Pablo del 2026-12-06: así se registró la app Android en Firebase). Ninguno se cambia después del primer build subido a su tienda. El `RSVP_ANDROID_PACKAGE` de seo-web (assetlinks) en Coolify debe ser `com.arauzsoftware.done_mobile`. Push Android (FCM v1): `docs/progress/fcm-android.md`.
- Perfiles en `apps/universal/eas.json`; todos heredan `base`. Sin dominios fijos en el repositorio: `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SITE_URL`, `EXPO_PUBLIC_RSVP_ORIGIN` y `EXPO_PUBLIC_LINK_DOMAIN` se definen como variables de EAS del entorno de cada perfil (`environment`: development, preview, production; `eas env:create`). Con una sola de las dos variables de origen basta (se respaldan entre sí) y `EXPO_PUBLIC_LINK_DOMAIN` se deriva de ellas si falta. Un build de producción sin ningún origen falla con `MissingPublicOriginError`; cambiar un valor exige un build nuevo.
- Un build de release sin `EXPO_PUBLIC_API_URL`, o con una URL `http://`, falla al arrancar (`resolveApiUrl`, A8).
- Primer build y envío (interactivo, requiere la cuenta de Apple Developer y su 2FA): `cd apps/universal && eas build -p ios --profile production --auto-submit`. EAS registra el bundle id, crea certificado y perfil, y `--auto-submit` crea la app en App Store Connect si no existe y sube el build a TestFlight.
- Ficha de la tienda: `docs/release/app-store-connect.md`.

## `GUEST_MARKETPLACE` ya no aplica al sitio (P3, 2026-12-01)

Decisión del dueño: los proveedores son para el anfitrión; el invitado no ve marketplace en la invitación (sí ve productos de proveedores dentro de la lista de regalos). Desde P3 `seo-web` no lee `GUEST_MARKETPLACE`: ya no es argumento de `deploy/Dockerfile.seo-web` ni variable del servicio `seo-web` en `docker-compose.coolify.yml`, y `/c/{slug}/proveedores` responde 308 a `/c/{slug}` (conserva `?lang=`). En Coolify la variable puede quedarse: hoy solo alimenta `EXPO_PUBLIC_GUEST_MARKETPLACE` del build de `universal`, que lee únicamente la entrada del anfitrión «Ver proveedores como mis invitados» hasta que P2 la reemplace. El interruptor homónimo del backend (`provider-catalog`) no cambia con este PR. Detalle: `docs/progress/p3-sin-marketplace-invitado.md`.
