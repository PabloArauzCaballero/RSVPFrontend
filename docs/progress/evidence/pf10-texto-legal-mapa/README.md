# PF-10 · Texto legal del mapa en el editor (2026-12-04)

Capturas de `/privacidad` en la web pública (`apps/seo-web`, `next dev` local en el puerto 3311), Chromium de Playwright, 390×844,
`deviceScaleFactor: 2`, claro y oscuro, es-BO y en-US (cabecera `Accept-Language`). `*-arriba.png` muestra la línea de versión
(`2026-12-04`) y `*-mapa.png` la frase nueva junto a «Ver mapa» / «Show map».

Comprobado en cada una de las cuatro combinaciones: la línea de versión nueva aparece 1 vez, la frase nueva aparece 1 vez en la
lista de «Con quién los compartimos», `document.documentElement.scrollWidth` es 390 (sin desplazamiento horizontal) y el fondo es
`rgb(255, 255, 255)` en claro y `rgb(10, 10, 11)` en oscuro. La burbuja «N» abajo a la izquierda es el indicador de `next dev`.

No capturado: la pantalla de privacidad de `apps/universal` (web, iOS, Android). Usa las mismas claves de `@rsvp/i18n`; la cubre
`apps/universal/test/legal.test.tsx` (versión en es-BO y en-US).
