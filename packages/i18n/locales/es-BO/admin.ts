/** Platform administration (F14, screens E1–E12). */
export const adminEsBO = {
  title: "Administración de la plataforma",
  denied: "Acceso denegado: esta área es solo para administradores de la plataforma.",
  nav: { label: "Módulos de administración", dashboard: "Resumen", templates: "Plantillas", eventTypes: "Tipos de evento", categories: "Categorías", giftIdeas: "Ideas de regalo", geography: "Geografía", reports: "Denuncias", verification: "Verificación", moderation: "Moderación", products: "Productos", users: "Usuarios", organizations: "Organizaciones", partners: "Partners", metrics: "Métricas", operations: "Operación", account: "Perfil" },
  dest: { review: "Revisión", catalog: "Catálogo", people: "Personas", operation: "Operación", profile: "Perfil" },
  account: {
    group: "Administración", operationsHint: "Si algo no responde, lo ves aquí primero.", detailsIntro: "Tu nombre, celular y ciudad. Tu correo no se cambia desde aquí.", deleteIntro: "Borramos tu cuenta y tus datos en todos nuestros servicios. Si eres la última persona administradora, primero nombra a otra. No se puede deshacer."
  },
  unavailable: "Este módulo usa la API de {{service}}, que todavía no está disponible. Cuando se publique, verás aquí sus datos.",
  sample: { title: "Ana y Luis", story: "Nos conocimos en La Paz y hoy celebramos con quienes queremos.", venue: "Hacienda El Prado", dressCode: "Formal", question: "¿Hay estacionamiento?", answer: "Sí, en el mismo lugar.", ceremony: "Ceremonia", party: "Fiesta" },
  saved: "Guardado.",
  reportRow: { invitation: "Invitación /c/{{slug}} · {{when}}" },
  roles: { ADMIN: "Administrador", HOST: "Anfitrión", PLANNER: "Organizador", PROVIDER: "Proveedor" },
  dashboard: { activityTitle: "Actividad", title: "Resumen", intro: "Cómo va la plataforma hoy.", templatesDown: "Las plantillas no responden por ahora. El resto del resumen sigue disponible.", more: "Otras acciones", less: "Ocultar", showMore: "Ver más ({{count}} restantes)", eventTypes: "Tipos de evento activos", templates: "Plantillas publicadas", drafts: "Plantillas en borrador", count: "{{label}}: {{count}}",
    platform: "Plataforma", providersTitle: "Proveedores y ofertas", accountsTitle: "Cuentas y organizaciones",
    statuses: { DRAFT: "Borrador", PENDING_VERIFICATION: "En verificación", VERIFIED: "Verificado", SUSPENDED: "Suspendido", REJECTED: "Rechazado" },
    listingsPublished: "Ofertas publicadas", leadsValid: "Leads válidos", leadsInvalid: "Leads descartados", leadsRecent: "Leads válidos (30 días)", quotes: "Cotizaciones", bookings: "Reservas confirmadas",
    users: "Cuentas", usersByRole: "Cuentas con el rol de {{role}}", organizations: "Organizaciones" },
  templates: {
    designReadOnly: "Esta plantilla es un documento de diseño v2. El editor de diseños llega en una fase posterior: aquí puedes verla, publicarla o archivarla.", designSummary: "Tipografía de titulares: {{heading}}. Texto: {{body}}. Páginas: {{pages}}.",
    title: "Plantillas de invitación", intro: "Los diseños que los anfitriones eligen para su invitación.", new: "Nueva plantilla", edit: "Editar {{name}}", name: "Nombre", description: "Descripción", tags: "Tipos de evento", tagsHelp: "Marca los tipos de evento para los que se ofrece esta plantilla.", tagsEmpty: "Todavía no hay tipos de evento con etiquetas de plantilla. Agrégalas en «Tipos de evento».",
    layout: "Layout", layouts: { classic: "Clásico", minimal: "Minimalista", editorial: "Editorial", festive: "Festivo", corporate: "Corporativo" },
    palette: "Paleta", colors: { canvas: "Fondo", surface: "Superficie", text: "Texto", accent: "Acento", muted: "Secundario" }, colorHelp: "Elige el color o escribe su código, por ejemplo #865E36.", colorInvalid: "Escribe un código de color de 3 o 6 cifras, por ejemplo #865E36.", colorPick: "Elegir el color: {{name}}", colorOther: "Otro color para {{name}}", coloursInvalid: "Revisa el código de estos colores antes de guardar: {{names}}.", swatchesHelp: "Toca un color para usarlo. También puedes escribir su código.", swatches: { ivory: "Marfil", white: "Blanco", charcoal: "Carbón", cocoa: "Cacao", terracotta: "Terracota", gold: "Dorado", sage: "Salvia", navy: "Azul noche", blush: "Rosa empolvado", burgundy: "Borgoña" },
    headingFont: "Tipografía de títulos", bodyFont: "Tipografía de texto", fontKinds: { serif: "{{name}} · con serifa", sans: "{{name}} · sin serifa", mono: "{{name}} · de máquina de escribir", current: "{{name}} · la que tiene ahora" }, sectionStyle: "Estilo de secciones", styles: { plain: "Simple", cards: "Tarjetas", bands: "Bandas" },
    sectionOrder: "Secciones y orden", include: "Incluir {{section}}",
    publish: "Publicar", archive: "Archivar", archiveConfirm: "Archivar es definitivo: la plantilla deja de ofrecerse.",
    status: { DRAFT: "Borrador", PUBLISHED: "Publicado", ARCHIVED: "Archivado" }, version: "Versión {{version}}", preview: "Vista previa"
  },
  eventTypes: {
    title: "Tipos de evento", intro: "Las celebraciones que un anfitrión puede crear.", new: "Nuevo tipo de evento", edit: "Editar {{code}}", code: "Código", codeHelp: "En mayúsculas y guiones bajos, por ejemplo GRADUACION.",
    status: "Estado", statuses: { ACTIVE: "Activo", RETIRED: "Retirado" }, defaultLocale: "Idioma por defecto",
    hostRoles: "Roles de anfitrión", hostRolesHelp: "Escribe un rol, por ejemplo GRADUATE, y toca «Agregar». Abajo escribes cómo se llama en cada idioma.", add: "Agregar", addTo: "Agregar a {{list}}", addNamed: "Agregar {{name}}", removeNamed: "Quitar {{name}}", inUse: "Ya las usan las plantillas:", listed: "{{list}}: en la lista", sections: "Secciones habilitadas",
    requiredFields: "Campos obligatorios para publicar", requiredFieldsHelp: "Marca lo que el anfitrión debe completar antes de publicar.", fields: { title: "Título", eventDate: "Fecha", venueName: "Lugar", childName: "Nombre del niño o la niña", companyName: "Nombre de la empresa", host: "Nombre de: {{role}}" },
    templateTags: "Etiquetas de plantillas compatibles", templateTagsHelp: "Elige una de las que ya usan las plantillas o escribe una nueva y toca «Agregar». Las plantillas con alguna de estas etiquetas se ofrecen para este tipo de evento.", translations: "Traducciones", name: "Nombre en {{language}}", description: "Descripción en {{language}}", roleLabel: "{{role}} en {{language}}",
    problems: { code: "El código va en mayúsculas y guiones bajos, de 2 a 40 caracteres, y empieza con una letra.", roles: "Indica al menos un rol de anfitrión.", sections: "Elige al menos una sección.", tags: "Indica al menos una etiqueta de plantilla compatible.", name: "Escribe el nombre en el idioma por defecto." },
    save: "Guardar tipo de evento", savedHelp: "Ya se puede usar en celebraciones nuevas, sin desplegar."
  },
  errors: { state: { network: "Sin conexión por ahora", unavailable: "Estamos en mantenimiento", server: "Algo falló de nuestro lado" }, code: { CATEGORY_TYPE_IN_USE: "La categoría tiene ofertas del otro tipo. Muévelas a otra categoría y vuelve a intentarlo.", GIFT_IDEA_CATEGORY_INVALID: "Alguna categoría ya no existe o solo acepta servicios. Quítala y guarda otra vez.", GIFT_IDEA_EVENT_TYPE_INVALID: "Algún evento ya no existe o está retirado. Quítalo y guarda otra vez.", OWN_CATEGORY_NOT_FOUND: "Ese texto ya no está en la lista. Recárgala.", INVALID_PARENT: "Esa ubicación superior no encaja: una ciudad cuelga de una región o país, y una región, de un país.", INVALID_TRANSITION: "El estado de este elemento ya cambió y esa acción no aplica. Recarga la lista.", OUTSIDE_AVAILABILITY: "Esa hora queda fuera del horario de atención. Elige una hora dentro del horario del proveedor.", CODE_TAKEN: "Ese código ya existe. Elige otro.", LISTING_HIDDEN: "Este producto está oculto y no se puede destacar. Muéstralo primero.", LISTING_ALREADY_HIDDEN: "Este producto ya está oculto con otro motivo. Recarga la lista para ver el estado actual.", MODERATION_PRODUCT_ONLY: "Solo los productos se moderan aquí; los servicios no.", FEATURED_PRODUCT_ONLY: "Solo un producto se puede destacar.", REASON_REQUIRED: "Escribe el motivo: es obligatorio.", REASON_TOO_LONG: "El motivo es demasiado largo: máximo 500 caracteres.", INVALID_REASON: "El motivo no puede tener saltos de línea ni caracteres de control.", INVALID_CURSOR: "La página que pediste ya no es válida. Recarga la lista.", INVALID_QUERY: "Algún filtro no es válido. Quita los filtros e inténtalo de nuevo." }, unauthorized: "Tu sesión terminó. Vuelve a iniciar sesión.", forbidden: "Tu cuenta no tiene permiso para esta operación.", notFound: "No encontramos lo que buscas: puede que ya no exista. Recarga la lista.", conflict: "Otra persona ya resolvió este elemento. Recarga la lista para ver el estado actual.", invalid: "El servidor rechazó los datos. Revísalos e inténtalo de nuevo.", generic: "No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo.", network: "No hay conexión con el servidor. Revisa tu internet y reintenta.", rateLimited: "Demasiadas peticiones seguidas. Espera {{seconds}} segundos y reintenta.", rateLimitedNoWait: "Demasiadas peticiones seguidas. Espera un momento y reintenta.", unavailable: "El servicio no está disponible por ahora. Reintenta en unos minutos.", server: "El servidor tuvo un problema. Reintenta en unos minutos.", transition: "El estado del proveedor ya cambió y esa acción no aplica. Recarga la lista.", notOwner: "Solo el titular o un administrador puede hacer esto.", planAdmin: "Solo un administrador puede cambiar el plan.", storage: "El almacenamiento no está activo en este entorno.", other: "No se pudo completar la acción." },
  common: { search: "Buscar", noMatches: "Nada coincide con lo que buscas.", codeFixed: "El código identifica el registro y no se cambia.", allClearTitle: "Todo al día", emptyTitle: "Nada por aquí", reason: "Motivo", reasonRequired: "Escribe el motivo: queda registrado y lo ve el proveedor.", reasonOn: "Motivo: {{reason}}", reasonTooLong: "El motivo puede tener hasta {{max}} caracteres.", reasonTooShort: "El motivo necesita al menos {{min}} caracteres.", filter: "Mostrar", nameIn: { "es-BO": "Nombre en español", "en-US": "Nombre en inglés" }, nameRequired: "Escribe al menos un nombre.", code: "Código", codeHelp: "Mayúsculas, números y guiones bajos, por ejemplo FOTOGRAFIA.", codeInvalid: "Usa de 2 a 40 caracteres: mayúsculas, números o guion bajo, empezando con una letra.", state: "Estado", active: "Activo", inactive: "Inactivo", save: "Guardar", close: "Cerrar", editItem: "Editar {{name}}" },
  categories: { type: "¿Qué se ofrece aquí?", types: { PRODUCT: "Productos", SERVICE: "Servicios", BOTH: "Productos y servicios" }, stranded: { products_one: "No puede quedar solo para servicios: tiene {{count}} producto. Muévelo a otra categoría primero.", products_other: "No puede quedar solo para servicios: tiene {{count}} productos. Muévelos a otra categoría primero.", services_one: "No puede quedar solo para productos: tiene {{count}} servicio. Muévelo a otra categoría primero.", services_other: "No puede quedar solo para productos: tiene {{count}} servicios. Muévelos a otra categoría primero." }, strandedNone: "Ninguno está publicado.", strandedPublished_one: "{{count}} está publicado.", strandedPublished_other: "{{count}} están publicados.", count_one: "{{count}} categoría", count_other: "{{count}} categorías", title: "Categorías de proveedor", intro: "Con estas categorías se ordenan los proveedores.", new: "Nueva categoría", edit: "Editar {{code}}", list: "Categorías existentes", empty: "Todavía no hay categorías. Crea la primera con el formulario." },
  giftIdeas: {
    title: "Ideas de regalo", intro: "Atajos para armar la lista de regalos. Son sugerencias: cada anfitrión puede escribir la suya.", new: "Nueva idea", empty: "Todavía no hay ideas. Crea la primera con «Nueva idea».",
    count_one: "{{count}} idea", count_other: "{{count}} ideas", tabIdeas: "Ideas", tabQueue: "Escritas por anfitriones", tabQueueCount: "Escritas por anfitriones ({{count}})",
    everyEvent: "Todos los eventos", eventCount_one: "{{count}} evento", eventCount_other: "{{count}} eventos", products_one: "{{count}} producto", products_other: "{{count}} productos", noEnglish: "Sin nombre en inglés",
    check: "Falta corregir algo. Revisa los campos marcados.", nameRequired: "Escribe el nombre en español.", nameTooLong: "Cada nombre admite hasta 80 caracteres.",
    events: "¿En qué eventos se sugiere?", eventsHelp: "Sin marcar ninguno, se sugiere en todos.", categories: "Categorías de productos", categoriesHelp: "Los proveedores de estas categorías pueden marcar sus productos con esta idea.",
    price: "Precio de referencia en Bs (opcional)", priceHelp: "Solo orienta; no limita nada.", priceInvalid: "Escribe un monto mayor que cero, por ejemplo 150.50.",
    order: "Orden (opcional)", orderHelp: "El número menor va primero. Si lo dejas vacío al crearla, va al final.", orderInvalid: "Escribe un número entre 1 y 32000.",
    inactiveNote: "Inactiva deja de sugerirse. Los regalos y productos que ya la tienen la conservan.",
    nameTaken: "Ya existe la idea «{{name}}». Edítala o usa otro nombre.", nameTakenInactive: "Ya existe la idea «{{name}}», pero está inactiva. Actívala o usa otro nombre.",
    categoryInUse_one: "No se puede quitar «{{category}}»: {{count}} producto usa esta idea y quedaría incompleto.", categoryInUse_other: "No se puede quitar «{{category}}»: {{count}} productos usan esta idea y quedarían incompletos.",
    conflict: "Otra persona cambió esta idea mientras la editabas. Actualizamos los datos y conservamos lo que escribiste: revísalo y guarda otra vez.",
    queue: {
      intro: "Lo que escriben los anfitriones cuando eligen «Otro». Conviértelo en idea con un toque. No mostramos de quién es ni de qué celebración.", used_one: "En {{count}} celebración", used_other: "En {{count}} celebraciones",
      convert: "Convertir", convertFor: "Convertir en idea: {{name}}", dismiss: "Descartar", dismissFor: "Descartar: {{name}}",
      inactive: "Ya existe la idea «{{name}}», pero está inactiva y nadie la ve. Si la activas, la usamos para este texto.", activate: "Activarla y usarla", activated: "«{{name}}» está activa otra vez y se usa para este texto.", 
      converted: "«{{name}}» ya es una idea y se sugiere en todos los eventos.", linked: "Ya había una idea llamada «{{name}}». La usamos y no creamos otra.", complete: "Completar la idea", dismissed: "Descartaste «{{name}}».", undo: "Deshacer",
      empty: "No hay categorías nuevas por revisar.",
      withheld_one: "{{count}} texto no se muestra: lo escribió una sola persona o trae un contacto, y podría identificar a alguien.", withheld_other: "{{count}} textos no se muestran: los escribió una sola persona o traen un contacto, y podrían identificar a alguien."
    }
  },
  geography: { markOnMap: "Marcar en el mapa", markOnMapHelp: "Busca la ciudad o mueve el mapa hasta el centro de la ciudad; también puedes escribir la latitud y la longitud.", count_one: "{{count}} ubicación", count_other: "{{count}} ubicaciones", parentChoose: "Elige una ubicación", inside: "en {{parent}}", title: "Geografía", intro: "Países, regiones y ciudades donde hay proveedores.", new: "Nueva ubicación", edit: "Editar {{code}}", list: "Países, regiones y ciudades", empty: "Todavía no hay ubicaciones. Crea la primera con «Nueva ubicación».", kind: "Tipo", kinds: { COUNTRY: "País", REGION: "Región", CITY: "Ciudad" }, parent: "Pertenece a", parentHelp: "Una ciudad cuelga de una región o país; una región, de un país.", parentRequired: "Indica a qué ubicación pertenece.", codeHelpCity: "Ciudades: minúsculas, números y guiones, por ejemplo santa-cruz. Países y regiones: mayúsculas.", codeInvalidCity: "Usa de 2 a 40 caracteres en minúsculas, números o guiones, empezando con una letra.", latitude: "Latitud", longitude: "Longitud", coordsRequired: "Una ciudad nueva necesita latitud y longitud válidas.", coordsHelp: "Usa punto o coma para los decimales. En Bolivia los dos números llevan signo menos, por ejemplo -17,7833 y -63,1821.", countryReadOnly: "El país no se puede modificar." },
  verification: {
    title: "Verificación", intro: "Quienes piden salir en el directorio. Lo pendiente va primero.", statuses: { PENDING: "Pendientes", VERIFIED: "Verificados", REJECTED: "Rechazados", SUSPENDED: "Suspendidos" },
    state: { PENDING: "Pendiente", VERIFIED: "Verificado", REJECTED: "Rechazado", SUSPENDED: "Suspendido" }, submitted: "Enviado el {{when}}", verify: "Verificar", reject: "Rechazar", suspend: "Suspender",
    verifyNamed: "Verificar a {{name}}", rejectNamed: "Rechazar a {{name}}", suspendNamed: "Suspender a {{name}}",
    rejectTitle: "Rechazar a {{name}}", rejectBody: "El proveedor no aparecerá en el buscador. Escribe el motivo para que pueda corregir su solicitud.",
    suspendTitle: "Suspender a {{name}}", suspendBody: "El proveedor deja de aparecer en el buscador y no recibe nuevos leads. Hoy la plataforma no permite reactivarlo: confirma solo si estás seguro.", noActionRejected: "Esperando que el proveedor corrija su ficha y la reenvíe.", noActionSuspended: "Suspendido. La plataforma aún no permite reactivar proveedores.",
    empty: "No hay proveedores en estado «{{status}}».", done: "Proveedor actualizado."
  },
  moderation: {
    title: "Moderación", intro: "Páginas y regalos que propone la gente, antes de que se vean.", statuses: { PENDING: "Pendientes", APPROVED: "Aprobados", REJECTED: "Rechazados" }, state: { PENDING: "Pendiente", APPROVED: "Aprobado", REJECTED: "Rechazado" }, kinds: { MICROSITE: "Página de proveedor", EXTERNAL_GIFT: "Regalo externo" },
    empty: "No hay propuestas en estado «{{status}}».", done: "Decisión registrada.", open: "Abrir {{name}}", approveNamed: "Aprobar {{name}}", rejectNamed: "Rechazar {{name}}",
    approve: "Aprobar", reject: "Rechazar", rejectTitle: "Rechazar {{name}}", rejectBody: "Quien lo propuso verá el motivo. Escríbelo con claridad."
  },
  products: {
    title: "Productos", intro: "Productos nuevos y ocultos. Si uno incumple las reglas, ocúltalo y su dueño verá el motivo.",
    views: { label: "Vista de productos", RECENT: "Recientes", HIDDEN: "Ocultos" },
    filters: { label: "Filtros de productos", toggle: "Filtros", toggleActive: "Filtros ({{count}})", days: "Publicados en los últimos", daysOption_one: "{{count}} día", daysOption_other: "{{count}} días", category: "Categoría", all: "Todas", featured: "Destacado", allFeatured: "Todos", featuredOn: "Destacados", featuredOff: "Sin destacar", completeness: "Ficha", provider: "Proveedor", providerHelp: "Escribe el nombre, la razón social o el NIT y elige al proveedor de la lista.", providerSearch: "Buscar proveedor", providerResults: "Proveedores encontrados", providerNone: "Ningún proveedor coincide con «{{query}}».", providerPick: "Ver los productos de {{name}}", providerChosen: "Solo productos de {{name}}", providerRemove: "Ver todos los proveedores", clear: "Quitar filtros" },
    completeness: { COMPLETE: "Ficha completa", INCOMPLETE: "Ficha incompleta", HIDDEN_BY_ADMIN: "Oculto" },
    empty: { RECENT: "No hay productos publicados en los últimos {{days}} días con estos filtros.", HIDDEN: "No hay productos ocultos con estos filtros." },
    row: { provider: "Proveedor: {{name}}", noPrice: "Sin precio", published: "Publicado el {{when}}", unpublished: "Sin publicar", featured: "Destacado", ownCatalog: "Catálogo propio", noReason: "Sin motivo registrado.", hiddenOn: "Oculto el {{when}}", featuredNamed: "Destacar {{name}}", featuredHint: "Preparado y apagado por defecto. No tiene cobro.", featuredHidden: "Un producto oculto no se puede destacar. Muéstralo primero." },
    actions: { hide: "Ocultar", show: "Mostrar", hideNamed: "Ocultar {{name}}", showNamed: "Mostrar {{name}}" },
    hide: { title: "Ocultar {{name}}", body: "El producto deja de recomendarse y de aceptarse como regalo, se despublica y pierde el destacado. Su dueño verá el motivo en su portal. Puedes mostrarlo de nuevo cuando quieras." },
    done: { hidden: "Producto oculto. Su dueño verá el motivo.", shown: "Se quitó el ocultamiento. El producto recupera la publicación que tenía antes y solo se muestra si su ficha está completa y su proveedor está verificado. No vuelve a estar destacado.", featuredOn: "Producto destacado.", featuredOff: "Producto sin destacar.", replayed: "Ya estaba así: no hubo cambios." },
    more: "Ver más"
  },
  users: { title: "Usuarios y roles", intro: "Busca una cuenta y dale el rol que necesita.", search: "Buscar usuario", searchHelp: "Por correo electrónico. Déjalo vacío para ver todos.", searchAction: "Buscar", empty: "No hay usuarios que coincidan.", noRoles: "Sin roles", statuses: { ACTIVE: "Activo", SUSPENDED: "Suspendido" }, grant: "Dar el rol de {{role}}", grantNamed: "Dar el rol de {{role}} a {{email}}", grantTitle: "¿Dar el rol de {{role}} a {{email}}?", grantBody: "El rol se aplica en su próximo inicio de sesión y no se puede quitar desde aquí. El cambio queda registrado.", granted: "Rol otorgado.", hasRole: "Ya tiene el rol de {{role}}.", page: "Página {{page}} de {{pages}}", prev: "Anterior", next: "Siguiente", total: "{{count}} cuentas" },
  organizations: { title: "Organizaciones", intro: "Quién está detrás de cada organización.", empty: "Todavía no hay organizaciones registradas.", owner: "Responsable: {{email}}", members: "Miembros: {{count}}", member: "{{email}} · {{role}}", memberRoles: { HOST: "Anfitrión", PLANNER: "Organizador" }, noEmail: "Cuenta sin correo", ownerMissing: "Responsable no encontrado en la lista" },
  metrics: {
    title: "Solicitudes por periodo", intro: "Cuántas solicitudes generó cada partner y categoría.", groupBy: "Agrupar por", groups: { partner: "Partner", category: "Categoría" }, from: "Desde", to: "Hasta", dateHelp: "Los días se cuentan en UTC.", invalidRange: "Revisa las fechas: «Desde» no puede ser posterior a «Hasta».",
    empty: "No hay leads en este periodo.", total: "Leads en el periodo: {{count}}", columns: { name: "Nombre", leads: "Leads", quotes: "Cotiz.", bookings: "Reserv." }
  },
  leadReport: {
    title: "Reporte de leads para cobro", intro: "Leads del mes por proveedor, producto y botón. Válidos, no válidos por motivo y total cobrable según el modelo de cobro. Sin datos personales.", month: "Mes", provider: "Proveedor", allProviders: "Todos los proveedores", download: "Descargar CSV", downloading: "Preparando el CSV…",
    downloaded: "Descargamos {{name}}.", shared: "Compartimos {{name}}.", downloadFailed: "No pudimos preparar el CSV. Reintenta.", fileName: "leads-{{month}}.csv",
    row: "{{product}} · {{button}}", rowFigures: "{{valid}} válidos · {{invalid}} no válidos",
    valid: "Válidos", invalid: "No válidos", billable: "Cobrables", billingModel: { CPC: "CPC (por clic)", CPA: "CPA", FLAT: "Tarifa fija", COMMISSION: "Comisión" },
    notPerClick: "No se cobra por clic ({{model}})", cap: "Tope: {{cap}} (informativo)", noCap: "Sin tope",
    invalidReason: { dup: "Duplicado (mismo visitante en 24 h)", bot: "Bot descartado", PREVIEW: "Vista previa", NOT_ELIGIBLE: "Producto no elegible", PROVIDER_SELF: "Clic del propio proveedor", HOST_OR_PLANNER: "Anfitrión u organizador", OTHER: "Otros motivos" },
    emptyTitle: "Sin leads en este mes", empty: "No hubo clics registrados para este mes y este filtro.", unknownProduct: "Producto sin título", tz: "Cada proveedor cuenta el mes en su propia zona horaria.", rowsTitle: "Detalle por producto y botón"
  },
  operations: {
    title: "Estado operativo", intro: "Si algo no responde, lo ves aquí primero.", services: "Servicios", allUpTitle: "Todo funciona", allUpBody: "Los servicios responden con normalidad.", someDownTitle: "Algo no responde", someDownBody: "Revisa los servicios marcados; el resto sigue disponible.", healthy: "Disponible", down: "No responde", service: "{{name}}: {{state}}", serviceNames: { celebrations: "Invitaciones y páginas públicas", media: "Plantillas, fotos y música" },
    replay: "Reconstruir sitios públicos", replayConfirm: "Se rehacen desde el historial. Los sitios siguen disponibles.",
    replayDone: "Listo: {{count}} eventos aplicados.", grafana: "Abrir Grafana", rabbit: "Abrir RabbitMQ"
  },
  table: {
    pagination: "Páginas de resultados", range: "{{from}}–{{to}} de {{total}}", page: "Página {{page}} de {{pages}}", prev: "Anterior", next: "Siguiente",
    actions: "Acciones", sortBy: "Ordenar por", sortAction: "Ordenar por {{column}}", sortOption: { ascending: "{{column}} (A-Z)", descending: "{{column}} (recientes primero)" }, updating: "Actualizando la lista…"
  },
  stepper: { progress: "Avance del formulario", step: "Paso {{step}} de {{total}}" },
  partners: {
    title: "Partners", intro: "Los proveedores de la plataforma. Aquí se crean, con sus documentos de identidad revisados, y se administran.", create: "Crear partner",
    total_one: "{{count}} partner", total_other: "{{count}} partners", unknownUser: "Cuenta no encontrada", noSlug: "Sin micrositio", ciDue: "CI vence el {{date}}", choose: "Elige una opción",
    list: {
      sort: "Ordenar:", updatedSort: "Última mod.", ascending: "{{column}}, ascendente", descending: "{{column}}, descendente",
      offers_one: "{{count}} oferta", offers_other: "{{count}} ofertas", origins: { ADMIN: "Backoffice", SELF_SERVICE: "Autoservicio" },
      created: "Alta: {{date}}", modified: "Mod: {{date}}", see: "Ver:", pageSize: "Partners por página", page: "Pág. {{page}} / {{pages}}"
    },
    columns: { partner: "Partner", owner: "Dueño", status: "Estado", kyp: "Documentos", categoryCity: "Categoría y ciudad", created: "Alta", updated: "Última modificación", origin: "Origen", listings: "Ofertas publicadas" },
    statuses: { DRAFT: "Borrador", PENDING_VERIFICATION: "En verificación", VERIFIED: "Verificado", SUSPENDED: "Suspendido", REJECTED: "Rechazado" },
    kypStatuses: { COMPLETE: "Documentos al día", PENDING: "Documentos pendientes", EXPIRING: "Documentos por vencer", EXPIRED: "Documentos vencidos" },
    origins: { ADMIN: "Admin", SELF_SERVICE: "Autoservicio" },
    plans: { FREE: "Gratis", FEATURED: "Destacado", PREMIUM: "Premium" },
    personTypes: { NATURAL: "Persona natural", UNIPERSONAL: "Empresa unipersonal", JURIDICA: "Persona jurídica" },
    personTypeHelp: { NATURAL: "Trabaja a su nombre, con NIT y sin matrícula de comercio.", UNIPERSONAL: "Negocio de una sola persona con matrícula SEPREC.", JURIDICA: "Sociedad (SRL, SA…) con matrícula SEPREC y representante legal." },
    extensions: { LP: "La Paz", CB: "Cochabamba", SC: "Santa Cruz", OR: "Oruro", PT: "Potosí", CH: "Chuquisaca", TJ: "Tarija", BE: "Beni", PD: "Pando" },
    review: { PENDING: "Sin revisar", ACCEPTED: "Aceptado", REJECTED: "Rechazado" },
    filters: {
      label: "Filtrar partners", q: "Buscar", qHelp: "Nombre, razón social, NIT o la dirección de su página (lo que va después de /p/).", search: "Buscar", category: "Categoría", city: "Ciudad",
      expiring: "Documentos que vencen en {{days}} días", more: "Más filtros", less: "Menos filtros", clear: "Limpiar ({{count}})", listings: "Ofertas publicadas", withListings: "Con ofertas publicadas", withoutListings: "Sin ofertas publicadas", from: "Alta desde", to: "Alta hasta"
    },
    empty: { title: "Todavía no hay partners", body: "Crea el primero con «Crear partner».", filteredTitle: "Ningún partner coincide", filtered: "Cambia o limpia los filtros para ver más." },
    drafts: { title_one: "Tienes {{count}} alta sin terminar", title_other: "Tienes {{count}} altas sin terminar", item: "{{name}} · guardado {{when}}", unnamed: "Sin nombre todavía", continue: "Continuar borrador" },
    actions: {
      menu: "Acciones de {{name}}", view: "Ver detalle", viewNamed: "Ver detalle de {{name}}", edit: "Editar", suspend: "Suspender", reactivate: "Reactivar", completeKyp: "Completar documentos", reviewDocuments: "Revisar documentos",
      microsite: "Ver micrositio", micrositeNamed: "Ver el micrositio de {{name}}", copyId: "Copiar ID", changeOwner: "Cambiar dueño"
    },
    suspend: { title: "Suspender a {{name}}", body: "Sus ofertas dejan de publicarse y no recibe solicitudes nuevas. El motivo queda registrado y se lo comunicamos al proveedor." },
    reactivate: { title: "Reactivar a {{name}}", body: "Vuelve a estar verificado si sus documentos están al día o por vencer. El motivo queda registrado." },
    done: { created: "Partner creado y verificado.", saved: "Cambios guardados.", kyp: "Documentos completos: el partner queda al día.", suspended: "Partner suspendido.", reactivated: "Partner reactivado.", copied: "ID copiado: {{id}}", copyFailed: "No se pudo copiar. El ID es {{id}}", ownerChanged: "Dueño cambiado." },
    steps: { owner: "Dueño", identity: "Identidad", contact: "Contacto", coverage: "Cobertura", kyp: "Documentos", summary: "Resumen" },
    owner: {
      intro: "El partner se vincula a una cuenta que ya existe. Busca su correo exacto.", email: "Correo de la cuenta del dueño", search: "Buscar cuenta",
      notFound: "No existe una cuenta con ese correo: pide al proveedor que se registre.", found: "Cuenta encontrada: {{email}}", since: "Cuenta creada", roles: "Roles actuales",
      roleNote: "Al crear el partner esta cuenta recibe el rol PROVIDER.", required: "Busca y confirma la cuenta del dueño para seguir.",
      changeTitle: "Cambiar el dueño de {{name}}", changeIntro: "El partner pasa a otra cuenta que ya existe. Busca su correo exacto y escribe el motivo.", current: "Dueño actual", newEmail: "Correo de la cuenta del nuevo dueño",
      confirm: "Cambiar dueño", reload: "Recargar el partner", reasonRequired: "Escribe el motivo: queda registrado en la auditoría.",
      roleSteps: "El nuevo dueño recibe el rol PROVIDER. El anterior lo pierde si no tiene otros partners.",
      grantFailed: "No se pudo dar el rol PROVIDER al nuevo dueño, así que el dueño no cambió. Vuelve a intentarlo.",
      changed: "El partner ahora es de {{email}}.", revoked: "El dueño anterior ya no tiene el rol PROVIDER.",
      keepsRole_one: "El dueño anterior conserva el rol PROVIDER porque tiene {{count}} partner más.", keepsRole_other: "El dueño anterior conserva el rol PROVIDER porque tiene {{count}} partners más.",
      revokeFailed: "El dueño anterior conserva el rol PROVIDER; revócalo desde Usuarios.", reloginBoth: "Los dos deben volver a iniciar sesión para ver el cambio en su portal.",
      codes: {
        OWNER_CHANGE_UNAVAILABLE: "El cambio de dueño aún no está habilitado en el servidor.", SAME_OWNER: "Esa cuenta ya es la dueña de este partner. Elige otra.",
        REASON_REQUIRED: "El servidor no recibió el motivo. Recarga el partner y escríbelo de nuevo.", PARTNER_VERSION_CONFLICT: "Alguien cambió este partner mientras lo editabas. Recárgalo y vuelve a intentarlo."
      }
    },
    fields: {
      name: "Nombre comercial", slug: "Dirección del micrositio", slugHelp: "Se verá en /p/{{slug}}. Minúsculas, números y guiones.", categories: "Categorías", categoriesHelp: "Elige de una a diez.", description: "Descripción", plan: "Plan",
      whatsapp: "WhatsApp", phone: "Teléfono", phoneHelp: "Donde los clientes escriben al negocio.", publicEmail: "Correo público", website: "Sitio web", websiteHelp: "La dirección completa, con https://.", social: "Redes sociales", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok",
      department: "Departamento", city: "Ciudad", cityFirst: "Elige primero el departamento.", zones: "Ciudades que atiende", zonesHelp: "Solo ciudades de la geografía de la plataforma.",
      personType: "Tipo de persona", legalName: "Razón social", legalNameNatural: "Nombre completo", nit: "NIT", nitHelp: "Solo números, de 7 a 12 dígitos.", seprec: "Matrícula SEPREC", seprecDate: "Fecha de la matrícula",
      companyType: "Tipo societario", companyTypeHelp: "Por ejemplo SRL o SA.", addressLine: "Dirección legal",
      repFullName: "Nombre completo", ci: "Carnet de identidad", ciNumber: "Número de CI", ciNumberHelp: "Solo números.", ciExtension: "Extensión", ciComplement: "Complemento", ciComplementHelp: "Opcional, 1 o 2 caracteres.", ciExpiresOn: "Vencimiento del CI",
      inRegistration: "El representante figura en la matrícula", poaNumber: "Número del poder", poaNotary: "Notaría", poaDate: "Fecha del poder",
      hasBank: "Agregar cuenta bancaria", hasBankHelp: "Opcional. Si la agregas, también hace falta el certificado bancario.", bank: "Banco", accountNumber: "Número de cuenta", holder: "Titular de la cuenta", currency: "Moneda", noBank: "Sin cuenta bancaria"
    },
    kyp: {
      chooseType: "Elige el tipo de persona para ver lo que hace falta.", business: "Datos legales", address: "Domicilio legal", holder: "Titular", representative: "Representante legal", powerOfAttorney: "Poder del representante",
      poaRequired: "El poder es obligatorio porque el representante no figura en la matrícula.", poaOptional: "El poder es opcional en este caso."
    },
    documents: {
      title: "Documentos de identidad", help: "PDF, JPG, PNG o WebP de hasta 10 MB. Los obligatorios dependen del tipo de persona.", choose: "Subir archivo", replace: "Subir otro", remove: "Quitar", uploading: "Subiendo", uploaded: "Recibido", missing: "Falta",
      putFailed: "No se pudo enviar el archivo. Inténtalo de nuevo.", others: "Otros documentos: {{names}}", pendingUpload: "subida sin terminar", download: "Descargar", accept: "Aceptar", reject: "Rechazar",
      rejectTitle: "Rechazar {{name}}", rejectBody: "El proveedor verá el motivo. Escribe qué tiene que corregir.", unknownKind: "Documento ({{kind}})",
      kinds: { IDENTITY: "Carnet de identidad", BUSINESS_REGISTRATION: "Matrícula de comercio (SEPREC)", TAX_ID: "Certificado de NIT", ADDRESS_PROOF: "Comprobante de domicilio", POWER_OF_ATTORNEY: "Poder del representante", BANK_CERTIFICATE: "Certificado bancario", OTHER: "Otro documento" }
    },
    codes: {
      REQUIRED: "Falta este dato.", TOO_LONG: "Es demasiado largo.", INVALID_SLUG: "Usa de 3 a 60 caracteres: minúsculas, números y guiones sueltos.", SLUG_TAKEN: "Esa dirección ya la usa otro partner. Elige otra.", TOO_MANY: "Elige como máximo diez.",
      UNKNOWN_CATEGORY: "Esa categoría ya no existe. Elige otra.", INVALID_PLAN: "Elige un plan de la lista.", INVALID_PHONE: "Revisa el número: faltan o sobran dígitos.", INVALID_EMAIL: "Escribe un correo válido, por ejemplo nombre@dominio.bo.",
      INVALID_URL: "Escribe la dirección completa, empezando con https://.", UNKNOWN_DEPARTMENT: "Elige un departamento de la lista.", UNKNOWN_CITY: "Elige una ciudad de la lista.", CITY_NOT_IN_DEPARTMENT: "Esa ciudad no es de ese departamento.",
      UNKNOWN_ZONE: "Alguna ciudad elegida ya no existe. Revísalas.", INVALID_PERSON_TYPE: "Elige el tipo de persona.", INVALID_NIT: "El NIT lleva solo números, de 7 a 12 dígitos.", INVALID_SEPREC: "Usa letras, números y guiones (hasta 40).",
      INVALID_DATE: "Elige una fecha válida.", DATE_IN_FUTURE: "La fecha no puede ser futura.", INVALID_CI: "El CI lleva solo números, de 4 a 10 dígitos.", INVALID_CI_EXTENSION: "Elige la extensión de la lista.", INVALID_CI_COMPLEMENT: "El complemento tiene 1 o 2 letras o números.",
      CI_EXPIRED: "El CI está vencido: pide el carnet vigente para poder crear el partner.", INVALID_ACCOUNT: "El número de cuenta lleva solo números, de 6 a 20 dígitos.", INVALID_CURRENCY: "Elige BOB o USD.",
      MISSING: "Falta o no es válido: revísalo.", MISSING_DOCUMENT: "Falta subir este documento.", INVALID: "Revisa este dato."
    },
    nit: {
      inUse_one: "Este NIT ya lo usa otro partner:", inUse_other: "Este NIT ya lo usan otros {{count}} partners:", inUseHelp: "Puede ser la misma empresa con otra marca. Revisa que el NIT esté bien escrito antes de seguir.",
      acknowledge: "Confirmo que este NIT ya lo usa otro partner y quiero continuar", acknowledgeRequired: "Marca la casilla para continuar con un NIT que ya está en uso."
    },
    detail: {
      title: "Partner", audit: "Historial de auditoría", noAudit: "Sin cambios registrados todavía.", auditLine: "{{action}} · {{who}} · {{when}}", noKyp: "Este partner todavía no tiene documentos de identidad. Usa «Completar documentos».", noDocuments: "Sin documentos.",
      revealCi: "Mostrar CI", revealAudited: "Ver el CI completo queda registrado en la auditoría.", kypDue: "Vencimiento del CI", yes: "Sí", no: "No"
    },
    wizard: {
      createTitle: "Crear partner", editTitle: "Editar {{name}}", kypTitle: "Completar los documentos de {{name}}", next: "Siguiente", save: "Guardar cambios", completeKyp: "Completar documentos", create: "Crear partner", saveAndClose: "Guardar y cerrar",
      confirmReviewed: "Confirmo que revisé los documentos de identidad", confirmRequired: "Marca la casilla para confirmar que revisaste los documentos.",
      fixErrors_one: "Hay {{count}} dato por corregir. Te llevamos al paso donde está.", fixErrors_other: "Hay {{count}} datos por corregir. Te llevamos al primer paso donde están.",
      grantFailed: "No se pudo dar el rol PROVIDER al dueño, así que el partner no se creó. Vuelve a intentarlo.", alreadyCommitted: "Este borrador ya creó su partner. Ciérralo y búscalo en la lista.",
      created: "{{name}} ya es partner", reloginNote: "El dueño debe volver a iniciar sesión para ver su portal."
    },
    views: { label: "Vista de Partners", partners: "Partners", requests: "Solicitudes", requestsBadge_one: "Solicitudes, {{count}} por atender", requestsBadge_other: "Solicitudes, {{count}} por atender" },
    requests: {
      title: "Solicitudes de partner", intro: "Proveedores que pidieron ser partner desde la app. Tómala para revisarla, conviértela en alta para completar sus documentos, o recházala con un motivo que el solicitante verá.",
      total_one: "{{count}} solicitud", total_other: "{{count}} solicitudes",
      columns: { business: "Negocio", category: "Categoría", city: "Ciudad", contact: "Contacto", requester: "Solicitante", status: "Estado", created: "Recibida" },
      statuses: { OPEN: "Nueva", IN_REVIEW: "En revisión", CONVERTED: "Convertida", REJECTED: "Rechazada", WITHDRAWN: "Retirada" },
      channels: { WHATSAPP: "WhatsApp", PHONE: "Teléfono" },
      contact: "{{channel}} · {{phone}}",
      filters: { label: "Filtrar solicitudes", q: "Buscar", qHelp: "Nombre del negocio.", search: "Buscar", status: "Estado", pending: "Por atender", all: "Todas", clear: "Limpiar filtros" },
      actions: { menu: "Acciones de {{name}}", take: "Tomar", reject: "Rechazar", convert: "Convertir en alta", openIntake: "Abrir el alta" },
      reject: { title: "Rechazar la solicitud de {{name}}", body: "El solicitante verá este motivo en la app. Explica qué falta o por qué no encaja." },
      done: { taken: "Tomaste la solicitud de {{name}}: ahora está en revisión.", rejected: "Rechazaste la solicitud de {{name}}.", converted: "Alta creada para {{name}}. Completa sus documentos y créalo." },
      codes: {
        PARTNER_REQUEST_VERSION_CONFLICT: "Alguien cambió esta solicitud mientras la mirabas. Recarga la lista y vuelve a intentarlo.",
        INVALID_REQUEST_TRANSITION: "Esta solicitud ya cambió de estado y no admite esa acción. Recarga la lista para ver su estado actual.",
        PARTNER_REQUEST_NOT_FOUND: "Esa solicitud ya no existe. Recarga la lista.",
        REASON_REQUIRED: "El servidor no recibió el motivo. Vuelve a rechazarla y escríbelo.", REASON_TOO_LONG: "El motivo puede tener hasta 500 caracteres. Acórtalo y vuelve a rechazarla."
      },
      reload: "Recargar la lista",
      empty: { title: "No hay solicitudes por atender", body: "Cuando un proveedor pida ser partner desde la app, aparecerá aquí.", filteredTitle: "Ninguna solicitud coincide", filtered: "Cambia o limpia los filtros para ver más." }
    }
  }
} as const;
