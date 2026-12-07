/**
 * W6 (plan WhatsApp 04-12 §2.5 a §2.10): el anfitrión invita y recuerda por WhatsApp, «Mis mensajes», «Compartir por WhatsApp» al
 * publicar y el botón del invitado para escribirle al anfitrión. El invitado lee `guestToHost`, así que el namespace entero va en es-BO,
 * en-US y pt-BR (el pt-BR, tipado clave por clave contra este).
 * PF-2: abrir WhatsApp no es enviar. Nada aquí dice «enviado»: el estado es «Abierto en WhatsApp». Voz: docs/design/voz-y-copy.md.
 */
export const hostMessagesEsBO = {
  cases: {
    HOST_INVITATION: "Invitación",
    HOST_REMINDER: "Recordatorio",
    HOST_THANKS: "Agradecimiento"
  },
  detail: {
    title: "Escribir por WhatsApp",
    intro: "Elige el mensaje, revisa el texto y se abre el chat de {{name}} en tu WhatsApp con su enlace personal.",
    invite: "Invitar por WhatsApp",
    remind: "Recordar por WhatsApp",
    noPhone: "{{name}} no tiene un número de WhatsApp en tu lista. Agrégalo para abrir su chat con su enlace personal.",
    hidden: "Solo quienes administran la celebración pueden escribir a los invitados por WhatsApp.",
    answered: "{{name}} ya respondió. Puedes escribirle igual desde tu WhatsApp."
  },
  phone: {
    add: "Agregar número",
    change: "Cambiar número",
    addFor: "Agregar número de WhatsApp de {{name}}",
    changeFor: "Cambiar número de WhatsApp de {{name}}",
    addTitle: "Agregar el número de {{name}}",
    changeTitle: "Cambiar el número de {{name}}",
    label: "Número de WhatsApp de {{name}}",
    help: "Elige el país y escribe el número sin el código.",
    changeNote: "Si ya le escribiste al número anterior, ese chat deja de contar aquí. El enlace personal que ya tiene sigue funcionando.",
    save: "Guardar número",
    cancel: "Cancelar",
    added: "Guardamos el número de {{name}}. Ya puedes escribirle por WhatsApp.",
    changed: "Cambiamos el número de {{name}}. El próximo chat se abre con el número nuevo.",
    errors: {
      required: "Escribe el número de WhatsApp de {{name}}.",
      phone: "Revisa el número: faltan o sobran dígitos.",
      server: "No pudimos guardar ese número. Elige el país y escribe el número completo, por ejemplo +591 71234567.",
      contactRequired: "{{name}} necesita un correo o un teléfono. Escribe otro número.",
      forbidden: "Solo quienes administran la celebración pueden cambiar el número de un invitado.",
      missing: "Ya no encontramos a {{name}} en tu lista. Vuelve a la lista de invitados."
    }
  },
  status: {
    openedCase: "{{case}}: abierto en WhatsApp el {{date}}"
  },
  confirm: {
    checking: "Confirmando el texto con DOne…",
    confirmed: "Este es el texto exacto. El enlace personal aparece como ••• y se completa al abrir WhatsApp.",
    failed: "No pudimos confirmar el texto. Revisa tu conexión e inténtalo de nuevo.",
    retry: "Confirmar de nuevo",
    problems: {
      connection: "No pudimos confirmar el texto. Revisa tu conexión e inténtalo de nuevo.",
      unavailable: "DOne no pudo preparar el texto en este momento. Inténtalo de nuevo en unos minutos.",
      disabled: "Escribir por WhatsApp todavía no está activado en este servidor de DOne. Avísale al equipo de DOne.",
      notPublished: "Publica la invitación antes de escribir por WhatsApp: el enlace personal solo funciona con la invitación publicada.",
      template: "Ese mensaje ya no está disponible. Elige otro de la lista.",
      text: "DOne no aceptó el texto editado. Revisa que use solo las variables de este mensaje y que no supere el largo máximo.",
      missing: "Ya no encontramos a este invitado o la celebración. Vuelve a la lista de invitados.",
      forbidden: "Solo quienes administran la celebración pueden escribir a los invitados.",
      session: "Tu sesión terminó. Vuelve a entrar para escribir por WhatsApp."
    }
  },
  errors: {
    notPublished: "Publica la invitación antes de escribir por WhatsApp: el enlace personal solo funciona con la invitación publicada.",
    goPublish: "Ir a publicar",
    limit: "Llegaste al límite de mensajes por ahora. Inténtalo más tarde.",
    generic: "No pudimos preparar el enlace de WhatsApp. Inténtalo de nuevo.",
    retry: "Intentar de nuevo",
    leftOut: "No pudimos preparar el enlace de {{name}}: {{reason}}."
  },
  reasons: {
    NO_PHONE: "no tiene número de WhatsApp",
    OPTED_OUT: "pidió no recibir invitaciones",
    LIMIT: "llegó al límite de mensajes por ahora",
    BOUNCED: "su número no recibe mensajes"
  },
  queue: {
    invite: "Invitar a los pendientes por WhatsApp",
    remind: "Recordar a los pendientes",
    titleInvite: "Invitar a los pendientes",
    titleRemind: "Recordar a los pendientes",
    intro: "Se abre un chat a la vez. Envía el mensaje en WhatsApp y vuelve a DOne para seguir con el siguiente.",
    progress: "{{done}} de {{total}}",
    openFor: "Abrir WhatsApp para {{name}}",
    openedFor: "Abierto en WhatsApp para {{name}}. Cuando vuelvas, sigue con el siguiente.",
    next: "Siguiente: {{name}}",
    skip: "Saltar",
    summary: "Ver el resumen",
    finish: "Terminar",
    done: "Listo. Abriste WhatsApp para {{opened}} de {{total}} invitados.",
    none: "No hay invitados pendientes con número de WhatsApp.",
    leftOutTitle: "Quedaron fuera ({{count}})",
    leftOutItem: "{{name}}: {{reason}}",
    current: "Ahora: {{name}}",
    rowAction: "Escribir a {{name}} por WhatsApp"
  },
  messages: {
    entry: "Mis mensajes",
    title: "Mis mensajes",
    intro: "Los mensajes para escribir a tus invitados por WhatsApp. Sirven para todas tus celebraciones.",
    caseGroup: "Tipo de mensaje",
    own: "Tus mensajes",
    done: "De DOne",
    defaultBadge: "Por defecto",
    makeDefault: "Usar por defecto",
    madeDefault: "Ahora «{{name}}» es el mensaje por defecto.",
    create: "Nuevo mensaje",
    edit: "Editar",
    remove: "Eliminar",
    removeTitle: "¿Eliminar «{{name}}»?",
    removeBody: "Si era el mensaje por defecto, vuelve a usarse el de DOne.",
    removed: "Mensaje eliminado.",
    name: "Nombre del mensaje",
    nameHelp: "Solo lo ves tú. Hasta 60 caracteres.",
    textFor: "Texto en {{language}}",
    textHelp: "Escribe al menos un idioma. Al invitado le llega el de su idioma; si falta, otro de este mensaje.",
    variables: "Variables que puedes usar",
    insert: "Insertar {{variable}}",
    nameNotice: "{nombre} es el nombre que cargaste del invitado.",
    preview: "Vista previa",
    previewNote: "Con datos de ejemplo. El texto real lo confirma DOne al abrir WhatsApp.",
    save: "Guardar",
    cancel: "Cancelar",
    saved: "Mensaje guardado.",
    empty: "Todavía no tienes mensajes propios para este caso.",
    loading: "Cargando tus mensajes…",
    stale: "Este mensaje cambió en otro lugar. Lo cargamos de nuevo: revísalo y vuelve a guardar.",
    limit: "Puedes tener hasta 10 mensajes propios por caso. Elimina uno para crear otro.",
    unknownVariable: "{{variable}} no se puede usar en este mensaje. Usa {{allowed}}.",
    nameRequired: "Escribe un nombre para el mensaje.",
    textRequired: "Escribe el texto en al menos un idioma.",
    tooLong: "Máximo {{max}} caracteres ({{count}} ahora).",
    saveError: "No pudimos guardar el mensaje. Inténtalo de nuevo.",
    languages: { "es-BO": "español", "en-US": "inglés", "pt-BR": "portugués" },
    sample: {
      nombre: "Ana",
      anfitrion: "Luis",
      celebracion: "Nuestra boda",
      fecha: "19 de diciembre de 2026",
      hora: "19:00",
      lugar: "Salón Los Pinos",
      fechaLimite: "10 de diciembre"
    }
  },
  publish: {
    share: "Compartir por WhatsApp",
    shareHint: "Abre WhatsApp para que elijas el chat. Sale de DOne."
  },
  guestToHost: {
    action: "Escribir por WhatsApp",
    actionFor: "Escribir por WhatsApp a {{hosts}}",
    hint: "Sale de DOne y abre WhatsApp con un saludo que puedes cambiar."
  }
};
