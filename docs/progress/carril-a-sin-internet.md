# Carril A · Datos sin internet (2026-12-25)

Rama `feat/a-sin-internet` sobre `integra/anfitrion-libre`. Decisiones en `DECISIONS.md`.

## Qué cambia y por qué

Carril A del plan «anfitrión libre» (brechas **O1** y **O2**). La app nativa del anfitrión abre con lo último que vio aunque no haya internet o el servidor no responda, y un solo aviso en el marco dice qué pasa y de qué hora son los datos: «Sin conexión · datos de las 10:28».

| Punto del encargo | Cómo se cumple |
|---|---|
| 1. Lista explícita | `packages/query-hooks/src/offline/allow-list.ts`: por consulta y campo por campo. Del invitado solo nombre, grupo y respuesta. No se guardan búsquedas ni filtros. El texto libre pasa por un filtro que quita teléfonos, correos, enlaces y tokens |
| 2. Cifrado | XChaCha20-Poly1305 en JavaScript (`@noble/ciphers`, sin módulo nativo), con la clave solo en el llavero y sin salir del teléfono. Atado a la cuenta y a la versión de formato |
| 3. Borrado | Al cerrar sesión, con un 401 y al borrar la cuenta. Al cambiar de cuenta, el archivo anterior se borra al abrir la nueva. Un archivo dañado o de otra versión se descarta. 30 días y 600 000 caracteres de tope |
| 4. Arranque | La sesión guardada abre la app y se renueva detrás. Un fallo de red no la cierra; un 401 sí |
| 5. Aviso | Una línea en el flujo, sin tapar nada, con región viva. Se comprueba con `/health` de Kong y al volver se actualiza solo |
| 6. Sin cambios sin red | Los formularios no abren con una copia y lo dicen. Si la red se corta con uno abierto, lo escrito se queda. Sin cola |
| 7. Sin mezclas | Una copia solo llena una consulta vacía; nunca pisa una respuesta |
| 8. No bloquea | Escrituras agrupadas cada 2 s y cifrado en piezas de 8 KB |
| 9. Web | No guarda nada (el paquete web no lleva la bóveda); el aviso sí aparece |

## Causa raíz y solución de largo plazo

- **Causa raíz:** los datos vivían solo en memoria, y cada pantalla cambiaba sus datos por un error cuando fallaba una relectura.
- **También corregido:** (a) un formulario abierto se desmontaba, con lo escrito, si fallaba la relectura de la celebración; (b) en el navegador, un cambio hecho sin red quedaba en pausa y se enviaba solo al volver; (c) una renovación en vuelo podía revivir una sesión ya cerrada.
- **Con 10 veces los datos:** el tope descarta primero las copias más viejas.
- **Cómo se observa un fallo:** si el llavero o el disco fallan, la app sigue sin copias. Hoy eso **no** se reporta a telemetría.

## Evidencia (2026-12-25)

```
eslint . --max-warnings 0                      0
tsc --noEmit @rsvp/universal                   0
harness:validate                               0
@rsvp/universal   1181 + 1023 pasan, 1 omitida (ya lo estaba)
@rsvp/query-hooks 468 · @rsvp/auth 140 (3 omitidas) · @rsvp/ui 661
@rsvp/i18n 89 · @rsvp/api-client 31 · @rsvp/contracts 10
expo export --platform ios                     0 (Hermes)
expo export --platform web                     0 (0 archivos con la clave o el cifrado)
```

`turbo run typecheck` de los 19 paquetes salió con 2 por `src/push/lifecycle.tsx:75` (CA-2 del catálogo, aparece con `.expo/types` generado por `expo start`). Sin esa carpeta, `tsc` de la app sale con 0.

**Pruebas pedidas:** arranque sin red, 503, plazo agotado, 401, cambio de cuenta, archivo dañado y vuelta de la red en `apps/universal/test/offline-app.test.tsx`. Que ningún teléfono, correo o token llegue al archivo, en `offline-vault.test.ts` y `offline-allow-list.test.ts`.

**500 invitados** (159 KB, Node sin JIT, **no es un teléfono**): cifrar 90 ms en total, tramo más largo 4 ms; abrir 92 ms, tramo más largo 4,6 ms.

**Chromium contra el mock de contratos**, 390×844, 360×780 y 1280, claro y oscuro, es-BO y en-US: sin desborde y axe sin críticos ni serios. Al volver la red el aviso se fue solo en las 7 corridas sin conexión.

| Inicio | Invitados | Gifts (360, en-US) | Aviso con letra al doble |
|---|---|---|---|
| ![](carril-a-sin-internet/inicio-390-claro-es.jpg) | ![](carril-a-sin-internet/invitados-390-oscuro-es.jpg) | ![](carril-a-sin-internet/regalos-360-claro-en.jpg) | ![](carril-a-sin-internet/invitado-nuevo-390-letra-grande.jpg) |

**Puerta visual (Linux, 5 pantallas en 3 anchos):** 6 pasan y 9 fallan (Inicio, Invitados y Regalos). Las 9 **fallan igual en la base**: a las referencias les falta el dibujo de la cabecera. Contra la base, 8 capturas son idénticas y la novena difiere en 1647 píxeles de suavizado de texto. No regeneré referencias.

## Lo no probado

- **iPhone y Android reales:** llavero, archivo, tiempos, VoiceOver y TalkBack. Las pruebas usan sustitutos del llavero y del disco.
- **Backend real:** todo corrió contra el mock de contratos. `/health` se comprobó leyendo `kong.yml`.
- **gitleaks** (no está en esta sesión) y la puerta visual completa en macOS.
- El aviso «Actualizando · datos de las…» (copia en pantalla más de 4 s sin respuesta) solo tiene prueba unitaria.
- La letra grande se probó solo en el aviso, no en toda la pantalla.

## Decisiones y límites para revisar

- En el teléfono, un servidor apagado también se lee «Sin conexión»: sin NetInfo no se distingue. «DOne no responde» sale con 5xx, 429 o plazo agotado.
- De los invitados se guarda **lo que se vio**: quien solo abrió la primera página tiene 50. Buscar y filtrar necesita red.
- El detalle de un invitado y el nombre de quien reservó un regalo no se guardan (D-11.4).
- Un título con siete o más dígitos seguidos se ve con «•••» sin conexión.
- El id de la celebración activa ya se recordaba por cuenta y **sigue** tras cerrar sesión; es opaco.
- La hora del aviso usa el reloj del teléfono, no la zona de la celebración.
- Para Pablo: conviene revisar si la política de privacidad debe mencionar esta copia en el teléfono.

## Reversión

Revertir el PR. No hay contrato, migración ni backend. En los teléfonos quedaría un archivo cifrado que ya nadie lee.

