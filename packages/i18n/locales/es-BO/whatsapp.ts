/**
 * W1-6 (plan WhatsApp 04-12 §2.6, §2.7 y §2.10): elegir el mensaje, verlo antes de abrir WhatsApp y el respaldo si no se abre.
 * Lo leen el anfitrión, el proveedor y el invitado, así que va en es-BO, en-US y pt-BR (el pt-BR, tipado clave por clave contra este).
 * PF-2: abrir WhatsApp no es enviar. Nada aquí dice «enviado»: el estado es «Abierto en WhatsApp». Voz: docs/design/voz-y-copy.md.
 */
export const whatsappEsBO = {
  word: "WhatsApp",
  picker: {
    title: "Elige el mensaje",
    titleFor: "Mensaje para {{name}}",
    group: "Mensajes para elegir",
    own: "Tus mensajes",
    done: "De DOne",
    defaultBadge: "Por defecto",
    preview: "Así se verá",
    previewHint: "Es el texto que se escribe en WhatsApp. Puedes cambiarlo allí antes de enviarlo.",
    count: "{{count}}/{{max}}",
    countAnnounce: "{{count}} de {{max}} caracteres",
    edit: "Editar este mensaje",
    editLabel: "Mensaje para este envío",
    editHelp: "El cambio vale solo para este envío. La plantilla queda igual.",
    editReset: "Volver al texto de la plantilla",
    empty: "Escribe un mensaje antes de abrir WhatsApp.",
    tooLong: "El mensaje tiene {{count}} caracteres. Acórtalo a {{max}} como máximo.",
    loading: "Cargando los mensajes…",
    error: "No pudimos cargar los mensajes. Revisa tu conexión e inténtalo de nuevo.",
    retry: "Intentar de nuevo",
    noTemplates: "Todavía no hay mensajes para elegir."
  },
  open: {
    action: "Abrir WhatsApp",
    actionFor: "Abrir WhatsApp para escribir a {{name}}",
    hint: "Sale de DOne",
    opening: "Abriendo WhatsApp…"
  },
  fallback: {
    openedTitle: "Abierto en WhatsApp",
    openedBody: "DOne no puede saber si el mensaje se envió. Si WhatsApp no se abrió, copia el mensaje y el número, y escríbele desde WhatsApp.",
    failedTitle: "No pudimos abrir WhatsApp",
    failedBody: "Copia el mensaje y el número, y escríbele desde WhatsApp.",
    noPhone: "Copia el mensaje y elige el chat en WhatsApp.",
    message: "Mensaje",
    number: "Número",
    copyMessage: "Copiar mensaje",
    copyNumber: "Copiar número",
    copiedMessage: "Mensaje copiado",
    copiedNumber: "Número copiado",
    copyFailed: "No se pudo copiar. Mantén presionado el texto para seleccionarlo y copiarlo.",
    retry: "Abrir WhatsApp otra vez",
    close: "Cerrar"
  }
};
