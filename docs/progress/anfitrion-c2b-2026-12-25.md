# C2b · velocidad y uso diario del anfitrión (2026-12-25)

PR FE #327, apilado sobre #322. Hallazgos de [C1](anfitrion-inventario-2026-12-25.md). Nivel: AN-2, **VERIFIED en web** con Celebration e Invitados reales; el resto, **TESTED**.

| Hallazgo | Qué cambia | Antes | Ahora |
|---|---|---|---|
| AN-3 | Una pantalla que queda detrás se duerme medio segundo después y dibuja una vez al volver. Las filas solo se dibujan si cambia su dato | Ver la medición | Ver la medición |
| AN-2 | La app lee la lista completa, la ordena y la busca por partes, sin tildes ni mayúsculas, también sin red. En Respuestas, el mismo orden | «mar» no encontraba a Marta; orden por identificador | La encuentra; orden alfabético |
| AN-1 | Totales como filtro, buscador y grupo en una fila, un solo «Invitar» | Primera fila en y=767 a 390 px: ninguna a la vista | y=379: tres personas enteras a 390 px y a 1280 px, dos a 360 px |
| AN-4 | Las fotos se piden juntas, hasta 48 productos por pedido | Un pedido por producto: 60 con 100 regalos | 2 |
| AN-9 | Publicar es una pestaña de Invitación; «Compartir enlace» en Inicio | Compartir: Perfil, Publicar y Copiar, más bajar | 1 toque |
| AN-12 | La pestaña se llama «Invitación»; los botones de Mis celebraciones bajan de línea | Textos en el borde a 360 px | Una línea, con margen |
| AN-13 | Categorías y destacados a la vez, después de los invitados; quien solo muestra arranca con lo que ya trae la lista | Inicio en 2,9 escalones | 2,1 |
| Restos | «75 confirmaron»; enlace general a un grupo de WhatsApp; «$us» y «MX$»; 24 textos sin uso de `host.ts` fuera, con una prueba que impide que vuelvan | | |

## Medición de AN-3
200 invitados y 100 regalos. «Ocultos» son los componentes que React dibuja en pantallas que no se ven. El tiempo es JavaScript, mediana de 5 corridas.

| Acción | Ocultos antes | Ocultos ahora | JS antes | JS ahora |
|---|---:|---:|---:|---:|
| Inicio → Invitados | 448 | 462 | 839 ms | 635 ms |
| Invitados → Regalos | 5.270 | 266 | 1.072 ms | 749 ms |
| Regalos → Invitación | 9.329 | 358 | 1.887 ms | 446 ms |
| Invitación → Perfil | 5.787 | 371 | 918 ms | 360 ms |
| Perfil → Regalos (volver) | 5.242 | 22 | 872 ms | 403 ms |
| Regalos → Invitados (volver) | 282 | 6 | 449 ms | 170 ms |
| Llegan datos con cuatro pantallas detrás | 8.506 | 0 | 915 ms | 12 ms |
| Llegan datos en Invitados | 0 | 0 | 333 ms | 192 ms |
| Escribir «mar» en Invitados | 0 | 0 | 921 ms | 567 ms |
| Escribir «oll» en el catálogo de regalos | 0 | 0 | 166 ms | 181 ms |

- **Sin mejora:** el buscador del catálogo; la diferencia está dentro de la variación entre corridas. Salir de Inicio dibuja lo mismo que antes.
- **Visibles** al escribir «mar»: de 9.810 a 3.268 componentes. Al llegar datos en Invitados: de 4.532 a 1.089.
- **Método:** exportación web de producción, Chromium a 390×844, procesador frenado 4 veces, 60 ms por pedido. «Antes» es `641c3d80` (#322 y #325 juntos, sin este trabajo). El conteo se hace en una corrida aparte para no ensuciar el tiempo. Se midió antes de traer los últimos cambios de #322. Guiones: `scripts/perf/medir-dibujos.mjs` y `medir-escalones.mjs`.
- **Falta medir en un iPhone real.** Estos milisegundos no son los de un teléfono. Además, en iPhone y Android la pantalla justo anterior sigue despierta, porque el gesto de volver la descubre; ahí la mejora será menor que en esta tabla.

## Toques
| Tarea | Antes | Ahora |
|---|---:|---:|
| Inicio → nombres de quienes confirmaron | 3, y bajar | 2 |
| Inicio → compartir el enlace | 3, y bajar | 1 |
| Invitados → chat de WhatsApp de una persona | 2 | 2 |
| Invitados → cola de pendientes, correo o Mis mensajes | 1 | **2** |

El último es el costo de juntar todo en «Invitar»: invitar a 50 pasa de 51 a 52 toques.

## Comprobaciones
| Comprobación (2026-12-25) | Resultado |
|---|---|
| `eslint . --max-warnings 0` · `turbo run typecheck` (19 paquetes) · `harness:validate` · `check:generated` | 0 · 0 · 0 · 0 |
| `vitest run` de la app, sobre `9b33b3d6` | 2.307 pasan, 1 omitida (ya lo estaba) |
| `query-hooks` sobre `9b33b3d6` | 532 pasan |
| `ui` · `seo-web` · `i18n` · `contracts`, antes de la última fusión de #322 | 662 · 497 · 91 · 10 |
| `expo export` iOS y web | 0 · 0 |
| `playwright.practico2.config.ts`: 390 claro, 360 oscuro y 1280 claro, es-BO y en-US, con axe, desborde y posiciones | 48 de 48 |
| `playwright.sin-red.config.ts` | 32 de 32 |
| `playwright.celebracion.config.ts` y `gestion-layout` (V102), antes de la última fusión | 4 de 4 · 2 de 2 |
| `transitions` | 37 de 41. Fallan `:200`, `:253`, `:269` y `:430`: las mismas de V103 en el inventario |

**Servicio real:** Celebration e Invitados de RSVPBackend `integra/anfitrion-libre` con PostgreSQL 16, sin Kong ni RabbitMQ, 150 invitados. `search=mar` devuelve 0 y `search=marta`, 15: confirma la causa de AN-2. La app los trae en 2 pedidos, en orden, y los encuentra en las tres ventanas (`scripts/live/lista-completa-live.mjs`).

**Resultados a la vista sin desplazarse** (en px):

| | 390×844 | 360×780 | 1280×800 |
|---|---|---|---|
| Enlace copiado, Inicio y Publicar | 655 a 715 | 591 a 651 | 186 a 246 |
| WhatsApp no se pudo preparar | 568 a 646 | 478 a 582 | 165 a 217 |

![390](evidence/anfitrion-c2b/hoja-390-claro-es.jpg)
![360](evidence/anfitrion-c2b/hoja-360-oscuro-en.jpg)
![1280](evidence/anfitrion-c2b/hoja-1280-claro-es.jpg)

## Lo no probado
- iPhone y Android: velocidad, gesto de volver, hojas que se abren una tras otra, VoiceOver y TalkBack. La letra grande solo se simuló en navegador, en los totales de Invitados.
- Regalos, Inicio, correo y WhatsApp contra servicios reales: solo contra el simulador de contratos. Sin Kong ni RabbitMQ.
- La copia cifrada del teléfono con la lista completa: probada en unitarias, no en un dispositivo. En navegador, buscar sin red usó los datos ya cargados.
- Las imágenes de referencia no se regeneraron, porque piden macOS. Cambian al menos Invitados, Respuestas, Inicio, Publicar y toda pantalla con la barra de abajo.
- `gitleaks` no estaba disponible aquí.
- Los guiones contra backend completo (`guests-buttons.mjs`, `e2e-guests.mjs`, `e2e-email-invites.mjs`) y `c2a-recorrido.mjs` se adaptaron, pero no se ejecutaron.

## Segunda vuelta: Revisora Y sobre `69430484`

| Hallazgo | Cambio | Comprobación |
|---|---|---|
| 1 · Letra grande | Cada total es al menos tan ancho como sus palabras; si no caben los cuatro, son dos filas de dos | Letra ×1, ×1,15, ×1,3, ×1,5 y ×2 en tres ventanas y dos idiomas: mínimo 3 px libres y ninguno se pisa. Con letra normal, una sola fila |
| 2 · Grupo elegido | La línea del resultado lo nombra: «3 personas de Familia Quiroga Peñaranda» | Entero y a la vista en las tres ventanas y los dos idiomas. El selector sigue cortando el nombre |
| 3 · Respuesta perdida | Integración `1e553892` incorporada, con el texto nuevo de #322 | Sus pruebas unitarias y `playwright.sin-red.config.ts`, sobre esta rama |
| 4 · Total en cero | Sin nada escrito dice «Nadie ha dado esa respuesta todavía», o nombra el grupo | `guests.test.tsx` |
| 5 · «Compartir enlace» cortado | Va antes de la fecha del evento | Entero a la vista al abrir Inicio, con solicitudes por revisar, en las tres ventanas |
| 6 · Foto del simulador | La prueba sirve una imagen que carga | Regalos: 6 de 6, en dos corridas |

![Revisión](evidence/anfitrion-c2b/hoja-revision-y.jpg)

La letra grande es una simulación en navegador, no la de un teléfono.
