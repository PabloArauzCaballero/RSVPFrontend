# L7 · Idiomas en la app (FE) — evidencia

Fecha: 2026-11-30. Rama `feat/m7-traducir-diseno` (PR FE #266), base `chore/deploy-contabo-coolify` (`c763c60b`). Contrato: Celebration OpenAPI **1.15.0** del PR BE #207 (L3), leído de la rama `feat/m7-traducir-diseno` del backend.

Decisión del dueño (30/11): «en idiomas simplemente es cargar los idiomas a los que se puede traducir, no que el usuario lo traduzca».

## Qué cambió

| Superficie | Antes | Ahora |
|---|---|---|
| App · «Idiomas» (`apps/universal/src/host/translation-editor.tsx`) | Formulario para escribir cada texto en cada idioma; «Agregar idioma» solo con es-BO/en-US | Casillas Español / English / Português, idioma principal y estado por idioma («Traduciendo…», «Traducido», «Sin traducir por ahora») leído de `GET /celebrations/{id}/auto-translations`; consulta cada 5 s solo mientras algún idioma está `TRANSLATING`. «Corregir traducción» (botón secundario por idioma) abre el editor anterior, con la traducción de la máquina **dentro del campo** (ronda 2; antes era un placeholder). |
| Corrección a mano | Editar una respuesta de las FAQ guardaba `""` en las demás | Las FAQ que no se tocan se guardan con la traducción de la máquina (o el original), porque `faq` es una clave entera en el servidor y la del anfitrión gana. |
| Barra fija de guardado (reseña de #266, 375×667) | Aviso rojo + estado + botón (≈200 px) tapaban el error del campo | El error queda en el campo; la barra solo lleva estado y botón (se mide en el recorrido: el error termina en y=191 y el botón empieza en y=546). |
| Vista previa de la app (`preview-model.ts`, `device-preview.tsx`) | Original + traducción a mano | Original < máquina < anfitrión, claves enteras; `blocks` bloque a bloque y campo a campo (la misma regla que el servidor). |
| Invitación pública (seo-web) | Selector solo es-BO/en-US; idioma por `Accept-Language` | Selector con Português; `?lang=` va a la API (gana sobre `Accept-Language` y separa cachés); aviso discreto cuando `translationStatus` es `TRANSLATING` o `UNAVAILABLE`. |
| i18n | es-BO y en-US | Catálogo **pt-BR** para todo lo que ve un invitado: `common`, `celebration`, `rsvp`, `directory`, `gifts` (sin `host`), `moderation` (sin `admin`). Tipado clave por clave contra es-BO (`DeepStrings`). |
| Pantallas de invitado en la app | Idioma de la app | `GuestLanguage` en `(guest)/_layout`: un teléfono en portugués las ve en pt-BR; los demás, en el idioma de la app. |
| Idioma de la app (anfitrión) | es-BO / en-US | **Sin cambio**: no se ofrece pt-BR para las pantallas del anfitrión (host, admin, portal, asistente de regalos no están traducidos; ofrecerlo dejaría la app a medias). |
| Errores | `UNSUPPORTED_LOCALE` usaba el mensaje genérico de idiomas | Mensaje propio: «Ese idioma no está disponible. Puedes elegir español, inglés o portugués.» |

## Comandos (exit 0 salvo donde se dice)

```
$ yarn lint                                   → 19 successful, 19 total; exit 0
$ yarn typecheck                              → 19 successful, 19 total; exit 0
$ yarn workspace @rsvp/i18n test              → 7 files, 57 passed
$ yarn workspace @rsvp/query-hooks test       → 32 files, 384 passed
$ yarn workspace @rsvp/celebration-theme test → 27 files, 3870 passed
$ yarn workspace @rsvp/ui test                → 25 files, 404 passed
$ yarn workspace @rsvp/ui-web test            → 1 file, 26 passed
$ yarn workspace @rsvp/seo-web test           → 41 files, 412 passed
$ yarn workspace @rsvp/universal test         → 117 files, 1612 passed
$ yarn harness:validate                       → Harness frontend: 28 carriles, 61 skills y recarga por prompt válidos.
```

Pruebas nuevas: `packages/i18n/test/pt-br.test.ts`, `apps/universal/test/l7-languages.test.tsx` (11), `apps/seo-web/tests/l7-languages.test.tsx` (3), y aserciones nuevas en `packages/query-hooks/test/hook-routes.test.tsx`.

Mutaciones (cada una hace fallar la prueba nueva y se revirtió):

```
faqBase sin traducción de máquina (vuelve a guardar "")           → l7-languages.test.tsx: 1 failed | 10 passed
vista previa sin traducción automática                             → l7-languages.test.tsx: 1 failed | 10 passed
selector público sin pt-BR                                         → seo-web l7-languages.test.tsx: 1 failed | 2 passed
```

Pruebas viejas adaptadas (no debilitadas): las de M7 y REQ-F11-03 abren primero «Corregir traducción»; la de «un solo idioma» comprueba el aviso nuevo y la casilla de Português; la ruta de `usePublicInvitation` ahora lleva `?lang=`.

## Recorrido en Chromium (Playwright) — `recorrido/walk.txt`: 45 PASS, 0 FAIL

- App: Expo web (`expo start --web`) contra el **mock de contrato del repo** (`apps/universal/scripts/visual-mock.ts`), con `GET …/auto-translations` respondido por `page.route` con la forma de 1.15.0. 375×667 claro/oscuro, 390×844, 1280. Casillas de 44 px, sin scroll horizontal, axe sin críticos/serios, PATCH `{"supportedLocales":["es-BO","en-US","pt-BR"],"defaultLocale":"es-BO"}`.
  - axe encontró en la primera pasada `aria-progressbar-name` en el indicador de «Traduciendo…»; se corrigió (indicador oculto a la tecnología de asistencia, el texto al lado lo dice) y la segunda pasada salió limpia.
- Invitación pública: `next dev` de seo-web contra `recorrido/l3-proxy.mjs`, un **sustituto** delante del mock que imita la lectura pública de 1.15.0 (`?lang=`, `translationStatus`, textos traducidos). 375 claro/oscuro pt-BR, 768 en-US, 1280 pt-BR, 375 es-BO: texto traducido, selector marcado, enlaces de 44 px, sin scroll horizontal, axe limpio. La «N» abajo a la izquierda en las capturas públicas es el indicador de `next dev`, no de la página.

## Lo que NO se probó

- **Backend real.** No hay Docker en este contenedor: ni Kong, ni Celebration 1.15.0, ni LibreTranslate. El recorrido usa el mock de contrato y un sustituto de la lectura pública. Falta el recorrido contra TEST después de desplegar BE #207.
- **iPhone/Android reales.** Solo Chromium con Expo web; ni EAS ni TestFlight.
- **gitleaks**: no está instalado aquí y no se pudo instalar; revisé el diff a mano (sin secretos; el token del mock es sin firma y no está en el repo).
- **Comparación visual contra la línea base** (`e2e/__screenshots__`): no se corrió.
- **Lock de contratos:** `backend.lock.json` sigue en la versión desplegada; `TranslationStatus`/`CelebrationAutoTranslations` están escritos a mano en `query-hooks` hasta subir el lock a 1.15.0 (cuando BE #207 esté desplegado).
- Calidad del portugués: traducido sin revisión de una persona nativa.
- Textos legales (`/privacidad`, `/terminos`): siguen en es-BO/en-US (revisados por abogado; no se traducen sin revisión legal).

## Antes

Las capturas «antes» son las de M7 en `../m7-traduccion/capturas/` (`app-translations-360-es-BO.png`: el editor obligaba a traducir a mano; `public-360-light-en-US.png`: el selector público solo tenía Español/English).

## Revisión, ronda 2 de #266 (reseña de `77bb7a4a`, 2026-12-01)

Base: `chore/deploy-contabo-coolify` sigue en `c763c60b`; ninguno de los PRs que van antes en el orden de fusión (BE #209, BE #207, FE #274, #271, #268, #272) está fusionado todavía, así que no hay nada que traer. Contrato: Celebration 1.15.0 de BE #207 en `c9bbbf9f` (sin cambios en `TranslationStatus`, `AutoTranslatedLocale`, `CelebrationAutoTranslations` ni en `?lang=` de la lectura pública).

| Hallazgo | Qué se hizo | Prueba |
|---|---|---|
| Bloqueante · «Volver» en «Corregir» perdía lo escrito sin aviso (`translation-editor.tsx:296`) | Con cambios sin guardar, «Volver» abre «¿Salir sin guardar?» con «Seguir corrigiendo» y «Salir sin guardar». Sin cambios vuelve directo. | `l7-languages.test.tsx` («Volver» con y sin cambios). Mutación `back = onBack` → falla. |
| Bloqueante · cambiar el idioma principal sin advertencia (`translation-editor.tsx:235`) | Guardar con otro idioma principal pide confirmación antes del PATCH: «Cambiarlo no traduce nada. Lo que escribiste se tomará como texto en {{idioma}}…». «Dejarlo como está» no envía nada. Agregar o quitar idiomas sin tocar el principal guarda directo. | `l7-languages.test.tsx` (aviso, cancelar, confirmar). Mutación `save = send` → falla. |
| Importante 3 · `?lang=pt-BR` salía con `<html lang="es-BO">` y el marco en español | En `/c/` y `/rsvp/` el middleware acepta pt-BR (por `?lang=` o un navegador en portugués) y `siteDocument()` da `lang` y traductor al layout: `<html lang="pt-BR">`, cabecera y pie en portugués (`locales/pt-BR/site-chrome.ts`). El resto del sitio sigue en es-BO/en-US y no se guarda cookie. | `seo-web/tests/l7-languages.test.tsx` (middleware y layout). |
| Importante 4 · la traducción de la máquina como placeholder | El campo arranca con el texto de la máquina. Un campo igual al de la máquina no es corrección: no se envía ni pasa a `manualKeys`. Vaciar un campo corregido lo devuelve a la máquina. Lo mismo para FAQ, actividades y bloques del diseño (por bloque). | `l7-languages.test.tsx` y `design-translations.test.tsx`. |
| Importante 5 · el comentario decía que `contract-conformance.ts` listaba la excepción y no era así | Excepción real `PendingL3` con un cable trampa: si el lock trae alguno de los tres esquemas, `tsc` falla y hay que poner los `Equal`/`FieldsExist` que quedan escritos ahí. Lo comprobé agregando un esquema que sí existe (`EventTypeTranslation`): `TS2344`. | `yarn typecheck`. |
| Importante 6 · sin recorrido contra el backend real | No es bloqueante de este PR por decisión de la orquestación: lo hace el integrador después de fusionar BE #207. Pasos abajo. | — |
| Diseño · el estado quedaba bajo el pliegue a 375×667 | «Traducción automática» va justo debajo de la elección de idiomas, antes del idioma principal. | Prueba de orden y recorrido. |
| Diseño · el chip del idioma principal se veía gris | `ToggleChip` con `locked`: no se puede tocar (`aria-disabled`), pero conserva el aspecto de marcado. Dice «Español · principal». | `l7-languages.test.tsx` y recorrido. |
| Diseño · «0 de 1 textos corregidos a mano» | El contador solo aparece si hay alguno corregido. | `l7-languages.test.tsx`. |
| Menor · `guest-language.tsx` | Documentado: decide el primer idioma del teléfono. | — |
| Menores de la reseña de `e67500ae` | `BLOCK_TEXT_LIMITS` marcado como techo del servicio, no límite del editor; el autor de una cita sin traducción queda escrito como límite conocido. | — |
| `lang` en un bloque sin traducir | Issue #273. | — |

### Comandos y recorrido de la ronda 2

```
$ yarn lint                          → 19 successful, 19 total; exit 0
$ yarn typecheck                     → 19 successful, 19 total; exit 0
$ yarn test --concurrency=2          → 33 successful, 33 total; exit 0
    universal 1616 passed (+1 omitida previa), seo-web 414, i18n 57, query-hooks 384, celebration-theme 3870
```

Mutaciones (revertidas): `back = onBack` y `save = send` → `l7-languages.test.tsx`: 2 failed | 14 passed. Cable trampa del contrato con un esquema existente → `TS2344`.

Recorrido en Chromium (`recorrido/capture-ronda2.cjs`, mismo stack que la ronda 1: mock de contrato + sustituto `l3-proxy.mjs`): `recorrido/walk-ronda2.txt`, **32 PASS, 0 FAIL**. Capturas `capturas/r2-*.png` a 375×667 claro y oscuro: «Idiomas», aviso del idioma principal, «Corregir» con el texto de la máquina, «¿Salir sin guardar?» y la invitación pública en pt-BR.

### Pasos para el integrador: recorrido contra el backend real con LibreTranslate

Después de fusionar BE #209 → BE #207 y desplegar Celebration 1.15.0 con LibreTranslate en TEST:

1. Subir el lock: `backend.lock.json` a la versión desplegada (1.15.0), regenerar `packages/contracts` y reemplazar `Expect<NotInContractYet>` en `packages/query-hooks/src/celebration/contract-conformance.ts` por las tres líneas comentadas allí. `yarn typecheck` debe pasar.
2. En la app (anfitrión), en una celebración publicada escrita en español: «Mi invitación → Idiomas», marcar English y Português, «Guardar cambios». Esperar que cada idioma pase de «Traduciendo…» a «Traducido» (la pantalla consulta cada 5 s).
3. Abrir `https://<sitio de TEST>/c/<slug>?lang=en-US` y `?lang=pt-BR`. Comprobar: el contenido está traducido, el selector marca el idioma, `<html lang>` es `en-US` / `pt-BR` y el pie está en ese idioma. Mientras traduce, debe verse «Some texts are still being translated.» / «Alguns textos ainda estão sendo traduzidos.».
4. Probar con un título de diseño escrito por el anfitrión (la queja del build 27): aparece traducido en `?lang=en-US`.
5. «Corregir traducción» en English: cambiar una palabra del Nombre, guardar. La página en inglés muestra la corrección y el estado dice «Tiene textos que corregiste a mano».
6. Negativos: cambiar el idioma principal pide confirmación; «Volver» con cambios sin guardar pide confirmación; `?lang=fr-FR` cae al idioma principal.
7. Capturas a 375×667 claro y oscuro, en iPhone si se puede.

### Lo que NO se probó en esta ronda

- El backend real (igual que antes: sin Docker en este contenedor).
- iPhone o Android reales.
- La barra fija de guardado siempre visible es compartida por todas las pantallas de edición (`useSaveHeader`). Ocultarla cuando no hay cambios es un cambio de patrón, fuera de este PR.
- Traducciones a mano obsoletas cuando cambia el original: con L3 la máquina se actualiza sola, pero una corrección a mano no. Sigue siendo una decisión del dueño (elevada).
