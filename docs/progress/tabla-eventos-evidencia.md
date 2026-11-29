# Tabla de eventos registrados (E1 · decisión 12 de 29-11)

Pantalla `/celebraciones` (`apps/universal/src/host/celebrations.tsx`, `celebration-table.tsx`). Pedido del dueño: ver los eventos registrados y poder reusarlos o recomprar.

## Qué hace
- Web ancho (>= 768): tabla real (`role=table`, encabezados Nombre, Tipo de evento, Fecha, Estado, Confirmados, Regalos y Acciones). Cada fila lleva sus botones en una segunda línea para que quepa sin scroll horizontal desde 768.
- Teléfono (< 768) y apps nativas: tarjetas con los mismos datos y acciones. En nativo no hay Stagger, Animated, pulso de esqueleto ni transición de pantalla (`Screen animate={false}`, diálogos `still`).
- Acciones: Abrir (`/inicio?c=`), Personalizar (`/diseno?c=`), Duplicar (diálogo con solo nombre y fecha; `POST /celebrations/{id}/duplicate` con `Idempotency-Key`, hora local de la celebración, abre la copia), Archivar (confirmación, aviso «Archivada» con Deshacer) y, en «Archivadas», Desarchivar.
- «Crear otra celebración» siempre arriba (con 0 celebraciones dice «Crear celebración»).
- Estados: carga (esqueleto quieto), error con reintentar, vacío, vacío de archivadas, pendiente/error por fila, totales que fallan = «—» (nunca un cero inventado).
- Se quitó el autoabrir con una sola celebración: la tabla siempre se muestra (el efecto de `?lista=1` del PR #207 ya no hace falta; el parámetro sigue siendo inofensivo).

## Contrato usado (RSVPBackend feat/eventos-tabla, `contrato-eventos.md`)
- `GET /celebrations?archived=true|false`, `POST /celebrations/{id}/archive|unarchive` (If-Match), `POST /celebrations/{id}/duplicate` {title, eventDate local} (+ Idempotency-Key opcional).
- Confirmados = `confirmedPeople` de `GET /guests/celebrations/summary?celebrationIds=`; Regalos = `itemCount` de `GET /gifts/celebrations/summary?celebrationIds=`. Lotes de 50. Cada llamada falla por separado.
- Caché: duplicar invalida `celebrations` (lista); archivar/desarchivar invalida el detalle y toda la familia (activas, archivadas, totales).

## Evidencia (comandos reales, Node 22, yarn 4.10.3 vía el release del repo hermano porque corepack no baja yarn sin red)
| Comando | Salida |
|---|---|
| `yarn lint:code` | 0 |
| `yarn turbo run typecheck lint --filter=@rsvp/universal --filter=@rsvp/query-hooks --filter=@rsvp/i18n` | 0 |
| `yarn workspace @rsvp/universal test:coverage` | 0, 96 archivos, 1282 pruebas, líneas 94.6 % |
| `yarn workspace @rsvp/query-hooks test` / `@rsvp/i18n test` | 0 / 0 |
| `yarn workspace @rsvp/universal build` (expo export web) | 0 |
| `yarn harness:validate` | 0 |

Pruebas nuevas: `apps/universal/test/celebrations-table.test.tsx` (21 casos: tabla 1280, tarjetas 360, crear con 0/1/N, abrir/personalizar, duplicar con validación y errores del servidor, doble envío, archivar/deshacer/desarchivar, carga/error/vacío, totales parciales, lotes de 50, inglés) y un caso en `packages/query-hooks/test/celebration-api.test.ts`.
Prueba de que fallan sin el cambio: con los archivos de `src`, `app`, `query-hooks` e `i18n` restaurados al estado anterior, `celebrations-table.test.tsx` dio 16 fallidas y 3 pasadas de 19 (las 3 son estados que ya existían).

## Navegador real (Chromium, Expo web en dev contra API simulada de contrato)
API simulada: `apps/universal/scripts/events-table-mock.ts` (solo evidencia, nunca el backend real). Capturas en `docs/progress/ux/tabla-eventos/` a 1280, 768 y 360, claro y oscuro: lista, validación de duplicar, duplicar lleno, confirmar archivar, archivada con Deshacer, archivadas, error de archivar y estados vacío/una/error.
Recorrido automático a 1280 y 360 (todo OK): áreas táctiles >= 44 px (0 elementos menores), Personalizar -> `/diseno?c=`, Abrir -> `/inicio?c=`, Duplicar con calendario -> abre la copia (`POST .../duplicate` con `Idempotency-Key`, la copia aparece como Borrador), Archivar -> aviso con Deshacer (`If-Match` de la versión de la fila y luego de la respuesta), fila fuera de Activas y de vuelta con Deshacer, Desarchivar con aviso, error de archivar en la fila con reintento. Sin scroll horizontal en ningún ancho (1280, 768, 360).

## No verificado
- iPhone real o simulador y Android: no existen aquí. El diseño nativo (tarjetas, sin movimiento) está probado en jsdom y en Chromium a 360, no en dispositivo. El diálogo de duplicar contiene el selector de fecha nativo en línea dentro de un `Modal`; en iOS puede necesitar ajuste y no se vio.
- Backend real: no se corrió contra el gateway Docker; los totales y duplicar se probaron contra el contrato escrito y una API simulada.
- Lector de pantalla real (VoiceOver/TalkBack/NVDA): solo roles y etiquetas por prueba.
- Revisor de UX estricto (decisión 8): pendiente.
