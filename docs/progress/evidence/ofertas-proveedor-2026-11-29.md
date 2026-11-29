# Corrección de Ofertas del proveedor (`/portal/servicios` y `/portal/productos/nuevo`)

Validación del 29 de noviembre de 2026 sobre `RSVPFrontend` base `3acc33c89ce33624265e60125891487b8a2c6af6` (`origin/chore/deploy-contabo-coolify`, rama `fix/fabio-portal-ofertas`) contra `RSVPBackend` en `9aafd8f757b2df91d489afe78a3177fe223424ef` (`origin/chore/deploy-contabo-coolify`). Bug registrado como **M42** en `bugs/catalogo` (antecedente de ficha de producto: **A30**).

## Qué corrige

1. **Nueva oferta → Producto:** seleccionar `Producto` cierra el formulario inline y abre directamente `/portal/productos/nuevo` (paso Básico) con «Crear borrador y seguir» (`step-next`) y «Cancelar» (`product-cancel`). Cancelar vuelve a `/portal/servicios` sin enviar `POST`.
2. **Selectores largos de categoría y ciudad:** `FilterSelect` / `SearchableSelect` añaden `compactOnDesktop` (por defecto `false` para no alterar otros consumidores). En web de escritorio (`>= 960 px`), el panel se centra con un máximo de `480 px` y altura acotada; en móvil/tablet conserva la hoja inferior. Al cerrar (selección, fondo o `Escape`) el foco vuelve al disparador, incluyendo `onDismiss={focusTrigger}` para evitar que `ModalFocusTrap` de `react-native-web` robe el foco al pulsar `Escape`. Se mantiene `animationType="none"` (sin animación decorativa, compatible con movimiento reducido y sin regresión de opacidad 0 en iOS).
3. **Tarjetas de ofertas:** `OfferRow` envuelve título y chips de estado/completitud en un contenedor `flex: 1, minWidth: 0` dejando el menú de tres puntos (`OverflowMenu`) siempre dentro de la tarjeta, incluso con títulos de más de 100 caracteres y en `320 px`.

## Verificaciones y salidas observadas

| Verificación | Resultado |
| --- | --- |
| `corepack yarn install --immutable` | Dependencias verificadas sin cambios en el lockfile, salida `0` |
| `corepack yarn hooks:install` | Hooks de `.githooks` activados, salida `0` |
| `corepack yarn workspace @rsvp/universal test test/product-editor.test.tsx` | 1 archivo, 57 pruebas aprobadas, salida `0` |
| `corepack yarn workspace @rsvp/universal test test/gifts-portal.test.tsx -t "REQ-F28"` | 1 archivo, 13 pruebas aprobadas (38 filtradas), salida `0` |
| `corepack yarn workspace @rsvp/ui test src/searchable-select.native.test.tsx` | 1 archivo, 2 pruebas aprobadas (iOS simulado), salida `0` |
| `corepack yarn workspace @rsvp/ui test --poolOptions.threads.maxThreads=2 --testTimeout=15000` | 25 archivos, 394 pruebas aprobadas (incluye prueba nueva de `compactOnDesktop` y retorno de foco tras `Escape`), salida `0` |
| `corepack yarn lint:code` | Limpio (`--max-warnings 0`), salida `0` |
| `corepack yarn workspace @rsvp/ui typecheck` | Limpio, salida `0` |
| `corepack yarn workspace @rsvp/universal typecheck` | Limpio, salida `0` |
| `corepack yarn workspace @rsvp/universal build` | Exportación web completada (`web-build`), salida `0` |
| `corepack yarn workspace @rsvp/contracts check:generated` | 8 contratos verificados contra `PabloArauzCaballero/RSVPBackend@ccb5f74b5702` (`provider-catalog 3.15.0`), salida `0` |
| `corepack yarn harness:validate` | 28 carriles, 61 skills y recarga por prompt válidos, salida `0` |
| `git diff --check` y `git apply --reverse --check` | Limpios, salida `0` |
| `gitleaks stdin --verbose` sobre el diff completo | `0` hallazgos (`no leaks found`), salida `0` |
| Playwright con Google Chrome real contra stack Docker real (`Kong`, `Provider Catalog`, `provider-marketplace-workers`, `PostgreSQL`, `MinIO`, `Redis`, `RabbitMQ`, `Identity`) | 11/11 pruebas aprobadas (`exit 0`). Flujo 1 (servicio con título de 101 caracteres, categorías de servicio, búsqueda de ciudad, cancelar sin `POST`, fotos del servicio), Flujo 2 (Producto directo a `/portal/productos/nuevo`, cancelar sin `POST`, borrador creado con `POST` 201 y reabierto desde Editar), Flujo 3 (ficha incompleta bloqueada en UI y backend `422 LISTING_INCOMPLETE`, rechazo cliente `text/plain` y servidor `422 PHOTO_MISMATCH` / `UNREADABLE`, subida válida PNG → PUT firmado por Kong → MinIO → worker → `READY` con `thumb.webp` y `card.webp` HTTP `200`, persistencia de portada/precio/existencias/entrega/contacto tras recarga), Flujo 4 (matriz `320`, `360`, `768`, `1280 px` × claro/oscuro × `es-BO`/`en-US`, 22 capturas, 28 mediciones geométricas con `0 px` de desborde, panel `480 px` centrado en escritorio y hoja inferior en móvil/tablet, foco restaurado tras selección y `Escape`, `0` violaciones críticas/serias en 15 auditorías `axe`, `0` errores inesperados de consola o página) |

## Nivel alcanzado, límites y reversión

- **Nivel:** `VERIFIED` en web responsive (`@rsvp/universal` web y `@rsvp/ui` sobre Google Chrome real contra backend real en Docker). `TESTED` en iOS simulado (`searchable-select.native.test.tsx`).
- **Límites observados:**
  - No se ejecutaron binarios nativos en simulador físico iOS/Android.
  - En el stack local de Docker, el build desde cero de `identity-service` excedió el timeout de 10 s del wrapper de Gradle hacia `services.gradle.org`; se reutilizó la imagen local `rsvp-a23-20261121-identity-service:latest` únicamente para emitir JWTs de la cuenta descartable, mientras que `provider-migrate`, `provider-catalog-service`, `provider-marketplace-workers` y `kong` corrieron desde `9aafd8f757b2df91d489afe78a3177fe223424ef`.
  - No se incluyó `otel-collector` en el perfil mínimo de pruebas, por lo que se dejó `OTEL_EXPORTER_OTLP_ENDPOINT` vacío en los contenedores de `provider-catalog` para evitar bloqueos DNS.
  - En `packages/ui`, ejecutar los 25 archivos de Vitest con concurrencia ilimitada en Windows saturó el presupuesto de 5 s por prueba de 3 suites nativas; con `--poolOptions.threads.maxThreads=2 --testTimeout=15000` pasaron los 25 archivos (394/394 pruebas).
- **Reversión:** `git revert <sha>` del commit en `RSVPFrontend` (probado mediante `git apply --reverse --check`, salida `0`). Sin cambios de contrato, backend ni migraciones.
