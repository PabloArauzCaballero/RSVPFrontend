# P2 · «Proveedores para tu evento» en la app del anfitrión (FE)

Rama `feat/p2-proveedores-anfitrion` (base `chore/deploy-contabo-coolify` `71752868`). Contrato consumido: Provider Catalog **3.17.0** (RSVPBackend, misma rama).
Fecha de la evidencia: 2026-12-01.

## Qué cambia

| Superficie | Antes | Después |
|---|---|---|
| Inicio del anfitrión | Sin proveedores. | Sección «Proveedores para tu evento»: fila horizontal de categorías del tipo de evento con el número de proveedores en la ciudad de la celebración. Sin proveedores en la ciudad, ofrece «Ver en todo el país». Error con «Reintentar» que no rompe Inicio. Enlaces a «Ver todos los proveedores» y «Mis cotizaciones». |
| Vista previa | «Ver proveedores como mis invitados» abría el sitio público en el navegador. | Ya no existe ese botón. Los proveedores viven dentro de la app. |
| Navegación | Inicio tenía una sola pantalla. | Inicio tiene tres pestañas: Resumen, Proveedores y Cotizaciones. |
| `/evento/proveedores` (nueva) | — | Filtros de categoría, ciudad («Toda Bolivia» incluida) y precio máximo. Lista con foto, verificado, destacado y precio «desde». Estados de carga, error, vacío y vacío por ciudad con «Ver en todo el país». |
| `/evento/proveedores/{slug}` (nueva) | — | Ficha dentro de la app: fotos, servicios con precio, cobertura, dirección y horario, y el contacto que habilitó el proveedor tras el aviso de la plataforma. Todo contacto pasa por `/r/{listingId}` con `surface=APP`. Acción principal: «Pedir cotización». |
| `/evento/proveedores/{slug}/cotizar` (nueva) | — | Formulario con fecha, ciudad e invitados ya llenos, y nombre, correo y teléfono de la cuenta. La fecha sale en la zona de la celebración, igual que la validación de «fecha futura», y los invitados incluyen acompañantes (guest-rsvp). `POST /providers/{id}/quotes` va con la sesión del anfitrión y `origin {APP, celebrationId, eventType}`. Muestra un error propio para `OUT_OF_COVERAGE` y los límites. Lo escrito se conserva tras cualquier error, **incluso si la sesión termina** (`quote-draft.ts`): queda en memoria por usuario, celebración y proveedor, y vuelve al formulario después de iniciar sesión. |
| `/evento/cotizaciones` (nueva) | — | «Mis cotizaciones»: proveedor, ofertas, día, invitados, presupuesto y ciudad. El estado se dice con palabras y uno desconocido se lee como «Enviada». Paginación por cursor, vacío con «Buscar proveedores» y error con reintento. |

Decisión de diseño: la app lee el catálogo con `view=host` (BE 3.17.0) y no con `view=marketplace`. El interruptor `GUEST_MARKETPLACE` del carril P3 apaga la pestaña del invitado, no la herramienta del anfitrión.

Movimiento (`rsvp-motion-design`): **no se agregó animación**. Es una superficie de tipo Operate. La fila y la galería solo se desplazan con el dedo, sin autoplay ni bucles. Las pantallas heredan la entrada del marco existente, sin cambios.

Teclado en iOS: el `ScrollView` principal del marco del anfitrión (`src/host/shell.tsx`) ahora tiene `automaticallyAdjustKeyboardInsets` y `keyboardDismissMode="interactive"`. El campo enfocado sube por encima del teclado en todos los formularios del anfitrión, no solo en «Pedir cotización».

i18n: `es-BO` y `en-US` (`host.providers.*`, `host.tabs.providers|providerQuotes`). **pt-BR: N/A por diseño**. La app del anfitrión solo tiene dos idiomas; `packages/i18n/test/pt-br.test.ts` exige que `resolveLocale("pt-BR")` dé `es-BO`. pt-BR existe solo para superficies de invitado. Se quitaron las claves `host.preview.guestProviders.*`.

## Cómo se probó

| Comando / recorrido | Resultado |
|---|---|
| `yarn workspace @rsvp/universal typecheck` | exit 0 |
| `yarn eslint --max-warnings 0 <archivos tocados>` | exit 0 |
| `apps/universal: vitest run` (suite completa) | 1694 passed, 1 skipped (previo). Las 2 pruebas de `navigation.test.tsx` que codificaban «Inicio = una pantalla» se actualizaron al nuevo contrato sin debilitar las aserciones. |
| `apps/universal: vitest run test/host-providers.test.tsx` | 16/16. Fallan sin el cambio: las pantallas y rutas no existen. |
| `apps/universal: vitest run test/host.test.tsx` | La prueba nueva «the preview no longer sends the host to the browser» falla en la base, donde el botón aparece con el interruptor encendido. |
| `packages/query-hooks: vitest run` | 393/393, incluidas 9 nuevas en `test/host-providers.test.ts`. |
| `packages/i18n: vitest run` | 63/63 |
| gitleaks 8.18.4 `protect --staged` | no leaks found |
| Visual gate `playwright test --project=authed --project=authed-dark -g host-resumen --update-snapshots` | Se regeneraron 5 baselines de `host-resumen` (390/768/1440 claro y 390/1440 oscuro). La diferencia revisada a ojo es solo la barra de pestañas nueva. `host-vista-previa-390` mostró una diferencia de tiempo (esqueleto o error), no de este cambio, y se restauró. |

### Recorrido real (Chrome real, backend real para lo de P2)

Montaje del recorrido (scripts en `docs/progress/evidence/p2-proveedores-anfitrion/`):

- `stack.mjs` (las fotos de prueba están en `media/`) levanta **el servicio real provider-catalog** de la rama BE. Corre sobre PostgreSQL 16 con migraciones de producción, un rol sin superusuario y FORCE RLS, y se siembra por su propia API HTTP con 6 proveedores verificados en La Paz y Cochabamba. Usa además un gateway local que envía `/providers`, `/listings` y `/r` a ese servicio y el resto al contract mock del FE (`scripts/visual-mock.ts`). El único fixture es que la dirección del lugar de la celebración demo nombra La Paz.
- Expo web (`expo start --web`) apunta a ese gateway con una sesión de anfitrión firmada en RS256, la misma que valida el servicio real.
- `walk.cjs` corre en Chromium 1243 con 390×844 y 375×667, claro y oscuro, `es-BO` y `deviceScaleFactor` 2. En cada vista revisa el desborde horizontal, los controles de menos de 44×44 y axe (wcag2a/aa, 21aa, 22aa).

Resultado (`checks-playwright.json`): **20/20 vistas con 0 desborde, 0 controles de menos de 44 px y 0 violaciones axe critical/serious**. **4/4 cotizaciones enviadas** al servicio real (201) y visibles después en «Mis cotizaciones» (`GET /providers/me/quotes`). La vista previa tiene **0** botones «Ver proveedores como mis invitados» aunque `EXPO_PUBLIC_GUEST_MARKETPLACE=on`.

En la primera pasada axe marcó `scrollable-region-focusable` en la galería de fotos de la ficha. Se corrigió: la fila es enfocable en web y tiene nombre accesible. La segunda pasada salió limpia.

Capturas (izquierda a derecha: Inicio · lista · ficha · cotizar · enviada · mis cotizaciones · vista previa):

- Después: `evidence/p2-proveedores-anfitrion/despues-390x844-light.png`, `despues-390x844-dark.png`, `despues-375x667-light.png`, `despues-375x667-dark.png`.
- Antes (base, mismo montaje con `GUEST_MARKETPLACE=on`): `antes-390x844.png` y `antes-375x667.png` (Inicio al final y vista previa con el botón que abría el navegador, claro y oscuro).

## Ronda 2: revisión del 2026-12-01

- **401 (bloqueante):** el formulario ya no muestra un aviso propio de sesión vencida. Ese aviso nunca aparecía, porque el `api-client` renueva la sesión o la cierra, y la guarda lleva a «Entra a DOne» con `returnTo`. Lo escrito y las ofertas elegidas quedan en memoria (`quote-draft.ts`, clave usuario|celebración|proveedor) y vuelven al formulario al regresar. Prueba con el `api-client` **real** (`createApiClient`): el POST da 401 y falla la renovación, así que se llama a `onUnauthorized` y no aparece ninguna promesa en pantalla. Al volver se recupera el mensaje y otra cuenta no lo ve. Una cotización enviada borra el borrador. Mutación: sin restaurar el borrador, la prueba falla.
- **Fecha futura:** ahora se compara con el calendario de la celebración (`todayIn(celebration.timeZone)`), no con el del proveedor. La prueba usa un proveedor en Tokio y un evento «hoy» en La Paz, y falla con la zona del proveedor.
- **Inicio:** el subtítulo «Proveedores en {ciudad}» (es-BO y en-US ya dicen lo mismo) solo aparece sobre una fila. Con la ciudad vacía queda solo la frase del vacío.
- **375×667:**
  - el precio de la lista va detrás de «Filtrar por precio», con el monto aplicado en el nombre del control;
  - la ciudad del formulario es un selector cerrado (`FilterSelect`) y ya no despliega las 10 opciones en línea;
  - todas las etiquetas usan el estilo `label` del tema.
- **Tras enviar:** en web, la pantalla vuelve arriba (el `role="main"` del marco queda con `scrollTop = 0`, medido en el recorrido). En iOS, el lector de pantalla pasa a la confirmación.
- **Cambio de celebración:** el formulario lleva `key` = celebración|proveedor, así que no arrastra el borrador de otra.
- **Recorrido reproducible:** las fotos de prueba se commitearon (`evidence/p2-proveedores-anfitrion/media/`, 52 KB) y `stack.mjs` quedó actualizado (CORS y token largo).
- Se repitió el recorrido completo: 28 comprobaciones sin problemas (0 desborde, 0 objetivos de menos de 44 px, axe sin críticos ni serios, 4/4 cotizaciones, 0 botones de navegador). Las capturas de «después» se regeneraron.

## Ronda 3: revisión del 2026-12-01 (segunda pasada)

- **Volver al formulario tras iniciar sesión.** El `returnTo` llegaba como `/`. Causa en la guarda (`src/auth/route-guard.tsx`), que ya existía antes en todas las pantallas del anfitrión: mientras el `<Redirect>` navega, la guarda se renderiza otra vez con la ubicación transitoria `/`, sin parámetros. Ahora el `returnTo` se congela en el primer render que decide «login».
  - Prueba nueva: `test/route-guard-return.test.tsx`, que falla sin la corrección.
  - Recorrido real en Chromium: en `…/cotizar?c=…` la sesión termina (401 en el POST y en la renovación), se abre `/login?returnTo=/evento/proveedores/{slug}/cotizar?c=…` y, al entrar, vuelve al formulario con el mensaje escrito («Boda en Tiquipaya»).
  - `/invitados?c=…` y `/evento/cotizaciones?c=…` también conservan su `returnTo`.
  - Quedó registrado en `bugs/catalogo` como hallazgo previo, corregido aquí.
- **Borrador sin sesión (PF-1):** solo se guarda con un `userId`. La prueba comprueba que no existe ninguna clave `anonymous|…`.
- **Flechas distintas en los selectores:** vienen de dos componentes de `packages/ui`. Es el issue #285: no se cambia dentro de P2 porque afecta a todos los selectores y a las baselines.

## Ronda 4: lock fijado tras fusionar BE #213 (2026-12-02)

- `packages/contracts/backend.lock.json` está fijado en RSVPBackend `f2922e75`, que es BE #213 fusionado. Se generó con `RSVP_BACKEND_REPO=… yarn workspace @rsvp/contracts generate --ref f2922e75…`. Solo cambia provider-catalog, de 3.16.0 (P1) a **3.17.0**. Los otros siete contratos ya estaban así en la base (identity 2.7.0, celebration 1.15.1, …).
- `HostProviderContractChecks` (`host-providers.ts`): `tsc` falla si `RequesterQuote` o `RequesterQuotePage` pierden un campo que usa la app, si `locale` deja de admitir es-BO/en-US o si `view` deja de aceptar `host` en `searchProviders` o `listCategories`. Con el lock anterior (3.16.0), `tsc` da 7 errores: comprobado.
- PF-1 en uso: con `userId` vacío el formulario sigue en pantalla, pero no se guarda ningún borrador. La prueba falla si la pantalla guarda sin pasar por `shouldKeepQuoteDraft`.

## Cierre: idioma de las ofertas (2026-12-02)

- Revisión del cierre: la búsqueda (`GET /providers?view=host`) y «Mis cotizaciones» (`GET /providers/me/quotes`) no enviaban `locale`. Las categorías sí lo enviaban. El catálogo elige el idioma de los títulos con `locale` o, si falta, con `Accept-Language`, y la app nativa no envía `Accept-Language`. Por eso, quien usa la app en en-US veía las ofertas y sus títulos en es-BO. Se comprobó en `server.ts` del BE `f2922e75` (`requesterQuoteView(q, c.locale)` y `searchProviders(..., locale: c.locale)`).
- Corrección: `hostProvidersPath` y `myQuotesPath` envían `locale` (solo `es-BO` o `en-US`, que es el enum del contrato; cualquier otro valor se descarta). La clave de caché de «Mis cotizaciones» incluye el idioma, debajo de `MY_QUOTES_KEY`, para que enviar una cotización invalide las dos copias. `HostProviderContractChecks` también exige que `searchProviders` acepte `locale`.
- Pruebas: `host-providers.test.ts` (rutas con y sin `locale`) y `host-providers.test.tsx` (en-US pide `locale=en-US` en las dos lecturas). Sin la corrección fallan 4 (comprobado).
- Lock: `generate --ref f2922e75` desde el repositorio del BE no cambia nada en `packages/contracts`, y `check:source` y `check:generated` verifican los 8 contratos.

## Lo que NO se probó (Verificación pendiente del integrador)

1. **iOS nativo (no WebView).** Desde la nube no hay simulador ni dispositivo. Pasos:
   1. Despliega primero el BE de esta rama en TEST (provider-catalog 3.17.0, BE #213 fusionado como `f2922e75`).
   2. `cd apps/universal && npx expo run:ios` (o build de desarrollo EAS) con `EXPO_PUBLIC_API_URL=https://api-dev.doneapp.events`.
   3. Inicia sesión como anfitrión con una celebración que tenga el lugar marcado en el mapa en una ciudad con proveedores.
   4. En Inicio comprueba que la fila de categorías se desplaza con el dedo y que cada tarjeta mide al menos 44 pt.
   5. Toca una categoría: la lista abre filtrada. Abre una ficha y desliza la galería.
   6. Toca «Pedir cotización»: la fecha, la ciudad y los invitados vienen llenos. Enfoca «Teléfono» y «Mensaje» y comprueba que **el teclado no los tapa**.
   7. Envía y abre «Mis cotizaciones».
   8. Repite con VoiceOver (los nombres de las tarjetas dicen categoría y cantidad) y en modo oscuro.
   9. Repite en iPhone SE (375 pt) y en iPhone 15 (390 pt).
2. **Contra TEST** (`https://dev.doneapp.events` con `https://api-dev.doneapp.events`). Requiere desplegar antes el BE. Mientras TEST tenga 3.15.x, `view=host` responde 422 y la sección muestra su error con «Reintentar» sin romper Inicio.
3. **Android:** fuera del alcance pedido. No se ejecutó.
4. **Pantallas nuevas en el visual gate**: no se agregaron baselines para `/evento/*`. La evidencia visual de esas pantallas es el recorrido real descrito arriba.

## Reversión

Revertir el commit del FE: vuelve el botón de la vista previa y desaparecen la sección y las rutas. El BE 3.17.0 es aditivo y puede quedarse.
