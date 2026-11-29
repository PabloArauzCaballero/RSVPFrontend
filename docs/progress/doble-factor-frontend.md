# Doble factor por correo: frontend (decisiones 13 y 15)

Rama `feat/doble-factor-front`, base `chore/deploy-contabo-coolify`.

- Registro con código: ya existía (`EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF`). Verificado contra el Identity real con la prueba exigida y sin exigir. Se corrigió que el foco no iba a la casilla del código y se cambió el campo por seis casillas.
- Inicio de sesión en dispositivo nuevo: `DEVICE_VERIFICATION_REQUIRED` abre la pantalla del código (seis casillas, pegar, autocompletado, envío al completar, reenvío tras `resendAfter`, error neutro, bloqueo a los cinco fallos, 429 con cuenta atrás, «Recordar este dispositivo» marcada). Web: cookie `rsvp_device` HttpOnly (no se toca desde JS). Nativo: `deviceToken` en el llavero (`rsvp.device-tokens`).
- Publicar exige correo verificado: hoja con explicación, envío del código y vuelta a la confirmación (o reintento tras el 403 estructurado). `useEmailGate()` queda listo para «Enviar a invitados» cuando exista ese botón.
- Evidencia: `docs/progress/evidence/doble-factor/` y `apps/universal/e2e/real/README.md`.

No verificado: build nativo en dispositivo/simulador; Celebration real que responda `EMAIL_VERIFICATION_REQUIRED` (simulado en el gateway del e2e a partir del claim real); correo HTML real por Resend.
