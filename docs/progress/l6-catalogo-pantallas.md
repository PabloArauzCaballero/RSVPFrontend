# L6 · Catálogo de pantallas (plan de errores del iPhone, 30-11)

Carril L6 «todas las pantallas» (E4). Rama `fix/l6-pantallas`, base `chore/deploy-contabo-coolify`.
Pedido del dueño: «las disposiciones en demasiadas pantallas están demasiado mal».

## Cómo se recorrió

- **Superficie:** Expo web (`apps/universal`) en Chromium (Playwright 1.62, `/opt/pw-browsers/chromium`), contra el servidor de
  contrato local (`scripts/visual-mock.ts`, el mismo de las pruebas visuales) con datos de prueba. No se usó TEST ni ninguna cuenta.
- **Tamaños y esquemas:** 390×844 claro, 390×844 oscuro y 375×667 claro, en `es-BO`, con movimiento reducido. Cada captura de
  `evidencia-l6/` junta las tres, en ese orden, de izquierda a derecha (el fondo magenta es relleno de la composición, no de la app).
- **Medición automática por pantalla:** ancho de documento contra el viewport (desplazamiento horizontal), elementos táctiles
  visibles de menos de 44×44 pt y títulos de nivel 1. Lo demás (jerarquía, márgenes, cortes, cabecera) se revisó mirando cada captura.
- **58 rutas recorridas:** anfitrión (inicio, invitados y sus formularios, respuestas, acompañantes, regalos y agregar regalo, mi
  invitación y sus pestañas, avisos y preferencias, avisos del dispositivo, ajustes, publicar, modos, mis celebraciones, equipo,
  perfil y sus páginas, crear evento), proveedor (las 13 del portal), cuenta (solicitud de partner), invitado (invitación, RSVP con
  enlace, RSVP abierto, enlace inválido, regalos, proveedores del evento), directorio, bienvenida, portada, página no encontrada,
  acceso y legales.
- **Lo que NO prueba:** iOS ni Android reales (no hay macOS ni dispositivo en la nube), teclado nativo, áreas seguras reales del
  iPhone ni lector de pantalla. Expo web no acredita el comportamiento nativo. Algunas capturas de 390 claro quedaron en el
  esqueleto de carga (la pantalla tardó más que la espera); se marcan como «carga» y la revisión se hizo con las otras dos.

## Severidad

- **P1:** rompe la navegación o el criterio pedido de forma evidente (sin forma estándar de volver, botón al costado del título).
- **P2:** disposición mala: texto cortado o partido mal, columnas apretadas, márgenes incoherentes, objetivo de menos de 44 pt.
- **P3:** pulido.

## Problemas transversales del marco (`Screen`)

| # | Problema | Dónde | Sev. | Carril | Estado | Captura |
|---|---|---|---|---|---|---|
| T1 | Las sub-pantallas (formulario, detalle, página de cuenta) no tenían una forma estándar de volver: un enlace «Volver a la lista» quedaba **debajo** de la barra fija del botón principal, o «‹ Perfil» iba **al costado del título**, o el único ítem del «⋯» era volver. | Agregar invitado, Importar, Grupos, Ajustes de invitados, Ficha del invitado, Agregar regalo, Avisos en este dispositivo, Datos personales, Contraseña, Dispositivos, Eliminar cuenta, Nuevo producto, Editar producto, Solicita ser partner | P1 | L6 | **Arreglado**: `Screen` y `CelebrationScreen` aceptan `back`; dibuja «← Nombre del padre» arriba a la izquierda, 44 pt, con nombre completo para el lector de pantalla | `antes/host-invitado-nuevo.png` → `despues/host-invitado-nuevo.png` |
| T2 | Las sub-pantallas mostraban las pestañas de su destino (por ejemplo «Quién viene · Respuestas · Acompañantes» sobre el formulario de agregar invitado). | Las mismas de T1 | P2 | L6 | **Decisión de integración (1-12)**: las pestañas se conservan donde existían; la vuelta va encima del título y las pestañas debajo, con el padre marcado como sección actual | `antes/host-invitados-grupos.png` |
| T3 | La intro iba en la misma columna que el título y el botón «⋯»: en el teléfono se partía en una columna de 250 pt (y de 120 pt en «Solicita ser partner»). | Quién viene, Respuestas, Bandeja, Publicar, Avisos en este dispositivo, Tu invitación, Elige el estilo | P2 | L6 | **Arreglado**: la intro va debajo de la fila del título, a todo el ancho | `antes/host-invitados.png` → `despues/host-invitados.png` |
| T4 | Pestañas de tres secciones cortadas a 375 y 390 («Acompai», «én viene»), con flecha encima de la letra. | Invitados, Clientes (proveedor), Regalos, Avisos | P2 | L6 | **Arreglado**: en el teléfono cada pestaña lleva 8 pt de relleno y sin hueco; tres caben enteras a 375 y la primera queda alineada con el título | `antes/host-acompanantes.png` → `despues/host-acompanantes.png` |
| T5 | Destinos de 5 y 6 pestañas (Mi invitación, Ajustes) siguen desplazándose y la del borde se ve cortada bajo el indicador. | Contenido/Galería/Idiomas/Estilo/Personalizar/Vista previa; Configuración/Publicar/Modos/Mis celebraciones/Equipo | P2 | L6 + dueño | **Pendiente, decisión del dueño (Pablo)**: hay que elegir entre tres opciones. (a) Mantener el desplazamiento con indicador, el patrón de iOS. (b) Pasar a un selector de sección «Ajustes: Configuración ▾». (c) Dividir el destino en dos. La reseña de #274 pide que tenga dueño: queda como pregunta en el PR | `antes/host-templates.png`, `antes/host-modos.png` |
| T6 | Encabezados sin nivel se anunciaban como nivel 1: varias pantallas tenían dos o tres h1 (títulos de `Section`, tarjetas de ofertas, agenda, ficha pública). | Datos personales, Equipo, Invitaciones, Ofertas, Productos, Entrega, Agenda, Perfil público, Tu negocio, Registra tu negocio | P3 (a11y) | L6 | **Arreglado**: `aria-level={2}` en `Section` y en los encabezados del portal. Queda «¿Qué vas a celebrar?» en Crear evento (L2) | — |
| T7 | El portal del proveedor dibujaba la intro dentro del cuerpo: aparecía solo al terminar de cargar (salto de contenido) y quedaba separada del título por ~48 pt. | Ofertas, Solicitudes, Cotizaciones, Resultados, Ficha pública, Documentos, Zonas, Nuevo/Editar producto | P2 | L6 | **Arreglado**: `PortalScreen` acepta `intro` y la dibuja la cabecera desde el primer cuadro (la Agenda la conserva en el cuerpo porque depende de la zona horaria del proveedor) | `antes/portal-servicios.png` → `despues/portal-servicios.png` |

## Por pantalla

| Pantalla | Problema | Sev. | Carril | Estado | Captura |
|---|---|---|---|---|---|
| Anfitrión · Inicio | Sin problemas de disposición a 375/390. | — | L6 | OK | — |
| Anfitrión · Quién viene | T3, T4. | P2 | L6 | Arreglado | `antes|despues/host-invitados.png` |
| Anfitrión · Agregar invitado | T1, T2; «Volver a la lista» bajo la barra fija le quitaba ~50 pt a un formulario de 375×667. | P1 | L6 | Arreglado | `antes|despues/host-invitado-nuevo.png` |
| Anfitrión · Importar invitados | T1, T2. | P1 | L6 | Arreglado | `antes|despues/host-invitados-importar.png` |
| Anfitrión · Grupos familiares | T1, T2. | P1 | L6 | Arreglado | `antes|despues/host-invitados-grupos.png` |
| Anfitrión · Ajustes de invitados | T1, T2 (el mock devuelve error; se ve el estado de error con «Reintentar»). | P1 | L6 | Arreglado | `antes|despues/host-invitados-ajustes.png` |
| Anfitrión · Ficha del invitado | T1, T2 (cubierto por prueba unitaria; el mock no expone una ficha navegable). | P1 | L6 | Arreglado | — |
| Anfitrión · Respuestas | T3, T4. | P2 | L6 | Arreglado | — |
| Anfitrión · Acompañantes | T4 («én viene» cortado a la izquierda). | P2 | L6 | Arreglado | `antes|despues/host-acompanantes.png` |
| Anfitrión · Regalos (Mi lista, Reservas) | Sin problemas propios. | — | L6 | OK | — |
| Anfitrión · Agregar regalo (catálogo / tienda) | T1, T2. | P1 | L6 | Arreglado | `antes|despues/host-regalos-catalogo.png` |
| Anfitrión · Bandeja de avisos | T3. | P2 | L6 | Arreglado | `antes|despues/host-notificaciones.png` |
| Anfitrión · Preferencias de avisos | Sin problemas propios. | — | L6 | OK | — |
| Anfitrión · Avisos en este dispositivo | T1 (volver estaba como único ítem del «⋯»), T2, T3. | P1 | L6 | Arreglado | `antes|despues/host-permisos-push.png` |
| Anfitrión · Tu invitación (Contenido, Galería) | T3, T5. | P2 | L6 | T3 arreglado, T5 pendiente | — |
| Anfitrión · Estilo, Vista previa | T5; «Reintentar vista previa» mide 40–43 pt de alto (componente de vista previa del editor de diseño). | P2 | L4 | Pendiente (comentado en el PR de L4) | `antes/host-templates.png` |
| Anfitrión · Personalizar (editor de diseño) | Cabecera distinta del resto (título sans de 20 pt sin la cabecera estándar ni pestañas); vista previa vacía en el estado de carga; «Reintentar vista previa» de 40–42 pt. | P2 | L4 | Pendiente (comentado en el PR de L4) | `antes/host-diseno.png` |
| Anfitrión · Idiomas (traducciones) | Disposición correcta; el problema de fondo (traducir a mano campo por campo) es de L7. | — | L7 | Comentado en el PR de L7 | `antes/host-editor-traducciones.png` |
| Anfitrión · Configuración | Fecha y hora límite en dos columnas: a 375 «2:00 p. m.» queda pegado al icono del reloj. Son los campos de fecha y hora. | P2 | L2 | Comentado en el PR de L2 | `antes/host-configuracion.png` |
| Anfitrión · Publicar | T3. | P2 | L6 | Arreglado | `antes|despues/host-publicar.png` |
| Anfitrión · Modos de control, Mis celebraciones, Equipo | T5. | P3 | L6 | Pendiente | `antes/host-modos.png` |
| Anfitrión · Crear evento | «Cerrar sesión» en la barra durante el flujo (ya lo quita #268); a 390×844 el botón «Siguiente» queda muy lejos del único chip cuando hay un solo tipo. | P3 | L2 | Comentado en el PR de L2 | `antes/host-onboarding.png` |
| Anfitrión · Perfil | Sin problemas propios. | — | L6 | OK | — |
| Anfitrión · Datos personales | Marco: T1 («‹ Perfil» al costado del título), T3. Contenido del formulario (país y ciudad) es de L2. | P1 | L6 (marco) / L2 (contenido) | Marco arreglado | `antes|despues/host-perfil-datos.png` |
| Anfitrión · Contraseña | T1, T3. | P1 | L6 (marco) / L1 (contenido) | Marco arreglado | `antes|despues/host-perfil-contrasena.png` |
| Anfitrión · Dispositivos de confianza | Marco: T1, T3 (título partido en dos líneas + «‹ Perfil» al costado). | P1 | L6 (marco) / L1 (contenido) | Marco arreglado | `antes|despues/host-perfil-dispositivos.png` |
| Anfitrión · Eliminar cuenta | T1, T3. | P1 | L6 | Arreglado | — |
| Cuenta · Solicita ser partner | Título partido en tres líneas al lado de un botón «Volver a mi espacio»; la intro en una columna de 120 pt. | P1 | L6 | Arreglado | `antes|despues/cuenta-solicitud-partner.png` |
| Proveedor · Tu negocio, Agenda, Cotizaciones, Resultados, Ficha pública, Documentos, Zonas | T7. | P2 | L6 | Arreglado | `antes|despues/portal-servicios.png` |
| Proveedor · Solicitudes | Filtros «Mes» y «Producto» en dos columnas de 160 pt: «Todos los productos» cortado y «Todos los meses» partido en dos líneas; la etiqueta «Duplicado (mismo visitante en 24 h)» se salía de la tarjeta. | P2 | L6 | Arreglado: cada filtro pide 240 pt (uno por fila en el teléfono, dos o tres en tableta) y la etiqueta baja de línea | `antes|despues/portal-leads.png` |
| Proveedor · Nuevo producto | Sin forma estándar de volver; la barra fija tenía dos botones apilados (Crear + Cancelar) y a 375×667 dejaba ~100 pt de formulario. | P1 | L6 | Arreglado: «← Ofertas» en la cabecera, un solo botón en la barra (desde el paso 2 sigue «Atrás») | `antes|despues/portal-producto-nuevo.png` |
| Proveedor · Pasos del producto | Los siete chips de pasos ocupaban tres filas a 375 (~150 pt) y tapaban el primer campo. | P2 | L6 | Arreglado (`4ae02c8f`): bajo 600 px son una fila desplazable con el paso activo a la vista. «← Ofertas» espera mientras se guarda | imagen base `portal-producto-*-390` |
| Invitado · Regalos | Dos enlaces «Volver a mi respuesta» y «Volver a la celebración» apilados entre la intro y los filtros. | P2 | L6 | Arreglado: «← Volver a mi respuesta» bajo el logo; el otro destino queda como enlace al final de la lista | `antes|despues/guest-regalos.png` |
| Invitado · RSVP abierto | Enlace «Política de privacidad» de 26 pt de alto. | P2 | L6 | Arreglado: 44 pt de objetivo sin cambiar el ritmo de la columna | — |
| Invitado · RSVP con enlace, enlace inválido, invitación (estado sin conexión), proveedores del evento | Sin problemas de disposición. | — | L6 | OK | — |
| Directorio · Proveedores y Buscar | «Categoría» (20 opciones), «Ciudad» y «Radio» eran listas abiertas de opciones: la de categorías llenaba la pantalla del teléfono. | P2 | L6 | Arreglado: selectores cerrados (`FilterSelect`, con buscador cuando hay más de 8) a todo el ancho | `antes|despues/dir-proveedores.png` |
| Bienvenida, Portada | Sin problemas de disposición. | — | L6 | OK | — |
| Admin · todas | La intro va dentro del cuerpo de cada pantalla, **debajo** de las pestañas; en el anfitrión y el portal va bajo el título (reseña de #274). | P3 | L6 | Pendiente: pasar `intro` al marco, como en el portal | imagen base `admin-resumen-390` |
| Página no encontrada | «Ir al inicio» es un enlace de texto pequeño; la ilustración va a la derecha del logo. | P3 | L6 | Pendiente | — |
| Acceso · Entrar, Crear cuenta, Recuperar | Los botones principales no llevan icono (regla de botones de DESIGN.md); a 375×667 el selector de idioma queda tapado por la barra fija; «Volver a entrar» es un enlace a mitad de pantalla en vez de la vuelta estándar arriba a la izquierda. | P2 | L1 | Comentado en el PR de L1 | `antes/auth-login.png`, `antes/auth-registro.png`, `antes/auth-recuperar.png` |
| Legales · Privacidad, Términos | No hay control para volver (solo el logo): quien llega desde el registro o el RSVP depende del botón del navegador; el título va pegado al logo. | P2 | L5 | Comentado en el PR de L5 (#272) | `antes/legal-privacidad.png`, `antes/legal-terminos.png` |

## Verificación

- `npx tsc --noEmit -p apps/universal`: sin errores nuevos. El único error, `src/push/lifecycle.tsx(73,17)`, ya está en la base
  (`c763c60b`) con el mismo texto; lo comprobé con `git stash`.
- `npx eslint apps/universal/src --max-warnings 0`: 0.
- `npx vitest run` en `apps/universal`: ver el PR para el resultado final. Prueba nueva: `test/l6-screen-layout.test.tsx`.
- Recorrido final: ninguna pantalla con desplazamiento horizontal a 375 ni a 390; el único objetivo de menos de 44 pt que queda es
  «Reintentar vista previa» (L4).

## Control «atrás» compartido (`ScreenBack` / `BackRow`)

L6 es dueño de la única implementación, en `apps/universal/src/host/shell.tsx` (exportada por `host/ui`). Nadie más dibuja una vuelta propia.

- **Forma:** `ScreenBack = { label; accessibilityLabel; onPress; testID?; disabled? }`. `accessibilityLabel` es obligatorio y dice la frase completa («Volver al perfil»); `label` es el nombre corto del padre («Perfil»).
- **Uso:** en una pantalla con marco, `<Screen back={...}>` (o `CelebrationScreen`/`PortalScreen` con `back`). En el invitado, `<GuestFrame back={...}>` (testID por defecto `guest-back`). Fuera de un marco, `<BackRow back={...} />`.
- **Dibujo:** chevrón `NavIcon` y nombre, arriba a la izquierda sobre el título; 44 pt de alto y de ancho mínimo; anillo de foco del sistema; una etiqueta larga pasa a dos líneas y solo entonces termina en «…» (fila y texto encogen, también en nativo).
- **Pestañas:** `back` no las quita; se conservan donde el destino las tiene.
- **Bloqueo:** `disabled` mientras haya una petición que salir dejaría huérfana (crear un borrador); se anuncia con `aria-disabled`.

