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

## Evidencia

Ver el cuerpo del PR y `docs/progress/evidence/u1-perfil-movil-roles/`.
