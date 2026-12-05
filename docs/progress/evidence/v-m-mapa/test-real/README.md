# V11 · recorrido contra el backend real (TEST), 2026-12-04 ~23:45 UTC

Claude en el Mac. Web de la app exportada desde `fix/v-m-mapa-iphone` (`771429d3`) con `EXPO_PUBLIC_API_URL=/api`, servida por `proxy-test.mjs`, que manda `/api/*` a `https://api.dev.doneapp.events` como el nginx de la imagen web. TEST tiene BE #218 desplegado (`46c4a81f`) y Nominatim real. Se entra como el anfitrión de prueba con sesión por cookie (`x-session-transport: cookie`, igual que la app web) y se abre «Marcar en el mapa» en una celebración en borrador.

| Caso | Pedido que hizo la app | HTTP | Primer resultado | axe (wcag2a/aa, 21a/aa) |
|---|---|---|---|---|
| 390×844 es-BO claro, celebración sin ciudad (perfil fuera del catálogo) | `country=BO` | 200 | Avenida Mutualista, 2 de Agosto, Norte Interno, **Santa Cruz de la Sierra**, Bolivia | 0 |
| 390×844 es-BO claro, celebración en Santa Cruz de la Sierra* | `country=BO&city=santa-cruz` | 200 | Avenida Mutualista, 2 de Agosto, … Santa Cruz de la Sierra | 0 |
| 360×780 en-US oscuro, celebración en Santa Cruz de la Sierra* | `country=BO&city=santa-cruz` | 200 | Avenida Mutualista, El Dorado, Santa Cruz de la Sierra | 0 |
| 1280×800 es-BO oscuro, sin ciudad | `country=BO` | 200 | Avenida Mutualista, 2 de Agosto, … Santa Cruz de la Sierra | 0 |

\* La celebración de prueba no tiene ciudad guardada. Para no tocar los datos de TEST, el script solo le suma `content.city` a la respuesta del GET de la celebración en el navegador (como `dialog.mjs`). La búsqueda, Nominatim, la sesión y los mosaicos son reales.

Repetir: `node proxy-test.mjs <export> 8092 &` y `UNI=<repo>/apps/universal [CITY="Santa Cruz de la Sierra"] W=390 H=844 LOC=es-BO SCHEME=light node walk.mjs <correo> <contraseña> <celebrationId> <carpeta>`. El correo y la contraseña son los del anfitrión de prueba; no se guardan en el repo.
