# M5 · Bienvenida y transición de arranque

Rama `feat/m5-bienvenida` → `chore/deploy-contabo-coolify`. Evidencia: `docs/progress/evidence/m5-bienvenida/`.

## Requisitos y estado

| Requisito | Estado | Evidencia |
|---|---|---|
| Transición del splash nativo a la primera pantalla, < 1,2 s, sin esperar si los datos ya están | PASS (web, demo de la cortina). BLOCKED-EXTERNAL en iOS y Android | `test/welcome.test.tsx` (curtain), `gif/arranque-*`, `recorrido-p3.json` |
| Ningún cuadro en blanco al arrancar (antes el root layout devolvía `null` mientras cargaba la fuente) | PASS (prueba de unidad) | «while the brand font loads…» en `welcome.test.tsx` |
| Reducir movimiento: sin animación (cortina y dibujos) | PASS | 2 pruebas y `gif/arranque-390-claro-reducir-movimiento.gif` |
| Bienvenida paginada de 5 páginas, deslizar, puntos, Siguiente, Saltar, Crear mi cuenta y Ya tengo cuenta | PASS (web) | `pasada3/`, `gif/deslizar-*` |
| Se muestra una sola vez (almacenamiento local) | PASS | 3 pruebas |
| Dibujos del sistema de DOne, dos nuevos (`templatePick`, `giftsVendors`), sin colores nuevos | PASS | `packages/ui/src/identity.test.tsx` (las pruebas existentes de escena, pastel y tokens recorren los nuevos) |
| Web a 1280: centrada, columna de 560 px | PASS | `pasada3/p3-pagina*-1280-*` |
| Lector de pantalla «Página 2 de 5», objetivos de 44, contraste de tokens | PASS en web/jsdom. VoiceOver y TalkBack sin probar | `recorrido-p3.json` |

## Decisiones (para el dueño)

- **En la web, `/` sigue mostrando la portada pública** (decisión del 2026-11-21) y la bienvenida automática es solo de iOS y Android. En la web la bienvenida se puede abrir en `/bienvenida`. Si se quiere también en la web la primera vez, basta un cambio en `anonymous-home.web.tsx`.
- «Saltar» lleva a entrar, como pasaba antes de M5. La última página ofrece crear la cuenta o entrar.
- La bandera se guarda al abrir la bienvenida, no al terminarla, para que salga una sola vez aunque se cierre a mitad.
- BUG-18: solo se mueven la cortina, que es una capa encima, y transformaciones cuyo reposo es la identidad. Si una animación no corriera, el contenido igual queda visible, y un temporizador desmonta la cortina en cualquier caso.
- El tamaño del D en la cortina supone el splash heredado `resizeMode: contain`. Hay que comprobarlo en un teléfono real; si el splash nativo dibuja el D más pequeño, se nota un salto de tamaño.
