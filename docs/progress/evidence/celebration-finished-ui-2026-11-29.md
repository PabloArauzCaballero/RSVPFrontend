# Fase temporal de la celebración y hora de fin

Verificación del 29 de noviembre de 2026. El frontend parte de `3ce6d374` en `chore/deploy-contabo-coolify`. Se compiló con Node 24.18.1. El stack local tuvo Kong, PostgreSQL, RabbitMQ, Identity y Celebration del backend `c97c738bb4cd46faa90b10610441aa90ba365f90`. [RSVPBackend #199](https://github.com/PabloArauzCaballero/RSVPBackend/pull/199)

## Comportamiento

- El listado usa `eventTiming.endsAt` para mostrar «Finalizada» a partir del instante de fin. Durante un evento de varios días sigue mostrando «Publicada». Las acciones usan el estado de publicación de la API.
- La portada y el bloque de cuenta regresiva muestran «En curso» desde el inicio y «Finalizado» desde el fin. La configuración del contador de cada plantilla controla su visibilidad.
- El editor toma las 23:59 como hora de fin por defecto en la zona de la celebración. Guarda una hora elegida en `content.eventEndsAt` y conserva el instante guardado cuando la fecha y la hora siguen iguales.
- El cliente vuelve a calcular la fase al cruzar el instante o al retomar la vista. Las respuestas anteriores se leen con `content.eventDate` y `content.eventEndsAt`. Un inicio válido sin fin válido termina en el instante de inicio, igual que en el backend. El plazo de RSVP es un dato separado.

## Pruebas

| Comando o entorno | Resultado |
| --- | --- |
| `yarn lint --concurrency=2` y `yarn harness:validate` | 19 tareas exitosas y harness válido |
| `yarn typecheck --concurrency=3` | 19 tareas exitosas |
| `yarn build --env-mode=loose --concurrency=2` | 19 tareas exitosas, incluidos Expo web y Next.js |
| `yarn workspace @rsvp/universal test test/celebrations-table.test.tsx test/host-requirements.test.tsx test/host.test.tsx test/invitation-preview.test.tsx --maxWorkers=1 --minWorkers=1` | 118 pruebas aprobadas |
| `yarn workspace @rsvp/universal test --maxWorkers=3 --minWorkers=1` | 1.512 pruebas aprobadas |
| `yarn workspace @rsvp/celebration-theme test src/event-timing.test.tsx src/renderer.test.tsx src/design/render.test.tsx --maxWorkers=1 --minWorkers=1` | 192 pruebas aprobadas |
| `yarn workspace @rsvp/celebration-theme test --maxWorkers=1 --minWorkers=1` | 3.864 pruebas aprobadas |
| `yarn workspace @rsvp/seo-web test --maxWorkers=1 --minWorkers=1`, con la configuración de prueba por defecto | 409 pruebas aprobadas |
| `yarn workspace @rsvp/contracts check:generated` y `check:source` | 8 contratos validados contra el SHA indicado. Celebration 1.12.0 |
| `yarn workspace @rsvp/contracts test --maxWorkers=1 --minWorkers=1` | 6 pruebas aprobadas |
| `GATEWAY_URL=http://127.0.0.1:39580 node e2e/gateway/celebration-timing-live.mjs` en el backend | Listado, detalle y vista pública coincidieron en UPCOMING, IN_PROGRESS y FINISHED. 422 y plazo de RSVP verificados |

En Chromium, el listado, la vista previa y el enlace público usaron los builds locales con datos reales de Kong. Playwright avanzó el reloj de las páginas ya abiertas hasta el fin de un evento de un día y hasta el inicio y fin de uno de varios días. A las 17:40 en La Paz cambió el listado a «Finalizada» y el contador a «Finalizado». Antes del corte se vio «Publicada» en el listado y «En curso» en ambas vistas. Se revisaron los estados Borrador, Archivada y fecha ausente. El navegador tenía la zona de Tokio.

En Lo básico se comprobó la opción de las 23:59 y se guardó `17:40`. Al reabrir se leyó esa hora, con `21:40Z` persistido en el backend. El runner envió deliberadamente un fin anterior al inicio en el PATCH de prueba. Kong devolvió `422 INVALID_EVENT_END` con `field=content.eventEndsAt`. La hora que se estaba editando quedó visible junto a su mensaje y la versión permaneció igual.

Se revisaron capturas en 360, 768 y 1280 px y la invitación en inglés. axe encontró cero hallazgos serios o críticos en el contador. Los servicios de invitados y regalos quedaron fuera del stack de prueba y el listado mostró su estado de totales no disponibles.

## Contrato y reversión

El generador fija un solo SHA para el conjunto completo de OpenAPI. Los archivos de especificaciones y tipos generados reflejan ese snapshot del backend. Para revertir el frontend, revertir el PR y volver a desplegar la rama base. El modelo del evento y la fecha de cierre se conservan en el contenido que ya usa el backend.
