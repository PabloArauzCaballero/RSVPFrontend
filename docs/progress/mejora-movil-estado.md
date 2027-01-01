# Mejora móvil: estado de los carriles

Última revisión: 2026-11-30 14:45 UTC (orquestadora, ejecución programada).
Rama base: `chore/deploy-contabo-coolify`.

| Carril | PR | Estado | Último commit | Bloqueantes abiertos | % estimado | Qué falta |
|---|---|---|---|---|---|---|
| M1 rendimiento | #261 | **Fusionado** por el dueño a las 14:27 | `7c2b278` · 11:38 · jsdom con el AbortController del runtime | Ninguno. La reseña de las 14:36 llegó después de fusionar y deja 4 importantes sin atender | 85 % | PR de seguimiento: plazo vencido mostrado como error genérico (`ui.tsx:205`, `failure.ts:24`, `errors.ts:21`); `busy` en «Reintentar» (`gate.tsx:108`); 32 s de esqueleto siguen siendo mucho; pantallas ocultas pierden datos a los 5 min (`query-hooks`) |
| M2 diseño | #259 | **Fusionado** por el dueño a las 14:42 | `8073ea2` · 11:46 · ronda 2 | Ninguno. La reseña de las 14:36 confirma 4 de 7 hallazgos; queda 1 importante | 85 % | PR de seguimiento: Invitados a 390 tiene ~590 px de controles antes del primer invitado; dos menores (prueba de ancho, propuesta del hallazgo 6) |
| M3 perfil y configuración | #260 | **Fusionado** por el dueño a las 14:35 | `280ac0d` · 11:50 · respuesta a la revisión | Ninguno. Reseña de las 14:36: queda 1 importante y 3 menores | 90 % | PR de seguimiento: «volver» va en la ranura `menu` de `Screen` y no en la cabecera (`account-screens.tsx:42`); prueba que lo afirme; literales `44`/`15`/`720` en vez de tokens |
| M4 editor de plantillas | #262 (borrador) | En curso, pero **parado**: 2 h 40 min sin commits y 10 commits detrás de la base | `62a7eb7` · 12:05 · publicar a un toque, guardado visible (pasada 3) | 3 reseñas de las 14:36 sin respuesta (ninguna bloqueante de código): 4 importantes | 50 % | Traer la base; colores personalizados que se pisan (`setBasicColour`); foco perdido al abrir «Publicar»; error de guardado ilegible a 390; herramientas fuera de pantalla a 390; imágenes rotas en el PR. Se le dejó el siguiente paso en el PR |
| M5 bienvenida y transición | Sin PR | **Sin empezar**: debía arrancar a las 13:00 y la rama `feat/m5-bienvenida` no existe en el remoto | — | — | 0 % | Crear la rama desde `chore/deploy-contabo-coolify` (que ya trae M2 y M3), abrir el PR en borrador con la propuesta del onboarding paginado y la transición de inicio |

## Archivos tocados por más de un carril

- #262 (M4) no comparte archivos con #259, #260 ni #261.
- **`apps/universal/src/host/content-editor.tsx`** lo cambió M2 (ya fusionado). Su dueño es **M4**, que tiene que traer la base y revisarlo.
- **Barra inferior (`shell.tsx`)**: dueño **M3**. Ni M4 (si oculta la barra al editar) ni M5 deben editarla sin coordinar.
- **Onboarding**: M2 ya está fusionado. M5 debe partir de la base actual y es dueño de la bienvenida y de la transición de inicio; no debe rehacer pantallas del anfitrión de M2.

## Notas

- Los tres carriles fusionados tienen hallazgos importantes posteriores a la fusión. Conviene un PR de seguimiento por carril, citando la reseña.
- Ningún PR mostró todavía el recorrido en entorno real (iOS/Android y backend TEST) que pide `rsvp-pr-gate`.
