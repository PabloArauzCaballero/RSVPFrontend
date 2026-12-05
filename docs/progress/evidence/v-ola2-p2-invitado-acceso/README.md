# P2 · Invitado y acceso: evidencia (plan visual 04-12, FE #288)

Fecha: 2026-12-05. Rama `fix/v-ola2-p2-invitado-acceso` sobre `chore/deploy-contabo-coolify` (`3234c907`).

## Cómo se tomaron las capturas

- Expo web (`expo start --web`) contra el simulador de contrato de la puerta visual (`scripts/visual-mock.ts`), igual que `playwright.config.ts` (puertos 8310 con sesión, 8311 sin sesión, simulador 28300).
- Chromium 1243 de Linux (`/opt/pw-browsers/chromium-1243`), 390×844, `deviceScaleFactor: 2`, `es-BO` y `America/La_Paz`, reloj fijo en `2026-11-04T15:00:00Z` (el de la puerta visual).
- «Antes»: el mismo servidor con los cambios del paquete apartados (`git stash`) y Metro reiniciado. «Después»: Metro reiniciado con los cambios.
- Cada imagen muestra a la izquierda el antes y a la derecha el después, a la mitad de tamaño.
- Los errores del servidor (503, 429) se simulan respondiendo a `POST /rsvp/resolve` desde Playwright (`page.route`). Las dos capturas del error se tomaron de nuevo tras la corrección, sin el «antes» al lado, a 390×844.

| Archivo | ID | Qué se ve |
|---|---|---|
| `rsvp-enlace-error-503.png`, `rsvp-enlace-error-429.png` | V23 | Solo el después, en dos capturas propias (corrección del 2026-12-05): `/rsvp/{token}` con `POST /rsvp/resolve` respondido con 429 (`Retry-After: 30`) y con 503. Las dos dicen «No pudimos abrir tu invitación» con «Reintentar» y el dibujo del servidor (`serverError`), ya no el wifi tachado. La pantalla es la misma por diseño (el invitado no necesita distinguir 429 de 503); los archivos difieren solo en 17 píxeles de suavizado del texto. Antes del paquete la pantalla quedaba en «Abriendo tu invitación» sin salida |
| `proveedor-r-error.png` | V24 | `/r/{id}`: el dibujo de «sin conexión» se cambia por el de proveedor. El estado de error (en la web no se alcanza con este servidor) está en la prueba unitaria |
| `rsvp-token.png`, `rsvp-token-oscuro.png` | V25, V26 | «(hora de America/La_Paz)» pasa a «(hora de Bolivia)»; el selector ofrece ES · EN · PT |
| `rsvp-token-pt.png` | V25, V26 | Teléfono en portugués: antes el selector marcaba ES sobre una pantalla en portugués; ahora marca PT y la zona dice «Horário da Bolívia» |
| `rsvp-publico.png`, `rsvp-publico-oscuro.png` | V26, V43 | Formulario sin enlace: mismo aspecto; nombre y correo ahora ofrecen autocompletar (probado en la unitaria) |
| `rsvp-publico-enlace.png` | V31 | Enlace personal tras registrarse: de solo lectura (no abre el teclado), en la letra de datos |
| `regalos.png`, `regalos-sin-titulo.png` | V32 | Sin título de la celebración, debajo de «Regalos» ya no aparece `ana-y-luis` |
| `auth-login.png` | V29 | Pantalla de acceso sin cambio visible (el ajuste al teclado solo actúa en iOS) |

## Lo que no se pudo ver aquí

- V29 (teclado) y V30 (letra grande en las cajas del código) solo se ven en un iPhone: el navegador no tiene teclado en pantalla ni Dynamic Type. Quedan sin verificar en el dispositivo.
- V28 (arrastre del mapa con un dedo) es comportamiento táctil; está cubierto por `packages/celebration-theme/src/map/leaflet-map.test.tsx` y falta probarlo en un teléfono.
