/**
 * La celebración activa del anfitrión (FE fix/celebracion-activa): el selector del encabezado y la elección en el mismo lugar cuando una
 * pantalla se abre sin celebración. Va en es-BO, en-US y pt-BR (el pt-BR, tipado clave por clave contra este). Voz: docs/design/voz-y-copy.md.
 */
export const hostCelebrationEsBO = {
  switcher: {
    /** Lo que dice el lector de pantalla del botón del encabezado; empieza con el nombre visible (WCAG 2.5.3). */
    label: "{{name}}, celebración que estás viendo. Cambiar de celebración",
    title: "¿Qué celebración quieres ver?",
    intro: "Lo que cambies aquí cambia toda la app: Inicio, Invitados, Regalos y Mi invitación.",
    current: "La que estás viendo",
    all: "Ver todas mis celebraciones",
    close: "Cerrar"
  },
  chooser: {
    title: "¿En qué celebración quieres seguir?",
    body: "Tienes más de una. Elige una y te quedas en esta misma sección.",
    failed: "No pudimos cargar tus celebraciones.",
    empty: "Todavía no tienes celebraciones.",
    create: "Crear una celebración",
    /** Marca, en la elección al llegar a Mi invitación o Regalos, la celebración activa (primera de la lista). */
    previous: "La que estabas viendo"
  },
  /** La barra grande de Mi invitación y Regalos: «Celebración», el nombre y «Cambiar». */
  bar: {
    label: "Celebración",
    change: "Cambiar"
  },
  /** AN-16: lo que sigue después de crear la celebración. */
  created: { style: "Elegir el estilo" },
  /** AN-11: el equipo, mientras el backend no permita invitar por correo (BE #239). */
  team: { soon: "Todavía no puedes sumar a otra persona desde aquí. Más adelante podrás invitarla con su correo.", member: "Persona con acceso", memberCode: "Persona {{number}} (su código termina en {{code}})" },
  untitled: "Celebración sin nombre"
};
