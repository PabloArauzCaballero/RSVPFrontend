# PF-10 · Texto legal del mapa en el editor (2026-12-04)

Capturas de `/privacidad` en la web pública (`apps/seo-web`, `next dev` local en el puerto 3311), Chromium de Playwright, 390×844,
`deviceScaleFactor: 2`, claro y oscuro, es-BO y en-US (cabecera `Accept-Language`). `*-arriba.png` muestra la línea de versión
(`2026-12-04`) y `*-mapa.png` la frase nueva junto a «Ver mapa» / «Show map».

Comprobado en cada una de las cuatro combinaciones: la línea de versión nueva aparece 1 vez, la frase nueva aparece 1 vez en la
lista de «Con quién los compartimos», `document.documentElement.scrollWidth` es 390 (sin desplazamiento horizontal) y el fondo es
`rgb(255, 255, 255)` en claro y `rgb(10, 10, 11)` en oscuro. La burbuja «N» abajo a la izquierda es el indicador de `next dev`.

## App (`apps/universal`, web) · 2026-12-05

`app-privacidad-*.png`: `/privacidad` de `apps/universal` en Expo web, con el arnés de `apps/universal/playwright.config.ts`
(mock de contrato `scripts/visual-mock.ts` en el puerto 28300 y `npx expo start --web --port 8311 --clear`, sin sesión), Chromium
1243, 390×844, `deviceScaleFactor: 2`, `reducedMotion: reduce`; idioma por `locale` del navegador y esquema por `colorScheme`.
`*-arriba.png` muestra «Versión 2026-12-04 · Vigente desde el 4 de diciembre de 2026» («Version 2026-12-04 · In effect since
December 4, 2026») y `*-mapa.png` la frase nueva después de «Ver mapa» / «Show map».

En las cuatro combinaciones: `lang` correcto, `data-theme` igual al esquema, la frase nueva aparece 1 vez, `scrollWidth` 390 y
fondo `rgb(255, 255, 255)` / `rgb(10, 10, 11)`.

## axe (wcag2a, wcag2aa, wcag21a, wcag21aa) a 390×844 · 2026-12-05

| Superficie | es-BO claro | es-BO oscuro | en-US claro | en-US oscuro |
| --- | --- | --- | --- | --- |
| seo-web `/privacidad` (`next dev`, sin el indicador `nextjs-portal`) | 0 | 0 | 0 | 0 |
| app `/privacidad` (Expo web) | 0 | 0 | 0 | 0 |

0 violaciones de cualquier impacto (no solo críticas o serias).

## Pendiente para Claude en el Mac

- iOS y Android: abrir Registro › «Política de privacidad» (ruta `/privacidad`). Mirar la línea «Versión 2026-12-04 · Vigente
  desde el 4 de diciembre de 2026» bajo el título y, en «Con quién los compartimos», la frase «En el editor de la invitación, el
  mapa del lugar marcado se abre solo…» después de la de «Ver mapa». Esperado: las dos, una vez cada una, sin cortes, en claro y
  oscuro, es-BO y en-US.
- Registro real contra Identity con `termsVersion: "2026-12-04"` (Docker no se usa en la nube): ver el cuerpo de FE #295,
  «Pasos para Claude en el Mac».
