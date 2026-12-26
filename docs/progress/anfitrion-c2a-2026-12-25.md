# C2a · correcciones del anfitrión que no chocan con otros carriles (2026-12-25)

PR FE #325, base `integra/anfitrion-libre`. Hallazgos de [C1](anfitrion-inventario-2026-12-25.md). Nivel alcanzado: AN-5 y V4-b, **VERIFIED en web** contra Celebration y Guest/RSVP reales con PostgreSQL, sin Kong ni broker. El resto, **TESTED** (pruebas y Chromium contra el simulador de contratos). No hubo teléfono.

| Hallazgo | Qué cambia | Antes | Ahora |
|---|---|---|---|
| AN-5, V4-b | «Pega tu lista» con revisión; el CSV queda como alternativa y también completa +591 | 50 personas: CSV de 6 columnas, o 52 toques y 100 campos | 2 toques y 1 campo desde la pantalla; 4 desde Inicio (por código: el camino hasta ahí no cambió) |
| AN-7 | El botón abre directamente el chat de la persona siguiente | 50 personas: unos 101 toques | 51 para abrir los 50 chats, 52 con el resumen |
| AN-16 | Una acción principal al crear y tras el primer invitado (publicar, WhatsApp o su enlace, según lo que sirva) | 4 botones; «Ver mi lista» | 1 principal, 1 secundaria y un enlace |
| AN-8 | Vista previa cerrada en el teléfono y 19:00 propuesta | 12 toques; primer campo en y=730 | 8 toques; y=508 (390) e y=530 (360) |
| AN-10 | Miniaturas dibujadas encima de la vista previa | Lista en y=792 | y=274; la vista previa empieza en y=442 |
| AN-11 | Equipo no pide un UUID y dice que invitar por correo llegará después | Formulario que nadie podía llenar | Se ve quién tiene acceso y se le puede quitar |
| AN-14 | Sin «Exportar CSV» ni «Marcar todos» en vacío; plurales de grupos y ajustes | Botones sin efecto | Agregar o invitar en Respuestas; nada en Bandeja |
| AN-15 | La bienvenida recibe el foco, tiene nombre y pasa con las flechas | axe serio | axe sin fallos serios ni críticos |

## Decisiones
- **Sin contacto no se guarda.** El contrato exige teléfono o correo: «Marta Quispe» sola queda «por corregir», con su línea editable.
- **Repetidos fuera por defecto**, comparados con la lista guardada y entre sí, con «Agregar igual».
- **Sin respuesta no se reenvía a ciegas (PF-4).** Tras un envío fallido, nada sale hasta volver a leer la lista y que el servicio diga que está al día (`freshness`). Quien entró se reconoce comparando cuántas veces estaba antes y ahora; «Agregar igual» no vale para esa persona. Si la lectura falla, la pantalla lo dice y conserva todo.
- **Límite de esa protección:** si el servidor sigue guardando cuando la app ya releyó la lista, un repetido era posible, y el CSV reenviaba sin comprobar. Lo cierra el carril E con una `Idempotency-Key` (V4-d, [evidencia](importar-sin-repetir-2026-12-25.md)).
- Una sola regla para el número (`guest-phone.ts`), pegado o en CSV.
- Un número sin código de país debe parecer boliviano (empieza con 2, 3, 4, 6 o 7). Una fecha o un carnet se pregunta, no se guarda.
- Las miniaturas se dibujan con los colores del estilo y no cargan una página por tarjeta.
- Con varias personas en Equipo se muestran los 4 últimos caracteres de su código, para no quitar el acceso a otra.

## Queda para C2b
- «60 confirmó» (AN-14): el texto se arma en `guest-list-screen.tsx`, que cambian A y B.
- El menú de Invitados ya dice «Pegar una lista», pero sigue dentro de «⋯» (AN-1).
- `host.onboarding.chooseStyle` y los textos del formulario de Equipo en `host.ts` quedaron sin uso; ese archivo lo cambia B.
- AN-11 completo depende de BE #239. El enlace general para un grupo (AN-7) no se hizo.

## Comprobaciones (2026-12-25, segunda vuelta)
| Comando | Resultado |
|---|---|
| `vitest run` de `apps/universal`, en dos partes | 160 archivos; 2245 pasan, 1 omitida (este PR no agrega omisiones) |
| `test` de `@rsvp/i18n` y `@rsvp/seo-web` | salida 0 |
| `eslint . --max-warnings 0`, `yarn typecheck`, `yarn harness:validate`, build web de la app | salida 0 |
| `gitleaks git` 8.21.2 sobre los commits de la rama | sin hallazgos |
| `scripts/live/pegar-lista-live.mjs` contra los servicios reales de BE `integra/anfitrion-libre` | 16 de 16: 390 claro es, 360 oscuro en, 768 claro en, 1280 oscuro es |
| `scripts/evidence/c2a-recorrido.mjs` (simulador) en seis modos: 390, 360, 768 y 1280 px | 72 de 72, con axe y desborde horizontal |
| `playwright test --project=authed` (Linux, indicativo) de las 7 pantallas tocadas | 13 iguales, 8 distintas |

En la prueba real, lo guardado se lee del servicio. La respuesta perdida es de verdad: el pedido llega, el servicio guarda y solo se cambia la respuesta por un 504.

La suite completa corrió antes de cambiar el texto del motivo «phone»; después se repitieron las tres suites de invitados, i18n, lint y tipos.

El recorrido del simulador se hizo en dos tandas: AN-5 falló en tres modos porque el simulador ya tenía a las 50 personas de la corrida anterior, y pasó al reiniciarlo.

**Imágenes de referencia:** por este PR cambian cinco: `host-invitados-importar` (390, 768, 1440) y `host-templates` (390, 768). Respuestas, Bandeja, Crear y Agregar invitado coinciden. `host-configuracion` (3) ya estaba vieja: V93. No se regeneraron aquí porque `rsvp-frontend-visual-proof` exige macOS:

```sh
CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" yarn workspace @rsvp/universal test:visual --project=authed -g "host-(invitados-importar (390|768|1440)|templates (390|768))px" --update-snapshots
```

Capturas: `evidence/anfitrion-c2a/hoja-real-*.jpg` (servicios reales) y `hoja-<modo>-<1|2>.jpg` (simulador, primera vuelta). El error rojo de «Historial de cambios» es del simulador, que no sirve esa ruta.

## Tercera vuelta: Revisora Y

| Hallazgo | Cambio | Comprobación |
|---|---|---|
| 1 · El error al guardar quedaba miles de píxeles arriba | Los dos avisos salen junto al botón fijo, y «Guardar» es el reintento | `c2a-recorrido.mjs`, escenario AN-5-falla: desde la última fila, los dos quedan enteros por encima del botón a 390, 360 y 768 px, en los dos idiomas de cada teléfono |
| 4 · «71111111 / 72222222» y «x4 73334444» | El primero dice que hay más de un número; en el segundo, el 4 queda en el nombre | `paste-list.test.tsx` |

![Aviso junto al botón](evidence/anfitrion-c2a/aviso-junto-al-boton.jpg)

- Tras unir las dos partes: suite de la app, 2248 pasan y 1 omitida; `@rsvp/i18n`, `eslint` y `typecheck`, salida 0. Se repitieron AN-5, AN-5-falla y V4-b en los seis modos (18 de 18).
- **A 1280 px**, con este PR solo, el aviso sale al comienzo del contenido. **Con #322 (`40455cf7`) dentro queda a la vista** (y=218), porque ese carril fija el resultado en el encabezado.
- **Prueba conjunta con #322:** fusión sin conflictos, tipos en 0, 304 pruebas de las pantallas compartidas y 18 de 18 en navegador (AN-5, AN-5-falla y AN-16 en seis modos). Ahora comparten cuatro archivos: `guest-form-screen.tsx`, `import-screen.tsx`, `onboarding.tsx` y `screen-actions-header.test.tsx`.
- #322 y #323 chocan entre sí (`shell.tsx`, `gifts/` y `DECISIONS.md`); no viene de este PR.
- **2** lo corrige #322, por reparto de la integradora. **3** (guardar sin red solo gira) depende de `providers.tsx`, también de #322; falta repetirlo cortando la red.

## Lo no probado
- iPhone, Android, lector de pantalla y letra grande.
- Kong, RabbitMQ y Notification: aquí no hay Docker. Un intermediario hace de Kong.
- AN-7, 8, 10, 11, 14, 15 y 16 contra backend real. WhatsApp real: Chromium intercepta `wa.me`.
- Los guiones anteriores contra backend real se adaptaron, pero no se ejecutaron.
