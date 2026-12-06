# Evidencia · F19 Push (solo parte de código) · 2026-11-04
Pantalla de permisos (`/permisos-push`) y registro de dispositivo con `expo-notifications` + `expo-device` (`apps/universal/src/push`). Pruebas: `test/push.test.ts` (permiso concedido → token Expo con projectId EAS → `POST /notifications/celebrations/{id}/devices`; denegado; simulador/web no soportado; sin projectId; fallo de token) y captura `permisos-push-web-no-soportado-360.png`.
**No verificado**: recepción real, builds EAS, credenciales APNs/FCM, dispositivo físico. `REQ-F19-*` siguen `BLOCKED-EXTERNAL`. Plugin `expo-notifications` añadido a la config.

**2026-12-06 · FCM Android:** `android.googleServicesFile` desde la variable de EAS `GOOGLE_SERVICES_JSON` (tipo archivo, nunca en el repo) y canal Android creado antes de pedir el permiso. Pasos para Pablo y lo NOT VERIFIED en [fcm-android.md](../../fcm-android.md).
