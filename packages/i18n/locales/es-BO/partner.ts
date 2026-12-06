/** Microsite del partner (F25) y redirector de salida (F27). */
export const partnerEsBO = {
  meta: { title: "{{name}} · {{category}} en {{city}}", description: "{{name}}: proveedor verificado de {{category}} en {{city}}. Mira lo que ofrece, su zona de cobertura y contáctalo directamente." },
  about: "Sobre el proveedor",
  factLeadService_one: "{{name}} es un proveedor de {{category}} en {{city}}, verificado por DOne. Publica {{count}} servicio.",
  factLeadService_other: "{{name}} es un proveedor de {{category}} en {{city}}, verificado por DOne. Publica {{count}} servicios.",
  factLeadProduct_one: "{{name}} es un proveedor de {{category}} en {{city}}, verificado por DOne. Publica {{count}} producto.",
  factLeadProduct_other: "{{name}} es un proveedor de {{category}} en {{city}}, verificado por DOne. Publica {{count}} productos.",
  factLeadOffer_one: "{{name}} es un proveedor de {{category}} en {{city}}, verificado por DOne. Publica {{count}} oferta.",
  factLeadOffer_other: "{{name}} es un proveedor de {{category}} en {{city}}, verificado por DOne. Publica {{count}} ofertas.",
  factLeadNone: "{{name}} es un proveedor de {{category}} en {{city}}, verificado por DOne.",
  logoAlt: "Logo de {{name}}",
  gallery: "Fotos",
  imageAlt: "{{name}}, {{category}} en {{city}}",
  noSummary: "Este proveedor todavía no ha agregado una descripción.",
  coverage: "Zona de cobertura",
  hours: "Horario de atención",
  noCoverage: "Atiende en {{city}}. Consulta con el proveedor si llega a otras zonas.",
  services: "Lo que ofrece",
  catalogLink: "Ver el catálogo completo",
  verifiedHint: "Pasó la verificación de DOne",
  noServices: "Este proveedor aún no publica nada en su catálogo. Escríbele para saber qué ofrece.",
  contact: "Hablar directo con el proveedor",
  fineprint: "Antes de contratar",
  disclaimer: "DOne te conecta con {{name}}, pero no presta ni garantiza el servicio. El proveedor es el único responsable de su oferta, sus precios, su cobertura, los costos de traslado y los plazos: acuérdalos con él antes de contratar.",
  noContact: "Este proveedor todavía no tiene medios de contacto habilitados.",
  // W5-6: los siete destinos del contrato (`/r` `destination`); LANDING y PRODUCT_PAGE faltaban y la ficha de una oferta puede pedirlos.
  destination: { WHATSAPP: "Escribir por WhatsApp", PHONE: "Llamar", EMAIL: "Enviar correo", INSTAGRAM: "Ver Instagram", OFFICIAL_SITE: "Visitar su sitio web", LANDING: "Ver su página", PRODUCT_PAGE: "Ver el producto en su tienda" },
  /**
   * W5 (plan WhatsApp 04-12 §2.6, flujo a): elegir el mensaje antes de escribirle al proveedor. Lo lee un invitado (regalos), así que va también en pt-BR.
   * PF-2: abrir WhatsApp no es enviar; el texto final lo escribe `/r` con la plantilla elegida.
   */
  contactMessage: {
    fromProvider: "Del proveedor",
    providerDefault: "Mensaje del proveedor",
    openedNote: "DOne no puede saber si el mensaje se envió. Si WhatsApp no se abrió, copia el mensaje y vuelve a intentarlo.",
    failedNote: "Copia el mensaje y vuelve a intentarlo. Si sigue sin abrirse, usa otro medio de contacto del proveedor.",
    openFailed: "No pudimos abrir el enlace. Revisa tu conexión e inténtalo de nuevo.",
    previewLimit: "En WhatsApp el mensaje nombra también la versión que elegiste."
  },
  backToDirectory: "Volver a proveedores",
  backToInvitation: "Volver a la invitación",
  notFound: { title: "No encontramos a este proveedor", body: "La página no existe o el proveedor ya no está disponible. Mira otros proveedores verificados." },
  unavailable: { title: "No pudimos cargar al proveedor", body: "El catálogo no respondió. Prueba otra vez en unos minutos." },
  redirect: {
    back: "Volver",
    invalid: { title: "Este enlace no es válido", body: "No pudimos interpretar el enlace del proveedor. Vuelve a la página anterior e inténtalo de nuevo." },
    "not-found": { title: "Este proveedor ya no está disponible", body: "El enlace no corresponde a un proveedor activo o ese medio de contacto ya no está habilitado." },
    unavailable: { title: "No pudimos abrir el enlace", body: "El servicio de proveedores no responde ahora mismo. No se perdió nada: vuelve y prueba otra vez en unos minutos." }
  }
} as const;
