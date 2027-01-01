# P-2 · Privacidad: el invitado escribe al anfitrión por WhatsApp (W6-5) · 2026-12-06

Decisión de Pablo del 2026-12-06 (registrada en `docs/progress/DECISIONS.md`, «P-2 · Sentido invitado → anfitrión»). Una línea nueva
en la lista «Dentro de DOne» / «Within DOne» de «Con quién los compartimos», justo después de la línea anfitrión → invitado.

## Capturas

`capture.cjs` (en esta carpeta): Chromium de Playwright 1.62.1 (Linux, contenedor de la sesión), 390×844, `deviceScaleFactor: 2`,
claro y oscuro, idioma por `locale` del navegador y `Accept-Language`. Desplaza hasta la línea anfitrión → invitado y captura.

- Web pública: `apps/seo-web` con `next dev -p 3311`, ruta `/privacidad`.
- App universal: `apps/universal` con `expo start --web --port 8311` contra el simulador del arnés visual (`scripts/visual-mock.ts`,
  puerto 28300), ruta `/privacidad` (pantalla `(auth)/privacidad.tsx`, `LegalScreen`).
- `antes-*`: rama oficial `47f25873` sin el cambio. `despues-*`: con el cambio.
- pt-BR solo en la web y solo «después»: no hay textos legales pt-BR; la página responde con `<html lang="es-BO">` y la política
  es-BO, que ya trae la línea (la captura `antes` era idéntica a la es-BO).

Medido en cada captura «después» (10): la línea aparece 1 vez (búsqueda por el nombre del botón citado: «Escribir por WhatsApp» /
«Write on WhatsApp»), `scrollWidth` = 390 (sin desplazamiento horizontal). En «antes» la búsqueda da 0 en las 10.

No capturado: iOS y Android (usan las mismas claves de `@rsvp/i18n`; NOT VERIFIED en dispositivo) y 360/768/1280 px (el cambio es una
línea de texto en una lista que ya existía; las capturas de 390 son las pedidas).
