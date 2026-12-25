# Importar invitados sin repetir a nadie (carril E, V4-d, PF-4)

Rama `feat/e-importar-idempotente`, nacida sobre #325 (`804add1f`), que ya se fusionó, y con `integra/anfitrion-libre` (`e0d7152d`) dentro. Usa Guest/RSVP **1.18.0** (BE `feat/e-importar-idempotente`). Nivel: **VERIFIED en web** contra Celebration y Guest/RSVP reales con PostgreSQL. Sin teléfono.

- «Pega tu lista» y el CSV envían una `Idempotency-Key` por lista (`createImportKeys`) y repiten la misma al reintentar. Una lista cambiada lleva otra. Cuando se sabe cómo terminó, la clave se olvida: agregar lo mismo a propósito es otra importación.
- Las claves viven en la pantalla de Importar, así que pasar de una forma a la otra no las pierde.
- La relectura de #325 sigue para un backend que no conoce la clave. Se refuerza: si al revisar de nuevo todavía no se ve a nadie, se vuelve a mirar al guardar.
- Sin textos, colores ni disposición nuevos: revisión visual y de animación, N/A.

## Recorrido en Chromium con la conexión cortada a los 100 ms
`scripts/live/importar-sin-repetir-live.mjs`, con un intermediario que corta sin cancelar el pedido (repetido después de traer la base):

```
OK  pegar  300 personas · toque a los   30 ms · servidor todavía guardando · toques 2 · envíos 1, claves distintas 1 · en la base 300 · pantalla «300 invitados más en tu lista»
OK  pegar  300 personas · toque a los  700 ms · servidor ya había guardado · toques 1 · envíos 1, claves distintas 1 · en la base 300 · pantalla «300 invitados más en tu lista»
OK  pegar  300 personas · toque a los 1200 ms · servidor ya había guardado · toques 1 · envíos 1, claves distintas 1 · en la base 300 · pantalla «300 invitados más en tu lista»
OK  pegar 1000 personas · toque a los   30 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 1000 · pantalla «1000 invitados más en tu lista»
OK  pegar 1000 personas · toque a los  700 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 1000 · pantalla «1000 invitados más en tu lista»
OK  pegar 1000 personas · toque a los 1200 ms · servidor ya había guardado · toques 2 · envíos 1, claves distintas 1 · en la base 1000 · pantalla «1000 invitados más en tu lista»
OK  csv    300 personas · toque a los   30 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 300 · pantalla «300 importados, 0 con error, de 300 filas.»
OK  csv    300 personas · toque a los  700 ms · servidor ya había guardado · toques 1 · envíos 2, claves distintas 1 · en la base 300 · pantalla «300 importados, 0 con error, de 300 filas.»
OK  csv    300 personas · toque a los 1200 ms · servidor ya había guardado · toques 1 · envíos 2, claves distintas 1 · en la base 300 · pantalla «300 importados, 0 con error, de 300 filas.»
OK  csv   1000 personas · toque a los   30 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 1000 · pantalla «1000 importados, 0 con error, de 1000 filas.»
OK  csv   1000 personas · toque a los  700 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 1000 · pantalla «1000 importados, 0 con error, de 1000 filas.»
OK  csv   1000 personas · toque a los 1200 ms · servidor ya había guardado · toques 1 · envíos 2, claves distintas 1 · en la base 1000 · pantalla «1000 importados, 0 con error, de 1000 filas.»
```

**Lo mismo sin la clave, para comparar.** Aquí «MAL» es lo esperado: es el problema.

```
== backend anterior (ignora la clave)
MAL pegar  300 personas · toque a los   30 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 600 · pantalla «300 invitados más en tu lista»
MAL pegar 1000 personas · toque a los   30 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 2000 · pantalla «1000 invitados más en tu lista»
MAL csv    300 personas · toque a los   30 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 600 · pantalla «300 importados, 0 con error, de 300 filas.»
MAL csv   1000 personas · toque a los   30 ms · servidor todavía guardando · toques 1 · envíos 2, claves distintas 1 · en la base 2000 · pantalla «1000 importados, 0 con error, de 1000 filas.»
== reenvío del navegador, backend anterior
MAL pegar  300 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 600
MAL pegar 1000 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 2000
MAL csv    300 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 600
MAL csv   1000 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 2000
== reenvío del navegador, con la clave
OK  pegar  300 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 300
OK  pegar 1000 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 1000
OK  csv    300 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 300
OK  csv   1000 personas · un solo toque · pedidos de la app 1, llegaron al servidor 2 · en la base 1000
```

**Hallazgo.** Si la conexión cortada era reutilizada, Chromium reenvía el POST él solo y la app no se entera: un único toque dejaba 600 o 2000. La relectura de la app no puede evitarlo; la clave sí.

`pegar-lista-live.mjs` (el recorrido de #325, al día con su último cambio): 16 de 16 en 390, 360, 768 y 1280 px, con axe. Los dos guiones usan las mismas celebraciones: hay que reiniciar los servicios locales entre uno y otro.

## Límites
- **Cambiar la lista mientras el servidor sigue guardando la anterior** (en el orden de un segundo) todavía puede repetir personas: la lista nueva lleva otra clave, como pide el encargo, y la relectura aún no ve a nadie. Pasa en las dos formas.
- **Un CSV cambiado después de un corte** puede repetir a quienes ya entraron: el CSV no se compara con la lista guardada, igual que antes.
- **Cerrar o recargar la pantalla olvida las claves.** «Pega tu lista» muestra como repetidos a quienes ya entraron; el CSV no.
- No probado: iPhone, Android, Kong e Identity en este recorrido (Kong se probó en el backend).
