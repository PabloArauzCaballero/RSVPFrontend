# L5 · Política de privacidad y Términos de uso (E8)

Rama `fix/l5-legal`, base `chore/deploy-contabo-coolify`. Fecha: 2026-11-30. Bug del catálogo: B6 (PF-10).

## Qué cambió

- `packages/i18n/locales/{es-BO,en-US}/legal.ts`: los dos textos se reescribieron completos a partir de lo que hace el código (FE y BE en la rama base). La privacidad tiene 15 secciones y los términos 21. Están en español de tú y tienen su versión en-US. No existe catálogo pt-BR en la base, así que no hay versión pt-BR.
- `packages/i18n/src/legal-content.ts`:
  - nuevo orden de secciones (cada nombre es también el ancla);
  - subtítulos `### ` dentro de una sección;
  - `isDraftLegalVersion` compartido por las dos superficies;
  - `legalPlaceholders` y `legalSegments` para encontrar y resaltar los datos legales que faltan.
- `apps/seo-web/components/legal-document.tsx` y `globals.css`:
  - índice numerado con anclas (en dos columnas desde 768 px) y secciones numeradas;
  - subtítulos `h3` y marcadores `[…]` resaltados con `<mark>`;
  - línea de versión y vigencia, «Volver al índice» y un interlineado de 1,7.
- `apps/universal/src/legal/legal-screen.tsx`, la misma página en la app (web, iOS y Android):
  - el índice salta a cada sección: desplaza la pantalla y lleva el foco del lector de pantalla al título;
  - no anima si la persona pidió movimiento reducido;
  - subtítulos, marcadores resaltados, aviso de borrador con el color de advertencia (antes usaba el de peligro) y «Volver al índice».
- `apps/universal/src/platform/move-focus*.ts`: nueva opción `preventScroll`, opcional y aditiva, para que el desplazamiento propio del índice no se corte en la web.
- Los enlaces del registro, el perfil, el formulario de RSVP y el pie del sitio ya apuntaban a `/privacidad` y `/terminos`; se comprobó que siguen así.

## Versión

`2026-12-01` (antes `2026-11-30-borrador`). Es la que se envía a Identity al registrarse (`termsVersion`, mediante `acceptedLegalVersion`, que rechaza todo lo que no sea una fecha `AAAA-MM-DD`). Desde la ronda 3 ya no hay versión «borrador»: ni aviso de borrador ni `noindex`.

## Nota interna: revisión de un abogado antes de producción

**El texto nuevo reemplaza al anterior por decisión del dueño, pero un abogado boliviano tiene que revisarlo antes de publicarlo en producción** (P6, B6 sigue «Parcial» en el catálogo). Esta nota es interna y no aparece en la página pública. Puntos de fondo que no validó nadie con formación jurídica:

- edad mínima de 18 años (`minors`, `eligibility`);
- plazo de respuesta de 15 días hábiles (`rights`, `consumer`);
- aviso de cambios por correo y con antelación (`changes`, `availability`);
- jurisdicción en los jueces del domicilio de la empresa, sin perjuicio del fuero del consumidor (`law`);
- consentimiento a transferencias internacionales y cláusulas tipo de la UE (`transfers`);
- cesión de datos si la empresa se vende o se fusiona (`sharing` › Otros casos);
- base de «interés legítimo» y referencia al RGPD (`purposes`, `transfers`);
- licencia del contenido con derecho a adaptarlo y traducirlo (`content`);
- facturación a proveedores por clic y su conservación (`purposes`, `retention`).

Faltan además los datos de la empresa, que quedan como marcadores visibles: `[RAZÓN SOCIAL]`, `[NIT]` y `[DOMICILIO]`. El build de producción falla mientras quede alguno (`check:legal-release`, ver `docs/runbooks/releases.md`); TEST puede publicarlos.

## Evidencia (2026-11-30, sandbox en la nube)

| Comprobación | Comando | Resultado |
|---|---|---|
| ESLint | `yarn eslint . --max-warnings 0` | exit 0 |
| Lint, typecheck y pruebas | `yarn turbo run lint typecheck test --filter=@rsvp/i18n --filter=@rsvp/seo-web --filter=@rsvp/universal --force` | exit 0. i18n 36/36, universal 1593 (1 skip que ya estaba en la base), seo-web 412/412 |
| Build de seo-web | `yarn next build` | exit 0 |
| Harness | `yarn harness:validate` | exit 0 |
| axe (WCAG 2.2 AA) | Chromium a 360 px: `/privacidad` y `/terminos` en seo-web (`next dev`) y en la app web (`expo start --web`), claro y oscuro, es-BO y en-US | 0 críticas y 0 serias en las 16 combinaciones |
| Salto del índice en la app web | Playwright | la sección queda 16 px bajo el borde superior, con y sin movimiento reducido. El foco queda en el título («9. Tus derechos y cómo ejercerlos») |
| Desborde horizontal | 1280 px | `scrollWidth` = 1280 |

Las capturas de antes y después están en `docs/progress/evidence/l5-legal/`.

Nota: `src/push/lifecycle.tsx(73)` falla en typecheck solo cuando existe `apps/universal/.expo/types` (lo genera `expo start` y git lo ignora). Con el árbol limpio, el typecheck da 0 errores. No tiene relación con este cambio.

## Lo que no se probó

- iOS y Android reales: el sandbox no tiene macOS, Xcode ni emulador. La pantalla nativa solo se vio en la web (react-native-web). En nativo, el salto usa `ScrollView.scrollTo` y `AccessibilityInfo.setAccessibilityFocus`.
- TEST (`dev.doneapp.events`, `invita-dev.doneapp.events`): el proxy de esta sesión responde 403, así que no hubo recorrido contra el despliegue ni contra el backend real. Las páginas legales no llaman al backend.
- La revisión de un abogado boliviano: queda pendiente (P6, Pablo).

## Datos que se tomaron del dueño y no del código

- La región del alojamiento (Francia): el código solo muestra Contabo.
- La traducción automática propia en el servidor: L3 (BE #207) todavía no está fusionado.

## Ronda 1 de la reseña (2026-12-01, reseña 6122903544 sobre `f1cbffae`)

**Corregido en este commit**
- Copias de seguridad: Contabo ya no figura como lugar de las copias. Se agregó como encargado el proveedor de copias externas que exige D-8, con el marcador `[PROVEEDOR DE COPIAS EXTERNAS]`, y se menciona en transferencias y en plazos.
- Se quitó «No usamos tu ubicación exacta». Ahora dice que no guardamos tu ubicación y que solo se guarda el punto del mapa que el anfitrión confirma (`map-picker.tsx:117-120` usa alta precisión).
- Cookies: se nombran `rsvp_refresh` (30 días) y `rsvp_device` (60 días desde el último uso, 180 como máximo; `AuthController.java:45-47`, `TrustedDeviceService.ABSOLUTE_LIFETIME`). El plazo del dispositivo de confianza en «plazos» se corrigió igual.
- Anclas anteriores: `#android`, `#maps` y `#basis` siguen funcionando en seo-web como alias de `#app`, `#sharing` y `#purposes` (`LEGAL_ANCHOR_ALIASES`, con prueba).
- Se recuperó el consejo «no escribas datos personales» en la búsqueda de direcciones.
- Se quitó «el invitado puede pedir el borrado desde su enlace personal» porque esa función no existe: el borrado lo hace el anfitrión (`guests.erase`) o lo pide la persona por correo.
- Línea de versión: un borrador ya no dice «Vigente desde». Ahora dice «Borrador de la versión 2026-11-30 · Preparado el … Todavía no está vigente», sin el sufijo `-borrador` a la vista, también en en-US (`legalVersionLine`, con prueba).
- El índice del sitio usa la misma columna de número con sangría colgante que la app.
- Permisos: se menciona el selector de archivos (documentos de verificación y canciones).

**Para decidir el dueño (no lo puede cerrar un agente)**
- Revisión legal de fondo (P6): este PR no la aporta. Sigue en borrador hasta tenerla.
- Correos: el encargo pidió `[CORREO DE PRIVACIDAD]` como marcador. La base usaba `privacidad@doneapp.events` y `contacto@doneapp.events`. Si esas casillas existen y reciben correo, basta con reemplazar los marcadores antes de fusionar.
- Nueva aceptación para las cuentas que aceptaron `2026-11-28`: `PATCH /users/me` rechaza `termsVersion` (Identity 2.1.0), así que pedirla exige un cambio de contrato en el BE (endpoint para aceptar una versión) y una pantalla en el FE. La otra opción es que el dueño decida no pedirla.
- `termsVersion` del registro: mientras la versión tenga `-borrador`, quien se registre acepta el borrador. El PR no debe fusionarse con `-borrador`; al completar los marcadores y quitar el sufijo (la prueba lo exige), el registro envía la versión definitiva.

## Ronda 2 de la reseña (2026-12-01, reseña 6123255025 sobre `e575d16c`)

- Copias externas: el texto ya no dice que el proveedor «no puede leer» la copia. En `rsvp-backup.sh` solo los volcados de Postgres pasan por `age`; los buckets `rsvp-media`, `provider-documents` y `provider-media` se copian con `mc mirror` sin cifrado propio. Ahora se distingue la copia de las bases de datos, cifrada con nuestra clave, de la de fotos y documentos de verificación, protegida por el cifrado en reposo del proveedor. También se nombran los documentos KYP. Una prueba impide volver a la frase anterior.
- Nueva aceptación: los dos textos dejan de prometer que «te pediremos aceptarla otra vez», porque el producto no puede hacerlo todavía (`PATCH /users/me` rechaza `termsVersion`). Prometen aviso por correo antes de aplicar un cambio, que no se aplica a tus datos un cambio que necesite tu consentimiento hasta tenerlo, y la opción de borrar la cuenta antes de esa fecha. Una prueba impide volver a prometer la nueva aceptación sin el flujo.
- Siguen para el dueño: la revisión del abogado, los correos y quitar `-borrador` al completar los marcadores.

## Ronda 3 (2026-12-01, decisiones del integrador)

- Correos: vuelven `privacidad@doneapp.events` y `contacto@doneapp.events`, los que estaban desplegados. Solo `[RAZÓN SOCIAL]`, `[NIT]` y `[DOMICILIO]` quedan como marcadores. Los demás se resolvieron sin inventar datos:
  - `[MATRÍCULA DE COMERCIO]`: se quitó la mención;
  - `[PROVEEDOR DE COPIAS EXTERNAS]`: «Backblaze o Cloudflare (Estados Unidos), el que usemos para las copias externas» (D-8 aún no eligió; los dos son empresas de EE. UU.);
  - `[PLAZO DE CONSERVACIÓN DE CLICS]`: «el tiempo necesario para las estadísticas y la facturación de cada proveedor» y, al borrar la celebración, se quita el vínculo, que es lo que hace el BE hoy (`lead` no tiene depuración por plazo; `eraseCelebrationLeads` lo desvincula al borrar la celebración). Fijar un plazo es parte de la revisión legal;
  - `[CIUDAD]`: «los jueces de la ciudad del domicilio indicado al inicio de estos términos».
- Versión `2026-12-01` sin sufijo. Se retiró todo lo de «borrador»: aviso, `updatedDraft`, `isDraftLegalVersion` y `noindex` (las dos páginas vuelven a ser indexables, como la base). Esto cierra también el aviso con `border-left` de 4 px que señaló L6.
- Protecciones:
  - `acceptedLegalVersion` (registro y registro anterior): solo envía una fecha `AAAA-MM-DD`; con «borrador» o una clave ausente, falla. Prueba en `resources.test.ts`.
  - `legalReleaseProblems` y `check:legal-release`: un build de producción falla con marcadores; TEST no. Imágenes de Coolify (`RSVP_RELEASE_CHANNEL`) y EAS `production`. Prueba de los tres casos en `resources.test.ts`.
- L6 (comentario en el PR): «← Volver» arriba a la izquierda cuando hay historial (`router.canGoBack()`), con prueba; el logo tiene 24 pt de aire antes del título.
- Nota interna de revisión legal: sección «Nota interna» de este archivo, no en la página pública.
