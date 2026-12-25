# Carril A · Datos sin internet (2026-12-25)

Rama `feat/a-sin-internet` sobre `integra/anfitrion-libre`. Decisiones en `DECISIONS.md`.

## Qué cambia y por qué

Carril A del plan «anfitrión libre» (brechas **O1** y **O2**). La app nativa del anfitrión abre con lo último que vio aunque no haya internet o el servidor no responda, y un solo aviso en el marco dice qué pasa y de qué hora son los datos: «Sin conexión · datos de las 10:28».

| Punto del encargo | Cómo se cumple |
|---|---|
| 1. Lista explícita | `packages/query-hooks/src/offline/allow-list.ts`: por consulta y campo por campo. Del invitado solo nombre, grupo y respuesta. No se guardan búsquedas ni filtros. El texto libre pasa por un filtro que quita teléfonos, correos, enlaces y tokens |
| 2. Cifrado | XChaCha20-Poly1305 en JavaScript (`@noble/ciphers`, sin módulo nativo), con la clave solo en el llavero y sin salir del teléfono. Atado a la cuenta y a la versión de formato |
| 3. Borrado | Al cerrar sesión, con un 401 y al borrar la cuenta. Al cambiar de cuenta, el archivo anterior se borra al abrir la nueva. Un archivo dañado o de otra versión se descarta. 30 días y 600 000 caracteres de tope |
| 4. Arranque | La sesión guardada abre la app y se renueva detrás. Un fallo de red no la cierra; un 401 sí |
| 5. Aviso | Una línea en el flujo, sin tapar nada, con región viva. Se comprueba con `/health` de Kong y al volver se actualiza solo |
| 6. Sin cambios sin red | Los formularios no abren con una copia y lo dicen. Si la red se corta con uno abierto, lo escrito se queda. Sin cola |
| 7. Sin mezclas | Una copia solo llena una consulta vacía; nunca pisa una respuesta |
| 8. No bloquea | Escrituras agrupadas cada 2 s y cifrado en piezas de 8 KB |
| 9. Web | No guarda nada (el paquete web no lleva la bóveda); el aviso sí aparece |

## Causa raíz y solución de largo plazo

- **Causa raíz:** los datos vivían solo en memoria, y cada pantalla cambiaba sus datos por un error cuando fallaba una relectura.
- **También corregido:** (a) un formulario abierto se desmontaba, con lo escrito, si fallaba la relectura de la celebración; (b) en el navegador, un cambio hecho sin red quedaba en pausa y se enviaba solo al volver; (c) una renovación en vuelo podía revivir una sesión ya cerrada.
- **Con 10 veces los datos:** el tope descarta primero las copias más viejas.
- **Cómo se observa un fallo:** si el llavero o el disco fallan, la app sigue sin copias. Hoy eso **no** se reporta a telemetría.

## Evidencia (2026-12-25)

```
eslint . --max-warnings 0                      0
tsc --noEmit @rsvp/universal                   0
harness:validate                               0
@rsvp/universal   1181 + 1023 pasan, 1 omitida (ya lo estaba)
@rsvp/query-hooks 468 · @rsvp/auth 140 (3 omitidas) · @rsvp/ui 661
@rsvp/i18n 89 · @rsvp/api-client 31 · @rsvp/contracts 10
expo export --platform ios                     0 (Hermes)
expo export --platform web                     0 (0 archivos con la clave o el cifrado)
```

`turbo run typecheck` de los 19 paquetes salió con 2 por `src/push/lifecycle.tsx:75` (CA-2 del catálogo, aparece con `.expo/types` generado por `expo start`). Sin esa carpeta, `tsc` de la app sale con 0.

**Pruebas pedidas:** arranque sin red, 503, plazo agotado, 401, cambio de cuenta, archivo dañado y vuelta de la red en `apps/universal/test/offline-app.test.tsx`. Que ningún teléfono, correo o token llegue al archivo, en `offline-vault.test.ts` y `offline-allow-list.test.ts`.

**500 invitados** (159 KB, Node sin JIT, **no es un teléfono**): cifrar 90 ms en total, tramo más largo 4 ms; abrir 92 ms, tramo más largo 4,6 ms.

**Chromium contra el mock de contratos**, 390×844, 360×780 y 1280, claro y oscuro, es-BO y en-US: sin desborde y axe sin críticos ni serios. Al volver la red el aviso se fue solo en las 7 corridas sin conexión.

| Inicio | Invitados | Gifts (360, en-US) | Aviso con letra al doble |
|---|---|---|---|
| ![](carril-a-sin-internet/inicio-390-claro-es.jpg) | ![](carril-a-sin-internet/invitados-390-oscuro-es.jpg) | ![](carril-a-sin-internet/regalos-360-claro-en.jpg) | ![](carril-a-sin-internet/invitado-nuevo-390-letra-grande.jpg) |

**Puerta visual (Linux, 5 pantallas en 3 anchos):** 6 pasan y 9 fallan (Inicio, Invitados y Regalos). Las 9 **fallan igual en la base**: a las referencias les falta el dibujo de la cabecera. Contra la base, 8 capturas son idénticas y la novena difiere en 1647 píxeles de suavizado de texto. No regeneré referencias.

## Segunda vuelta: NO LISTO de la revisora Y sobre `28f5013e`

| Hallazgo | Causa | Corrección |
|---|---|---|
| 1. Errores que se quedan al volver el servidor | Al recuperarse solo se releía lo que ya tenía datos | Al irse el aviso se relee todo lo que falló en pantalla, lo guarde el teléfono o no (`ConnectionMonitor.recover`) |
| 2. Invitados repite el problema 52 veces | El estado de los correos hablaba por su cuenta | Con DOne fuera de alcance solo habla el marco. Si falla solo ese estado, el recuadro sigue saliendo. Igual en Proveedores de Inicio |
| 3. Con 503 culpa al internet | Un solo mensaje para las dos causas | `ConnectionNeeded` sigue al marco: título, texto y dibujo distintos, en tres idiomas. También en el editor de la invitación |
| 4. «Reintentar» desaparece | Cada relectura volvía al esqueleto | El esqueleto queda para la primera carga. Lo que falló sin datos se pregunta sin tocar la pantalla (`askQuietly`) |
| 5. «Tus cambios siguen aquí» en un interruptor | Texto de formulario usado en botones | «No se cambió nada…» en el interruptor; los demás botones de Regalos y las lecturas ya no prometen guardar nada |
| 6. La ficha habla de cambios | Mensaje general | Dice que la ficha necesita conexión. Una ficha ya abierta no se cierra si falla su relectura |
| 7. Buscar sin red | Declarado; AN-2 lo resuelve en C2 | Sin cambio |

**Comprobado (mock de contratos, Chromium, bóveda de prueba en `localStorage` solo en una copia aparte):**

| Caso | Con el corte | Al volver, sin tocar nada |
|---|---|---|
| Invitados, 503, 390 claro es-BO | 50 filas, 0 recuadros, 0 líneas; primera fila de y=767 a y=748 | aviso fuera a los 5,7 s; 0 errores, 50 estados de correo |
| Invitados, 503, 360 oscuro en-US | igual; de y=801 a y=782 | 6,0 s; 0 errores |
| Invitados, sin red | igual; de y=767 a y=748 | 1,9 s; 0 errores |
| Inicio, 503 | sin alertas | Proveedores cargado, 0 errores |
| Formulario, `/health` 200 y el resto 503, 32 s | el botón no se desmonta y conserva el foco (390 es-BO y 360 en-US) | se abre solo |

axe sin críticos ni serios y sin desborde en Invitados, Inicio y formulario. No se pasó axe en la ficha ni en el interruptor.

```
eslint . --max-warnings 0 · harness:validate                    0 · 0
tsc: universal, query-hooks, i18n, seo-web                      0
@rsvp/query-hooks 470 · @rsvp/i18n 89
@rsvp/universal   1181 + 1030 pasan, 1 omitida (ya lo estaba)
expo export --platform web / ios                                0 / 0 (web: 0 archivos con la clave o el cifrado)
```

La suite completa se repitió sobre `5bfbbad1`, el commit del código. Las dos pruebas nuevas del vigilante fallan con el código anterior.

| Formulario, 503 | Oscuro, en-US | Ficha sin red | Inicio, 503 |
|---|---|---|---|
| ![](carril-a-sin-internet/formulario-390-503-es.jpg) | ![](carril-a-sin-internet/formulario-360-503-oscuro-en.jpg) | ![](carril-a-sin-internet/ficha-390-sin-red-es.jpg) | ![](carril-a-sin-internet/inicio-390-503-es.jpg) |

**Límite:** con el gateway vivo y un servicio caído, volver a preguntar puede tardar hasta 30 s.

## Tercera vuelta: NO LISTO de la revisora X sobre `034241de`

| Hallazgo | Causa | Corrección |
|---|---|---|
| 1. Un fallo pasajero del llavero borra las copias buenas | «No se pudo leer» se trataba igual que «no hay copia» | `OfflineKeeper.load` distingue los tres casos. Tras un fallo no escribe encima y vuelve a leer a los 2, 5, 15 y luego cada 60 s. Lo borrado mientras tanto (invitado, celebración, acceso) no vuelve con el archivo |
| 2. Del grupo solo quedaba un código | Los grupos no estaban en la lista permitida | Se guardan nombre y número de miembros de cada grupo, con el mismo filtro de texto. Elegir un grupo sin red sigue pidiendo conexión (AN-2, C2) |
| 3. Una renovación lenta dejaba guardada la cuenta anterior | Las escrituras del llavero podían terminar en otro orden | Terminan en el orden en que se piden |
| Aviso: A y B juntos muestran «Bs 0» | `giftOf` no copiaba `priceKnown` | Ya lo copia cuando es `false`. Probado junto a #323 en la fusión de más abajo |

**También corregido:** un 401 de la comprobación inicial sacaba a quien acababa de entrar mientras tanto (en la web y en la app). La carrera ya existía; la destapó una prueba de la suite completa.

```
eslint, tsc (universal, query-hooks, auth, seo-web)   0
@rsvp/universal 1181 + 1032 pasan, 1 omitida · @rsvp/query-hooks 473 · @rsvp/auth 144 (3 omitidas)
expo export --platform web / ios                      0 / 0 (web: 0 archivos con la clave o el cifrado; antes del último ajuste de `auth`)
```

Contra el código anterior fallan las pruebas nuevas del llavero (2), de la cuenta nueva durante una escritura lenta (1) y del 401 tardío (2).

## Cuarta vuelta: NO LISTO de la revisora X sobre `af5902ca`

| Hallazgo | Causa | Corrección |
|---|---|---|
| 1. En la web, «DOne no responde» se quedaba con el servidor ya de vuelta | La sonda de `/health` llevaba `X-Correlation-Id`: el navegador pregunta antes con `OPTIONS` y esa ruta de Kong contesta 404 | La sonda sale sin cabeceras propias (`withoutPreflight` en `packages/api-client`). No hace falta tocar el backend. El mock de contratos ahora también contesta 404 a ese `OPTIONS` |
| 2. Teléfonos y correos con otros separadores pasaban el filtro | Se enumeraban los separadores | Vale cualquier signo o espacio, hasta tres seguidos; solo una letra corta el número. Correo con espacios junto a la arroba, si tiene dominio |
| 3. Una fecha en el título se tapaba | Ocho dígitos con guiones parecen un teléfono | Las fechas con día, mes y año de cuatro cifras (y las horas `19:30`) se conservan |

**Kong 3.9.1 real** con el `kong.yml` de RSVPBackend (`regalos-libres-stack.mjs` de `feat/b-regalos-libres`, solo cambian los hosts), celebration, guest, gift y catálogo con PostgreSQL, Chromium, sin interceptar pedidos:

| Caso | 390×844 claro es-BO | 360×780 oscuro en-US |
|---|---|---|
| `docker stop` de Kong y abrir Invitados | «DOne no responde · datos de las 18:15» | «DOne is not responding · data from 6:15 PM» |
| `docker start`, sin tocar nada | aviso fuera a los 5,3 s, 0 alertas | 5,3 s, 0 alertas |
| Sin red y vuelta | aviso fuera a los 0,2 s, 0 alertas | 0,1 s, 0 alertas |

axe sin críticos ni serios y sin desborde con el aviso puesto. Control en la misma página: `/health` sin cabeceras da 200; con `x-correlation-id`, `Failed to fetch`.

```
eslint . --max-warnings 0 · harness:validate                    0 · 0
tsc: universal, seo-web, query-hooks, api-client, testing       0
@rsvp/universal 2213 pasan, 1 omitida (ya lo estaba) · query-hooks 499 · auth 144 (3 omitidas)
@rsvp/api-client 32 · i18n 89 · seo-web 491
expo export --platform ios / web                                0 · 0 (web: 0 archivos con la clave o el cifrado)
gitleaks 8.24.3 sobre los commits de la rama                    0 (dos tokens sintéticos de prueba, en .gitleaksignore con su motivo)
```

Contra el código anterior fallan la prueba nueva de la sonda, la de las cabeceras y 15 del filtro.

**Límites del filtro:** es sobre texto libre, así que no lo cubre todo (un número escrito con letras, por ejemplo). Se siguen tapando siete o más dígitos que no sean una fecha completa: «2026-2027» o «12-12-26 19:00».

## Quinta vuelta: NO LISTO de la revisora Y sobre `20342cd1`

**Hallazgo:** sin red, «Agregar a mi lista» parecía no hacer nada, porque el mensaje salía al final del formulario, fuera de la pantalla.

**Causa:** cada pantalla ponía el resultado dentro de su contenido, y el botón está fijo. Medí los demás formularios sin red y pasaba igual en importar, configuración, modos, avisos, buscadores, regalo externo, datos de la cuenta y contraseña.

**Corrección, en el marco (`host/shell.tsx`):** lo que pasó al guardar va siempre junto al botón, en la barra fija del teléfono o en la cabecera fija desde 960 px. Una pantalla de interruptores, sin botón, usa la misma barra. En invitado nuevo y cuenta también va ahí el «guardado». Los interruptores de modos, avisos y buscadores dicen «No se cambió nada» en vez de «tus cambios siguen aquí».

Posición del mensaje sin desplazarse (Chromium, mock de contratos, y en px):

| Pantalla | 390×844 antes | 390×844 ahora | 360×780 ahora | 1280×800 ahora |
|---|---|---|---|---|
| Invitado nuevo | 912 a 1102 | 603 a 715 | 508 a 646 | 255 a 315 |
| Importar | 678 a 868 | 603 a 715 | 508 a 646 | 255 a 315 |
| Configuración | 1123 a 1235 | 603 a 715 | 534 a 646 | 223 a 283 |
| Modos, primer interruptor | 1637 a 1749 | 647 a 759 | 578 a 690 | 195 a 255 |
| Avisos, primer canal | 816 a 954 | 647 a 759 | 578 a 690 | 199 a 259 |
| Datos de la cuenta | 880 a 992 | 603 a 715 | 534 a 646 | 281 a 341 |
| Regalo externo | 783 a 895 | 603 a 715 | 534 a 646 | 255 a 315 |

También a la vista en las tres ventanas: contraseña, buscadores, despublicar y crear celebración. Ya lo estaban editor general, grupo nuevo y el interruptor de Regalos.

**Prueba en navegador:** `e2e/guardar-sin-red.spec.ts` (`playwright.sin-red.config.ts`) mide la posición en 7 pantallas y 3 ventanas (390 claro es-BO, 360 oscuro en-US, 1280 claro es-BO), con axe y desborde: 21 de 21. Con el código anterior, los 9 casos que repetí (invitado nuevo, importar y cuenta) fallan. No corre en la CI, igual que las demás pruebas de estados.

```
eslint . --max-warnings 0 · tsc universal              0 · 0
@rsvp/universal                                        2216 pasan, 1 omitida (ya lo estaba)
expo export --platform ios / web                       0 · 0 (web: 0 archivos con la clave o el cifrado)
```

Cambié una aserción de `host-requirements.test.tsx`: busca el mismo mensaje en la barra de acciones, donde está ahora.

**Pantallas en reposo:** 45 capturas (15 pantallas en 360, 768 y 1280) contra el código anterior, 43 idénticas. Las otras 2 son Ofertas del proveedor: la captura anterior salió durante la carga, así que no comparan nada.

**Sin medir en navegador:** pedir cotización; usa la misma pieza. Tampoco ajustes de invitados ni mis mensajes: el mock no los responde; ahí el mensaje va pegado encima del botón.

| Sin red, 390 | 360, en-US | 1280 | Modos, 390 |
|---|---|---|---|
| ![](carril-a-sin-internet/guardar-sin-red-invitado-nuevo-390-claro-es.jpg) | ![](carril-a-sin-internet/guardar-sin-red-invitado-nuevo-360-oscuro-en.jpg) | ![](carril-a-sin-internet/guardar-sin-red-invitado-nuevo-1280-claro-es.jpg) | ![](carril-a-sin-internet/guardar-sin-red-modos-390-claro-es.jpg) |

## Fusión con Regalos libres (#323)

#323 entró en `integra/anfitrion-libre` y chocaba con esta rama. Resuelto aquí, con `status` una sola vez en la cabecera y sin el asistente ni `store-panel.tsx`, que #323 eliminó. Al juntarlos aparecieron tres problemas, ya corregidos:

- **El detalle de un regalo** es un formulario y podía abrirse sobre la copia del teléfono, que no trae nota, enlace ni foto. Ahora espera al servidor y lo dice.
- **Las indicaciones de entrega** se habrían visto vacías sobre la copia. No se ofrecen hasta leer la lista.
- **El precio vigente** no se copiaba: sin red se habría visto el del día en que se agregó. Ya se copia. Un regalo sin precio dice «Sin precio», no «Bs 0».

```
eslint · tsc universal y seo-web                       0 · 0
@rsvp/universal   2190 pasan, 1 omitida (ya lo estaba) · query-hooks 507 · seo-web 497
@rsvp/auth        144 (3 omitidas) · api-client 32 · i18n 89
e2e/guardar-sin-red (8 pantallas, con «Algo mío», en 3 ventanas)   24 de 24
expo export --platform ios / web                       0 · 0 (web: 0 archivos con la clave o el cifrado)
gitleaks 8.24.3 sobre los commits de la rama           0
```

Las pruebas nuevas de A con B están en `offline-app.test.tsx`: lista y detalle con `/gifts` caído y su vuelta. **No probado:** el recorrido con Kong y servicios reales sobre esta fusión.

## Sexta vuelta: NO LISTO de la revisora X sobre `40455cf7` y `51f8259c`

| Hallazgo | Causa | Corrección |
|---|---|---|
| X-1. Con la respuesta perdida la app afirmaba «No se cambió nada» y el cambio sí se hizo | `fetch` da el mismo `TypeError` si el pedido no salió o si se cortó después de guardar | Modos, publicar, despublicar, archivar, buscadores, avisos y «quién reservó» dicen «No pudimos confirmar el cambio». Cuando DOne vuelve a responder se relee lo que está en pantalla, aunque sea reciente (`ConnectionMonitor.settle`), y el mensaje pasa a «Ya hay conexión. Revisa cómo quedó antes de repetir el cambio» |
| X-2. Sin red, «De una tienda» pasaba a «Agregado por ti» (solo con B) | La copia no guarda el enlace, y el origen se leía de él | Se guarda solo si había enlace, nunca cuál |
| Y-1. Avisos daba dos mensajes que se contradecían | El general y el de la tarjeta | Uno solo, junto a la barra |
| Y-2. «No hay conexión» seguía escrito con la red de vuelta | El mensaje era fijo | Pasa a «Ya hay conexión. Lo que escribiste sigue aquí: ya puedes guardarlo» en invitado nuevo, importar y los formularios de la celebración. Los de la cuenta y los de regalos conservan el anterior |
| Y-3. Con la letra al doble el mensaje no cabía | La barra crecía sin tope | El mensaje ocupa como mucho el 40 % de la ventana y se desplaza dentro de la barra. En la web hay que bajar la página para llegar a la barra. **No probado en un teléfono** |

El arreglo está primero en `a52dcbd4`, directamente sobre `40455cf7` y sin B; después se unió a esta rama junto con #325 y #324.

**Prueba del hallazgo:** `lost-answer.test.tsx`: un servidor de prueba aplica el cambio y después falla con `TypeError`, en 6 pantallas. Las 6 fallan con el código anterior. **No repetido** contra Celebration real con un intermediario, como hizo la revisora.

| | `a52dcbd4` (sin B) | Con la integración |
|---|---|---|
| App | 2222 pasan, 1 omitida | 2289 pasan, 1 omitida |
| `query-hooks` · `i18n` | 503 · 89 | 512 · 89 |
| `api-client` · `auth` · `seo-web` | no se tocaron | 32 · 144 (3 omitidas) · 497 |
| `guardar-sin-red.spec.ts` | 23 de 23 | 29 de 29 (con «Algo mío» y pegar una lista) |
| eslint · tipos de la app | 0 · 0 | 0 · 0 |
| Exportación iOS y web | no se corrió | 0 · 0 |

En `a52dcbd4` la corrida completa dio un fallo, en `gift-assistant.test.tsx`: tocaba «Reintentar» con el botón todavía ocupado. Ahora espera a que se libere; ese archivo se repitió solo, 58 de 58.

## Séptima vuelta: hallazgos de la integradora (iOS) y de la revisora Y sobre `a52dcbd4` y `c59f1231`

### «Revisa cómo quedó» con el valor viejo delante (integradora, Y-2)

**Qué fallaba:** con `/health` en 200 y las lecturas cortadas, la app decía «Ya hay conexión. Revisa cómo quedó» con el valor viejo delante.

**Causa:** `invalidateQueries` se resuelve aunque las lecturas fallen, y `settle()` lo tomaba como relectura hecha.

**Corrección (`connection.ts`):** la escritura sigue en duda hasta que terminan bien las lecturas en pantalla, pedidas después de ella. Mientras tanto se reintentan cada 4 a 30 s, solo con la app delante.

- **Siempre cuentan** las lecturas que el teléfono guarda (celebración, invitados, regalos y sus ajustes).
- **También cuentan** las que muestran ese cambio y no se guardan. Las declara la mutación con `shownBy`: avisos, publicar, despublicar, archivar.
- **Las demás** no la retienen si el servidor les contesta, aunque sea un 503. Si no contesta nadie, sí.
- Una primera carga que ya iba en camino puede traer el valor de antes: se pide otra vez.
- Lo que la app escribe sola en la caché (deshacer un interruptor) no cuenta como lectura.

### «Ya puedes guardarlo» cuando el servidor ya guardó (Y-1, y X sobre `a697f3d3` y `9d1449e4`)

**Causa:** los formularios que crean algo usaban el mismo texto que los que editan. Repetir una edición no duplica nada; repetir una creación, sí.

**Corrección (`host/creation-notice.tsx`):** grupo, CSV, invitado, regalo y celebración dicen que no se sabe si se guardó y dónde mirarlo, antes y después de que vuelva la conexión. Ya no ofrecen «Reintentar». Vale también para 502, 504 y plazo agotado, donde el servidor pudo haber guardado. Los formularios que editan conservan su texto.

La **lista pegada** (solo con la integración) sí deja repetir, porque antes de enviar comprueba quién ya entró; ahora lo dice.

### Pruebas

| | `d37411d6` (sin B, sobre `a52dcbd4`) | `746a1e49` (con la integración) |
|---|---|---|
| App | 2235 pasan, 1 omitida (ya lo estaba) | 2303 pasan, 1 omitida (ya lo estaba) |
| `query-hooks` · `i18n` | 512 · 89 | 521 · 89 |
| `seo-web` | no se corrió | 497 |
| `guardar-sin-red.spec.ts` | 29 de 29 | 35 de 35 |
| Tipos de la app · eslint | 0 · 0 (eslint en los archivos tocados) | 0 · 0 |
| Exportación iOS y web · gitleaks | no se corrió | 0 · 0 · 0 |

- **Relectura:** 9 pruebas nuevas en `offline-connection.test.ts`, 6 en `lost-answer.test.tsx` y el caso del simulador en Chromium, en 3 ventanas. Con el código anterior fallan 8 de las 9 y las 6; la novena comprueba que un 503 opcional no la retiene, y eso ya era así.
- **Creación:** `creating-lost-answer.test.tsx`: el servidor guarda y después falla el pedido, en cada formulario. En Chromium, Grupos en 3 ventanas con axe: el grupo aparece una vez y hubo un solo envío.
- **Aserciones cambiadas:** 2 en `offline-app.test.tsx` y 5 en `paste-list.test.tsx` esperaban el texto antiguo. Lo demás que comprueban sigue igual.

**No repetido:** el simulador de iOS (aquí no hay macOS), un intermediario delante de Celebration o Guest/RSVP reales, ni Kong.

| En duda, 390 | Releída, 390 | Grupo, 390 | Grupo, 360 en-US |
|---|---|---|---|
| ![](carril-a-sin-internet/respuesta-perdida-en-duda-390-claro-es.jpg) | ![](carril-a-sin-internet/respuesta-perdida-releida-390-claro-es.jpg) | ![](carril-a-sin-internet/respuesta-perdida-grupo-390-claro-es.jpg) | ![](carril-a-sin-internet/respuesta-perdida-grupo-360-oscuro-en.jpg) |

## Lo no probado

- **iPhone y Android reales:** llavero, archivo, tiempos, VoiceOver y TalkBack. Las pruebas usan sustitutos del llavero y del disco.
- **Backend real:** en la web se probó la caída y la vuelta con Kong y servicios reales. El arranque con copias guardadas, los formularios y Regalos solo se probaron contra el mock de contratos.
- La puerta visual completa en macOS.
- El aviso «Actualizando · datos de las…» (copia en pantalla más de 4 s sin respuesta) solo tiene prueba unitaria.
- La letra grande se probó solo en el aviso, no en toda la pantalla.

## Decisiones y límites para revisar

- En el teléfono, un servidor apagado también se lee «Sin conexión»: sin NetInfo no se distingue. «DOne no responde» sale con 5xx, 429 o plazo agotado.
- De los invitados se guarda **lo que se vio**: quien solo abrió la primera página tiene 50. Buscar y filtrar necesita red.
- El detalle de un invitado y el nombre de quien reservó un regalo no se guardan (D-11.4).
- Un título con siete o más dígitos seguidos que no sean una fecha completa se ve con «•••» sin conexión.
- El id de la celebración activa ya se recordaba por cuenta y **sigue** tras cerrar sesión; es opaco.
- La hora del aviso usa el reloj del teléfono, no la zona de la celebración.
- Para Pablo: conviene revisar si la política de privacidad debe mencionar esta copia en el teléfono.

## Reversión

Revertir el PR. No hay contrato, migración ni backend. En los teléfonos quedaría un archivo cifrado que ya nadie lee.

