# U1 · Experiencia móvil del anfitrión para proveedor, organizador y administrador

Rama `feat/u1-perfil-movil-roles`, contra `chore/deploy-contabo-coolify` (`8e5bdaf6`). Fuera de carril `FNN`: pedido directo del dueño (2026-12-02).
Skills: `rsvp-vertical-slice`, `rsvp-code-graph` (descubrimiento por lectura de código: CodeGraph no está instalado en el entorno del agente), `impeccable`,
`ui-ux-pro-max`, `rsvp-accessible-states`, `rsvp-motion-design` (sin animación nueva: N/A), `rsvp-frontend-visual-proof`, `rsvp-evidence`, `rsvp-pr-gate`.

## Qué cambió

| Rol | Barra inferior en el teléfono (máx. 5) | Lo que suma su Perfil | Rutas de cuenta |
|---|---|---|---|
| Anfitrión | Inicio · Invitados · Regalos · Mi invitación · Perfil (sin cambios) | Bandeja, Equipo, Celebraciones (sin cambios) | `/perfil/*` (sin cambios) |
| Proveedor | Resumen · Ofertas · Agenda · Clientes · Perfil (antes «Más») | «Mi ficha de proveedor»: Perfil público (micrositio), Documentos, Contacto | `/portal/cuenta/*` |
| Organizador (PLANNER+PROVIDER) | La del proveedor | Lo del proveedor + «Organizador de eventos»: Eventos de mis clientes, Equipo y organizaciones, Invitaciones a equipos | `/portal/cuenta/*` |
| Administrador | Revisión · Catálogo · Personas · Operación · Perfil (antes «Más») | «Administración»: qué puede hacer la cuenta y Estado operativo | `/admin/cuenta/*` |

Común a todos (módulo `apps/universal/src/account/profile`): identidad y verificación de correo; Cuenta (datos personales, contraseña,
dispositivos de confianza, eliminar cuenta); Preferencias (claro/oscuro/sistema, idioma); Ayuda y legal (términos, privacidad, contacto);
cerrar sesión aparte; versión. Las subpantallas tienen el «atrás» estándar a la izquierda (`BackRow`) y encienden la pestaña Perfil.

## Permisos

Cada cuenta vive dentro del grupo de rutas de su rol, así que el guard no cambia: `/portal/cuenta/*` exige PROVIDER y `/admin/cuenta/*`
ADMIN (además `adminOnly`, que no dispara peticiones para alguien sin ADMIN). El grupo «Organizador» solo aparece con PLANNER+PROVIDER y
enlaza a rutas del grupo host, que el guard ya le abre por PLANNER y le cierra a un proveedor puro.

## Decisiones y límites (declarados)

- **pt-BR:** la app con sesión solo tiene `es-BO` y `en-US` (`AppLocale`); pt-BR existe únicamente para las superficies de invitados.
  Los textos nuevos están en es-BO y en-US. Agregar pt-BR a la app con sesión es una decisión de producto aparte.
- **Notificaciones:** el anfitrión tiene canales y push *por celebración*. No hay contrato de preferencias de avisos para proveedor ni
  administrador, así que su Perfil no muestra una fila que no haría nada.
- **Pantallas `viaAccount`** (Mi ficha del proveedor, igual que Avisos/Ajustes del anfitrión): sin «atrás» propio en el teléfono; la
  pestaña Perfil queda encendida. Se mantiene igual que el anfitrión para no cambiar lo que este ve.
- **iOS/Android:** sin ejecución en dispositivo ni simulador (no hay macOS ni emulador en el entorno). Evidencia solo web (Chromium).
- **Backend real:** sin daemon de Docker en el entorno; el recorrido usa el mock de contratos + stubs declarados.

## Evidencia (2026-12-02, Linux, Node 22.23.5, Chromium de `/opt/pw-browsers`)

Nivel: `TESTED` en web (Expo web en desarrollo). `WRITTEN` para iOS y Android. Sin backend real.

```
apps/universal: tsc --noEmit (sin .expo/types)            -> exit 0
eslint (src, test, app, i18n, design-tokens) --max-warnings 0 -> exit 0
apps/universal: vitest run                                  -> 126 archivos, 1727 pasan, 1 skip (ya existía en la base)
packages/i18n: tsc + vitest                                 -> 63 pasan
node scripts/validate-harness.mjs                           -> exit 0
gitleaks 8.30.1 git 8e5bdaf6..HEAD                          -> no leaks found
playwright authed + authed-dark -g "portal-|admin-"         -> 94 pasan (axe sin críticos/serios), líneas base regeneradas
playwright authed host-resumen/avisos/configuracion (sin actualizar) -> 11 pasan; host-configuracion 390 falla
    con 5333 px de diferencia (chip «Português» de idiomas del sitio), IGUAL en la base 8e5bdaf6: preexistente, ajeno a U1
```

Barrido por rol (`apps/universal/scripts/evidence/u1-role-screens.mjs`, resumen en `evidence/u1-perfil-movil-roles/barrido.json`):
proveedor 14 pantallas, organizador 2, administrador 19, a 390x844 y 375x667, claro y oscuro (140 capturas «después», 96 «antes»).
Resultado: 0 px de desborde horizontal y 0 objetivos táctiles visibles bajo 44x44 en todas; la barra es
`Resumen|Ofertas|Agenda|Clientes|Perfil` (proveedor y organizador) y `Revisión|Catálogo|Personas|Operación|Perfil` (admin) con la pestaña
correcta encendida; antes terminaba en «Más». Las pantallas que muestran «Esta parte no se pudo mostrar» (`/portal/metricas`,
`/admin/metricas`, `/admin/productos`) fallan igual antes y después: la respuesta genérica `{ items: [] }` de los stubs no tiene la forma
de esos contratos (artefacto del mock, no de U1). Los «cortes» que marca el heurístico son el carrusel de pestañas de sección con su
chevron, igual antes y después.

## Revisión independiente (otra instancia, solo con el diff)

- MAYOR, corregido: los textos de borrar cuenta y datos personales hablaban de celebraciones e invitados a un proveedor.
- MENOR, corregido: «Eventos de mis clientes» usaba dos direcciones distintas.
- MENOR, decidido por paridad: sin «atrás» en «Mi ficha» (igual que Avisos/Ajustes del anfitrión).
- NIT, abiertos: scripts `scripts/live/*` del anfitrión que aún buscan «Más» (rotos desde M3, no por U1); los barridos responsive
  no incluyen `/portal/cuenta*` ni `/admin/cuenta*`; «Contacto» comparte ícono con la bandeja del anfitrión.
