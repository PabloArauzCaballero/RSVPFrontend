# C1 · Inventario de la app desde el anfitrión (2026-12-25)

Carril C1 del plan `anfitrion-libre` (rama `bugs/catalogo` de RSVPBackend). No cambia código de la app. Código revisado: FE `471eb61a` (`integra/anfitrion-libre`) y, donde se dice, BE `a65207af` (mismo commit en `integra/anfitrion-libre`).

## Resumen

1. **Con 300 invitados, la pantalla Invitados abre sin mostrar ninguno.** A 390×844 la primera fila empieza en y=711 y el botón fijo la tapa desde y=710 (AN-1).
2. **Buscar por las primeras letras no encuentra a nadie y la lista no va en orden alfabético.** Lo decide el backend (AN-2, por lectura de código).
3. **Cada toque en la barra vuelve a dibujar las pantallas que ya no se ven.** Al abrir Mi invitación se ejecutan unos 8.500 componentes ocultos y 444 visibles (AN-3).
4. **Regalos hace un pedido por cada producto de aliado:** 47 pedidos con 60 regalos (AN-4).
5. **Agregar 50 invitados exige un CSV con seis columnas técnicas** o 52 toques y 100 campos (AN-5).
6. **V101 no es un fallo de la app:** a la prueba le falta encender la web pública. **V102 y V103 siguen fallando**, en su mayoría porque las pruebas describen un diseño anterior.

No hubo desbordes horizontales ni errores de JavaScript en las 45 rutas de los cinco escenarios. axe solo marcó un fallo serio: la bienvenida (AN-15).

## Cómo se midió

- Chromium 1243 sobre `expo start --web` (modo desarrollo), es-BO, zona La Paz y reloj fijo en 2026-11-04, contra el simulador de contratos (`packages/testing` y `apps/universal/scripts/visual-fixtures.ts`).
- Las 45 rutas de `app/(host)` a 390×844 claro y 360×780 oscuro, en cada escenario. `[section]` y `[id]` cuentan por cada sección o ficha abierta.

| Escenario | Datos | Hojas de capturas |
|---|---|---|
| Cuenta nueva | Sin celebraciones | [claro](evidence/anfitrion-inventario-2026-12-25/hoja-nueva-claro.jpg) · [oscuro](evidence/anfitrion-inventario-2026-12-25/hoja-nueva-oscuro.jpg) |
| Borrador vacío | Una celebración sin invitados ni regalos | [claro](evidence/anfitrion-inventario-2026-12-25/hoja-borrador-claro.jpg) · [oscuro](evidence/anfitrion-inventario-2026-12-25/hoja-borrador-oscuro.jpg) |
| Normal | 61 invitados, 5 regalos | [claro](evidence/anfitrion-inventario-2026-12-25/hoja-normal-claro.jpg) · [oscuro](evidence/anfitrion-inventario-2026-12-25/hoja-normal-oscuro.jpg) |
| Grande | 300 invitados, 60 regalos | [claro](evidence/anfitrion-inventario-2026-12-25/hoja-grande-claro.jpg) · [oscuro](evidence/anfitrion-inventario-2026-12-25/hoja-grande-oscuro.jpg) |
| Servidor fallando | 503 en todo | [claro](evidence/anfitrion-inventario-2026-12-25/hoja-falla-claro.jpg) · [oscuro](evidence/anfitrion-inventario-2026-12-25/hoja-falla-oscuro.jpg) |

- Las rutas de `(auth)` (bienvenida, login, registro, recuperar, restablecer, verificar-correo, términos y privacidad) se abrieron con servidor normal a 390 claro y fallando a 360 oscuro. **No se enviaron sus formularios.**
- En las hojas «falla» algunas miniaturas captaron la espera del reintento. Se repitieron siete rutas durante 15 s y todas terminaron con aviso y «Reintentar» ([ejemplo](evidence/anfitrion-inventario-2026-12-25/an-falla-inicio.jpg)).
- El círculo «N» que aparece sobre algunas vistas previas es de Next.js en desarrollo, no de la app.

## Toques y campos por tarea

Cuenta cada pulsación en DOne. No cuenta desplazarse ni enfocar un campo, ni lo que se hace dentro de WhatsApp. «Medido» es un recorrido completo en Chromium.

| Tarea (desde) | Toques | Campos | Cómo | Dónde se va el esfuerzo |
|---|---:|---:|---|---|
| Crear la celebración (Mis celebraciones) | 12 | 3 | Medido | 7 toques son fecha y hora |
| Elegir plantilla (Inicio) | 4 | 0 | Medido | Los estilos están debajo de la vista previa (AN-10) |
| Agregar 1 invitado (Inicio) | 3 | 2 | Medido | Bien resuelto |
| Agregar 50 a mano (Inicio) | 52 | 100 | Calculado de 2 medidos | Un guardado por persona |
| Agregar 50 por CSV (Inicio) | 4 | 1 | Medido, pegando el texto | Falta sumar preparar la planilla (AN-5) |
| Invitar a 1 por WhatsApp (Invitados) | 2 | 0 | Medido con WhatsApp simulado | Hay que llegar antes a la fila (AN-1) |
| Invitar a 50 por WhatsApp (Invitados) | 101 | 0 | Calculado de la cola medida | «Siguiente» y «Abrir» por persona (AN-7) |
| Ver quién confirmó (Inicio) | 0 / 3 | 0 | Medido | El número está en Inicio, y=680. Los nombres piden filtrar y bajar |
| Armar 2 regalos del catálogo (Inicio) | 9 | 0 | Medido | Tres pasos |
| Agregar 1 regalo de una tienda (Inicio) | 4 | 3 | Por código; validación medida | Enlace y precio obligatorios (AN-6) |
| Publicar un borrador (Inicio / Invitados) | 3 / 4 | 0 | Medido | Fuera de Inicio está en Perfil (AN-9) |
| Corregir la fecha (Inicio) | 4 | 0 | Medido | Un toque más con varias celebraciones ([captura](evidence/anfitrion-inventario-2026-12-25/an-elegir-celebracion.jpg)), por decisión del 2026-12-08 |

## Hallazgos, por impacto

Severidad: **A** impide o estorba mucho una tarea frecuente, **M** la hace más lenta o confusa, **B** es un detalle. Rutas relativas a `apps/universal/src/` salvo que se diga otra cosa. El orden es por impacto; el número es solo un nombre fijo.

### AN-1 · Invitados abre sin mostrar invitados · A
- **Pantalla:** Invitados. [390 claro](evidence/anfitrion-inventario-2026-12-25/an-01-invitados-300.jpg) · [360 oscuro](evidence/anfitrion-inventario-2026-12-25/an-01-invitados-300-360-oscuro.jpg)
- **Qué estorba:** título, pestañas, totales, tres botones, un enlace, buscador y filtro ocupan toda la pantalla. La primera fila empieza en y=711 (y=737 a 360) y el botón fijo empieza en y=710. Al filtrar «Confirmó», lo único que cambia a la vista es el texto del filtro.
- **Dónde:** `host/guests/guest-list-screen.tsx:166-207`.
- **Propuesta:** convertir los totales en el filtro (tocar «60 confirmó»), subir el buscador y juntar correo, WhatsApp, recordar y Mis mensajes en un solo botón «Invitar». Meta: tres filas visibles a 390×844.
- **Choque:** A, si guarda y pinta la lista en ese archivo.

### AN-2 · Buscar pide la palabra completa y la lista no va por orden alfabético · A
- **Pantalla:** Invitados y Respuestas.
- **Qué estorba:** la app busca mientras se escribe, pero el backend compara palabras enteras: «Mar» no encuentra a «Marta» y se lee «No encontramos a nadie». La lista se ordena por identificador, así que con 300 personas el orden parece al azar.
- **Dónde:** `host/guests/guest-list-screen.tsx:107-113`; BE `apps/guest-rsvp-service/src/infrastructure/projection/postgres-guest-read-models.ts:27-34`.
- **Límite:** es lectura de código. **El simulador lo oculta**, porque busca por partes de palabra. Hay que confirmarlo con el servicio real.
- **Propuesta:** cargar la lista completa por páginas de 100 (3 pedidos para 300), y ordenar y buscar en la app sin distinguir acentos. Sirve también sin internet.
- **Además:** la app acepta 200 caracteres en el buscador (`:22`) y el contrato admite 100. Con más, el servidor responde error.
- **Choque:** A, de forma directa: conviene usar los datos que A guarde.

### AN-3 · Las pantallas ocultas se redibujan en cada toque · A
- **Pantalla:** toda la app. Medido con 300 invitados y 60 regalos.
- **Qué estorba:** la pila conserva las pantallas anteriores y cada navegación las vuelve a calcular.

| Toque | Componentes ejecutados en pantallas ocultas | En la pantalla que se abre |
|---|---:|---:|
| Invitados | 454 | 2.173 |
| Regalos | 5.765 | 355 |
| Mi invitación | 8.493 | 444 |
| Perfil | 4.583 | 351 |

- **Dónde:** `host/gate.tsx:87` y `:95` leen la ruta global (`usePathname`), que cambia para todas las pantallas; `:143` rehace todo el contenido. Es la causa que señala el código; no se probó un arreglo.
- **Propuesta:** usar la ruta propia de cada pantalla, congelar el contenido cuando no está al frente y memorizar las filas.
- **Límite:** cuenta trabajo de React en web y en desarrollo, no milisegundos en un teléfono.
- **Choque:** A y B tocan pantallas que pasan por `gate.tsx`; hacerlo después de ambos.

### AN-4 · Regalos pide cada producto por separado · A
- **Pantalla:** Regalos. [60 regalos](evidence/anfitrion-inventario-2026-12-25/an-03-regalos-60.jpg)
- **Qué estorba:** 47 pedidos, 40 de ellos `GET /listings/{id}` solo para la miniatura de 48 px. Con 300 ms por pedido, el último termina a los 4,4 s. La lista mide 11,5 pantallas y se dibuja entera.
- **Dónde:** `host/gifts/gifts-screen.tsx:37` y `:295`.
- **Propuesta:** que la lista de regalos traiga la foto (contrato), o pedirla solo para las filas visibles.
- **Choque:** B, de forma directa.

### AN-5 · Traer 50 invitados exige saber de CSV · A
- **Pantalla:** Importar invitados. [Instrucciones](evidence/anfitrion-inventario-2026-12-25/an-05-importar.jpg) · [Lista simple rechazada](evidence/anfitrion-inventario-2026-12-25/an-05-lista-simple-rechazada.jpg)
- **Qué estorba:** pide seis columnas en orden, con «es-BO» y «+591». Pegar «Marta Quispe» o «71234567 Luis Mamani» da «0 importados, 0 con error, de 0 filas». Tampoco se puede elegir desde los contactos. Con invitados ya cargados, importar queda en «⋯». Incluye **V4-b**, que sigue vivo.
- **Dónde:** `host/guests/import-screen.tsx:67` y `:89-103`; entrada en `host/guests/guest-list-screen.tsx:270`.
- **Propuesta:** «Pega tu lista»: una persona por línea, con nombre y teléfono en cualquier orden, +591 supuesto y revisión antes de guardar. El CSV queda como alternativa. Los contactos del teléfono necesitarían una dependencia nativa, que está prohibida en este plan.
- **Choque:** ninguno directo.

### AN-6 · Un regalo de tienda exige enlace y precio · A
- **Pantalla:** Agregar regalo › De una tienda. [Captura](evidence/anfitrion-inventario-2026-12-25/an-06-externo-obligatorios.jpg)
- **Qué estorba:** con solo el nombre responde «Completa el nombre, el enlace y el precio». Además, un regalo disponible no se puede quitar: el botón solo existe si ya está «No disponible».
- **Dónde:** `host/gifts/store-panel.tsx:36`; `host/gifts/gifts-screen.tsx:257`.
- **Propuesta:** la del carril B (G1 y G3). **No entra en C2;** se anota para comprobar que B lo cierra.
- **Choque:** B, es su encargo.

### AN-11 · Para sumar a la pareja se pide un UUID · A, bloqueado
- **Pantalla:** Configuración › Más opciones › Equipo. [Captura](evidence/anfitrion-inventario-2026-12-25/an-11-equipo-uuid.jpg)
- **Qué estorba:** nadie conoce el «Identificador de la persona (UUID)». Es **V45**, sigue vivo.
- **Dónde:** `host/settings-extras.tsx:64` y `:70`.
- **Propuesta:** invitar por correo; depende de BE #239. Mientras tanto, ocultar el formulario y decir que llegará pronto.
- **Choque:** ninguno.

### AN-7 · Invitar a 50 por WhatsApp son unos 101 toques · M
- **Pantalla:** cola de WhatsApp. [Captura](evidence/anfitrion-inventario-2026-12-25/an-04-cola-whatsapp.jpg)
- **Qué estorba:** después de cada chat hay que tocar «Siguiente: Beto» y luego «Abrir WhatsApp para Beto».
- **Dónde:** `host/guests/whatsapp-queue.tsx:363-365`.
- **Propuesta:** un solo botón «Abrir WhatsApp para Beto» que avance y abra: de 101 a unos 52 toques. Ofrecer al lado el enlace general para un grupo.
- **Límite:** enviar todos los mensajes de una vez requiere otro servicio de WhatsApp; no se propone.
- **Choque:** ninguno.

### AN-8 · Al crear, la vista previa tapa el formulario · M
- **Pantalla:** Crear, paso 2. [Captura](evidence/anfitrion-inventario-2026-12-25/an-08-crear-paso-2.jpg)
- **Qué estorba:** «Novia», el primer dato, empieza en y=730 y la barra en y=775. La vista previa ocupa el centro cuando todavía no hay nada que ver.
- **Dónde:** `host/onboarding.tsx:110` (abierta por defecto) y `:304-312`.
- **Propuesta:** en el teléfono, cerrada por defecto o después de los campos. Proponer las 19:00 ahorra hasta cuatro toques.
- **Choque:** ninguno.

### AN-9 · Publicar vive dentro de Perfil · M
- **Pantalla:** Publicar. [Captura](evidence/anfitrion-inventario-2026-12-25/an-09-publicar-en-perfil.jpg)
- **Qué estorba:** publicar y compartir el enlace son parte de la invitación, pero encienden la pestaña Perfil. Ahí la fila «Publicar invitación» está en y=1589, casi dos pantallas abajo. Ya publicada, Inicio no ofrece compartir el enlace.
- **Dónde:** `host/routes.ts:103`; `host/profile/profile-screen.tsx:49`; `host/guests/summary-screen.tsx:36-47`.
- **Propuesta:** mover Publicar a las pestañas de Mi invitación y poner «Compartir enlace» en Inicio cuando esté publicada.
- **Choque:** A, si toca Inicio.

### AN-10 · En Estilo no se ven los estilos · M
- **Pantalla:** Mi invitación › Estilo. [Captura](evidence/anfitrion-inventario-2026-12-25/an-10-estilo.jpg)
- **Qué estorba:** dice «Toca uno y míralo al instante», pero la lista empieza en y=792, fuera de la vista. Además hay dos pestañas parecidas: Estilo y Personalizar.
- **Dónde:** `host/template-gallery.tsx:95`.
- **Propuesta:** una fila deslizable de miniaturas encima de la vista previa.
- **Choque:** ninguno.

### AN-13 · Inicio y las listas cargan por escalones · M
- **Pantalla:** Inicio, Invitados y Mis celebraciones. [Inicio](evidence/anfitrion-inventario-2026-12-25/an-13-inicio.jpg)
- **Qué estorba:** en Inicio, la ficha se pide después de la lista de celebraciones, luego las categorías de proveedores y luego los destacados. Detalle en «Rendimiento».
- **Dónde:** `host/providers/home-section.tsx:130-150`; `host/guests/summary-screen.tsx:155-168`; `host/guests/guest-list-screen.tsx:46`.
- **Propuesta:** empezar con los datos guardados por A, pedir a la vez lo que no depende de otra respuesta y dejar proveedores para después.
- **Choque:** A, de forma directa.

### AN-16 · Los momentos de éxito no llevan al paso siguiente · M
- **Pantalla:** Celebración creada y primer invitado. [Cuatro salidas](evidence/anfitrion-inventario-2026-12-25/an-07-cuatro-salidas.jpg)
- **Qué estorba:** al crear aparecen cuatro botones, y ninguno es invitar o publicar. Tras el primer invitado se lee «dale su enlace personal», pero el botón solo vuelve a la lista.
- **Dónde:** `host/onboarding.tsx:200-205`; `host/guests/guest-form-screen.tsx:87-90`.
- **Propuesta:** una acción principal por momento: «Elegir estilo» al crear y «Enviar por WhatsApp» tras el invitado (o «Publicar» si es borrador).
- **Choque:** ninguno.

### AN-12 · A 360 px hay textos pegados al borde · B
- **Pantalla:** barra inferior y Mis celebraciones. [Captura](evidence/anfitrion-inventario-2026-12-25/an-12-360-textos-al-borde.jpg)
- **Qué estorba:** «Mi invitación» pasa a dos líneas y termina en y=780, el último píxel de la pantalla. «Personalizar» llega a x=271,4 en un botón que termina en x=271.
- **Dónde:** `host/shell.tsx:41-43` (alto calculado para una línea); `host/celebration-table.tsx:81`.
- **Propuesta:** llamar «Invitación» a la pestaña y permitir que los botones bajen de línea.
- **Choque:** A, si toca Mis celebraciones.

### AN-14 · Hay botones principales que no sirven en ese momento · B
- **Pantallas:** [Respuestas vacías](evidence/anfitrion-inventario-2026-12-25/an-14-exportar-vacio.jpg) y [Bandeja vacía](evidence/anfitrion-inventario-2026-12-25/an-14-marcar-vacio.jpg)
- **Qué estorba:** «Exportar CSV» sin respuestas y «Marcar todos como leídos» con 0 sin leer ocupan el botón fijo.
- **Dónde:** `host/guests/report-screen.tsx:127`; `host/guests/notifications-screen.tsx:93`.
- **Propuesta:** quitarlos cuando no haya nada, y ofrecer «Invitar» en Respuestas. Corregir también el plural «60 confirmó».
- **Choque:** ninguno.

### AN-15 · La bienvenida no se recorre con teclado · B
- **Pantalla:** Bienvenida. [Captura](evidence/anfitrion-inventario-2026-12-25/an-15-bienvenida.jpg)
- **Qué estorba:** axe marca `scrollable-region-focusable` (serio) en claro y oscuro.
- **Dónde:** `welcome/welcome-screen.tsx:95-117`.
- **Propuesta:** dar foco y nombre a la zona deslizable en web.
- **Choque:** ninguno.

## Rendimiento

**Escalones.** Cada escalón es un pedido que espera a otro. Se estimaron comparando el total con 500 y con 2.000 ms por pedido, para descontar la carga del modo desarrollo.

| Pantalla (300 invitados, 60 regalos) | Pedidos | Escalones | Último pedido con 300 ms cada uno |
|---|---:|---:|---:|
| Inicio | 7 | 2,7 | 2,3 s |
| Invitados | 7 | 2,7 | 2,8 s |
| Regalos | 47 | 4,8 | 4,4 s |
| Mis celebraciones (2) | 4 | 1,6 | 1,7 s |

Los segundos incluyen alrededor de 1 s de carga propia del modo desarrollo. En Regalos influye el límite de seis conexiones por servidor de HTTP/1.1; con HTTP/2 baja la espera, no el número de pedidos.

**Listas sin virtualizar.** Ninguna lista del anfitrión usa `FlatList`, salvo dos tiras del editor.

| Lista | Filas a la vez | Alto | Nodos |
|---|---:|---:|---:|
| Invitados | 50 por página | 16,2 pantallas | 1.562 |
| Respuestas | 50 por página | 7 pantallas | 813 |
| Regalos | Todas (60) | 11,5 pantallas | 842 |

Escribir una letra en el buscador ejecuta 2.502 componentes antes de pedir nada. Respuestas pide además hasta 1.000 respuestas para mostrar 50 filas (`packages/query-hooks/src/guest/index.ts:109`).

**Imágenes.** Sin problema grave, por lectura de código: la galería usa `thumb`, y las ofertas y productos usan el tamaño `card`. Mejorable: la miniatura de Regalos (48 px) descarga `card` (`host/gifts/gifts-screen.tsx:43`). No se midió con fotos reales.

**Pantallas ocultas.** Ver AN-3. No siguieron pidiendo datos: 0 pedidos y 0 redibujos en 6 s quietos.

## Abiertos del catálogo que tocan al anfitrión

| ID | ¿Sigue vivo? | Comprobación |
|---|---|---|
| **V101** | **No es fallo de la app. La prueba sí falla** | Reproducido: 5 de 5 fallan a 390 (`preview-error`: espera 0, recibe 1). Con `apps/seo-web` encendida en `EXPO_PUBLIC_SITE_URL` y `NEXT_PUBLIC_APP_URL` con el origen de la app: **5 de 5 pasan**. `playwright.config.ts` no enciende esa web. No se corrió a 375 |
| **V102** | **Sí, la prueba** | 2 de 2 fallan: 56 px, límite 2. El código apila los filtros a propósito (`guest-list-screen.tsx:201`, M2). AN-1 decide el diseño y la prueba se ajusta a él |
| **V103** | **Sí, en parte** | Fallan `:200`, `:253`, `:269` y `:430`; `:466` pasa. `:253` y `:430` buscan «More», que la barra del anfitrión ya no tiene. `:168` falló una vez y pasó al repetir. `:200` y `:269` quedan sin diagnóstico. Se corrió con una sesión solo de anfitrión |
| **V4-b** | Sí, por código | El CSV se envía sin tocar el teléfono. Ver AN-5 |
| **V45** | Sí | Ver AN-11 |
| **V104** | No comprobado | Requiere iPhone o Android |
| **V6, M47, W6-11** | No comprobado aquí | Afectan al diseño de la invitación o a `SwitchRow`; siguen abiertos en el catálogo |
| V46–V58, V60–V62 | Corrección fusionada | FE #304 está en esta rama (`75ccc1fa`). V46, V50, V51, V57 y V62 se ven corregidos en las capturas; el resto no se volvió a probar. El catálogo aún dice «Abierto» |
| V2, V5, V10, V38–V43, V99, V100, M50, CA-1 | Corrección fusionada | FE #289, #290, #300, #317 y #318 están en esta rama. No se volvieron a probar; falta actualizar su estado |

## Propuesta para C2 (15 correcciones, de mayor a menor impacto)

| # | Corrección | Hallazgo | Depende de |
|---:|---|---|---|
| 1 | Ver al menos tres invitados al abrir; totales como filtro y un solo «Invitar» | AN-1, V102 | A |
| 2 | Orden alfabético y búsqueda por partes del nombre | AN-2 | A |
| 3 | No redibujar las pantallas ocultas | AN-3 | A y B |
| 4 | «Pega tu lista» de nombres y teléfonos, con revisión | AN-5, V4-b | — |
| 5 | Foto del regalo sin un pedido por producto | AN-4 | B |
| 6 | Un solo toque por persona en la cola de WhatsApp | AN-7 | — |
| 7 | Publicar dentro de Mi invitación y «Compartir enlace» en Inicio | AN-9 | A |
| 8 | Crear: campos primero, vista previa cerrada y hora propuesta | AN-8 | — |
| 9 | Estilos en miniaturas encima de la vista previa | AN-10 | — |
| 10 | Siguiente paso claro al crear y tras el primer invitado | AN-16 | — |
| 11 | Dibujar solo las filas visibles en Invitados, Respuestas y Regalos | AN-1, AN-4 | A y B |
| 12 | Inicio: menos escalones, proveedores al final | AN-13 | A |
| 13 | Equipo sin UUID: ocultarlo hasta poder invitar por correo | AN-11, V45 | BE #239 para el arreglo completo |
| 14 | Quitar botones sin uso, plurales y textos a 360 px | AN-12, AN-14 | — |
| 15 | Pruebas al día (V101, V102, V103) y bienvenida con teclado | AN-15 | — |

AN-6 lo cierra B.

## Lo no probado

- iPhone y Android reales: teclado, gestos, zona segura, selectores nativos de fecha y hora, y fluidez.
- El editor nativo solo se vio con su prueba en web. `/diseno` se abrió sin un diseño creado: se vio la elección de estilo, no el editor web completo.
- Backend real. El simulador no prueba que los servicios respondan igual; AN-2 es un ejemplo.
- en-US, letra grande y lector de pantalla. Tampoco el envío real por correo o WhatsApp ni los formularios de acceso.
- No se comprobó si reabrir la cola de WhatsApp omite a quienes ya se les abrió el chat; el simulador empieza de nuevo y el contrato describe una pausa.

## Cómo repetirlo

```sh
COREPACK_NPM_REGISTRY=https://registry.npmjs.org corepack yarn install --immutable
export CHROMIUM_PATH=/opt/pw-browsers/chromium
# V102 y V103
corepack yarn workspace @rsvp/universal exec playwright test --project=gestion-layout --trace off   # sale 1: 2 fallan
corepack yarn workspace @rsvp/universal exec playwright test --project=transitions --trace off
# V101: sale 1 sin la web pública. Para que pase, encender antes (con EXPO_PUBLIC_SITE_URL=http://localhost:28390 en la app):
cd apps/seo-web && NEXT_PUBLIC_APP_URL=http://localhost:8310 NEXT_PUBLIC_API_URL=http://localhost:28300 npx next dev -p 28390
corepack yarn workspace @rsvp/universal exec playwright test --project=editor-nativo -g 390 --trace off
```

- **Escenarios:** `createContractMock` más `withVisualFixtures`, cambiando solo los datos: lista vacía; `status: "DRAFT"`; 300 llamadas a `addGuest`; 60 regalos, 40 de ellos `CATALOGED`; o 503 en toda respuesta. WhatsApp necesita pasar `whatsapp: { library, variables, render, link }`, como en `test/w6-whatsapp.test.tsx`.
- **Alturas (AN-1, 8, 10):** `getBoundingClientRect().top` de la primera `[role=listitem]`, de «Novia» y de «Estilos disponibles», sin desplazar.
- **AN-3:** un `__REACT_DEVTOOLS_GLOBAL_HOOK__` propio que, en cada `onCommitFiberRoot`, cuenta los componentes con la marca `PerformedWork` por ruta de la pila.
- **AN-4 y escalones:** contar los pedidos a la API al abrir, con una espera fija en cada respuesta.
