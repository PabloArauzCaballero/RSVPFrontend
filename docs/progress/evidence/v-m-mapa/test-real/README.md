# V11 · recorrido contra el backend real (TEST)

Claude en el Mac, 2026-12-05T00:53 UTC. Web de la app exportada desde `fix/v-m-mapa-iphone` (con la oficial `fa045462` ya fusionada y la copia de contratos en `40f14d20`), con `EXPO_PUBLIC_API_URL=/api`. La sirve `proxy-test.mjs`, que manda `/api/*` a `https://api.dev.doneapp.events` como el nginx de la imagen web. TEST tiene BE #218 y BE #223 desplegados (`40f14d20`, provider-catalog 3.18.1) y Nominatim real. Se entra como el anfitrión de prueba, con sesión por cookie (`x-session-transport: cookie`, igual que la app web), y se abre «Marcar en el mapa» en una celebración en borrador.

**Salida real** de cada recorrido, una línea JSON por corrida: `salida.jsonl`.

| Caso | Pedido que hizo la app | HTTP | Primer resultado | axe | captura (sha256) |
|---|---|---|---|---|---|
| 390×844 es-BO claro, sin ciudad | `q=Av.+Mutualista&lang=es-BO&country=BO` | 200 | Avenida Mutualista · 2 de Agosto, Norte Interno, Santa Cruz de la Sierra, Provincia Andrés Ibáñez, Santa Cruz, Bolivia | 0 | `test-real-resultados-390x844-es-BO-light.png` (`6014a910994b33c1`) |
| 390×844 es-BO claro, ciudad «Santa Cruz de la Sierra»* | `q=Av.+Mutualista&lang=es-BO&country=BO&city=santa-cruz` | 200 | Avenida Mutualista · 2 de Agosto, Norte Interno, Santa Cruz de la Sierra, Provincia Andrés Ibáñez, Santa Cruz, Bolivia | 0 | `test-real-resultados-390x844-es-BO-light-ciudad.png` (`3f45a076cb24b11b`) |
| 360×780 en-US oscuro, ciudad «Santa Cruz de la Sierra»* | `q=Av.+Mutualista&lang=en-US&country=BO&city=santa-cruz` | 200 | Avenida Mutualista · El Dorado, Santa Cruz de la Sierra, Provincia Andrés Ibáñez, Santa Cruz, Bolivia | 0 | `test-real-resultados-360x780-en-US-dark-ciudad.png` (`7d2f439002f28b31`) |
| 1280×800 es-BO oscuro, sin ciudad | `q=Av.+Mutualista&lang=es-BO&country=BO` | 200 | Avenida Mutualista · 2 de Agosto, Norte Interno, Santa Cruz de la Sierra, Provincia Andrés Ibáñez, Santa Cruz, Bolivia | 0 | `test-real-resultados-1280x800-es-BO-dark.png` (`ee2f1e9d89556ab4`) |

\* La celebración de prueba no tiene ciudad guardada. Para no tocar datos de TEST, `walk.mjs` solo le suma `content.city` a la respuesta del GET de la celebración en el navegador. La búsqueda, Nominatim, la sesión y los mosaicos son reales.

Las cuatro capturas son distintas: cada una tiene su sha256. En la versión anterior, la de 390 sin ciudad y la de 390 con ciudad eran iguales byte a byte. Los primeros resultados de Nominatim coinciden con y sin `city` en ese tamaño, pero no había forma de demostrar qué pedido hizo cada una. Ahora el pedido queda en `salida.jsonl` y cada captura sale de su propio recorrido.

Repetir:
```sh
node proxy-test.mjs <export> 8092 &
UNI=<repo>/apps/universal [CITY="Santa Cruz de la Sierra"] W=390 H=844 LOC=es-BO SCHEME=light [CHROME_PATH=<chrome>] \
  node walk.mjs <correo> <contraseña> <celebrationId> <carpeta> >> salida.jsonl
```
El correo y la contraseña del anfitrión de prueba no se guardan en el repo.
