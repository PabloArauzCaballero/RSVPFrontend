/** Inicio, invitados, respuestas, solicitudes de acompañantes y avisos del anfitrión (F16–F18). Voz del brief: tuteo, frases cortas, sin exclamaciones en errores. */
export const guestsEsBO = {
  more: "Más opciones",
  loading: "Cargando…",
  errors: {
    invalid: "Revisa este dato y vuelve a intentarlo.", invalidField: { name: "Revisa este dato: el nombre debe tener entre 1 y 200 caracteres.", email: "Revisa este dato: escribe un correo válido.", phone: "Revisa este dato: el número de teléfono no es válido.", contact: "Revisa este dato: falta un correo o un teléfono.", allowedCompanions: "Revisa este dato: los acompañantes son un número entero, de 0 en adelante.", groupId: "Revisa este dato: ese grupo ya no existe.", locale: "Revisa este dato: el idioma no es válido.", retentionDays: "Revisa este dato: los días van de 1 a 36500.", csv: "Revisa este dato: el archivo no tiene el formato esperado." },
    rateLimited: "Hay demasiadas solicitudes seguidas. Espera un momento y vuelve a intentarlo.",
    rateLimitedWait: "Hay demasiadas solicitudes seguidas. Vuelve a intentarlo en {{seconds}} s.",
    unavailable: "El servicio no está disponible por ahora. Lo que escribiste sigue aquí: inténtalo de nuevo en unos minutos.",
    offline: "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo; lo que escribiste sigue aquí."
  },
  status: { PENDING: "Sin responder", CONFIRMED: "Confirmó", DECLINED: "No asistirá" },
  email: {
    action: "Enviar por correo", actionMore: "Enviar la invitación por correo", chooseTitle: "¿A quién le envías la invitación?", chooseIntro: "Le llega por correo con el diseño de tu invitación y su enlace personal. Antes de enviar verás un resumen.",
    all: "A todos", allHint: "A cada invitado que tenga correo.", pending: "A los que faltan por responder", pendingHint: "Solo a quienes aún no responden.", oneByOne: "Uno por uno", oneByOneHint: "Marca en tu lista a quién se la envías.", close: "Cerrar",
    select: { start: "Elige a quién enviar", row: "Elegir a {{name}}", rowHint: "Marca o desmarca a esta persona para el envío", rowNoEmailHint: "No tiene correo, así que no se puede elegir para el envío", noEmail: "{{name}} no tiene correo", count_one: "{{count}} elegido", count_other: "{{count}} elegidos", none: "Marca a quién le envías la invitación.", review: "Revisar y enviar", cancel: "Cancelar selección", region: "Selección para enviar por correo" },
    row: { send: "Enviar correo", resend: "Reenviar", retry: "Reintentar", sendTo: "Enviar correo con la invitación a {{name}}", resendTo: "Reenviar invitación a {{name}}", retryTo: "Reintentar el envío a {{name}}", noEmail: "Sin correo", unknown: "Estado del envío no disponible por ahora.", lastSent: "Último envío: {{date}}", sentTimes_one: "{{count}} envío", sentTimes_other: "{{count}} envíos" },
    why: { wait: "Podrás reenviar en {{time}}.", BOUNCED: "Su correo rebotó y ya no se le enviará desde aquí. Dale su enlace personal por otro medio, por ejemplo WhatsApp.", UNSUBSCRIBED: "Se dio de baja: no recibirá más correos.", QUEUED: "Ya está en cola.", noEmail: "Agrega su correo para poder enviarle la invitación." },
    wait: { s: "{{count}} s", min: "{{count}} min", h: "{{count}} h" },
    status: { NONE: "Sin enviar", QUEUED: "En cola", SENT: "Enviado", DELIVERED: "Entregado", BOUNCED: "Rebotó", FAILED: "Falló", UNSUBSCRIBED: "Se dio de baja", label: "Correo: {{status}}" },
    summary: {
      title: "Resumen del envío", loading: "Calculando quién la recibe…", willReceive_one: "La recibirá {{count}} invitado", willReceive_other: "La recibirán {{count}} invitados", nobody: "Nadie la recibiría con esta selección.", nobodyHint: "Revisa los motivos de abajo o cambia la selección.",
      recipients: "Quiénes la reciben", recipientsMore_one: "y {{count}} más", recipientsMore_other: "y {{count}} más", skipped: "Se omiten {{count}}", skippedNone: "No se omite a nadie.",
      reasons: { noEmail: "Sin correo: {{count}}", unsubscribed: "Se dieron de baja: {{count}}", bounced: "Su correo rebotó: {{count}}", limitReached: "Pasan el límite de envíos: {{count}}", alreadySentRecently: "Ya la recibieron hace poco: {{count}}" },
      limits: "Límites", limitsLine: "Te quedan {{perDay}} envíos hoy y {{perCelebration}} en esta celebración.", cooldown: "A cada invitado puedes reenviarle pasados {{time}}.",
      confirm_one: "Enviar a {{count}} invitado", confirm_other: "Enviar a {{count}} invitados", sending: "Enviando…", cancel: "Cancelar", back: "Volver"
    },
    sent_one: "Listo: {{count}} correo en cola. Verás el estado de cada invitado en tu lista.", sent_other: "Listo: {{count}} correos en cola. Verás el estado de cada invitado en tu lista.",
    errors: { limit: "Llegaste al límite de envíos. Te quedan {{perDay}} hoy y {{perCelebration}} en esta celebración. El tope diario cuenta las últimas 24 horas: vuelve a intentarlo más tarde.", limitWait: "Prueba de nuevo en {{time}}.", limitPlain: "Llegaste al límite de envíos. El tope diario cuenta las últimas 24 horas: vuelve a intentarlo más tarde.", notPublished: "Tu invitación todavía no está publicada. Publícala para poder enviarla por correo; tu selección se conserva.", publish: "Publicar invitación", offline: "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.", unavailable: "El servicio no está disponible por ahora. Inténtalo de nuevo en unos minutos." },
    statusTruncated: "Tu lista es tan grande que no pudimos leer el estado de todos los envíos. Los invitados sin estado aparecen como no disponibles; actualiza para reintentar.",
    statusError: "No pudimos actualizar el estado de los envíos.", statusRetry: "Actualizar estados", statusUpdating: "Actualizando estados de envío…"
  },
  fresh: {
    updated: "Actualizado {{date}}", never: "Aún no hay datos procesados.",
    lag_one: "Los últimos cambios pueden tardar unos segundos en verse ({{count}} por procesar).",
    lag_other: "Los últimos cambios pueden tardar unos segundos en verse ({{count}} por procesar).",
    stale: "Todavía estamos sumando los últimos cambios (hace {{seconds}} s). Los números se ponen al día solos; no tienes que hacer nada.", refresh: "Actualizar"
  },
  summary: {
    shareLink: "Compartir enlace", myCelebrations: "Mis celebraciones", createAnother: "Crear otra celebración",
    title: "Tu celebración", intro: "Invitas hoy. Mañana sabes quién viene.",
    progressTitle: "Cómo vas",
    confirmed: "Confirmados", pending: "Sin responder", declined: "No asisten", companions: "Acompañantes", total: "Invitados",
    steps: {
      published: "Invitación publicada", publishedDone: "Tus invitados ya pueden abrirla", publishedTodo: "Todavía es un borrador",
      guests: "Invitados en tu lista", guestsNone: "Aún no hay nadie", guestsSome: "Ya puedes darles su enlace",
      answers: "Respuestas", answersEmptyTitle: "Todavía no tienes invitados", answersEmptyBody: "Cuando los agregues y les compartas su enlace, aquí verás quién confirma, quién no puede ir y quién falta responder.", answersEmptyAction: "Agregar invitados", answersSome: "{{answered}} de {{total}} ya respondieron"
    },
    next: {
      publish: { title: "Publica tu invitación", body: "Sin publicar, tus invitados no pueden abrirla ni responder.", action: "Publicar" },
      finish: { title: "Termina tu invitación", body_one: "Falta completar {{count}} dato para poder publicarla.", body_other: "Faltan completar {{count}} datos para poder publicarla.", action: "Completar" },
      addGuests: { title: "Aquí verás quién viene", body: "Agrega a las primeras personas y mándales su enlace. Sus respuestas aparecen aquí.", action: "Agregar invitados" },
      requests: { title_one: "Revisa {{count}} solicitud", title_other: "Revisa {{count}} solicitudes", body: "Invitados que piden traer a más personas de las permitidas.", action: "Revisar solicitudes" },
      gifts: { title_one: "Revisa {{count}} reserva de regalo", title_other: "Revisa {{count}} reservas de regalo", body: "Alguien quiere regalarte algo y espera tu respuesta.", action: "Ver reservas" },
      pending: { title_one: "Falta {{count}} persona por responder", title_other: "Faltan {{count}} personas por responder", body: "Revisa quién no contestó y dale su enlace de nuevo.", action: "Ver quién falta" },
      done: { title: "Ya respondieron todos", body: "Tu lista está completa. Cuando algo cambie, te avisamos aquí." }
    },
    viewGuests: "Ver quién viene",
    firstReply: { title: "Llegó tu primera respuesta", body: "Así empieza: cada toque de un invitado aparece aquí al instante." },
    welcome: { title: "Aquí verás quién viene", body: "Agrega a tus primeros invitados y comparte su enlace personal. Ellos responden en un toque.", action: "Agregar invitados" },
    allDone: "Todo al día",
    shareOfGuests: "{{percent}} % de tus invitados", heroGuests: "{{total}} invitados · {{answered}} ya respondieron", daysLeft_one: "día para la fiesta", daysLeft_other: "días para la fiesta",
    daysToDeadline_one: "Queda {{count}} día para cerrar las respuestas", daysToDeadline_other: "Quedan {{count}} días para cerrar las respuestas",
    deadlineToday: "Las respuestas cierran hoy", deadlinePassed: "Las respuestas ya cerraron", noDeadline: "Sin fecha límite de respuesta",
    openRequests_one: "{{count}} solicitud de acompañantes por revisar", openRequests_other: "{{count}} solicitudes de acompañantes por revisar"
  },
  list: {
    title: "Quién viene", tally: { ALL_one: "invitado", ALL_other: "invitados", CONFIRMED_one: "confirmó", CONFIRMED_other: "confirmaron", PENDING_one: "sin responder", PENDING_other: "sin responder", DECLINED_one: "no viene", DECLINED_other: "no vienen" },
    searchShort: "Nombre o correo", groupShort: "Grupo", found_one: "{{count}} persona de {{total}}", found_other: "{{count}} personas de {{total}}", foundInGroup_one: "{{count}} persona de {{group}}", foundInGroup_other: "{{count}} personas de {{group}}", clear: "Ver a todos", search: "Buscar por nombre o correo", filterLabel: "Filtrar por respuesta", all: "Todos",
    emptyTitle: "Aquí verás quién viene", empty: "Agrega a las primeras personas y mándales su enlace. Sus respuestas aparecen aquí.", appearing: "Apareciendo…", emptyFilteredTitle: "No hay coincidencias", emptyFiltered: "No encontramos a nadie con esa búsqueda. Prueba con otro nombre o correo.", emptyGroup: "Todavía no hay nadie en {{group}}.", emptyGroupReply: "Nadie de {{group}} ha dado esa respuesta todavía.",
    add: "Agregar invitado", import: "Pegar una lista", groups: "Grupos", page: "Mostrando {{from}}–{{to}} de {{total}}", prev: "Anterior", next: "Siguiente",
    companions: "Acompañantes permitidos: {{count}}", openHint: "Abre los datos y la respuesta de esta persona", retry: "Reintentar", settings: "Ajustes de invitados", groupFilter: "Filtrar por grupo", allGroups: "Todos los grupos"
  },
  invite: {
    action: "Invitar", title: "¿Cómo invitas?", queueHint: "Un chat por persona, con su enlace personal.", remindHint: "Un chat por persona, para quien todavía no respondió.", emailHint: "Con el diseño de tu invitación. Eliges a quién.",
    general: "Mandar el enlace a un grupo", generalHint: "Un solo enlace para todo un grupo de WhatsApp. No lleva el nombre de nadie.", generalDraft: "Primero publica tu invitación. Te llevamos.", messagesHint: "Cambia lo que dicen tus mensajes de WhatsApp."
  },
  form: {
    title: "Agregar invitado", intro: "Con un correo o un teléfono basta.", name: "Nombre", email: "Correo electrónico", emailHelp: "Opcional si escribes un teléfono. Con correo podrás enviarle la invitación desde tu lista.", companions: "Acompañantes permitidos", companionsHelp: "Cuántas personas más puede traer sin pedir aprobación.",
    duplicateTitle: "¿Agregar de todos modos?", duplicateBody: "Ya hay un invitado con este mismo contacto: {{name}}. Si lo agregas, tendrás dos fichas y dos enlaces distintos.", duplicateConfirm: "Agregar de todos modos",
    group: "Grupo familiar", noGroup: "Sin grupo", save: "Agregar a mi lista", saving: "Agregando…", saved: "{{name}} ya está en tu lista.", savedDetail: "Puede tardar unos segundos en verse en la lista. Escribe al siguiente cuando quieras.", back: "Volver a la lista",
    firstTitle: "Ya tienes a tu primer invitado", firstBody: { publish: "Publica tu invitación para que {{name}} pueda abrirla y responder.", whatsapp: "Envíale a {{name}} su enlace personal: responde en un toque.", detail: "Dale a {{name}} su enlace personal: responde en un toque." }, firstPublish: "Publicar mi invitación", firstWhatsapp: "Enviar por WhatsApp", firstWhatsappFor: "Enviar por WhatsApp a {{name}}", firstDetail: "Darle su enlace", firstAnother: "Agregar otro invitado", firstAction: "Ver mi lista",
    phone: "Teléfono (WhatsApp)", phoneHelp: "Opcional si escribes un correo.",
    errors: { contact: "Escribe un correo o un teléfono.", phone: "Revisa el número: faltan o sobran dígitos.", companions: "Escribe un número entero, de 0 en adelante.", tooLong: "El texto es demasiado largo.", required: "Este campo es obligatorio.", email: "Escribe un correo válido, por ejemplo nombre@correo.com." }
  },
  paste: {
    label: "Tu lista", help: "Una persona por línea, con su nombre y su teléfono o correo, en cualquier orden. Si el número no lleva código de país, le ponemos +591.", placeholder: "Marta Quispe 71234567\n72345678 Luis Mamani",
    useCsv: "Tengo un archivo CSV", usePaste: "Mejor pego una lista", review: "Revisar la lista", checking: "Revisando…",
    empty: "Escribe o pega al menos una persona.", isCsv: "Esto es un CSV: toca «Tengo un archivo CSV» y pégalo allí.", tooMany: "Pega hasta 1000 personas por vez.",
    reviewTitle: "Revisa antes de guardar", ready_one: "{{count}} persona por guardar", ready_other: "{{count}} personas por guardar", toFix_one: "{{count}} por corregir", toFix_other: "{{count}} por corregir", repeated_one: "{{count}} repetida", repeated_other: "{{count}} repetidas",
    edit: "Volver a mi lista", unchecked: "No pudimos comprobar si alguien ya estaba en tu lista. Puedes guardar igual.", unverified: "No pudimos comprobar quién ya entró en tu lista. Para no repetir a nadie, esta vez no enviamos nada: lo que pegaste sigue aquí. Vuelve a intentarlo en un momento.",
    fixTitle: "Por corregir", fixBody: "Completa la línea aquí mismo. Si guardas antes, estas personas quedan fuera y podrás corregirlas después.", fixMore_one: "Y {{count}} más, que verás al corregir estas.", fixMore_other: "Y {{count}} más, que verás al corregir estas.",
    problems: { name: "Falta el nombre.", nameTooLong: "El nombre es demasiado largo.", contact: "Falta su teléfono o su correo.", phone: "Revisa el número: faltan o sobran dígitos. Si es de otro país, empieza con + y su código.", manyPhones: "Hay más de un número. Deja solo uno.", email: "Revisa el correo.", manyEmails: "Hay más de un correo. Deja solo uno." },
    repeatedTitle: "Repetidas: no se van a guardar", repeatedLine: "Mismo contacto que la línea {{line}}.", repeatedSaved: "Ya está en tu lista como {{name}}.", keep: "Agregar igual", keepFor: "Agregar igual a {{name}}",
    readyTitle: "Se van a guardar", showAll: "Ver las {{count}}", more_one: "Y {{count}} más.", more_other: "Y {{count}} más.",
    save_one: "Guardar {{count}} invitado", save_other: "Guardar {{count}} invitados", saveNone: "Nada por guardar", saving: "Guardando…",
    saved_one: "{{count}} invitado más en tu lista", saved_other: "{{count}} invitados más en tu lista", noneSaved: "No se guardó a nadie. Revisa los motivos y vuelve a intentarlo.",
    unsaved_one: "{{count}} persona quedó fuera", unsaved_other: "{{count}} personas quedaron fuera", fixUnsaved: "Corregir y agregar", again: "Pegar otra lista"
  },
  import: {
    title: "Trae tu lista", intro: "Agrega a muchas personas de una vez.", howTitle: "Cómo preparar el archivo", columns: "Una fila por invitado, con estas columnas en este orden: nombre, correo, teléfono, idioma, acompañantes permitidos y grupo.", header: "name,email,phone,locale,allowedCompanions,groupId",
    headerNote: "Cada fila lleva correo o teléfono (sin código de país, le ponemos +591); con correo podrás enviarle la invitación. El idioma es es-BO (español) o en-US (inglés). Deja vacía la columna del grupo: lo eliges después en la ficha de cada invitado. Máximo 1000 filas.", example: "Ejemplo de una fila:", exampleRow: "Ana Pérez,ana@correo.com,+59171234567,es-BO,1,", copyExample: "Copiar la primera fila y un ejemplo", exampleCopied: "Copiado. Pégalo en tu hoja de cálculo.", checkTitle: "Revisa estos correos antes de importar", checkBody: "Estas filas se omitirán si importas ahora. Corrígelas en el archivo o importa el resto.", checkAnyway: "Importar el resto", checkFix: "Corregir el archivo", csvLabel: "O pega aquí el texto del CSV", chooseFile: "Elegir archivo CSV", fileChosen: "Archivo elegido: {{name}}. Revísalo abajo y toca «Importar».", fileUnreadable: "No pudimos leer ese archivo. Elige un CSV o pega su texto abajo.",
    run: "Importar", running: "Importando…", empty: "Pega o elige un CSV primero.", fileTooBig: "El archivo supera 1 MB.", tooManyRows: "El CSV tiene más de 1000 filas. Divídelo en archivos más pequeños.", result: "Resultado de la importación",
    fields: { name: "nombre", email: "correo", phone: "teléfono", contact: "contacto", csv: "archivo", locale: "idioma", allowedCompanions: "acompañantes", groupId: "grupo" }, reasons: { email: "El correo no es válido.", contact: "Falta un correo o un teléfono.", header: "La primera fila no tiene el formato esperado.", name: "Falta el nombre o es demasiado largo (1 a 200 caracteres).", phone: "Revisa el número: faltan o sobran dígitos. Si es de otro país, empieza con + y su código.", locale: "El idioma no es válido.", companions: "Los acompañantes son un número entero, de 0 en adelante.", group: "Ese grupo no existe.", other: "Revisa esta fila." },
    summary: "{{imported}}, {{failed}}, de {{total}}.", importedCount_one: "{{count}} importado", importedCount_other: "{{count}} importados", failedCount_one: "{{count}} con error", failedCount_other: "{{count}} con error", totalCount_one: "{{count}} fila", totalCount_other: "{{count}} filas", errorsTitle: "Filas que revisar", line: "Línea {{line}}", field: "Campo: {{field}}",
    celebrateTitle: "Tu lista creció", celebrateBody: "Ya puedes darle su enlace a cada invitado.", again: "Importar otro archivo", viewList: "Ver invitados"
  },
  groups: {
    title: "Grupos familiares", intro: "Agrupa a quienes vienen juntos y filtra tu lista por grupo.", name: "Nombre del grupo", create: "Crear grupo", creating: "Creando…", created: "Grupo «{{name}}» creado.",
    emptyTitle: "Aún no hay grupos", empty: "Crea uno y asígnalo al agregar a cada invitado.", members_one: "{{count}} integrante", members_other: "{{count}} integrantes", limit: "Para cambiar a alguien de grupo, abre su ficha."
  },
  detail: {
    title: "Invitado", intro: "Su respuesta, su enlace y su grupo.", groupTitle: "Grupo familiar", groupNone: "Sin grupo", groupSaved: "Grupo actualizado.", phone: "Teléfono", email: "Correo", companions: "Acompañantes permitidos", locale: "Idioma", group: "Grupo", consent: "Consentimiento dado el {{date}}", missing: "No encontramos a este invitado.",
    erase: {
      title: "Eliminar invitado", intro: "Borra a este invitado, su enlace y sus respuestas de esta celebración. No se puede deshacer.",
      action: "Eliminar invitado", confirmTitle: "¿Eliminar a {{name}}?", confirmBody: "Se borran sus datos personales, su enlace y sus respuestas. Los avisos y reportes dejarán de incluirlo. Esta acción no se puede deshacer.", confirm: "Eliminar para siempre"
    },
    link: {
      title: "Su enlace personal", intro: "Cada invitado responde con un enlace único. No lo mostramos completo para que nadie lo vea de reojo.",
      active: "Ya tiene un enlace que funciona hasta el {{date}}. Por seguridad no podemos mostrarlo otra vez: si lo perdiste, genera uno nuevo (el anterior dejará de funcionar).", unknown: "No pudimos comprobar si ya tiene un enlace. Vuelve a intentarlo antes de generar uno.", issueNew: "Generar enlace nuevo",
      none: "Todavía no tiene enlace. Genera uno y envíaselo.", issue: "Generar y copiar enlace", reissue: "Reemitir enlace", revoke: "Revocar enlace", manage: "Reemitir o revocar el enlace", copy: "Copiar enlace", copied: "Enlace copiado.", copyFailed: "No pudimos copiar. Usa Compartir.",
      readyTitle: "Enlace listo para {{name}}", readyBody: "Cópialo o compártelo: con un toque, responde.",
      share: "Compartir", shareTitle: "Tu invitación", shareText: "Te invitamos a {{title}}. Confirma tu asistencia aquí:", masked: "Enlace: {{value}}", expires: "Vence el {{date}}",
      once: "Por seguridad, el enlace completo solo existe en esta pantalla mientras no la cierres. Si lo pierdes, reemítelo.",
      revokeTitle: "¿Revocar este enlace?", revokeBody: "El invitado dejará de poder abrirlo de inmediato. Puedes generar uno nuevo cuando quieras.", reissueTitle: "¿Reemitir el enlace?", reissueBody: "El enlace que ya le enviaste dejará de funcionar y se generará uno nuevo que tendrás que enviarle otra vez.", revoked: "Enlace revocado."
    }
  },
  settings: {
    title: "Ajustes de invitados", intro: "Cuántos acompañantes se permiten por defecto y cuánto tiempo guardamos los datos.", save: "Guardar",
    defaultsTitle: "Acompañantes por defecto", defaultsIntro: "Cuántos acompañantes se permiten a cada invitado nuevo. Puedes cambiarlo en cada ficha al agregar.", defaultCompanions: "Acompañantes por defecto", defaultCompanionsHelp: "Un número entero, de 0 en adelante.", defaultsSaved_one: "Guardado: {{count}} acompañante por defecto.", defaultsSaved_other: "Guardado: {{count}} acompañantes por defecto.",
    retentionTitle: "Conservación de datos", retentionIntro: "Después de este plazo, contado desde el registro de cada invitado, sus datos personales se eliminan.", retentionCurrent_one: "Los datos se conservan {{count}} día desde el registro.", retentionCurrent_other: "Los datos se conservan {{count}} días desde el registro.", retentionNone: "Sin plazo definido: los datos se conservan hasta que los elimines.",
    retentionDays: "Días de conservación", retentionHelp: "De 1 a 36500. Déjalo vacío para no definir un plazo.", retentionInvalid: "Escribe un número entero entre 1 y 36500.", retentionSaved: "Plazo de conservación guardado.", retentionClear: "Quitar el plazo",
    retentionConfirmTitle: "¿Guardar este plazo?", retentionConfirmBody_one: "Los datos de cada invitado se eliminarán {{count}} día después de su registro. Esto no se puede deshacer.", retentionConfirmBody_other: "Los datos de cada invitado se eliminarán {{count}} días después de su registro. Esto no se puede deshacer.", clearTitle: "¿Quitar el plazo?", clearBody: "Los datos de los invitados se conservarán hasta que los elimines tú."
  },
  report: {
    title: "Respuestas", intro: "Quién respondió y con cuántos viene.", invite: "Invitar", filterLabel: "Filtrar por respuesta", export: "Exportar CSV", exporting: "Preparando…", exported: "Archivo {{name}} descargado.", exportShared: "Archivo {{name}} listo: lo enviaste desde el menú de compartir.", exportSaved: "Guardamos {{name}} en la carpeta que elegiste.", exportFailed: "No pudimos preparar el archivo. Inténtalo de nuevo.", exportCatering: "Exportar para el catering", exportCateringNote: "El archivo del catering no lleva nombres ni contactos, solo dietas y número de personas.",
    emptyTitle: "Aquí aparecerán las respuestas", empty: "Cuando tus invitados contesten, verás cuántos vienen, sus dietas y sus mensajes.", emptyFiltered: "Nadie ha dado esa respuesta todavía.", dietary: "Dieta: {{value}}", message: "Mensaje: {{value}}", requested: "Pidió {{requested}} · aprobados {{approved}}",
    requestsLink_one: "{{count}} solicitud de acompañantes pendiente", requestsLink_other: "{{count}} solicitudes de acompañantes pendientes", requestsAction: "Revisar solicitudes",
    columns: { name: "Nombre", email: "Correo", phone: "Teléfono", guestKey: "Clave del invitado", group: "Grupo", partySize: "Personas", status: "Respuesta", allowed: "Acompañantes permitidos", requested: "Acompañantes pedidos", approved: "Acompañantes aprobados", dietary: "Restricciones alimentarias", message: "Mensaje" }
  },
  requests: {
    title: "Solicitudes de acompañantes", intro: "Invitados que piden traer a más personas de las permitidas.", emptyTitle: "Todo al día", empty: "Cuando alguien pida traer a más gente, aparecerá aquí para que lo apruebes con un toque. Las que ya resolviste no quedan guardadas en una lista.",
    ask: "Pidió {{requested}} acompañantes (permitidos: {{allowed}})", guest: "Invitado", approve: "Aprobar", reject: "Rechazar", approving: "Aprobando…", rejecting: "Rechazando…",
    approved: "Solicitud aprobada.", rejected: "Solicitud rechazada.", stale: "Esta solicitud ya estaba resuelta o cambió. Actualizamos la lista.", open: "Abrir invitado"
  },
  notifications: {
    title: "Bandeja", intro: "Lo que necesita tu atención en esta celebración.", emptyTitle: "Tu bandeja está tranquila", empty: "Aquí llegan las solicitudes y las respuestas que necesitan tu atención.", unread: "Sin leer", read: "Leído",
    markRead: "Marcar como leído", markAll: "Marcar todos como leídos", unreadCount: "{{count}} sin leer", open: "Abrir", refresh: "Actualizar", markFailed: "No se pudo marcar como leído; volvimos al estado anterior.",
    channel: { EMAIL: "Correo", SMS: "SMS", WHATSAPP: "WhatsApp", PUSH: "Notificación push", INBOX: "Bandeja" },
    delivery: { PENDING: "En cola", SENDING: "Enviando", SENT: "Enviado", DEFERRED: "Pospuesto", SUPPRESSED: "Omitido según tus preferencias", FAILED: "No se pudo enviar", UNCERTAIN: "Sin confirmar", CANCELLED: "Cancelado", RETRY: "Reintentando" },
    templates: {
      companionRequested: { subject: "Solicitud de acompañantes", text: "Un invitado pide traer a más personas. Apruébalo o recházalo desde tu panel." },
      giftRequested: { subject: "Solicitud de regalo", text: "Alguien quiere reservar un regalo. Revísalo desde tu panel." },
      leadCapReached: { subject: "Límite de contactos alcanzado", text: "Alcanzaste el límite de contactos configurado. Revisa los detalles en tu panel." },
      celebrationPublished: { subject: "Celebración publicada", text: "Tu invitación ya está publicada. Puedes ver su estado en tu panel." },
      pushTest: { subject: "Prueba de aviso", text: "Estamos comprobando que este dispositivo recibe avisos." },
      hostRsvpConfirmed: { subject: "Un invitado confirmó", text: "Alguien confirmó que viene. Mira el detalle en Respuestas." },
      hostRsvpDeclined: { subject: "Un invitado no podrá asistir", text: "Alguien respondió que no asistirá. Mira el detalle en Respuestas." },
      hostRsvpChanged: { subject: "Un invitado cambió su respuesta", text: "Alguien actualizó su respuesta. Mira el detalle en Respuestas." }
    },
    via: "Por {{channel}} · {{status}} · {{date}}", viewedAt: "{{date}}"
  },
  preferences: {
    title: "Cómo quieres enterarte", intro: "Elige por dónde llegan los avisos. Los respetamos al enviarlos.", channelsTitle: "Canales",
    EMAIL: "Correo electrónico", SMS: "SMS", WHATSAPP: "WhatsApp", PUSH: "Notificaciones push", saved: "Preferencia guardada.", saveFailed: "No se pudo guardar; volvimos al valor anterior.", on: "Activado", off: "Desactivado",
    quietTitle: "Horario de silencio", quietIntro: "Durante este horario, en la hora de tu celebración, los avisos esperan y llegan al terminar. No se pierden.", quietStart: "Desde", quietEnd: "Hasta", quietSave: "Guardar horario", quietDefault: "Usar el horario del servicio", quietCurrent: "Silencio de {{start}} a {{end}}", quietOff: "Sin horario de silencio", quietSourceDefault: "Horario del servicio", quietSourceMine: "Horario tuyo", quietSameHour: "Con la misma hora en los dos, no hay horario de silencio.", eventsTitle: "Qué avisos quieres", eventsIntro: "Los que no cambies siguen activados.", event: { celebrationPublished: "Mi celebración se publicó", companionRequested: "Un invitado pide más acompañantes", giftRequested: "Alguien pide reservar un regalo", leadCapReached: "Un proveedor alcanzó su tope de consultas" }, pushSetup: "Configurar avisos en este dispositivo"
  },
  push: {
    channelName: "Avisos de tus celebraciones",
    back: "Volver a las preferencias de avisos",
    title: "Avisos en este dispositivo", intro: "Te avisamos cuando alguien confirme o pida acompañantes. Puedes apagarlos cuando quieras en Preferencias.",
    enable: "Activar avisos push", registering: "Activando…", enabled: "Este dispositivo recibirá avisos push.", denied: "Los avisos están bloqueados. Actívalos en los ajustes del sistema para esta app.", openSettings: "Abrir ajustes",
    unsupported: "Los avisos push necesitan un teléfono real con la app instalada. Este entorno no los admite.", failed: "No pudimos activar los avisos. Inténtalo de nuevo.", noProject: "Falta configurar el proyecto de notificaciones de la app.", disable: "Quitar este dispositivo", preferences: "Preferencias de avisos",
    invite: { title: "Recibe estos avisos en tu teléfono", body: "Te avisamos al momento cuando alguien confirme, cambie su respuesta o pida acompañantes, aunque la app esté cerrada.", action: "Activar avisos push" },
    readyBody: "Actívalos y este teléfono recibe cada aviso al momento.", 
    advanced: "Dispositivos y envíos",
    state: { ready: "Avisos al instante", enabled: "Este teléfono ya recibe avisos", denied: "Los avisos están apagados", unsupported: "Aquí no hay avisos push" },
    devicesTitle: "Dispositivos registrados", devicesEmpty: "Todavía no hay dispositivos registrados para recibir avisos push.", platform: { ios: "iPhone", android: "Android" },
    deviceStatus: { ACTIVE: "Activo", REVOKED: "Quitado", INVALID: "Inválido" }, registeredOn: "registrado el {{date}}", inactiveReason: "Este dispositivo ya no recibe avisos; vuelve a activarlo desde el teléfono.",
    test: "Enviar aviso de prueba", testQueued: "Aviso de prueba en camino.", removeTitle: "¿Quitar este dispositivo?", removeBody: "Dejará de recibir avisos push de esta celebración. Puedes activarlo otra vez desde el teléfono.",
    deliveriesTitle: "Envíos recientes", deliveriesIntro: "Qué pasó con cada aviso push enviado a tus dispositivos.", deliveriesEmpty: "Todavía no se envió ningún aviso push.",
    delivery: { PENDING: "En cola", SENDING: "Enviando", TICKETED: "Entregado al servicio de push", ACCEPTED: "Aceptado por el dispositivo", RETRY: "Reintentando", FAILED: "No se pudo enviar", UNCERTAIN: "Sin confirmar", DEFERRED: "Pospuesto", SUPPRESSED: "Omitido según tus preferencias", CANCELLED: "Cancelado" },
    attempts: "{{count}} intentos · disponible desde {{date}}", problem: { deviceGone: "Este teléfono ya no está registrado para recibir avisos. Vuelve a activarlos desde el teléfono.", other: "El servicio de avisos no pudo entregar este aviso." }
  }
} as const;
