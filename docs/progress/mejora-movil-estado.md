# Mejora móvil: estado de los carriles

Última revisión: 2026-11-30 11:50 UTC (orquestadora, ejecución programada).
Rama base: `chore/deploy-contabo-coolify`.

| Carril | PR | Estado | Último commit | Bloqueantes abiertos | % estimado | Qué falta |
|---|---|---|---|---|---|---|
| M1 rendimiento | #261 (borrador) | En curso. CI: `deploy-config` y `lighthouse` en verde; `affected` todavía corriendo | `7c2b278` · 11:38 · jsdom con el AbortController del runtime | Ninguno. El revisor todavía no lo reseñó | 65 % | Esperar `affected` en verde y la reseña. Falta el recorrido en entorno real que pide `rsvp-pr-gate` (iOS/Android, backend TEST) |
| M2 diseño | #259 (borrador) | En curso. Ya respondió a la reseña con un commit nuevo (ronda 2) | `8073ea2` · 11:46 · re-render solo al cruzar 600 px, tarjetas de regalos al ancho de la lista y pruebas | Reseña 11:39 sin bloqueantes de código: 3 importantes (impacto de `ui.tsx` en otros carriles, ancho a 1280, pruebas que faltan). La ronda 2 parece cubrirlos; falta que el revisor lo confirme | 60 % | Avisar a M1, M3 y M4 del cambio de `styles.card`; corregir los menores (fila «recién llegada», comentario de `celebrations.tsx`, «Enviar» en cada fila); evidencia en entorno real y nuevas líneas base de `test:visual` |
| M3 perfil y configuración | #260 (borrador) | En curso. Sin respuesta a la reseña de las 11:39 | `59aab8c` · 11:13 · «Más» pasa a ser Perfil | Reseña sin bloqueantes de código: 3 importantes (botón «Volver al perfil» grande, Contraseña repetida, bandeja de avisos escondida en Preferencias) | 55 % | Atender los 3 importantes y los menores; citar `Corrige: B6` (o parcial) en el cuerpo; recorrido real contra TEST, sobre todo «Eliminar cuenta» (irreversible) |
| M4 editor de plantillas | Sin PR | Sin empezar: la rama `feat/m4-editor-plantillas` no existe en el remoto | — | — | 0 % | Crear la rama desde `chore/deploy-contabo-coolify`, capturar el editor actual como punto de partida y abrir el PR en borrador con la propuesta |

## Archivos tocados por más de un carril

No hay ningún archivo en común entre #259, #261 y #260 (comparación de las listas de archivos de cada PR). Hay dos riesgos de propiedad que no se ven como conflicto de archivos:

- **`apps/universal/src/host/content-editor.tsx`** lo toca M2 (#259). Las pantallas del editor son de **M4**. M4 todavía no empezó, así que M2 puede seguir, pero cuando M4 abra su rama tiene que partir de este cambio o coordinarlo con M2.
- **`apps/universal/src/host/ui.tsx`** (M2) cambia el relleno de `styles.card` en todas las pantallas, también las de cuenta de M3 y el editor de M4. Las capturas de M3 cambiarán cuando entre M2.

## Notas

- La barra inferior es de M3. M2 dejó para M3 la tira de pestañas de sección que corta etiquetas a 390 px (`shell.tsx`).
- Ningún carril tiene todavía el recorrido en entorno real (iOS/Android y backend TEST): ningún PR puede pasar a «listo».
