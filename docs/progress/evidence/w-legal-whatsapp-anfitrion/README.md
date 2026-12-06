# W-legal · Línea de privacidad sobre WhatsApp del anfitrión (P-2, FE #296) · 2026-12-04, actualizada 2026-12-06

Capturas de `/privacidad` en la web pública (`apps/seo-web`, `next dev` local en el puerto 3311), Chromium de Playwright, 390×844,
`deviceScaleFactor: 2`, claro y oscuro, es-BO y en-US (cabecera `Accept-Language`). `*-arriba.png` muestra la línea de versión
(`2026-12-06`, capturas rehechas el 2026-12-06 en el Mac con el Chrome del sistema) y `*-whatsapp.png` la línea nueva en la lista «Dentro de DOne» / «Within DOne» de «Con quién los compartimos».

Comprobado en cada una de las cuatro combinaciones: la línea de versión nueva aparece 1 vez, la línea nueva aparece 1 vez y es un
`<li>` propio, `document.documentElement.scrollWidth` es 390 (sin desplazamiento horizontal), el fondo es `rgb(255, 255, 255)` en
claro y `rgb(10, 10, 11)` en oscuro, y el texto del `<li>` es `rgb(11, 11, 12)` / `rgb(244, 244, 245)`. La burbuja «N» abajo a la
izquierda es el indicador de `next dev`.

**Aprobado por Pablo el 2026-12-06** ([comentario en FE #297](https://github.com/PabloArauzCaballero/RSVPFrontend/pull/297#issuecomment-7458595910)). pt-BR no tiene textos legales en el repositorio.

**Pantalla de privacidad de la app** (`apps/universal`, web exportada con el arnés visual del proyecto y su simulador, 390×844, es-BO,
claro y oscuro, Chrome del sistema en el Mac): `privacidad-app-es-BO-{light,dark}-arriba.png` (versión 2026-12-06) y
`privacidad-app-es-BO-{light,dark}-whatsapp.png` (la línea nueva en «Dentro de DOne»). No capturado en iOS ni Android: usa las mismas
claves de `@rsvp/i18n` y la cubre `apps/universal/test/legal.test.tsx`.
