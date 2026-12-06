/**
 * W4 (plan WhatsApp 04-12): «Mis mensajes» del proveedor, el mensaje de WhatsApp de un servicio, «Responder por WhatsApp» en una
 * cotización y el número en E.164. Palabras de DOne: «Abierto en WhatsApp», nunca «enviado» (PF-2).
 */
export const providerMessagesEsBO = {
  nav: "Mis mensajes",
  title: "Mis mensajes de WhatsApp",
  intro: "Los mensajes con los que tus clientes te escriben y con los que tú les respondes. DOne arma el enlace; tú y tu cliente conversan en WhatsApp.",
  caseLabel: "Para qué es el mensaje",
  cases: {
    PROVIDER_INBOUND_PRODUCT: { label: "Te escriben por un producto", help: "Lo que tu cliente ve escrito en WhatsApp cuando toca «Pedir por WhatsApp» en uno de tus productos." },
    PROVIDER_INBOUND_SERVICE: { label: "Te escriben por un servicio", help: "Lo que tu cliente ve escrito cuando te contacta desde uno de tus servicios." },
    PROVIDER_INBOUND_GENERAL: { label: "Te escriben desde tu perfil", help: "Lo que tu cliente ve escrito cuando te contacta desde tu perfil o tu tarjeta, sin elegir una oferta." },
    PROVIDER_REPLY_QUOTE: { label: "Responder una cotización", help: "Lo que tú escribes al responder una cotización desde «Cotizaciones»." },
    PROVIDER_REPLY_AVAILABILITY: { label: "Disponibilidad", help: "Lo que tú escribes para avisar que tienes la fecha libre." },
    PROVIDER_REPLY_THANKS: { label: "Agradecimiento", help: "Lo que tú escribes para agradecer a tu cliente." }
  },
  defaultLine: "Por defecto: {{name}}",
  defaultOwn: "tuyo",
  defaultDone: "de DOne",
  defaultBadge: "Por defecto",
  offeredBadge: "Lo ven tus clientes",
  languagesBadge: "Idiomas: {{list}}",
  own: {
    title: "Tus mensajes",
    empty: "Todavía no tienes mensajes propios para este caso. Usa uno de DOne como base o escribe el tuyo.",
    add: "Nuevo mensaje",
    limit: "Ya tienes {{max}} mensajes para este caso. Borra uno para crear otro.",
    edit: "Editar «{{name}}»",
    editShort: "Editar",
    menu: "Más acciones de «{{name}}»",
    makeDefault: "Usar por defecto",
    offer: "Ofrecer a mis clientes",
    unoffer: "Dejar de ofrecer",
    offerFull: "Ya ofreces {{max}} mensajes en este caso",
    remove: "Borrar"
  },
  library: {
    title: "De DOne",
    intro: "Mensajes listos de DOne. No se pueden cambiar, pero puedes usar uno como base para el tuyo.",
    useBase: "Usar «{{name}}» como base",
    makeDefault: "Usar «{{name}}» por defecto",
    isDefault: "Es tu mensaje por defecto"
  },
  business: {
    title: "Mensaje general del negocio",
    intro: "Si no eliges otro mensaje por defecto, tus productos y servicios sin mensaje propio usan este. Lo que ya guardaste sigue igual."
  },
  editor: {
    newTitle: "Nuevo mensaje",
    editTitle: "Editar mensaje",
    name: "Nombre del mensaje",
    nameHelp: "Solo lo ves tú y, si lo ofreces, tu cliente al elegir. Hasta 60 caracteres.",
    language: "Idioma del texto",
    languageFilled: "{{language}}, escrito",
    languageEmpty: "{{language}}, sin texto",
    text: "Texto en {{language}}",
    textHelp: "Toca una variable para agregarla. DOne la reemplaza por el dato real.",
    count: "{{count}}/{{max}}",
    variables: "Variables de este caso",
    insert: "Agregar {{variable}}",
    preview: "Así se verá (con datos de ejemplo)",
    previewEmpty: "Escribe el texto para ver cómo se verá.",
    tryPicker: "Probar en el selector",
    offer: "Ofrecer este mensaje a mis clientes",
    offerHelp: "Tus clientes pueden elegirlo antes de escribirte. Hasta {{max}} por caso.",
    save: "Guardar mensaje",
    saving: "Guardando…",
    cancel: "Cancelar",
    saved: "Mensaje guardado.",
    removed: "Mensaje borrado.",
    defaultSaved: "Listo: «{{name}}» es tu mensaje por defecto.",
    offerSaved: "Listo: tus clientes pueden elegir «{{name}}».",
    unofferSaved: "Listo: «{{name}}» ya no se ofrece a tus clientes."
  },
  errors: {
    name: "Escribe un nombre de hasta 60 caracteres.",
    noText: "Escribe el texto en al menos un idioma.",
    textLong: "El texto en {{language}} pasa de {{max}} caracteres.",
    unknownVariable: "{{variable}} no existe en este caso. Puedes usar: {{allowed}}.",
    contactInText: "Quita el teléfono o el enlace del texto en {{language}}: «{{fragment}}». Tus clientes te escriben por DOne.",
    limit: "Ya tienes 10 mensajes para este caso. Borra uno para crear otro.",
    offerLimit: "Ya ofreces 3 mensajes en este caso. Deja de ofrecer uno antes.",
    conflict: "Otra persona cambió este mensaje mientras lo editabas.",
    conflictReload: "Cargar la versión nueva",
    conflictLoaded: "Cargamos la versión nueva. Lo que escribiste sigue aquí: si guardas, reemplazas sus cambios.",
    gone: "Este mensaje ya no existe. Quizás alguien lo borró.",
    removeTitle: "¿Borrar «{{name}}»?",
    removeBody: "Se borra en los tres idiomas. Si era tu mensaje por defecto, vuelve a usarse el de DOne.",
    removeConfirm: "Borrar mensaje"
  },
  sample: {
    proveedor: "Tu negocio", producto: "Juego de 6 copas", version: "Dorado", precio: "Bs 350", cantidad: "2", celebracion: "la boda de Ana y Luis", fecha: "19 de diciembre de 2026",
    ciudad: "La Paz", entrega: "Entrega en Calle 21 de Calacoto", servicio: "Decoración de salón", cliente: "Ana", oferta: "Decoración de salón", invitados: "120"
  },
  languages: { "es-BO": "Español", "en-US": "Inglés", "pt-BR": "Portugués" },
  template: {
    kept_one: "Tu mensaje propio en {{list}} sigue guardado: lo verán los clientes que usan ese idioma.",
    kept_other: "Tus mensajes propios en {{list}} siguen guardados: los verán los clientes que usan esos idiomas.",
    and: " y ",
    /** Inside a sentence («en inglés»): lower case where the language writes it so. */
    inSentence: { "es-BO": "español", "en-US": "inglés", "pt-BR": "portugués" }
  },
  service: {
    templateTitle: "Mensaje de WhatsApp del servicio",
    templateOwn: "Usar un mensaje propio para este servicio",
    usesDefault: "Usa tu mensaje por defecto de «Te escriben por un servicio».",
    base: "Partir de un mensaje",
    basePlaceholder: "Elegir un mensaje…",
    baseHelp: "Elige uno de tus mensajes o de DOne y cámbialo si quieres.",
    editContact: "Contacto y mensaje",
    hideContact: "Ocultar contacto y mensaje",
    contactIntro: "Tu número y el mensaje con el que te escriben por este servicio.",
    savedContacts: "Guardado: {{list}}.",
    replaceNote: "Si escribes un número o un sitio, reemplazan los contactos guardados de este servicio: escribe los dos si quieres conservar ambos.",
    site: "Sitio web (opcional)",
    save: "Guardar contacto y mensaje",
    saving: "Guardando…",
    saved: "Contacto y mensaje guardados.",
    noVersion: "No pudimos leer la versión de este servicio. Recarga y vuelve a intentar.",
    reload: "Recargar"
  },
  /** W4-8 (provider-catalog 3.20.0): the WhatsApp stored for an offer cannot be read, so its button does not open the chat. Never the stored value (PF-1). */
  unreadable: {
    title: "Revisa tu número de WhatsApp",
    bodyOffer: "No podemos leer el número de WhatsApp guardado en «{{title}}», así que tus clientes no pueden abrir el chat desde esta oferta.",
    body: "No podemos leer el número de WhatsApp guardado en esta oferta, así que tus clientes no pueden abrir el chat desde ella.",
    how: "Para arreglarlo, vuelve a escribir tu número con el código de país y guarda.",
    howHere: "Para arreglarlo, vuelve a escribir tu número con el código de país en el campo de WhatsApp de abajo y guarda.",
    fix: "Volver a escribir el número",
    fixOffer: "Volver a escribir el número de WhatsApp de «{{title}}»"
  },
  phone: {
    invalid: "Escribe el número de WhatsApp con el código de país, por ejemplo +591 70000000.",
    stored: "Guardamos el número con el código de país."
  },
  preview: {
    title: "Mensaje que verá tu cliente",
    note: "Con datos de ejemplo. El mensaje real lleva el producto, la fecha y la ciudad de tu cliente.",
    source: {
      listing: "Mensaje propio de esta oferta",
      default: "Tu mensaje por defecto",
      business: "Mensaje general del negocio",
      done: "Mensaje de DOne"
    }
  },
  quotes: {
    replyTitle: "Responder",
    replyKind: "Tipo de respuesta",
    replyWhatsapp: "Responder por WhatsApp",
    replyWhatsappFor: "Responder por WhatsApp a {{name}}",
    noWhatsapp: "El cliente no dejó un número de WhatsApp válido. Escríbele por correo o llámalo.",
    noWhatsappPhone: "El número que dejó ({{phone}}) no tiene código de país, así que no armamos el chat para no escribirle a otra persona.",
    unavailableName: "Contacto no disponible",
    unavailable: "No pudimos abrir los datos de contacto de esta cotización. Intenta más tarde.",
    openFailed: {
      email: "No pudimos abrir tu app de correo. Copia la dirección y escríbele desde donde quieras.",
      phone: "No pudimos abrir la llamada. Copia el número y llámalo desde tu teléfono."
    },
    copy: "Copiar",
    copied: "Copiado.",
    copyFailed: "No pudimos copiar. Mantén presionado el texto para copiarlo."
  }
} as const;
