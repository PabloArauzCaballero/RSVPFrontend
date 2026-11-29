# E2E de los códigos por correo contra el Identity real

Pruebas Playwright (Chromium real, 360 y 1280 px) de las decisiones 13 y 15: registro con código, inicio de sesión en dispositivo nuevo
y el aviso de correo sin verificar al publicar. No forman parte de `yarn test`.

Pila (todo local, sin secretos reales):

1. Postgres con una base `identity_fe` y Redis; Identity del backend (`java -jar identity-service.jar`) con
   `IDENTITY_ENVIRONMENT=local IDENTITY_COOKIE_SECURE=false IDENTITY_BCRYPT_STRENGTH=4 IDENTITY_ACCOUNT_CODE_RESEND_SECONDS=1
   IDENTITY_LOGIN_REQUIRES_DEVICE_CODE=true IDENTITY_REGISTER_REQUIRES_EMAIL_PROOF=true` y su `IDENTITY_DATABASE_*`.
2. `npx vite-node e2e/real/gateway.ts` (puerto 8000): `/identity/*` al Identity real; el resto, el mock de contrato más UNA celebración
   borrador `c-1` cuyo `POST /publish` responde 403 `EMAIL_VERIFICATION_REQUIRED` si el token real trae `email_verified=false`
   (el servicio Celebration que lo hará todavía no existe).
3. Build web: `EXPO_PUBLIC_API_URL=/api EXPO_PUBLIC_RSVP_ORIGIN=http://localhost:8081 EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF=true
   npx expo export --platform web --clear --output-dir <dir>`; servirlo con `node e2e/real/static-server.mjs <dir> 8081 8000`
   (mismo origen y reescritura de la ruta de cookies como `deploy/nginx-api-proxy.conf`).
4. `PGPASSWORD=... CHROMIUM_PATH=<chrome> npx playwright test -c playwright.real.config.ts`
   (`REAL_LEGACY=1` con el build sin bandera y el backend sin exigir prueba, para `legacy-register.real.spec.ts`).

Los códigos se leen del outbox de Identity (el evento que Notification convierte en correo). Capturas en `docs/progress/evidence/doble-factor/`.
