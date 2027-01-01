# Programa y Referencia en Mi invitación

Verificación del 28 de noviembre de 2026. El frontend parte de `5c402f85` en `chore/deploy-contabo-coolify`. Se usó Chromium contra el build web y el backend local `ccb5f74b570267731ba01359627e425269f4ce71` por Kong, con PostgreSQL, Identity y Celebration OpenAPI 1.10.0. [Comparación del backend](https://github.com/PabloArauzCaballero/RSVPBackend/compare/chore/deploy-contabo-coolify...fix/celebration-schedule-date?expand=1)

## Resultados

- Con el navegador en Tokio y la celebración en La Paz, el calendario marcó el día de la celebración y deshabilitó ayer. La hora vencida de hoy y la hora actual exacta se rechazaron antes del PATCH.
- Se renombró y movió una actividad histórica sin ID. El PATCH conservó `item-2`, los segundos y milisegundos de ambas actividades históricas, y omitió la fila vacía. El GET siguiente confirmó el orden y los instantes.
- Se eligió un horario futuro para el reloj de Chromium que ya había vencido para el servidor. Kong devolvió el problema `422 SCHEDULE_START_NOT_IN_FUTURE` con `field=content.schedule.2.startsAt`. La actividad se movió mientras el PATCH estaba en curso. «No se admite esta fecha» apareció debajo de Hora en su nueva posición, se conservó el borrador y el GET confirmó la misma versión y el mismo contenido. Corregir a un horario válido devolvió 200 e incrementó la versión. El POST con una actividad vencida también devolvió 422.
- En el lugar principal a 1280 px y en el adicional a 390 px, se escribió «Portón verde» carácter por carácter, se guardó y se reabrió la invitación. Se comprobó el máximo de 200 caracteres y el borrado de la referencia. Se conservaron las direcciones y coordenadas y el PATCH de ubicaciones omitió el programa. El alta aplica la misma normalización al guardar porque comparte `LocationField`.
- La actividad con el error visible pasó axe sin hallazgos serios o críticos. Las pruebas de componente cubren el texto del 422 en español e inglés, el caso de fila quitada y la conservación del borrador ante un conflicto de versión.

## Comandos verificados

| Comando | Resultado |
| --- | --- |
| `yarn lint` | 19 tareas exitosas |
| `yarn typecheck` | 19 tareas exitosas |
| `yarn build --env-mode=loose` | 19 tareas exitosas, incluye la exportación web |
| `yarn workspace @rsvp/universal test test/host.test.tsx test/host-requirements.test.tsx test/invitation-preview.test.tsx --maxWorkers=2 --minWorkers=1` | 77 pruebas aprobadas |
| `yarn workspace @rsvp/contracts check:generated` y `check:source` con el backend indicado | 8 contratos verificados |
| `yarn harness:validate` | Validación exitosa |

La prueba de integración se ejecutó con el build configurado para `EXPO_PUBLIC_API_URL=/api` y un proxy local a Kong. El runner local `verify-editor.mjs` crea una cuenta y una celebración de prueba. Siembra solo en PostgreSQL el programa histórico, ya que el servicio rechaza crearlo mediante la API. Las mutaciones del navegador pasan por la API real.

## Despliegue y reversión

Validar primero en Coolify que el backend desplegado responde con `422 SCHEDULE_START_NOT_IN_FUTURE` y el campo indexado. Después se puede integrar el frontend a `chore/deploy-contabo-coolify`. Para revertir el frontend, revertir su commit y volver a desplegar la rama. La verificación registrada corresponde al stack local con el SHA del backend indicado.
