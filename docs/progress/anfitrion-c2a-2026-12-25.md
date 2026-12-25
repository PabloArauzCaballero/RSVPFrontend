# C2a · correcciones del anfitrión que no chocan con otros carriles (2026-12-25)

PR FE #325, base `integra/anfitrion-libre`. Hallazgos de [C1](anfitrion-inventario-2026-12-25.md). Nivel alcanzado: **TESTED** (pruebas y Chromium contra el simulador de contratos). No hubo backend real ni teléfono.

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
- **Repetidos fuera por defecto**, comparados con la lista guardada y entre sí, con «Agregar igual». Tras un envío fallido se vuelve a leer la lista antes de reenviar.
- Un número sin código de país debe parecer boliviano (empieza con 2, 3, 4, 6 o 7). Una fecha o un carnet se pregunta, no se guarda.
- Las miniaturas se dibujan con los colores del estilo y no cargan una página por tarjeta.
- Con varias personas en Equipo se muestran los 4 últimos caracteres de su código, para no quitar el acceso a otra.

## Queda para C2b
- «60 confirmó» (AN-14): el texto se arma en `guest-list-screen.tsx`, que cambian A y B.
- El menú de Invitados ya dice «Pegar una lista», pero sigue dentro de «⋯» (AN-1).
- `host.onboarding.chooseStyle` y los textos del formulario de Equipo en `host.ts` quedaron sin uso; ese archivo lo cambia B.
- AN-11 completo depende de BE #239. El enlace general para un grupo (AN-7) no se hizo.

## Comprobaciones
| Comando | Resultado |
|---|---|
| `vitest run` de `apps/universal`, en dos partes | 160 archivos; 2223 pasan, 1 omitida (este PR no agrega omisiones) |
| `test` de `@rsvp/i18n` y `@rsvp/seo-web` | salida 0 |
| `eslint . --max-warnings 0`, `yarn typecheck`, `yarn harness:validate`, build web de la app | salida 0 |
| `node scripts/evidence/c2a-recorrido.mjs` en los cuatro modos | 48 de 48, con axe y desborde horizontal |
| CSV generado, leído por `parseGuestCsv` y `phoneNumber` de RSVPBackend | sin errores (solo el lector, sin servicio ni base) |
| `hermesc` sobre `paste-list.ts` | compila |

La suite completa corrió antes del último ajuste de una expresión de `paste-list.ts`; después se repitieron su archivo de pruebas, lint, tipos y build.

Capturas: `evidence/anfitrion-c2a/hoja-<modo>-<1|2>.jpg` (390 claro y 360 oscuro, es-BO y en-US). El error rojo de «Historial de cambios» es del simulador, que no sirve esa ruta.

## Lo no probado
- Backend real, iPhone, Android, lector de pantalla y letra grande.
- WhatsApp real: Chromium intercepta `wa.me`.
- Las imágenes de referencia de Playwright: cambian Importar, Estilo, Respuestas, Bandeja y Configuración, y no se regeneraron.
- Los guiones contra backend real se adaptaron, pero no se ejecutaron. `gitleaks` no está instalado aquí.
