# W4-8 · «Revisa tu número de WhatsApp» en el portal del proveedor (Plan WhatsApp 04-12)

- **Decisión de Pablo (2026-12-06):** el portal avisa cuando el WhatsApp guardado de una oferta no se puede leer. El backend lo expone desde **provider-catalog 3.20.0** (BE #251, merge `3618d081`): el campo aditivo `whatsappReadable` en la vista propia de la oferta (`Listing`, y `ProductSheet` por `allOf`), solo en las rutas del dueño.
- **Rama:** `fix/w4-8-aviso-whatsapp`, desde `origin/chore/deploy-contabo-coolify` `47f25873` (#308); el 2026-12-06 se hizo `git merge` (sin rebase) de la oficial `01ba192e` (FE #309), conservando las dos entradas de `DECISIONS.md`.
- **Fecha:** 2026-12-06. **Superficie verificada:** Expo web (react-native-web) en jsdom y en Chromium (Linux), con respuestas con la forma del contrato (tipadas con el contrato generado). **No** contra el backend real, ni en iPhone o Android.

## Qué entrega

| ID | Resultado observable | Nivel |
|---|---|---|
| W4-8 contrato | `generate --ref 3618d081`: `backend.lock.json` en el merge de BE #251, provider-catalog **3.20.0** (solo cambia ese spec, su tipo generado y el índice). `check:generated` y `check:source` dan exit 0 | TESTED |
| W4-8 tipo | `OwnListing.whatsappReadable?` (`packages/query-hooks/src/provider/types.ts`) toma su tipo del contrato generado; `ProductSheet` ya lo hereda del generado | TESTED (tsc) |
| W4-8 aviso, Ofertas | Una fila con `whatsappReadable === false` muestra «Revisa tu número de WhatsApp»: qué pasa (los clientes no pueden abrir el chat desde esa oferta), cómo arreglarlo (volver a escribir el número con el código de país y guardar) y el botón «Volver a escribir el número». En un servicio, el botón abre «Contacto y mensaje» con el foco en el campo de WhatsApp; en un producto, abre el paso «Contacto» de la ficha | TESTED |
| W4-8 aviso, editores | «Contacto y mensaje» del servicio y el paso «Contacto» del producto muestran el aviso junto al campo («en el campo de WhatsApp de abajo»); el resumen del producto lo muestra con el botón que abre «Contacto». Tras el `PATCH` (E.164 e `If-Match`), la respuesta trae `true` y el aviso desaparece; la lista se vuelve a leer | TESTED |
| W4-8 tolerancia | Sin el campo (oferta sin WhatsApp o catálogo anterior a 3.20.0) o con `true`: no hay aviso. Solo `false` avisa (`whatsappNeedsFix`) | TESTED |
| Accesibilidad | El aviso es una región `role="status"` con nombre accesible igual a su título visible (no un `alert`, que interrumpiría en cada visita), título como encabezado, botón con nombre que incluye la oferta («Volver a escribir el número de WhatsApp de «…»»). Nunca muestra el valor guardado (PF-1). Objetivo táctil de 44 px (botón compartido) | TESTED (jsdom + axe) |
| Idiomas | es-BO, en-US y pt-BR en `providerMessages.unreadable` (pt-BR tipado clave por clave contra es-BO) | TESTED |

**Una sola regla (`whatsappFixable`), en todos los lugares:** avisa con `whatsappReadable: false` cuando el dueño puede arreglar el número desde el portal. No avisa en una oferta oculta por la plataforma (`hiddenReason`), en un producto del catálogo propio sin ficha (`OWN_CATALOG_NO_SHEET`) ni en un producto sin ficha (sin `completeness`): no hay editor. **Sí avisa en una ficha `HIDDEN_BY_ADMIN`** (fila y resumen por igual): el `PATCH` se acepta mientras está oculta y, al volver a mostrarse, su botón daría 404 si el número siguiera ilegible. Motivo y alternativa en `DECISIONS.md`. El panel ADMIN no se toca.

**Foco visible:** «Volver a escribir el número» enfoca y centra el campo (`focusField`, `apps/universal/src/platform/focus-field.ts`). En `60af33f` el campo quedaba tapado por la barra fija «Nueva oferta» a 390×844; el arnés ahora falla si el campo con el foco no se ve (prueba de impacto en su centro).

## Comandos (2026-12-06, Linux, Node 22)

| Comando | Salida |
|---|---|
| `RSVP_BACKEND_REPO=../RSVPBackend corepack yarn workspace @rsvp/contracts generate --ref 3618d081` | 8 contratos en `3618d0810aef`, provider-catalog 3.20.0, fixture `platform-whatsapp.parity.v1` (82c7c8828661) sin cambio |
| `corepack yarn workspace @rsvp/contracts check:generated` | exit 0, «verified 8 contracts … provider-catalog 3.20.0» |
| `RSVP_BACKEND_REPO=../RSVPBackend … check:source` | exit 0, «verified against the backend 8 contracts at …@3618d0810aef» |
| `corepack yarn lint` (eslint + `turbo run lint`) | exit 0, 19/19 tareas |
| `corepack yarn typecheck` | exit 0, 19/19 tareas |
| `corepack yarn test` (`turbo run test`) | exit 0, 33/33 tareas; universal 149 archivos, 2010 pasan, 1 saltada (ya estaba en la oficial, ver `w4-portal-mensajes.md`); query-hooks 411, i18n 88, contracts 10, seo-web 481 |
| `corepack yarn harness:validate` | «Harness frontend: 28 carriles, 61 skills y recarga por prompt válidos.» |
| `npx vitest run test/w4-8-whatsapp-unreadable.test.tsx` (desde `apps/universal`) | 8/8 pasan (cabeza `60af33f`); 12/12 tras la corrección del 2026-12-06 |
| Tras el merge y la corrección (2026-12-06): `corepack yarn typecheck`, `corepack yarn lint`, `@rsvp/contracts check:generated`, `@rsvp/i18n test`, `@rsvp/universal test` | exit 0 en todos; i18n 89; universal 149 archivos, 2015 pasan, 1 saltada (la misma) |
| `node test/w4-visual/capture.mjs --set w4-8 --chromium /opt/pw-browsers/chromium` (desde `apps/universal`) | 22 capturas, 0 con resultados críticos o serios de axe ni errores de página |
| `gitleaks git --log-opts="origin/chore/deploy-contabo-coolify..HEAD" --redact --exit-code 1 .` (gitleaks **8.30.1**, sha256 del release verificado) | ver el PR |
| `corepack yarn codegraph explore "…Notice…OwnListing…OfferRow…ContactStep"` (CodeGraph 1.6.2, índice nuevo) | `Notice` tiene 241 llamadores: el cambio es aditivo (props opcionales `label`, `role`, `testID`; sin ellas el render es el mismo). `OfferRow` y `ContactStep` del portal, un llamador cada uno en su pantalla |

**Prueba que falla sin la corrección del 2026-12-06:** con las fuentes de `60af33f` y las pruebas nuevas, el archivo da **3 fallos y 9 pasan**: falta `whatsappFixable`, el campo no se centra (`scrollIntoView({ block: "center" })`) y el resumen de una ficha `HIDDEN_BY_ADMIN` no avisa. La prueba de la fila `HIDDEN_BY_ADMIN` y la del producto tras «Guardar y seguir» ya pasaban en `60af33f`: fijan la regla y el `setQueryData` para que no se rompan.

**Prueba que falla sin el cambio original:** con el componente nuevo pero sin el cableado de `services-screen.tsx` y `product-editor/` (las fuentes de la base), `test/w4-8-whatsapp-unreadable.test.tsx` da **5 fallos y 3 pasan**. Los 3 que pasan son el predicado, los textos y el caso negativo «catálogo anterior sin el campo», que debe pasar también en la base. Sin el componente, el archivo no carga.

## Evidencia visual

`docs/progress/evidence/w4-8-whatsapp-ilegible/` (arnés `apps/universal/test/w4-visual/`, `--set w4-8`; solo de pruebas): 4 estados a 390×844 en claro y oscuro, es-BO y en-US (fila de Ofertas con el aviso y su botón; «Contacto y mensaje» abierto desde el aviso, con el foco en el campo; resumen del producto; paso «Contacto» del producto), y la fila también a 360, 768 y 1280. `axe-report.json` tiene el detalle. Capturas con `reducedMotion: "reduce"`.

**Diseño (impeccable, ui-ux-pro-max, estados accesibles, movimiento):** modo *Operate*; se reutiliza `Notice` (tono de error del sistema, con su marca dibujada: el estado no depende solo del color) y `ActionButton` secundario. Copy corto: problema, consecuencia y acción. **Movimiento:** nada nuevo; el aviso usa la entrada de `Notice` (`Enter`, que respeta «Reducir movimiento»).

## Lo que no se probó (NOT VERIFIED)

- **Backend real con 3.20.0:** la oferta con `whatsappReadable: false` servida por provider-catalog y el `PATCH` que lo vuelve `true`. Necesita Docker (pasos en el PR).
- **iPhone y Android:** foco del campo al tocar «Volver a escribir el número», VoiceOver/TalkBack del aviso (`accessibilityLabel` en iOS solo se lee si la vista es accesible; el título y el texto se leen como hijos).
- **TEST (Coolify)** y las referencias visuales de macOS (`e2e/__screenshots__`): las pantallas con aviso son estados nuevos; las existentes no cambian sin el campo.
- **pt-BR en pantalla:** el portal solo ofrece es-BO y en-US (`AppLocale`); los textos pt-BR están listos y probados con `createTranslator("pt-BR")`, no renderizados.

## Riesgo conocido (no nuevo)

- **W4-9** sigue abierto: el `PATCH` reemplaza el mapa `destinations` completo. Si el proveedor solo vuelve a escribir el WhatsApp de una oferta que también tenía sitio o página de producto, ese otro destino se pierde. La pantalla ya lo dice debajo del aviso («Si escribes un número o un sitio, reemplazan los contactos guardados…»). La solución de raíz es de contrato (decisión del dueño).
