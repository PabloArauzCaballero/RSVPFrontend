# Doble factor por correo: frontend (decisiones 13 y 15)

Rama `feat/doble-factor-front`, base `chore/deploy-contabo-coolify`.

- Ronda 3: la acción SIEMPRE va al servidor; la hoja del código se abre solo con el 403 EMAIL_VERIFICATION_REQUIRED (sin bloqueo por el claim ni aviso), para que con la exigencia apagada toda cuenta siga publicando.
- Revisión UX (ronda 2): el cierre de la hoja nunca se rechaza, 429 al enviar pasa a la fase del código y conserva fase y espera al reabrir, mensajes propios de fallo al verificar y de sesión no renovada, control de reenvío con nombre estable y aria-disabled, registro con envío al completar, botones a ancho completo, aviso arriba.
- Registro con código: ya existía (`EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF`). Verificado contra el Identity real con la prueba exigida y sin exigir. Se corrigió que el foco no iba a la casilla del código y se cambió el campo por seis casillas.
- Inicio de sesión en dispositivo nuevo: `DEVICE_VERIFICATION_REQUIRED` abre la pantalla del código (seis casillas, pegar, autocompletado, envío al completar, reenvío tras `resendAfter`, error neutro, bloqueo a los cinco fallos, 429 con cuenta atrás, «Recordar este dispositivo» marcada). Web: cookie `rsvp_device` HttpOnly (no se toca desde JS). Nativo: `deviceToken` en el llavero (`rsvp.device-tokens`).
- Publicar exige correo verificado: hoja con explicación, envío del código y vuelta a la confirmación (o reintento tras el 403 estructurado). `useEmailGate()` queda listo para «Enviar a invitados» cuando exista ese botón.
- Evidencia: `docs/progress/evidence/doble-factor/` y `apps/universal/e2e/real/README.md`.

No verificado: build nativo en dispositivo/simulador; Celebration real que responda `EMAIL_VERIFICATION_REQUIRED` (simulado en el gateway del e2e a partir del claim real); correo HTML real por Resend.
