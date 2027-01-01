export const esBO = {
  common: { loading: "Cargando…", retry: "Reintentar", cancel: "Cancelar", save: "Guardar", signOut: "Cerrar sesión", more: "Más", actions: "Acciones", close: "Cerrar", empty: "No hay resultados." },
  auth: {
    signOut: { title: "¿Estás seguro de cerrar sesión?", body: "Puedes cancelar para seguir en tu cuenta." },
    restoreUnavailable: { title: "No pudimos recuperar tu sesión", body: "Revisa tu conexión e inténtalo de nuevo. No hace falta cerrar sesión.", retry: "Reintentar" },
    email: "Correo", password: "Contraseña", signIn: "Entrar", register: "Crear mi cuenta", forgotPassword: "¿Olvidaste tu contraseña?",
    signInTitle: "Entra a DOne", signInIntro: "Retoma tu invitación o tus servicios donde los dejaste.",
    registerTitle: "Crea tu cuenta", registerIntro: "Dinos quién eres y qué vas a hacer. Te toma dos minutos.",
    recoverTitle: "Recupera tu contraseña", recoverIntro: "Escribe el correo de tu cuenta y te enviamos un código de 6 dígitos para elegir una contraseña nueva.",
    recoverSend: "Enviar código", recoverSent: "Listo. Si hay una cuenta con ese correo, te enviamos un enlace que vence en 30 minutos. Revisa también la carpeta de spam.",
    signingIn: "Entrando…", creating: "Creando tu cuenta…",
    backToSignIn: "Volver a entrar", noAccount: "¿Aún no tienes cuenta?", haveAccount: "¿Ya tienes cuenta?",
    role: "¿Qué vas a hacer en DOne?", roleHost: "Organizo una celebración", roleHostHint: "Creo mi invitación y veo quién viene.", roleProvider: "Ofrezco servicios", roleProviderHint: "Recibo solicitudes de quienes organizan.", rolePlanner: "Ayudo a organizar", rolePlannerHint: "Ofrezco organización de eventos como servicio profesional: aparezco en el marketplace y llevo los eventos de mis clientes.", rolePlannerNotice: "Tu ficha en «Organizadores de eventos» pasa por la revisión del equipo de DOne antes de aparecer en el marketplace y recibir cotizaciones.", organizerProviderReview: "Por ahora el equipo de DOne habilita las fichas de organización de eventos. Escríbenos y te avisamos cuando la tuya esté lista:",
    sectionRole: "Qué vas a hacer", sectionAbout: "Tus datos", sectionAccess: "Tu acceso", givenName: "Nombre", familyName: "Apellido", phone: "Celular", phoneHint: "Lo usamos para avisos importantes.", city: "Ciudad", cityOther: "Otra ciudad", cityOtherLabel: "¿En qué ciudad estás?", organizationPlanner: "Nombre de tu empresa o equipo", organizationPlannerHint: "Así te verán quienes te sumen a sus celebraciones.", passwordConfirmation: "Repite la contraseña", marketingOptIn: "Quiero recibir novedades y consejos por correo (opcional).",
    passwordHint: "Mínimo 12 caracteres. Una frase que recuerdes sirve.", showPassword: "Mostrar contraseña", hidePassword: "Ocultar contraseña", passwordsMatch: "Las contraseñas coinciden.", brandPitch: "Invitas hoy. Mañana sabes quién viene.", brandBody: "Tus invitados responden en un toque, sin crear cuenta. Tú ves la lista al día.",
    sessionEnded: "Tu sesión terminó. Entra otra vez para seguir.",
    reset: { title: "Elige una contraseña nueva", intro: "Al guardarla se cierran todas tus sesiones abiertas, también en otros dispositivos.", newPassword: "Contraseña nueva", submit: "Guardar contraseña", busy: "Guardando…", doneTitle: "Tu contraseña cambió", doneBody: "Cerramos tus sesiones abiertas. Entra con la contraseña nueva.", goSignIn: "Ir a entrar", linkInvalidTitle: "Este enlace ya no sirve", linkInvalidBody: "Puede que ya lo hayas usado, que haya pasado más de media hora o que pidieras uno más nuevo. Vuelve a recuperar tu contraseña desde el principio.", requestNew: "Recuperar mi contraseña" },
    verify: { title: "Confirmando tu correo", checking: "Un momento, estamos confirmando tu correo…", doneTitle: "Correo confirmado", doneBody: "Gracias. Ya sabemos que este correo es tuyo.", continue: "Continuar", failedBody: "No pudimos confirmarlo ahora. Revisa tu conexión y vuelve a intentarlo.", linkInvalidTitle: "Este enlace ya no sirve", linkInvalidBody: "Puede que ya lo hayas usado o que haya vencido (dura 24 horas). Entra a tu cuenta y te ofrecemos uno nuevo.", linkInvalidSignedIn: "Puede que ya lo hayas usado o que haya vencido (dura 24 horas). Si tu correo sigue sin confirmar, te enviamos uno nuevo.", resend: "Enviar un enlace nuevo", resent: "Listo. Si tu correo aún no estaba confirmado, te llegará un enlace nuevo en unos minutos." },
    signup: {
      progress: "Tu registro", step: "Paso {{step}} de 4", back: "Atrás", next: "Siguiente",
      stepLabels: { email: "Tu correo", account: "Tu cuenta", contact: "Cómo contactarte", access: "Tu acceso" },
      email: { title: "Empecemos por tu correo", intro: "Te enviamos un código de 6 dígitos para comprobar que el correo es tuyo.", send: "Enviar código", sending: "Enviando…" },
      code: { title: "Revisa tu correo", intro: "Si el correo es válido, te enviamos un código de 6 dígitos. Escríbelo aquí.", forEmail: "Correo: {{email}}", label: "Código de 6 dígitos", verify: "Verificar código", verifying: "Verificando…", invalid: "Código incorrecto o vencido. Pide otro.", resend: "Pedir otro código", resendIn: "Pedir otro código en {{seconds}} s", resent: "Listo. Si el correo es válido, te enviamos otro código.", change: "Cambiar el correo", proofExpired: "La verificación del correo venció. Pide un código nuevo para seguir." },
      haveAccount: "Ya tengo cuenta, entrar",
      account: { title: "Cuéntanos quién eres", intro: "Elige cómo vas a usar DOne y dinos tu nombre." },
      contact: { title: "¿Cómo te contactamos?", intro: "Solo te pedimos tu celular y tu ciudad." },
      access: { title: "Crea tu contraseña", intro: "Es el último paso. Con ella entras la próxima vez." },
      verified: "Correo verificado"
    },
    recovery: {
      codeTitle: "Revisa tu correo", codeIntro: "Si hay una cuenta con {{email}}, te enviamos un código de 6 dígitos. Vence en 10 minutos.",
      codeLabel: "Código de 6 dígitos", verify: "Verificar código", verifying: "Verificando…", invalid: "El código es incorrecto o venció. Revísalo o pide uno nuevo.",
      resend: "Pedir otro código", resendIn: "Pedir otro código en {{seconds}} s", resent: "Si hay una cuenta con ese correo, te enviamos un código nuevo. Usa el último que te llegue.",
      locked: "Probaste el código demasiadas veces. Pide uno nuevo para seguir.", spam: "¿No te llega? Revisa la carpeta de spam o promociones.", change: "Cambiar el correo",
      newTitle: "Elige una contraseña nueva", newIntro: "Al guardarla entras aquí y cerramos tu sesión en los demás dispositivos.",
      newPassword: "Contraseña nueva", confirm: "Repite la contraseña nueva", submit: "Guardar y entrar", busy: "Guardando…",
      expired: "Pasó mucho tiempo desde que verificaste el código. Empieza de nuevo y te enviamos otro.", expiredTitle: "El código ya no sirve", startOver: "Empezar de nuevo"
    },
    consent: { sentence: "Acepto los [terms] y la [privacy].", openTerms: "Abrir los Términos de uso", openPrivacy: "Abrir la Política de privacidad" },
    resend: { soon: "Podrás pedir otro código en {{seconds}} segundos.", ready: "Ya puedes pedir otro código." },
    device: {
      title: "Confirma que eres tú", intro: "Entraste desde un dispositivo nuevo. Te enviamos un código de 6 dígitos a {{email}}.",
      label: "Código de 6 dígitos", verify: "Confirmar y entrar", verifying: "Confirmando…", invalid: "El código es incorrecto o venció. Revísalo o pide uno nuevo.",
      remember: "Recordar este dispositivo", rememberHint: "No te pediremos el código otra vez aquí. No lo marques en un equipo compartido.",
      resend: "Pedir otro código", resendIn: "Pedir otro código en {{seconds}} s", resent: "Te enviamos un código nuevo. El anterior ya no sirve.",
      change: "Usar otra cuenta", locked: "Probaste el código demasiadas veces. Pide uno nuevo para seguir.",
      notYou: "Si no fuiste tú, cambia tu contraseña"
    },
    emailCode: {
      title: "Verifica tu correo", intro: "Para publicar y enviar tu invitación necesitamos comprobar que el correo de tu cuenta es tuyo. Puedes seguir armándola mientras tanto.",
      send: "Enviar código", sending: "Enviando…", sentTo: "Te enviamos un código de 6 dígitos. Escríbelo aquí.", label: "Código de 6 dígitos", verify: "Verificar y continuar", verifying: "Verificando…",
      invalid: "El código es incorrecto o venció. Revísalo o pide uno nuevo.", verifyFailed: "No pudimos verificar el código. Revisa tu conexión e inténtalo de nuevo.", sessionFailed: "Tu correo quedó verificado, pero no pudimos renovar tu sesión. Cierra sesión y vuelve a entrar para publicar.", resend: "Pedir otro código", resendIn: "Pedir otro código en {{seconds}} s", resent: "Te enviamos un código nuevo.",
      later: "Ahora no", done: "Correo verificado", failed: "No pudimos enviar el código. Inténtalo de nuevo en un momento."
    },
    validation: { invalidCode: "Escribe los 6 dígitos del código.", invalidPhone: "Revisa el celular: faltan o sobran dígitos.", passwordMismatch: "Las contraseñas no coinciden.", required: "Falta este dato.", invalidEmail: "Revisa el correo: debe verse como nombre@correo.com.", passwordShort: "Usa al menos 12 caracteres. Una frase corta funciona bien.", passwordBytes: "Esa contraseña es muy larga. Prueba con una más corta.", passwordLong: "Usa como máximo 128 caracteres.", passwordRule: "Esa contraseña no cumple la regla: entre 12 y 128 caracteres. Prueba con otra frase.", tooLong: "Es demasiado largo.", linkInvalid: "Este enlace ya no sirve." },
    failure: { invalidCredentials: "Ese correo y esa contraseña no coinciden. Revísalos o recupera tu contraseña.", emailTaken: "No pudimos crear la cuenta con esos datos. Prueba con otro correo, o entra si ya tienes cuenta.", validation: "Algunos datos no son válidos. Revisa los campos marcados.", offline: "Sin conexión por ahora. Revisa tu internet y vuelve a intentarlo.", unavailable: "Las cuentas no responden por ahora. Prueba de nuevo en unos minutos.", unknown: "Algo no salió como esperábamos. Inténtalo de nuevo.", forbidden: "Esta cuenta no puede hacer eso. Si crees que es un error, escríbenos.", rateLimited: "Hubo muchos intentos. Podrás volver a intentarlo en {{seconds}} s.", rateLimitedNoWait: "Hubo muchos intentos. Espera un momento y vuelve a intentarlo." },
    guard: { checking: "Abriendo tu espacio…", forbiddenTitle: "Esta sección es de otra cuenta", forbiddenBody: "Con esta cuenta no se puede abrir. Entra con la que corresponde o vuelve a tu espacio.", goHome: "Ir a mi espacio", noRole: "Tu cuenta todavía no tiene un rol asignado. Quien administra DOne puede asignarlo.", partnerRequest: "¿Tienes un negocio de eventos? Solicita ser partner" }
  },
  connection: {
    offline: "Sin conexión", server: "DOne no responde", slow: "Actualizando", withTime: "{{state}} · datos de las {{time}}", withDate: "{{state}} · datos del {{time}}", back: "Conexión recuperada. Tus datos están al día.",
    needed: {
      offline: { title: "Para esto necesitas conexión", changes: "Sin internet puedes ver tus celebraciones, invitados y regalos. Los cambios se hacen cuando vuelva la conexión.", guest: "La ficha de cada invitado necesita conexión para abrirse. Sin internet puedes ver la lista con sus respuestas." },
      server: { title: "DOne no responde por ahora", changes: "Mientras tanto puedes ver tus celebraciones, invitados y regalos. Los cambios se hacen cuando DOne vuelva a responder.", guest: "La ficha de cada invitado se abre cuando DOne vuelva a responder. Mientras tanto puedes ver la lista con sus respuestas." }
    }
  },
  errorBoundary: { title: "Esta parte no se pudo mostrar", body: "Algo falló al abrir esta pantalla. Tus datos están a salvo. Prueba de nuevo o vuelve al inicio.", retry: "Reintentar", home: "Ir al inicio" },
  notFound: { title: "Esta página no existe", intro: "Puede que el enlace esté incompleto. Vuelve al inicio y seguimos desde ahí.", home: "Ir al inicio" },
  language: { label: "Idioma", "es-BO": "Español", "en-US": "English", "pt-BR": "Português" },
  invitation: {
    title: "Abre tu invitación", body: "Este enlace está pensado para la app de DOne. Si la tienes instalada, ábrela desde aquí; si no, puedes continuar en el navegador.", openApp: "Abrir en la app de DOne",
    pendingTitle: "Este enlace usa un formato anterior", pendingBody: "Falta el nombre de la celebración en el enlace. Pide a quien te invitó que te envíe el enlace actualizado o ábrelo desde la app de DOne, que sí puede resolverlo.", appTitle: "Abriendo tu invitación", appBody: "Este enlace es de un formato anterior y no dice a qué celebración pertenece. Pídele a quien te invitó el enlace actualizado.", invalidTitle: "Este enlace no abre", invalidBody: "Puede que le falte un pedazo o que ya haya vencido. Pídele uno nuevo a quien te invitó.", home: "Ir al inicio"
  },
  stubs: { host: { title: "Panel del anfitrión", description: "Gestiona tu celebración desde un solo lugar." }, provider: { title: "Portal del proveedor", description: "Revisa y responde tus solicitudes." }, guest: { title: "Tu invitación", description: "Confirma tu asistencia y descubre los detalles." } },
  ui: {
    partnerDisclaimer: "Enlace patrocinado: al abrirlo sales de DOne. DOne conecta, pero no presta ni garantiza el servicio del proveedor.", action: "Acción", loading: "Cargando…", empty: "No hay información disponible.", genericError: "No se pudo completar la acción.", close: "Cerrar", emptyTable: "No hay registros.", chooseFile: "Seleccionar archivo", dismiss: "Descartar aviso", moreOptions: "Más opciones", searchPlaceholder: "Buscar", searchNoResults: "Sin resultados",
    formatLocale: "es-BO", datePlaceholder: "Elegir fecha", datePreviousMonth: "Mes anterior", dateNextMonth: "Mes siguiente", dateToday: "Hoy", dateClear: "Borrar fecha", timePlaceholder: "Elegir hora", timeAm: "a. m.", timePm: "p. m.", timeHour: "Hora", timeMinute: "Minutos", timePeriod: "Mañana o tarde", timeDone: "Listo", timeClear: "Borrar", confirmChange: "Confirmar cambio", cancel: "Cancelar",
    catalogTitle: "Catálogo de componentes", catalogIntro: "Cada bloque es un estado. Mismos tokens en claro y oscuro.", catalogActions: "Acciones", catalogState: "Estado:", catalogSave: "Guardar", catalogBlocked: "Bloqueado",
    catalogOpenDialog: "Abrir diálogo", catalogOpenPanel: "Abrir panel", catalogName: "Nombre", catalogNamePlaceholder: "Escribe tu nombre", catalogNameError: "Escribe tu nombre completo.", catalogOption: "Opción", catalogOptionOne: "Opción uno", catalogOptionTwo: "Opción dos", catalogOptionError: "Elige una opción.",
    catalogTerms: "Acepto los términos", catalogTermsError: "Debes aceptar.", catalogDate: "Fecha", catalogAttachment: "Adjunto", catalogCard: "Contenido de la tarjeta", catalogRowName: "Invitación", catalogRowStatus: "Activa", catalogColName: "Nombre", catalogColStatus: "Estado",
    catalogPanel: "Panel", catalogPanelBody: "Contenido del panel.", catalogDialog: "Confirmación", catalogDialogBody: "Revisa esta acción antes de continuar.", catalogDone: "Acción completada"
  },
  errors: { unauthorized: "Tu sesión expiró.", signInAgain: "Iniciar sesión de nuevo", forbidden: "No tienes permisos para realizar esta acción.", conflict: "Este recurso cambió. Actualiza e inténtalo nuevamente.", validation: "Revisa los datos ingresados.", tooMany: "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.", tooManyWait: "Demasiadas solicitudes. Espera {{seconds}} s e inténtalo de nuevo." },
  org: {
    nav: "Organizaciones", title: "Organizaciones", intro: "Agrupa a tu equipo para compartir celebraciones.",
    createTitle: "Nueva organización", nameLabel: "Nombre de la organización", nameHelp: "Hasta 120 caracteres.", create: "Crear organización", creating: "Creando…", created: "Organización creada.",
    plannerOnly: "Solo las cuentas de organizador de eventos pueden crear organizaciones.",
    listTitle: "Tus organizaciones", empty: "Todavía no perteneces a ninguna organización.", open: "Ver {{name}}", owner: "Propietario", retry: "Reintentar",
    membersTitle: "Miembros de {{name}}", noMembers: "Aún no hay miembros.", memberHost: "Anfitrión", memberPlanner: "Organizador de eventos", memberYou: "Tú", memberNoEmail: "Persona sin correo visible",
    addTitle: "Invitar a una persona", emailLabel: "Correo de la persona", emailHelp: "Le llega una invitación por correo. Entra al equipo solo si la acepta; si aún no tiene cuenta, puede crearla desde el correo.", roleLabel: "Rol en la organización", add: "Enviar invitación", adding: "Enviando…", added: "Invitación enviada a {{email}}. Entra al equipo cuando la acepte.",
    ownerOnly: "Solo el propietario puede invitar a otras personas.",
    pendingTitle: "Invitaciones pendientes", pendingEmpty: "No hay invitaciones pendientes.", pendingRole: "{{role}} · vence el {{date}}", revoke: "Retirar", revoking: "Retirando…", revokeLabel: "Retirar la invitación de {{email}}", revoked: "Invitación retirada. El enlace ya no funciona.",
    myInvitations: "Ver las invitaciones que recibí",
    validation: { nameRequired: "Escribe un nombre para la organización.", nameTooLong: "El nombre admite hasta 120 caracteres.", emailRequired: "Escribe el correo de la persona.", emailInvalid: "Escribe un correo válido, por ejemplo nombre@correo.com." },
    errors: { notFound: "No encontramos esta organización. Actualiza la lista e inténtalo de nuevo.", conflict: "No se pudo invitar: esa persona ya es miembro, o la organización tiene demasiadas invitaciones pendientes. Retira alguna y vuelve a intentarlo.", forbidden: "No tienes permiso para esta acción en esta organización.", revokeGone: "Esa invitación ya no estaba pendiente. Actualizamos la lista." },
    inbox: {
      title: "Invitaciones", intro: "Aquí ves las organizaciones que te invitaron. Solo entras si aceptas.", empty: "No tienes invitaciones pendientes.",
      unverified: "Verifica tu correo para ver aquí tus invitaciones. Mientras tanto, puedes responder desde el enlace que te llegó por correo.",
      card: "{{organization}} te invita como {{role}}.", expires: "Vence el {{date}}.",
      fromLinkTitle: "Te invitaron a una organización", fromLinkBody: "Acepta para unirte al equipo, o rechaza la invitación.",
      accept: "Aceptar", accepting: "Aceptando…", decline: "Rechazar", declining: "Rechazando…",
      acceptLabel: "Aceptar la invitación de {{organization}}", declineLabel: "Rechazar la invitación de {{organization}}", thisOrganization: "esta organización",
      confirmDeclineTitle: "¿Rechazar la invitación?", confirmDeclineBody: "No podrás aceptarla después. Si cambias de idea, pide una invitación nueva.",
      accepted: "Listo, ya eres parte del equipo.", declined: "Rechazaste la invitación.", goToTeams: "Ver mis organizaciones",
      errors: { notFound: "Esta invitación ya no está disponible: venció, ya fue respondida o es para otra cuenta. Entra con la cuenta del correo invitado.", forbidden: "Para responder, abre el enlace del correo de la invitación o verifica tu correo.", conflict: "Ya perteneces a esta organización." }
    }
  },
  phoneField: { country: "Código de país" },
  places: {
    country: "País", city: "Ciudad", cityNone: "Sin ciudad", cityOther: "Otra ciudad", cityOtherLabel: "Escribe tu ciudad", cityOtherPlaceholder: "Por ejemplo, Vallegrande",
    countries: { BO: "Bolivia", AR: "Argentina", BR: "Brasil", CL: "Chile", CO: "Colombia", EC: "Ecuador", PY: "Paraguay", PE: "Perú", UY: "Uruguay", VE: "Venezuela", MX: "México", US: "Estados Unidos", ES: "España" }
  },
  theme: {
    title: "Apariencia", label: "Tema de la app", darkMode: "Modo oscuro", system: "Sistema", light: "Claro", dark: "Oscuro",
    help: "«Sistema» sigue el modo de tu dispositivo. La invitación que ven tus invitados no cambia."
  }
} as const;
