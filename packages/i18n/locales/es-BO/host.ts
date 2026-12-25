/** Host workspace: onboarding, editor, templates, preview, publishing and settings (F11–F13). */
export const hostEsBO = {
  /** V48 · a reservation whose gift is not in the list says so in words, never with a piece of its id. */
  giftInbox: { giftLoading: "Cargando el nombre del regalo…", giftUnknown: "Un regalo de tu lista", giftGone: "Un regalo que ya no está en tu lista", listFailed: "No pudimos cargar los nombres de tus regalos." },
  common: {
    save: "Guardar", saving: "Guardando…", saved: "Cambios guardados.", retry: "Reintentar", reload: "Ver la versión nueva", cancel: "Cancelar", confirm: "Confirmar",
    back: "Atrás", next: "Siguiente", loading: "Cargando…", add: "Agregar", remove: "Quitar", moveUp: "Subir", moveDown: "Bajar",
    error: "Algo no salió como esperábamos. Revisa tu conexión y vuelve a intentarlo; lo que escribiste sigue aquí.",
    conflict: "Alguien guardó cambios mientras editabas. Lo que escribiste sigue aquí: abre la versión nueva y guarda de nuevo lo que necesites.",
    forbidden: "Puedes ver esta celebración, pero solo los anfitriones o el planner de la organización pueden cambiarla.",
    notFound: "No encontramos esta celebración o no tienes acceso a ella.",
    accessDenied: "Esta sección es solo para anfitriones y planners.",
    invalid: "Revisa este dato: {{detail}}",
    noCelebration: "Elige una celebración para continuar.",
    chooseCelebration: "Elegir celebración",
    noCelebrationTitle: "Elige una celebración", noCelebrationBody: "Tus invitados, regalos y avisos viven dentro de cada celebración.", archivedTitle: "Esta celebración está archivada", archivedBody: "Solo se puede consultar. Para seguir editando, crea una celebración nueva.",
    archivedReadOnly: "Esta celebración está archivada: solo se puede consultar. Para seguir editando, crea una celebración nueva."
  },
  creating: {
    offline: "No hay conexión con el servidor y no sabemos si se guardó. Lo que escribiste sigue aquí.",
    server: "El servidor no respondió y no sabemos si se guardó. Lo que escribiste sigue aquí.",
    back: "Ya hay conexión. Puede que ya se haya guardado.",
    check: { guests: "Revisa tu lista de invitados antes de repetir.", groups: "Revisa tus grupos antes de repetir.", gifts: "Revisa tu lista de regalos antes de repetir.", celebrations: "Revisa tus celebraciones antes de repetir.", pasted: "Al guardar otra vez comprobamos quién ya entró, para no repetir a nadie." }
  },
  errors: {
    slugTaken: "Ese enlace ya lo usa otra celebración. Prueba con otro.",
    slugImmutable: "El enlace ya no se puede cambiar porque la invitación se publicó o se archivó.",
    archived: "Esta celebración está archivada: ya no admite cambios.",
    invalidTransition: "Eso ya no aplica al estado actual de la celebración. Actualiza la página para ver cómo está.",
    rateLimited: "Vas muy rápido. Espera {{seconds}} segundos y vuelve a intentarlo; lo que escribiste sigue aquí.",
    rateLimitedNoWait: "Vas muy rápido. Espera un momento y vuelve a intentarlo; lo que escribiste sigue aquí.",
    server: "El servidor no respondió como esperábamos. Inténtalo de nuevo en unos minutos; tus cambios siguen aquí.",
    network: "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo; tus cambios siguen aquí.",
    serverLoad: "El servidor no respondió como esperábamos. Inténtalo de nuevo en unos minutos.",
    networkLoad: "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.",
    networkUnconfirmed: "No pudimos confirmar el cambio: se cortó la conexión con el servidor. Cuando vuelva, te mostraremos cómo quedó.",
    backUnconfirmed: "Ya hay conexión. Revisa cómo quedó antes de repetir el cambio.",
    backTyped: "Ya hay conexión. Lo que escribiste sigue aquí: ya puedes guardarlo.",
    save: {
      INVALID: "Un dato no es válido. Revisa lo que escribiste e inténtalo de nuevo.",
      BAD_REQUEST: "Un dato no tiene el formato esperado. Revisa lo que escribiste e inténtalo de nuevo.",
      INVALID_SLUG: "El enlace debe tener de 3 a 80 caracteres: minúsculas, números y guiones sueltos.",
      RESERVED_SLUG: "Ese enlace está reservado. Prueba con otro.",
      CONTENT_TOO_LARGE: "Tu invitación tiene demasiado contenido. Acorta textos o quita elementos.",
      INVALID_HOSTS: "Revisa los nombres de los anfitriones: no pudimos guardarlos.",
      INVALID_HOST_CONTACT: "Revisa el contacto del anfitrión: pon un correo o un teléfono válido.",
      HOST_CONTACT_CONSENT_REQUIRED: "Para mostrar tu contacto, acepta que sea público.",
      INVALID_LOCALES: "Revisa los idiomas: no pudimos guardarlos.",
      INVALID_TRANSLATION: "Las traducciones no pueden llevar fechas ni horas.",
      UNSUPPORTED_LOCALE: "Ese idioma no está disponible. Puedes elegir español, inglés o portugués.", INVALID_BLOCK_TRANSLATION: "Revisa los textos del diseño: alguno está vacío o es más largo de lo permitido.",
      INVALID_EVENT_END: "Revisa la fecha y la hora de fin. El fin debe ser igual o posterior al inicio.",
      INVALID_TIME_ZONE: "La zona horaria no es válida.",
      UNSUPPORTED_CURRENCY: "Esa moneda no está disponible.",
      PRECONDITION_REQUIRED: "No pudimos confirmar la versión de tu invitación. Recarga la página e inténtalo otra vez."
    }
  },
  location: {
    mark: "Marcar en el mapa", change: "Cambiar el punto", remove: "Quitar el punto", marked: "Punto marcado en el mapa. Tus invitados verán el mapa y «Cómo llegar».",
    markedNear: "Punto marcado cerca de «{{address}}».", unmarked: "Sin punto: tus invitados verán solo el nombre y la dirección.", unmarkedNoSearch: "Sin punto: tus invitados verán solo el nombre y la dirección.",
    needsReview: "Cambiaste el nombre del lugar. Revisa que el punto siga en el sitio correcto.", reference: "Referencia (opcional)", referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».", referencePlaceholder: "Frente a la plaza, segundo piso",
    privacy: "Quien tenga el enlace verá el punto exacto. Si es una casa, no lo marques.",
    pickerTitle: "Marca el lugar en el mapa", search: "Buscar un lugar o dirección", searchPlaceholder: "Nombre del lugar o la calle", searchButton: "Buscar", searchPrivacy: "Se busca en OpenStreetMap. No escribas datos personales.", searchFirstIn: "Buscamos primero en {{city}}.", zoomIn: "Acercar el mapa", zoomOut: "Alejar el mapa",
    results: "Resultados de la búsqueda", noResults: "No encontramos ese lugar. Prueba con la calle o la zona, o márcalo en el mapa.", searchError: "No pudimos buscar ahora. Inténtalo de nuevo o márcalo en el mapa.",
    searchBusy: "Hay muchas búsquedas ahora. Espera unos segundos e inténtalo de nuevo.", searchOff: "La búsqueda no está disponible ahora. Marca el punto en el mapa o escribe el lugar como texto.", searching: "Buscando lugares…",
    resultsCount_one: "Encontramos un lugar", resultsCount_other: "Encontramos {{count}} lugares", attribution: "© OpenStreetMap", locationError: "No pudimos obtener tu ubicación. Revisa el permiso del navegador o busca el lugar por su nombre.",
    mapLabel: "Mapa: muévelo hasta que el pin quede sobre el lugar", mapUnavailable: "No pudimos cargar el mapa. Puedes buscar el lugar por su nombre.", mapUnavailableNoSearch: "No pudimos cargar el mapa. Escribe el lugar como texto.", hint: "Mueve el mapa hasta poner el pin en el lugar.", myLocation: "Usar mi ubicación", use: "Listo", cancel: "Cancelar"
  },
  limits: {
    requiredMissing: "Para guardar falta: {{fields}}.", fieldsTooLong: "Hay textos demasiado largos. Acórtalos para poder guardar.", fieldsTooLongIn: "Hay textos demasiado largos en: {{sections}}. Acórtalos para poder guardar.",
    tooLong_one: "Quita {{count}} carácter: el máximo es {{max}}.",
    tooLong_other: "Quita {{count}} caracteres: el máximo es {{max}}.",
    slugLength: "El enlace debe tener entre 3 y 80 caracteres.",
    slugPattern: "Usa solo minúsculas, números y guiones sueltos, sin guion al inicio ni al final.",
    userId: "Escribe un identificador de usuario válido (formato UUID)."
  },
  nav: { label: "Secciones del panel" },
  dest: { home: "Inicio", guests: "Invitados", gifts: "Regalos", invitation: "Mi invitación", alerts: "Avisos", settings: "Ajustes", profile: "Perfil" },
  tabs: { summary: "Resumen", guests: "Quién viene", report: "Respuestas", requests: "Acompañantes", gifts: "Mi lista", giftInbox: "Reservas", editor: "Contenido", gallery: "Galería", translations: "Idiomas", templates: "Estilo", design: "Personalizar", preview: "Vista previa", notifications: "Bandeja", preferences: "Preferencias", publish: "Publicar", settings: "Configuración", modes: "Modos de control", celebrations: "Mis celebraciones", organizations: "Equipo", profile: "Perfil", providers: "Proveedores", providerQuotes: "Cotizaciones", label: "Pestañas de la sección" },
  providers: {
    home: {
      title: "Proveedores para tu evento", inCity: "Proveedores en {{city}}", nationwide: "Proveedores de toda Bolivia", categoriesLabel: "Categorías de proveedores para tu evento",
      count_one: "{{count}} proveedor", count_other: "{{count}} proveedores",
      seeAll: "Ver todos los proveedores", seeAllHint: "Filtra por categoría, ciudad y precio", myQuotes: "Mis cotizaciones", myQuotesHint: "Lo que pediste y en qué quedó", loading: "Cargando proveedores…",
      fallbackCity: "Aún no hay proveedores en {{city}}. Te mostramos los de toda Bolivia: muchos viajan para atender eventos.",
      swipeHint: "Desliza para ver más", featuredTitle: "Destacados", featuredLabel: "Proveedores destacados",
      emptyTitle: "Pronto habrá proveedores aquí", emptyBody: "Aún no hay proveedores verificados para este tipo de evento. Vuelve a mirar en unos días.",
      waiting: "Los proveedores aparecen solos cuando se recupere la conexión.",
      error: "No pudimos cargar los proveedores. Revisa tu conexión e inténtalo de nuevo.", retry: "Reintentar"
    },
    list: {
      title: "Proveedores para tu evento", intro: "Proveedores verificados. Pide cotización y llenamos por ti los datos de tu evento.",
      filtersLabel: "Filtrar proveedores", category: "Categoría", allCategories: "Todas las categorías", city: "Ciudad", allBolivia: "Toda Bolivia",
      maxPrice: "Precio máximo (Bs.)", maxPriceHelp: "Muestra ofertas que empiezan en este monto o menos.", apply: "Aplicar precio", clear: "Quitar filtros", priceToggle: "Filtrar por precio", priceToggleApplied: "Precio hasta {{price}}",
      resultCount_one: "{{count}} proveedor", resultCount_other: "{{count}} proveedores",
      priceFrom: "Desde {{price}}", verified: "Verificado", sponsored: "Destacado", view: "Ver ficha", viewLabel: "Ver la ficha de {{name}}", loadMore: "Ver más proveedores",
      emptyTitle: "Ningún proveedor coincide con estos filtros", emptyBody: "Prueba con otra categoría o quita el precio máximo.",
      emptyCityTitle: "Todavía no hay proveedores en {{city}}", emptyCityBody: "Mira los de todo el país: muchos viajan para atender eventos.", widen: "Ver en todo el país",
      errorTitle: "No pudimos cargar los proveedores", errorBody: "Revisa tu conexión e inténtalo de nuevo.", retry: "Reintentar", loading: "Cargando proveedores…"
    },
    sheet: {
      back: "Proveedores", backLabel: "Volver a los proveedores", quote: "Pedir cotización", verified: "Proveedor verificado", priceFrom: "Desde {{price}}",
      notFoundTitle: "Este proveedor ya no está disponible", notFoundBody: "Puede que haya pausado su perfil. Mira otros proveedores para tu evento.",
      errorTitle: "No pudimos abrir la ficha", errorBody: "Revisa tu conexión e inténtalo de nuevo.", retry: "Reintentar", loading: "Cargando la ficha del proveedor…",
      photo: "Foto {{index}} de {{total}} de {{name}}", photosLabel: "Fotos de {{name}}"
    },
    quote: {
      title: "Pedir cotización", intro: "Llenamos los datos de tu evento. Revísalos y envía: {{name}} te responderá por tu correo o teléfono.",
      back: "{{name}}", backLabel: "Volver a la ficha de {{name}}", eventSection: "Tu evento", contactSection: "Cómo te responde",
      prefilled: "Tomamos la fecha, la ciudad y los invitados de tu celebración. Puedes cambiarlos.", guestsHelp: "Tu lista suma {{count}} con acompañantes.",
      sentTitle: "Solicitud enviada", sentBody: "{{name}} recibió tu pedido y te responderá a {{email}}.", sentList: "La verás en «Mis cotizaciones».",
      seeMyQuotes: "Ver mis cotizaciones", keepLooking: "Seguir viendo proveedores",
      outOfCoverage: "Este proveedor no atiende en la ciudad que elegiste. Elige otra o deja la ciudad vacía y cuéntale dónde es en el mensaje."
    },
    quotes: {
      title: "Mis cotizaciones", intro: "Lo que pediste a proveedores, de la más reciente a la más antigua. Cada proveedor te responde por el contacto que dejaste.",
      status: { REQUESTED: "Enviada" }, statusUnknown: "Enviada",
      statusHelp: { REQUESTED: "El proveedor ya la recibió y te responderá por correo o teléfono." }, statusHelpUnknown: "El proveedor ya la recibió.",
      event: "Para el {{date}}", guests_one: "{{count}} invitado", guests_other: "{{count}} invitados", budget: "Presupuesto: {{amount}}", sentOn: "Pedida el {{date}}",
      offerUnnamed: "Oferta sin nombre", viewProvider: "Ver proveedor", viewProviderLabel: "Ver la ficha de {{name}}",
      emptyTitle: "Todavía no pediste cotizaciones", emptyBody: "Elige un proveedor y pide cotización: llenamos por ti los datos de tu evento.", browse: "Buscar proveedores",
      errorTitle: "No pudimos cargar tus cotizaciones", errorBody: "Revisa tu conexión e inténtalo de nuevo.", retry: "Reintentar", loadMore: "Ver más", loading: "Cargando tus cotizaciones…",
      allCelebrations: "Incluye lo que pediste para todas tus celebraciones."
    }
  },
  organizer: {
    portal: { title: "Tu portal de proveedor", body: "Aquí llevas los eventos de tus clientes. Tu ficha, tus ofertas y tus cotizaciones están en tu portal.", action: "Ir a mi portal" },
    enroll: { title: "Aparece en el marketplace como organizador", body: "Ahora quien organiza eventos también es proveedor: creas tu ficha en «Organizadores de eventos», la verificamos y recibes cotizaciones. Los eventos de tus clientes siguen aquí.", action: "Crear mi ficha de proveedor", busy: "Preparando tu ficha…", failed: "No pudimos activar tu ficha de proveedor. Revisa tu conexión e inténtalo de nuevo.", refused: "Tu cuenta no puede activar la ficha de proveedor. Si crees que es un error, escríbenos:", contact: "Escribir a soporte" }
  },
  picker: { title: "Mis celebraciones", intro: "Cada celebración tiene su invitación, sus invitados y sus regalos. Crea todas las que necesites.", emptyTitle: "Aquí vivirán tus celebraciones", emptyBody: "Crea la primera en tres pasos y mira cómo se ve antes de compartirla.", create: "Crear celebración", open: "Abrir {{title}}", untitled: "Sin título", noDate: "Sin fecha todavía", status: { DRAFT: "Borrador", PUBLISHED: "Publicada", ARCHIVED: "Archivada", FINISHED: "Finalizada" },
    createAnother: "Crear otra celebración", tableLabel: "Tus celebraciones", unknownType: "Otro",
    columns: { name: "Nombre", type: "Tipo de evento", date: "Fecha", status: "Estado", confirmed: "Confirmados", gifts: "Regalos", actions: "Acciones" },
    noData: "Sin dato", moreOptions: "Más opciones",
    view: { label: "Ver", active: "Activas", archived: "Archivadas" },
    archivedEmptyTitle: "No tienes celebraciones archivadas", archivedEmptyBody: "Las que archives aparecerán aquí y podrás recuperarlas.",
    actions: { open: "Abrir", customize: "Personalizar", duplicate: "Duplicar", archive: "Archivar", unarchive: "Desarchivar" },
    actionLabels: { open: "Abrir {{title}}", customize: "Personalizar {{title}}", duplicate: "Duplicar {{title}}", archive: "Archivar {{title}}", unarchive: "Desarchivar {{title}}" },
    working: { duplicate: "Duplicando…", archive: "Archivando…", unarchive: "Desarchivando…" },
    failed: { duplicate: "No pudimos duplicarla.", archive: "No pudimos archivarla.", unarchive: "No pudimos desarchivarla." },
    duplicate: { title: "Duplicar celebración", body: "Copiamos textos, lugares y programa. No copiamos invitados, reservas ni el diseño personalizado.", name: "Nombre", date: "Fecha", confirm: "Duplicar", nameRequired: "Escribe el nombre.", dateInvalid: "Elige la fecha.", datePast: "Elige una fecha que no haya pasado.", copyOf: "Copia de {{title}}", dateRejected: "Elige una fecha válida.", nameRejected: "Revisa el nombre.", schedulePast: "Una actividad del programa caería en una fecha que ya pasó. Elige una fecha más lejana." },
    archive: { title: "¿Archivar {{title}}?", bodyDraft: "La verás en «Archivadas». Puedes desarchivarla cuando quieras.", bodyPublished: "Su invitación dejará de verse. Al desarchivarla vuelve con el mismo enlace.", confirm: "Archivar" },
    listError: "No pudimos cargar tus celebraciones.", totalsError: "No pudimos cargar los totales.", totalsRetry: "Reintentar totales", limitNote: "Mostramos las primeras {{count}}. Archiva las que ya no uses.", moreFor: "Más opciones de {{title}}",
    undo: { archived: "Archivada: {{title}}", unarchived: "Desarchivada: {{title}}", action: "Deshacer", close: "Cerrar aviso" } },
  onboarding: {
    joinNames: "{{first}} y {{second}}",
    title: "Crea tu invitación", intro: "Tres pasos cortos y tu invitación ya tiene su enlace.",
    step: "Paso {{step}} de 3", stepLabels: { type: "Qué celebras", who: "Quién, cuándo y dónde", name: "Nombre y enlace" }, progress: "Tus pasos",
    typeLabel: "Elige una opción",
    typeTitle: "¿Qué vas a celebrar?", typeHelp: "Con esto preparamos los textos y las secciones que mejor le quedan.",
    whoTitle: "¿Quiénes son, cuándo y dónde es?",
    dateLabel: "Fecha", timeLabel: "Hora", dateHelp: "Tu invitación queda lista. Puedes cambiarla cuando quieras. ¿Más de un lugar? Agrégalos después en Dónde.",
    nameTitle: "Ponle nombre y enlace", titleLabel: "Nombre de la celebración", titleHelp: "Es lo primero que verán tus invitados.",
    slugLabel: "Enlace de tu invitación", slugHelp: "Así lo recibirán tus invitados: {{url}}. Solo minúsculas, números y guiones.",
    defaultsSummary: "Ya lo dejamos listo: hora de {{timeZone}}, {{language}} y {{currency}}.",
    timeZoneLabel: "Zona horaria del evento", timeZoneHelp: "Tus invitados verán las horas en esta zona, estén donde estén.", languageLabel: "Idioma principal", currencyLabel: "Moneda",
    titleRequired: "Escribe el nombre de tu celebración.", dateInvalid: "Elige la fecha.", timeInvalid: "Elige la hora.", required: "Completa este campo.", requiredNotice: "Completa los datos marcados para continuar.", slugRequired: "Escribe el enlace de tu invitación.",
    dateRejected: "Elige una fecha válida.",
    previewTitle: "Así va quedando", previewHint: "Cambia mientras escribes.", previewShow: "Ver cómo queda", previewHide: "Ocultar", previewFallbackTitle: "Tu celebración",
    create: "Crear mi invitación", readyTitle: "Tu invitación está lista", readyBody: "Por ahora es un borrador: solo tú la ves. Completa lo que falta y publícala cuando quieras.",
    finish: "Completar mi invitación", another: "Crear otra celebración", chooseStyle: "Elegir otro estilo"
  },
  eventCopy: {
    wedding: {
      storyName: "Historia",
      storyLabel: "Su historia",
      storyHelp: "Cuenta cómo se conocieron. Separa los párrafos con una línea en blanco.",
      storyAbout: "Cuenta cómo empezó todo.",
      venuesAbout: "Dónde será. Si la ceremonia y la fiesta son en lugares distintos, agrega cada uno.",
      titlePlaceholder: "Ana y Luis",
      hostsHelp: "Escribe los nombres como quieres que se lean en la invitación.",
      venuePlaceholder: "Iglesia, hacienda o salón",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos de su historia"
    },
    anniversary: {
      storyName: "Historia",
      storyLabel: "Su historia",
      storyHelp: "Cuenta el camino que han hecho juntos. Separa los párrafos con una línea en blanco.",
      storyAbout: "Cuenta su camino juntos.",
      venuesAbout: "Dónde será el festejo.",
      titlePlaceholder: "Aniversario de Ana y Luis",
      hostsHelp: "Escribe los nombres como quieres que se lean en la invitación.",
      venuePlaceholder: "Restaurante, casa o salón",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos de su camino"
    },
    quince: {
      storyName: "Sobre ella",
      storyLabel: "Sobre la quinceañera",
      storyHelp: "Unas líneas sobre quien cumple quince años. Separa los párrafos con una línea en blanco.",
      storyAbout: "Unas líneas sobre quien cumple quince años.",
      venuesAbout: "Dónde será: misa, fiesta u otro lugar.",
      titlePlaceholder: "Los quince de Luciana",
      hostsHelp: "Escribe el nombre como quieres que se lea en la invitación.",
      venuePlaceholder: "Salón de eventos o iglesia",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos de la quinceañera"
    },
    birthday: {
      venueKinds: { reception: "Fiesta", other: "Otro lugar" },
      storyName: "Sobre el festejo",
      storyLabel: "Sobre el festejo",
      storyHelp: "Cuenta algo del festejo o de quien cumple años. Separa los párrafos con una línea en blanco.",
      storyAbout: "Cuenta algo del festejo.",
      venuesAbout: "Dónde será el festejo.",
      titlePlaceholder: "Cumpleaños de Mateo",
      hostsHelp: "Escribe el nombre como quieres que se lea en la invitación.",
      venuePlaceholder: "Casa, salón o restaurante",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos del festejo"
    },
    baptism: {
      storyName: "Sobre el bautizo",
      storyLabel: "Sobre el bautizo",
      storyHelp: "Unas líneas sobre la ceremonia y quien se bautiza. Separa los párrafos con una línea en blanco.",
      storyAbout: "Unas líneas sobre la ceremonia.",
      venuesAbout: "Dónde será: parroquia, celebración u otro lugar.",
      titlePlaceholder: "Bautizo de Mateo",
      hostsHelp: "Escribe los nombres como quieres que se lean en la invitación.",
      venuePlaceholder: "Parroquia o salón",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos del bautizo"
    },
    corporate: {
      venueKinds: { ceremony: "Sesión principal", other: "Otro espacio" },
      storyName: "Sobre el evento",
      storyLabel: "Sobre el evento",
      storyHelp: "Explica de qué trata y a quién va dirigido. Separa los párrafos con una línea en blanco.",
      storyAbout: "Explica de qué trata el evento.",
      venuesAbout: "Dónde será el evento.",
      titlePlaceholder: "Cena de fin de año",
      hostsHelp: "Escribe quién organiza como quieres que se lea en la invitación.",
      venuePlaceholder: "Hotel, auditorio o sala",
      referenceHelp: "Una pista para llegar: «piso 3», «recepción principal».",
      referencePlaceholder: "Piso 3, sala Illimani",
      galleryEmptyTitle: "Aquí van las fotos del evento"
    },
    graduation: {
      storyName: "Sobre la graduación",
      storyLabel: "Sobre la graduación",
      storyHelp: "Cuenta qué se celebra y quién se gradúa. Separa los párrafos con una línea en blanco.",
      storyAbout: "Cuenta qué se celebra.",
      venuesAbout: "Dónde será: acto, fiesta u otro lugar.",
      titlePlaceholder: "Graduación de Camila",
      hostsHelp: "Escribe el nombre como quieres que se lea en la invitación.",
      venuePlaceholder: "Auditorio, salón o casa",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos de la graduación"
    },
    babyShower: {
      venueKinds: { reception: "Celebración", other: "Otro lugar" },
      storyName: "Sobre el baby shower",
      storyLabel: "Sobre el baby shower",
      storyHelp: "Cuenta algo de la espera del bebé. Separa los párrafos con una línea en blanco.",
      storyAbout: "Cuenta algo de la espera del bebé.",
      venuesAbout: "Dónde será el festejo.",
      titlePlaceholder: "Baby shower de Valeria",
      hostsHelp: "Escribe los nombres como quieres que se lean en la invitación.",
      venuePlaceholder: "Casa, salón o restaurante",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos del festejo"
    },
    party: {
      venueKinds: { reception: "Fiesta", other: "Otro lugar" },
      storyName: "Sobre la fiesta",
      storyLabel: "Sobre la fiesta",
      storyHelp: "Cuenta de qué se trata la fiesta. Separa los párrafos con una línea en blanco.",
      storyAbout: "Cuenta de qué se trata la fiesta.",
      venuesAbout: "Dónde será la fiesta.",
      titlePlaceholder: "Fiesta de fin de año",
      hostsHelp: "Escribe quién invita como quieres que se lea en la invitación.",
      venuePlaceholder: "Casa, salón o local",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van las fotos de la fiesta"
    },
    generic: {
      storyName: "Sobre el evento",
      storyLabel: "Sobre el evento",
      storyHelp: "Cuenta de qué se trata. Separa los párrafos con una línea en blanco.",
      storyAbout: "Cuenta de qué se trata.",
      venuesAbout: "Dónde será el evento.",
      titlePlaceholder: "Mi celebración",
      hostsHelp: "Escribe los nombres como quieres que se lean en la invitación.",
      venuePlaceholder: "Nombre del lugar",
      referenceHelp: "Una pista para llegar: «frente a la plaza», «segundo piso».",
      referencePlaceholder: "Frente a la plaza, segundo piso",
      galleryEmptyTitle: "Aquí van tus fotos"
    }
  },
  editor: {
    title: "Tu invitación", intro: "Completa cada parte a tu ritmo y mira cómo queda sin salir de aquí.",
    progress: "{{done}} de {{total}} partes listas", list: "Partes de tu invitación", status: { ready: "Lista", missing: "Falta algo", optional: "Opcional", review: "Revisar" },
    save: "Guardar cambios", dirty: "Tienes cambios sin guardar.", leaveTitle: "Hay cambios sin guardar", leaveBody: "Si sales ahora, se pierde lo que escribiste. ¿Salir igual?", leave: "Salir sin guardar", stay: "Seguir editando", viewPreview: "Ver cómo queda", previewTitle: "Así la ven tus invitados", closePreview: "Cerrar vista previa", previewDraftNote: "Incluye lo que escribiste, aunque aún no lo hayas guardado.",
    sections: { general: "Lo básico", hosts: "Quiénes", venues: "Dónde", story: "Sobre el evento", schedule: "Programa", sections: "Más detalles" },
    about: { general: "Lo primero que ven tus invitados.", anfitriones: "Los nombres que aparecen en la invitación.", extras: "Agrega {{list}}.", itinerario: "Qué pasa y a qué hora." },
    general: { slug: "Enlace de tu invitación", slugLocked: "El enlace ya no se puede cambiar porque la invitación se publicó o se archivó.", title: "Nombre de la celebración", subtitle: "Frase de bienvenida", eventDate: "Fecha", eventTime: "Hora", endDate: "Último día", endTime: "Hora de fin", endTimeHelp: "Si dejas la hora vacía, se usa 23:59.", multiDay: "Dura más de un día", venueName: "Ubicación", extraField: "Dato adicional: {{field}}" },
    hosts: { help: "Los roles salen del tipo de evento: {{eventType}}." },
    venues: { name: "Nombre del lugar", address: "Dirección", kind: "Tipo", kinds: { ceremony: "Ceremonia", reception: "Recepción", other: "Otro" }, add: "Agregar lugar", item: "Lugar {{n}}" },
    schedule: {
      title: "Actividad", date: "Fecha", time: "Hora", description: "Detalle", add: "Agregar actividad", item: "Actividad {{n}}",
      zoneHelp: "Escribe las horas en la zona del evento: {{timeZone}}.", venue: "Lugar (opcional)", noVenue: "Sin lugar",
      startInvalid: "Elige una fecha y una hora válidas para esta actividad.",
      startNotFuture: "Esa hora ya pasó. Elige una futura.",
      outOfRange: "Elige un día dentro de las fechas del evento.",
      endBeforeStart: "El último día no puede ser antes del primero.",
      day: "Día (opcional)"
    },
    extra: { dressCode: "Código de vestimenta", faq: "Preguntas frecuentes", question: "Pregunta", answer: "Respuesta", addFaq: "Agregar pregunta", recommendations: "Recomendaciones", recommendationName: "Nombre", recommendationDescription: "Descripción", recommendationKind: "Tipo", kinds: { lodging: "Hospedaje", transport: "Transporte", other: "Otra" }, listingId: "Proveedor de DOne (opcional)", listingHelp: "Si la recomendación es un proveedor de DOne, elígelo: su enlace pasa por nuestro redirector.", listingNone: "Ninguno", listingSaved: "El proveedor que elegiste antes", listingShown: "Ves {{shown}} de {{total}} proveedores de la ciudad. Busca por nombre o carga más.", listingMore: "Cargar más proveedores", listingFailed: "No pudimos cargar los proveedores. Puedes guardar sin elegir uno.", addRecommendation: "Agregar recomendación", item: "Elemento {{n}}" }
  },
  gallery: {
    processing: "Preparando {{name}}… Aparecerá aquí cuando esté lista.", processingSlow: "{{name}} está tardando más de lo normal. Puedes comprobar de nuevo o eliminarla e intentar con otra foto.", checkAgain: "Comprobar de nuevo", rejected: "No pudimos preparar {{name}}. Elimina esta foto e intenta subir otra.", refreshFailedTitle: "No pudimos actualizar tus fotos",
    title: "Tus fotos", intro: "La primera es la portada. Puedes cambiarla cuando quieras.", dropHint: "Arrastra tus fotos aquí o usa «Agregar fotos».",
    add: "Agregar fotos", cover: "Portada", makeCover: "Usar como portada", delete: "Eliminar",
    emptyBody: "Sube la primera y será la portada de tu invitación.", loadFailedTitle: "No pudimos cargar tus fotos",
    deleteTitle: "¿Eliminar esta foto?", deleteBody: "Se quita de tu invitación y no se puede deshacer.", deleted: "Foto eliminada.", orderSaved: "Orden guardado.",
    photo: "Foto {{n}}"
  },
  documentDrop: {
    zone: "Subir un documento", hint: "Arrastra aquí tu documento o elígelo. PDF, JPG, PNG o WebP, de hasta {{max}} MB.", dropNow: "Suelta para subir.", dropInvalid: "Ese archivo no se puede subir aquí.",
    takePhoto: "Tomar foto del documento", notAFile: "Eso no es un archivo. Si es una imagen de otra página, guárdala en tu equipo y súbela desde ahí.", severalFiles: "Se sube un documento por vez: tomamos el primero.",
    cameraDenied: "No tenemos permiso para usar la cámara. Actívalo en los ajustes del teléfono o elige el archivo.", unreadable: "No pudimos abrir ese archivo. Vuelve a elegirlo.", openSettings: "Abrir ajustes"
  },
  media: {
    title: "Archivos", quota: "{{assets}} de {{maxAssets}} archivos · {{used}} de {{max}} usados", quotaFull: "Llegaste al límite de archivos de esta invitación. Elimina alguno para subir otro.",
    add: "Agregar archivos", addMusic: "Subir música (MP3)", help: "JPG, PNG, WebP, GIF, AVIF, SVG o HEIC, de hasta {{max}} MB cada uno (SVG: hasta {{svgMax}} MB).", helpMusic: "MP3 de hasta {{max}} MB y {{minutes}} minutos.",
    queued: "En espera", uploading: "Subiendo {{name}}…", progressLabel: "Avance de {{name}}", quotaLabel: "Espacio usado", processing: "Preparando {{name}}…", done: "Listo: {{name}}.", retry: "Reintentar", remove: "Quitar de la lista", clear: "Limpiar lista",
    retryNamed: "Reintentar {{name}}", removeNamed: "Quitar de la lista {{name}}", takePhoto: "Tomar foto", openSettings: "Abrir ajustes",
    zone: "Subir archivos", zoneMusic: "Subir música", dropHint: "Arrastra tus archivos aquí o elígelos.", dropHintMusic: "Arrastra tu MP3 aquí o elígelo.", dropNow: "Suelta para subir.", dropInvalid: "Eso no se puede subir aquí.",
    pickProblems: {
      libraryDenied: "No tenemos permiso para ver tus fotos. Actívalo en los ajustes del teléfono y vuelve a intentarlo.", cameraDenied: "No tenemos permiso para usar la cámara. Actívalo en los ajustes del teléfono o elige una foto de la galería.",
      unreadable: "No pudimos abrir esos archivos. Vuelve a elegirlos.", batch: "Se agregan hasta {{max}} archivos por vez. Quedaron {{left}} fuera: elígelos cuando terminen estos.", notAFile: "Eso no es un archivo. Si es una imagen de otra página, guárdala en tu equipo y súbela desde ahí."
    },
    rightsTitle: "Aviso de derechos de autor", rights: "Confirmo que tengo derecho a usar esta música en mi invitación y entiendo que se retirará si recibimos una denuncia de derechos de autor.", rightsRequired: "Acepta el aviso de derechos para subir música.",
    failures: {
      type: "{{name}}: este tipo de archivo no se puede subir aquí.", tooLarge: "{{name}} es demasiado grande. Prueba con una versión más liviana.", quotaAssets: "{{name}}: ya no caben más archivos en esta invitación.",
      quotaBytes: "{{name}} no cabe en el espacio que te queda. Elimina algo o sube un archivo más liviano.", rights: "{{name}}: el aviso de derechos cambió. Léelo y acéptalo otra vez.", invalid: "{{name}} no se pudo leer como archivo válido. Prueba con otro.",
      tooLong: "{{name}} es demasiado largo. Recórtalo e inténtalo de nuevo.", rejected: "No pudimos preparar {{name}}. Quítalo e intenta con otro.", forbidden: "No tienes permiso para subir archivos a esta invitación.",
      network: "{{name}}: se cortó la conexión. Reintenta cuando vuelva.", server: "{{name}}: algo falló de nuestro lado. Reintenta en un momento."
    }
  },
  translations: {
    title: "Idiomas", intro: "Elige en qué idiomas se puede leer tu invitación. Nosotros la traducimos por ti.",
    back: "Volver a idiomas", single: "Tu invitación se lee en un solo idioma. Marca otro y la traducimos por ti.",
    choose: { title: "Idiomas de tu invitación", body: "Tus invitados eligen entre estos idiomas al abrirla." },
    main: {
      label: "Idioma principal", help: "Es el idioma en el que escribes. Los demás se traducen solos a partir de él.", chip: "{{language}} · principal",
      confirm: {
        title: "¿Cambiar el idioma principal a {{language}}?", keep: "Dejarlo como está", action: "Cambiar a {{language}}",
        body: "Cambiarlo no traduce nada. Lo que escribiste se tomará como texto en {{language}} para todos tus invitados, y los demás idiomas se traducirán desde ahí. Hazlo solo si tu invitación ya está escrita en {{language}}; si está en {{from}}, déjalo como está."
      }
    },
    auto: {
      title: "Traducción automática", body: "Cada vez que guardas algo en {{language}}, lo traducimos a los demás idiomas en unos minutos.",
      disabled: "La traducción automática no está disponible ahora. Mientras tanto, tus invitados ven en {{language}} lo que no corrijas a mano.",
      corrected: "Tiene textos que corregiste a mano. Esos no se cambian solos.",
      status: { ORIGINAL: "Idioma original", TRANSLATING: "Traduciendo…", READY: "Traducido", UNAVAILABLE: "Sin traducir por ahora" }
    },
    correct: {
      action: "Corregir traducción", accessible: "Corregir traducción: {{language}}", title: "Corregir {{language}}",
      intro: "Cada campo trae la traducción automática: cambia solo lo que quieras. Si borras un texto, vuelve la traducción automática."
    },
    leave: { title: "¿Salir sin guardar?", body: "Perderás lo que corregiste en {{language}}.", confirm: "Salir sin guardar", stay: "Seguir corrigiendo" },
    progress: "{{done}} de {{total}} textos corregidos a mano", original: "Original: {{text}}",
    fields: { title: "Nombre", subtitle: "Frase de bienvenida", story: "Historia", dressCode: "Código de vestimenta" }, faqItem: "Pregunta {{n}}", scheduleItem: "Actividad {{n}}",
    design: {
      title: "Textos del diseño", intro: "Los títulos, textos y botones que escribiste en el diseño de tu invitación.", loading: "Cargando los textos del diseño…", failed: "No pudimos cargar los textos del diseño. Lo demás se puede traducir y guardar igual.",
      unpublished: "Tu diseño tiene cambios sin publicar. Aquí ves sus textos actuales; tus invitados verán estas traducciones cuando publiques el diseño.",
      blocks: { heading: "Título {{n}}", text: "Texto {{n}}", quote: "Cita {{n}}", button: "Botón {{n}}", rsvpCta: "Botón de confirmar {{n}}", giftsCta: "Botón de regalos {{n}}" }
    }
  },
  customize: { accessible: "Personalizar mi invitación", applyAndOpen: "Usar y personalizar", action: "Personalizar", failed: "No pudimos abrir el editor. Inténtalo de nuevo." },
  templates: {
    title: "Elige el estilo", intro: "Toca uno y míralo al instante con tus datos.", current: "En uso", apply: "Usar este estilo",
    applied: "Listo, tu invitación ahora usa {{name}}.", preserved: "Cambiar de estilo no borra nada de lo que escribiste.", emptyTitle: "Aún no hay estilos para este tipo de evento", emptyBody: "Mientras tanto tu invitación usa el diseño básico. Vuelve en unos días.",
    loadFailedTitle: "No pudimos cargar los estilos", preview: "Vista previa de {{name}}", list: "Estilos disponibles", seeFull: "Verlo a tamaño real"
  },
  preview: {
    title: "Vista previa", intro: "Así ven tu invitación en cada pantalla.", devices: { mobile: "Teléfono", tablet: "Tableta", desktop: "Computadora" }, device: "Tamaño", widerScreen: "Para verla como en una computadora, abre esta pantalla en una pantalla más ancha.", frame: "Vista previa de tu invitación",
    openPublic: "Abrir mi invitación publicada", templateFallback: "Mientras tanto usamos el diseño básico, no el estilo que elegiste.", notPublished: "Aún no está publicada: así la verán cuando la publiques.", changeStyle: "Cambiar estilo", language: "Idioma de la vista previa", designUnpublished: "Tu diseño tiene cambios sin publicar: aquí ves la versión nueva, pero tus invitados todavía ven la anterior.", designNeverPublished: "Tu diseño todavía no está publicado: tus invitados ven el estilo básico de la plantilla.", publishDesign: "Publicar mi diseño"
  },
  publish: {
    title: "Publicar", intro: "Completa lo que falta, publica y comparte el enlace.", ready: "Tu celebración está lista para publicar.", readyBody: "Todo lo necesario está completo. Publícala cuando quieras.", missing: "Antes de publicar, completa:", pending: "Datos pendientes: {{count}}",
    fields: { title: "El nombre de la celebración", subtitle: "La frase de bienvenida", eventDate: "La fecha del evento", venueName: "La ubicación", childName: "El nombre de quien se bautiza", companyName: "El nombre de la empresa", celebrantName: "El nombre de la celebrante", host: "El nombre de: {{role}}", other: "El dato «{{field}}»" },
    place: { withPoint: "Tus invitados verán el mapa del lugar y «Cómo llegar». Quien tenga el enlace de la invitación verá el punto exacto: si es una casa, quita el punto y deja solo la zona o una referencia.", withoutPoint: "Todavía no marcaste el lugar en el mapa. Tus invitados verán solo el nombre y la dirección, y «Cómo llegar» buscará esa dirección en OpenStreetMap. Marca el punto para que lleguen sin dudas.", mark: "Marcar el lugar" },
    goTo: "Completar", publish: "Publicar celebración", publishConfirm: "Tu invitación será visible para cualquiera que tenga el enlace. ¿Publicar ahora?",
    done: { title: "Tu invitación ya está publicada", body: "Comparte el enlace y mañana sabrás quién viene." },
    unpublish: "Despublicar", unpublishConfirm: "El sitio dejará de verse hasta que lo publiques otra vez. El enlace no cambia.", reasonLabel: "Motivo (opcional)",
    archive: "Archivar", archiveConfirm: "Archivar es definitivo: la celebración ya no se podrá publicar ni editar.", more: "Más opciones",
    status: { DRAFT: "Borrador: solo tú la ves.", PUBLISHED: "Publicada: cualquiera con el enlace la ve.", ARCHIVED: "Archivada." },
    live: { PUBLISHING: "Publicando… Tu invitación estará visible en unos segundos. Te avisamos aquí cuando esté lista para compartir.", UNPUBLISHING: "Retirando tu invitación… Puede seguir visible unos segundos.", HIDDEN: "Tu invitación está oculta por una decisión de moderación: tus invitados no pueden verla.", slow: "Está tardando más de lo normal. Puedes salir de esta pantalla; si en unos minutos sigue igual, escríbenos.", unknown: "No pudimos comprobar si tu invitación ya está visible. Antes de compartir el enlace, vuelve a intentarlo." },
    searchIndexing: { label: "Mostrar en buscadores", on: "Google y otros buscadores pueden mostrar tu invitación y la incluimos en el mapa del sitio.", off: "Solo la ve quien tiene el enlace: le pedimos a los buscadores que no la muestren." },
    share: "Comparte el enlace", link: "Enlace público", copy: "Copiar enlace", copied: "Enlace copiado.", whatsappPreview: "Así se verá en WhatsApp"
  },
  settings: {
    title: "Configuración", intro: "Idiomas y fecha límite de tu celebración.", general: "Idiomas", saved: "Configuración guardada.", languages: "Idiomas del sitio", defaultLanguage: "Idioma principal", timeZone: "Zona horaria", currency: "Moneda", more: "Más opciones", format: "Hora y moneda", formatHelp: "Ya vienen con lo habitual de tu zona. Cámbialas solo si tu celebración es en otro lugar.",
    deadline: { label: "Fecha límite para confirmar", date: "Fecha", time: "Hora", help: "Escribe la fecha y la hora en la zona del evento: {{timeZone}}.", none: "Sin fecha límite: tus invitados responden cuando quieran.", clear: "Quitar fecha límite",
      past: "Esa fecha ya pasó: tus invitados ya no podrán responder ni cambiar su respuesta.", effect: "Tus invitados podrán responder hasta el {{date}} ({{zone}})." }
  },
  settingsExtra: {
    eventType: { label: "Tipo de celebración", help: "Cambiarlo cambia los anfitriones y los datos que se piden para publicar. Tu contenido se conserva.", locked: "El tipo solo se puede cambiar mientras la celebración es un borrador.", save: "Cambiar tipo" },
    team: { title: "Equipo", help: "Personas con acceso a esta celebración. Un coanfitrión puede editar; quien tiene solo lectura únicamente consulta.", empty: "Por ahora solo tú tienes acceso.",
      roles: { CO_HOST: "Coanfitrión", VIEWER: "Solo lectura" }, userId: "Identificador de la persona (UUID)", role: "Permiso", add: "Dar acceso", remove: "Quitar acceso", removeTitle: "Quitar acceso", removeBody: "Esta persona dejará de ver tu celebración.", added: "Acceso guardado.", removed: "Acceso quitado." },
    audit: { title: "Historial de cambios", empty: "Todavía no hay cambios registrados.", item: "{{action}} · {{at}}",
      actions: { CREATED: "Creaste la celebración", TYPE_ASSIGNED: "Cambió el tipo de celebración", CONFIGURED: "Se actualizó el contenido", SETTINGS_UPDATED: "Se actualizó la configuración", PUBLISHED: "Se publicó", UNPUBLISHED: "Se despublicó", ARCHIVED: "Se archivó", TEMPLATE_SELECTED: "Se eligió una plantilla", other: "Cambio en la celebración" } }
  },
  modes: {
    title: "Modos de control", intro: "Elige qué se aprueba solo y qué pasa por ti.", help: "Puedes cambiarlo cuando quieras.",
    nonRetroactive: "El cambio aplica a lo nuevo. Lo que ya espera tu respuesta sigue esperando.",
    values: { AUTO_ACCEPT: "Automático", RESTRICTED: "Con mi revisión" }, current: "Ahora: {{value}}",
    confirmTitle: "Cambiar a «{{value}}»", confirm: "Sí, cambiar", change: "Cambiar a «{{value}}»",
    switches: {
      giftReservationMode: { label: "Reservas de regalos", AUTO_ACCEPT: "Cuando un invitado reserve un regalo, quedará comprometido al instante y nadie más podrá elegirlo.", RESTRICTED: "Cada reserva te llegará a Reservas y el regalo quedará apartado hasta que la apruebes o rechaces." },
      unregisteredRsvpMode: { label: "Confirmaciones de personas sin invitación", AUTO_ACCEPT: "Cualquier persona con el enlace podrá confirmar su asistencia sin estar en tu lista.", RESTRICTED: "Solo podrán confirmar las personas de tu lista de invitados." },
      extraCompanionMode: { label: "Acompañantes de más", AUTO_ACCEPT: "Si un invitado pide más acompañantes de los que le diste, se aprobarán solos.", RESTRICTED: "Los acompañantes de más quedarán pendientes hasta que los apruebes." },
      externalGiftMode: { label: "Regalos de tienda", AUTO_ACCEPT: "Los regalos de tienda que se propongan aparecerán en la lista sin revisión.", RESTRICTED: "Los regalos de tienda que se propongan esperarán tu aprobación antes de aparecer." }
    },
    saved: "Modo actualizado.",
    partnerPriority: { enable: "Activar", disable: "Desactivar", label: "Primero los aliados", help: "Los regalos de proveedores verificados van primero mientras no ordenes tu lista, y al escribir un regalo tuyo te sugerimos parecidos de aliados. Nunca te frena.", on: "Activado", off: "Desactivado" }
  },
  profile: {
    title: "Perfil", intro: "Tu cuenta y cómo se ve la app en este dispositivo.",
    identityLabel: "Tu cuenta", nameMissing: "Sin nombre", verified: "Correo verificado", unverified: "Correo sin verificar",
    verify: "Verificar correo", verifyDone: "Listo, tu correo está verificado.",
    loadError: "No pudimos cargar los datos de tu cuenta. Igual puedes cambiar tus ajustes.",
    sections: { account: "Cuenta", preferences: "Preferencias", celebrations: "Celebraciones", help: "Ayuda y legal" },
    rows: {
      details: "Datos personales", detailsHint: "Nombre, apellido, celular y ciudad",
      password: "Contraseña", passwordHint: "Cámbiala cuando quieras",
      devices: "Dispositivos de confianza", devicesHint: "Dónde entras sin código de verificación",
      organizations: "Equipo y organizaciones", invitations: "Invitaciones a equipos",
      deleteAccount: "Eliminar cuenta",
      appearance: "Apariencia", language: "Idioma de la app",
      channels: "Avisos por canal", channelsHint: "Qué avisos te llegan y por dónde",
      inbox: "Bandeja de avisos", unread_one: "{{count}} aviso sin leer", unread_other: "{{count}} avisos sin leer", push: "Notificaciones en este dispositivo",
      celebrations: "Mis celebraciones", settings: "Ajustes de la celebración", settingsHint: "Idiomas, fecha límite, equipo e historial",
      modes: "Modos de control", publish: "Publicar invitación",
      noCelebration: "Abre una celebración para ver sus ajustes, avisos y modos.",
      terms: "Términos y condiciones", privacy: "Política de privacidad", contact: "Escríbenos"
    },
    signOut: "Cerrar sesión", version: "DOne {{version}}", versionBuild: "DOne {{version}} ({{build}})",
    back: "Volver al perfil",
    details: {
      title: "Datos personales", intro: "Así te ven tu equipo y los proveedores con los que hablas. Tu correo no se cambia desde aquí.",
      email: "Correo", givenName: "Nombre", familyName: "Apellido", phone: "Celular", phoneHelp: "Lo usamos para avisos importantes.", city: "Ciudad", country: "País",
      save: "Guardar cambios", saving: "Guardando…", saved: "Guardamos tus datos.", unchanged: "No hay cambios para guardar.",
      tooLong: "Admite hasta {{max}} caracteres.", invalidPhone: "Revisa el celular: faltan o sobran dígitos.",
      invalid: "Revisa el campo «{{field}}»: no pudimos guardarlo así."
    },
    password: {
      title: "Contraseña", intro: "Al cambiarla cerramos tu sesión en los demás dispositivos y olvidamos los dispositivos de confianza. Aquí sigues dentro.",
      current: "Contraseña actual", next: "Contraseña nueva", confirm: "Repite la contraseña nueva",
      save: "Cambiar contraseña", saving: "Cambiando…", saved: "Listo, tu contraseña cambió.",
      wrongCurrent: "La contraseña actual no es correcta.", forgot: "¿No la recuerdas? Recupérala por correo"
    },
    devices: {
      title: "Dispositivos de confianza", intro: "En estos dispositivos entras sin el código que te enviamos por correo. Quita los que ya no uses: la próxima vez te pediremos el código.",
      empty: "No tienes dispositivos de confianza. Cuando entres desde uno nuevo, marca «Recordar este dispositivo».",
      emptyTitle: "Aún no recuerdas ningún dispositivo", emptyBody: "La próxima vez que entres desde un teléfono o una computadora nueva, deja marcado «Recordar este dispositivo» y aparecerá aquí. Así no te pediremos el código en ese dispositivo.",
      thisNotRemembered: "Este dispositivo no está recordado: la próxima vez que entres aquí te pediremos el código.",
      unnamed: "Dispositivo sin nombre", current: "Este dispositivo", lastUsed: "Último uso: {{date}}", expires: "Vence: {{date}}", listLabel: "Tus dispositivos de confianza",
      confirmTitle: "¿Quitar {{name}}?", confirmBody: "La próxima vez que entres desde ese dispositivo te pediremos el código.", confirmCurrentBody: "Es el dispositivo que usas ahora. Sigues dentro, pero la próxima vez que entres aquí te pediremos el código.",
      remove: "Quitar", removeLabel: "Quitar {{name}}", removeAll: "Quitar todos", removing: "Quitando…",
      removed: "Quitamos el dispositivo.", removedAll: "Quitamos todos los dispositivos.",
      confirmAllTitle: "¿Quitar todos los dispositivos?", confirmAllBody: "En cada uno te pediremos el código la próxima vez que entres. Tu sesión actual sigue abierta."
    },
    deleteAccount: {
      title: "Eliminar cuenta", intro: "Borramos tu cuenta y todo lo que es tuyo: celebraciones, invitados, fotos, listas de regalos y las organizaciones que creaste. No se puede deshacer.",
      password: "Escribe tu contraseña para confirmar", confirm: "Eliminar mi cuenta para siempre", deleting: "Eliminando…",
      wrongPassword: "La contraseña no es correcta.", lastAdmin: "Eres la última persona administradora: nombra a otra antes de eliminar tu cuenta.",
      dialogTitle: "¿Eliminar tu cuenta?", dialogBody: "Esta acción borra tus datos en todos nuestros servicios y cierra tu sesión en todos tus dispositivos."
    }
  }
} as const;
