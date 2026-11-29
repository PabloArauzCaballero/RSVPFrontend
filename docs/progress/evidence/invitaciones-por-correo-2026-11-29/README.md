# Invitación por correo a los invitados · lado cliente (decisiones 14 y 15)

Fecha: 2026-11-29. Superficie: app universal (Expo Router) compilada para web, en Chrome real a 360 y 1280 px.
**Contra qué se probó:** un mock fiel del contrato acordado (`packages/testing/src/contract-mock.ts`) servido en el mismo
origen que la app (`/api`). **NO contra el backend real** (BE #192): este entorno tiene PostgreSQL 16 y RabbitMQ pero no Docker ni Identity (Java) ni Kong, y el backend verificó Guest con su propia prueba HTTP+PostgreSQL, no por gateway; levantar Celebration, Identity y Guest reales para el navegador no se logró aquí. **NO iOS ni Android.**

Reproducir: `CHROMIUM_PATH=<chrome> node apps/universal/scripts/e2e-email-invites.mjs` (exporta la app en producción, inicia sesión por la pantalla de
acceso contra un Identity mínimo del propio script, y escribe `e2e-result.json` y las capturas aquí).

| Captura | Estado |
|---|---|
| `01-lista-estados-{360,1280}.png` | Lista con estado por invitado (entregado, enviado, en cola, rebotó, falló, se dio de baja), fecha del último envío en la zona de la celebración, «Reenviar» o el motivo por el que no hay botón |
| `02-hoja-elegir-*` | Hoja «¿A quién le envías la invitación?»: A todos, A los que faltan por responder, Uno por uno |
| `03-hoja-resumen-*` | Resumen previo: a cuántos, a quiénes (correo enmascarado), cuántos se omiten y por qué, límites; el envío exige confirmar |
| `04-movimiento-reducido-360` | La hoja con `prefers-reduced-motion: reduce` (0 animaciones en curso) |
| `05-uno-por-uno-*` | Modo de selección con casillas de 44 px; sin correo = no elegible |
| `06-enviado-1280` | Confirmación «N correos en cola» |
| `07-bloqueo-correo-sin-verificar-*` | Decisión 15: 403 `EMAIL_VERIFICATION_REQUIRED` → hoja de código de la app (#225) sobre el resumen |
| `08-hoja-codigo-*` | La hoja de código lista para escribir los 6 dígitos |
| `13-correo-apagado-*` | Correo apagado (503 `DependencyUnavailable`): la lista sin botón, sin pie por fila, sin aviso; compárese con `01-lista-estados-*` (encendido) |
| `09-error-limite-*`, `10-error-sin-conexion-360` | 429 genérico (Kong) con espera y reintento con la misma llave; sin conexión (texto sin «lo que escribiste») |
| `09b-error-cuota-360` | 429 `INVITATION_LIMIT_REACHED`: cuota restante, sin «Reintentar» |
| `09c-error-sin-publicar-360` | 409 `CELEBRATION_NOT_PUBLISHED`: mensaje y «Publicar invitación» (lleva a `/publicar`) |
| `11-csv-correos-por-fila-*` | Importación CSV: línea y motivo por fila antes de enviar |
| `12-english-summary-360` | Resumen en en-US |

## Comprobaciones automáticas de la corrida (`e2e-result.json`)
Sin desborde horizontal a 360 y 1280; todos los botones de las hojas y filas ≥ 44 px; axe (críticos y serios) sin hallazgos en lista 360/1280,
resumen 360/1280 y bloqueo 360; Enter abre la hoja, Tab se queda dentro y Escape la cierra devolviendo el foco a «Enviar por correo».

## Lo que NO cubre
Backend real (preview/send/status, 403 real, entrega, rebote, límites del servidor); lector de pantalla real (VoiceOver/TalkBack/NVDA);
iOS y Android; modo oscuro y 768 px; reenviar el enlace de verificación (Identity no está en el mock); correos HTML (son del backend).

Las capturas 02, 08 y 09 se toman 700 ms después de abrir (animación de la hoja terminada). Las capturas de la primera versión del PR (ruta `/notifications` equivocada) fueron reemplazadas.
