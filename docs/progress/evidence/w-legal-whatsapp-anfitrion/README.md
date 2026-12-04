# W-legal · Línea de privacidad sobre WhatsApp del anfitrión (P-2, FE #296) · 2026-12-04

Capturas de `/privacidad` en la web pública (`apps/seo-web`, `next dev` local en el puerto 3311), Chromium de Playwright, 390×844,
`deviceScaleFactor: 2`, claro y oscuro, es-BO y en-US (cabecera `Accept-Language`). `*-arriba.png` muestra la línea de versión
(`2026-12-05`) y `*-whatsapp.png` la línea nueva en la lista «Dentro de DOne» / «Within DOne» de «Con quién los compartimos».

Comprobado en cada una de las cuatro combinaciones: la línea de versión nueva aparece 1 vez, la línea nueva aparece 1 vez y es un
`<li>` propio, `document.documentElement.scrollWidth` es 390 (sin desplazamiento horizontal), el fondo es `rgb(255, 255, 255)` en
claro y `rgb(10, 10, 11)` en oscuro, y el texto del `<li>` es `rgb(11, 11, 12)` / `rgb(244, 244, 245)`. La burbuja «N» abajo a la
izquierda es el indicador de `next dev`.

El texto es una PROPUESTA: Pablo (o su abogado) lo aprueba antes de fusionar. pt-BR no tiene textos legales en el repositorio.

No capturado: la pantalla de privacidad de `apps/universal` (web, iOS, Android). Usa las mismas claves de `@rsvp/i18n`; la cubre
`apps/universal/test/legal.test.tsx` (versión en es-BO y en-US).
