/**
 * B6 / L5 · Textos legales de DOne (Política de privacidad y Términos de uso), reescritos el 30-11-2026 a partir de lo que el
 * código hace hoy (FE y BE `chore/deploy-contabo-coolify`). Marco: Constitución Política del Estado (arts. 21 y 130), Ley 164 y su
 * reglamento (DS 1793), Código de Comercio y Ley 453; el RGPD se toma como referencia para invitados del exterior.
 *
 * Los datos de la empresa que faltan ([RAZÓN SOCIAL], [NIT] y [DOMICILIO]) son marcadores visibles a propósito: TEST puede
 * publicarlos, pero el chequeo de lanzamiento (`check:legal-release`) hace fallar un build de producción mientras quede alguno.
 * Antes de producción, un abogado revisa el texto (docs/progress/L5-legal.md).
 * Los plazos siguen la decisión D-5. Formato de los cuerpos: párrafos separados por una línea en blanco, "- " abre un elemento de
 * lista y "### " un subtítulo.
 */
export const legalEsBO = {
  version: "2026-12-06",
  effectiveDate: "6 de diciembre de 2026",
  updated: "Versión {{version}} · Vigente desde el {{date}}",
  contents: "En esta página",
  backToTop: "Volver al índice",
  back: "Volver",
  links: { privacy: "Política de privacidad", terms: "Términos de uso" },
  privacy: {
    title: "Política de privacidad",
    description: "Qué datos trata DOne cuando creas una invitación, respondes a una o publicas tus servicios: para qué, con quién se comparten, cuánto tiempo se guardan y cómo ejercer tus derechos.",
    lead: "DOne te ayuda a crear invitaciones digitales y a saber quién viene a tu celebración. Para eso necesitamos algunos datos tuyos y de tus invitados. Aquí te contamos cuáles, para qué los usamos y qué puedes hacer con ellos, sin letra chica.",
    sections: {
      summary: {
        heading: "En pocas palabras",
        body: "- Solo pedimos los datos que el servicio necesita para funcionar.\n- No vendemos tus datos ni los usamos para publicidad. DOne no tiene anuncios ni rastreadores de terceros.\n- Los contactos, los nombres y las notas de los invitados se guardan cifrados.\n- Nuestros servidores están en Francia, dentro de la Unión Europea.\n- Puedes borrar tu cuenta cuando quieras desde la app. Al hacerlo borramos tus celebraciones y sus invitados.\n- Para cualquier duda o pedido escríbenos a privacidad@doneapp.events."
      },
      controller: {
        heading: "Quién es el responsable",
        body: "El responsable de tus datos es [RAZÓN SOCIAL], con NIT [NIT] y domicilio en [DOMICILIO], Bolivia. Es la empresa que opera DOne, en la web (doneapp.events) y en las apps para iOS y Android.\n\nPara todo lo relacionado con tus datos personales puedes escribir a privacidad@doneapp.events."
      },
      roles: {
        heading: "Quién decide sobre cada dato",
        body: "En DOne participan tres tipos de personas y no todas tienen el mismo papel:\n\n- Anfitrión: quien crea la celebración (también los organizadores a quienes el anfitrión da acceso). DOne es responsable de los datos de su cuenta.\n- Invitado: quien recibe la invitación y responde. El anfitrión decide a quién invita y para qué usa la lista; DOne guarda y procesa esos datos por encargo del anfitrión y solo para prestarle el servicio.\n- Proveedor: el negocio que publica sus servicios o productos en el directorio de DOne. DOne es responsable de los datos de su cuenta y de su ficha.\n\nSi eres invitado y quieres saber por qué te escribieron, el primer contacto es tu anfitrión. También puedes escribirnos y te ayudaremos."
      },
      data: {
        heading: "Qué datos recogemos",
        body: "### Si creas una cuenta (anfitriones y organizadores)\n- Nombre y apellido, correo, teléfono, país, ciudad, idioma y zona horaria.\n- Tu contraseña, que nunca guardamos tal cual: guardamos solo una huella irreversible (bcrypt).\n- La versión de estos textos que aceptaste y la fecha, y si aceptaste recibir novedades.\n- Las celebraciones que creas: tipo, fecha, lugar, textos, fotos, música, diseño y la lista de regalos.\n- Los dispositivos en los que elegiste que confiemos y los códigos de verificación que te enviamos (guardados como huella y por pocos minutos).\n\n### Si eres invitado\n- Nombre y forma de contacto (correo o teléfono), que carga el anfitrión o que escribes tú al responder.\n- Tu respuesta, el número de acompañantes y el idioma en que viste la invitación.\n- Lo que decidas escribir: notas de alimentación o de salud (por ejemplo, una alergia) y un mensaje para el anfitrión. No las pedimos como obligatorias: escribe solo lo que quieras compartir.\n- Cómo se registró tu consentimiento: si te cargó el anfitrión (a mano o con un archivo) o si respondiste tú en el formulario público, y cuándo.\n- Si reservas un regalo de la lista: qué regalo y cuántas unidades. DOne no cobra ni procesa pagos.\n\n### Si eres proveedor\n- Datos del negocio y de contacto: nombre comercial, teléfono, ciudad, servicios, productos, precios y fotos.\n- Para verificar tu negocio: razón social, NIT, dirección, nombre y número de carnet del representante, cuenta bancaria y los documentos que subes. El número de carnet y la cuenta bancaria se guardan cifrados.\n- Las cotizaciones y consultas que recibes, con los datos que escribe quien te contacta.\n\n### Datos técnicos\n- Al usar la app o la web, nuestro servidor recibe tu dirección IP y datos de tu navegador o dispositivo. Los usamos para limitar abusos (por ejemplo, demasiados intentos desde una misma red) y no los guardamos en una base de datos.\n- Si activas las notificaciones en el teléfono, guardamos un identificador de tu instalación y el código de notificaciones del sistema, cifrado.\n- Cuando alguien toca un enlace hacia un proveedor, registramos el clic sin la IP ni el navegador: guardamos una huella seudónima de esos dos datos, el tipo de dispositivo, la ciudad, el idioma y desde qué página llegó. Nunca guardamos quién es el invitado.\n- Si denuncias una invitación por contenido inapropiado, guardamos una huella de tu IP (no la IP) para evitar denuncias repetidas.\n\n### Lo que no recogemos\n- No guardamos tu ubicación. Solo se guarda el punto del mapa que el anfitrión confirma como lugar del evento.\n- No leemos tus contactos ni el resto de tu galería de fotos.\n- No pedimos datos de tarjetas ni de pago.\n- Las fotos que subes se procesan para quitarles los datos ocultos (como la ubicación GPS de la cámara)."
      },
      purposes: {
        heading: "Para qué los usamos y con qué base",
        body: "Cada uso tiene una razón que lo permite. En Bolivia nos apoyamos en tu consentimiento, en el contrato que aceptas al registrarte y en las obligaciones legales; para invitados del exterior seguimos además las bases del Reglamento General de Protección de Datos europeo (RGPD).\n\n- Crear y gestionar tu cuenta, publicar tu invitación y mostrarte quién respondió. Base: el contrato de uso que aceptas.\n- Que tus invitados reciban la invitación, respondan y reserven regalos. Base: el encargo del anfitrión y, cuando el invitado responde por sí mismo, su consentimiento.\n- Enviarte los mensajes que el servicio necesita: verificar tu correo, recuperar tu contraseña, avisarte de una respuesta nueva o enviar la invitación por correo. Base: el contrato.\n- Enviarte novedades de DOne, solo si lo aceptaste. Base: tu consentimiento, que puedes retirar en cualquier momento.\n- Mostrar tu ficha de proveedor, verificar tu negocio y hacerte llegar cotizaciones. Base: el contrato con el proveedor.\n- Contar los clics hacia proveedores para mostrarles estadísticas y cobrarles según su acuerdo. Base: el contrato con el proveedor y nuestro interés legítimo, sin identificar al invitado.\n- Proteger el servicio, prevenir fraudes y abusos, y moderar contenido denunciado. Base: nuestro interés legítimo en mantener DOne seguro.\n- Cumplir obligaciones legales y responder a autoridades. Base: la obligación legal.\n\nNo tomamos decisiones automáticas que tengan efectos legales sobre ti ni creamos perfiles para publicidad."
      },
      sharing: {
        heading: "Con quién los compartimos",
        body: "No vendemos ni alquilamos datos personales. Solo los comparten estas personas y empresas, y únicamente lo necesario:\n\n### Dentro de DOne\n- El anfitrión y los organizadores que él autoriza ven a sus invitados y sus respuestas.\n- El anfitrión puede usar el teléfono de un invitado para escribirle desde su propio WhatsApp con el enlace personal de su invitación: DOne arma el enlace de WhatsApp con el mensaje, pero no lo envía ni lee la conversación; el envío lo hace el anfitrión desde su WhatsApp.\n- Si el anfitrión publicó un teléfono de contacto en la invitación, el invitado puede tocar «Escribir por WhatsApp» para escribirle: DOne abre un chat de WhatsApp con ese número y un saludo con el título de la invitación, que el invitado puede cambiar; DOne no envía ese mensaje, no lo guarda ni registra que se tocó el botón.\n- Quien tenga el enlace de una invitación ve lo que el anfitrión publicó en ella, incluido el lugar marcado en el mapa.\n- Si pides una cotización a un proveedor, recibe los datos que escribes en esa solicitud.\n\n### Empresas que nos prestan servicios\n- Contabo (Alemania): aloja nuestros servidores y bases de datos en un centro de datos en Francia.\n- Backblaze o Cloudflare (Estados Unidos), el que usemos para las copias externas: guarda fuera de Contabo una copia diaria de las bases de datos, de las fotos y de los documentos de verificación de proveedores, para poder recuperar el servicio ante un desastre. La copia de las bases de datos va cifrada con una clave que solo tenemos nosotros. Las fotos y los documentos quedan protegidos por el cifrado en reposo de ese proveedor, que sí administra su clave.\n- Resend (Estados Unidos): envía los correos del servicio (verificación, recuperación de contraseña, invitaciones y avisos). Recibe la dirección de correo y el contenido del mensaje.\n- Expo (Estados Unidos), Apple y Google: entregan las notificaciones en tu teléfono si las activaste. Reciben el código de notificaciones y el texto del aviso.\n- OpenStreetMap (Fundación OpenStreetMap, Reino Unido): cuando el anfitrión busca una dirección, nuestro servidor la consulta en su buscador Nominatim sin enviar quién la busca; no escribas datos personales en esa búsqueda. Cuando tocas «Ver mapa», tu navegador o la app descarga los mapas de sus servidores, que reciben tu IP. En el editor de la invitación, el mapa del lugar marcado se abre solo, así que el dispositivo del anfitrión lo descarga sin tocar «Ver mapa».\n- Google Fonts (Google, Estados Unidos): la web y los diseños de invitación cargan tipografías desde Google, que recibe tu IP y datos de tu navegador.\n- YouTube, Vimeo o Spotify: solo si la invitación tiene un video o una canción de esos sitios y tocas para reproducirlo. Antes de tocar te avisamos; hasta entonces no se carga nada.\n- Cloudflare (Estados Unidos): cuando esté activo, una verificación antispam en los formularios públicos de cotización, que recibe tu IP y datos de tu navegador.\n\n### Traducción automática\nCuando una invitación se traduce a otro idioma, la traducción se hace con un motor de código abierto instalado en nuestro propio servidor. Los textos no se envían a empresas de traducción externas.\n\n### Otros casos\n- Autoridades bolivianas, cuando una ley o una orden judicial nos obligue, y solo lo que pidan.\n- Si DOne se vende o se fusiona con otra empresa, tus datos pasarán a la nueva responsable con las mismas garantías, y te avisaremos antes."
      },
      transfers: {
        heading: "Transferencias internacionales",
        body: "Nuestros servidores están en Francia, así que tus datos salen de Bolivia para guardarse allí. Algunos de los servicios de la sección anterior (correo, notificaciones, tipografías y verificación antispam) están en Estados Unidos, y el proveedor de copias externas es una empresa de Estados Unidos.\n\nTrabajamos con empresas cuyas condiciones las obligan a proteger los datos y a usarlos solo para prestarnos el servicio. Para personas en la Unión Europea, esos proveedores ofrecen las cláusulas contractuales tipo aprobadas por la Comisión Europea para este tipo de transferencias.\n\nAl aceptar esta política consientes estas transferencias, necesarias para que DOne funcione."
      },
      retention: {
        heading: "Cuánto tiempo los guardamos",
        body: "- Tu cuenta: mientras exista. Si la borras, borramos en cascada tus celebraciones, sus invitados, fotos e historial en todos nuestros servicios.\n- Celebraciones: se borran solas 12 meses después de la fecha del evento, con sus invitados, respuestas y lista de regalos. El anfitrión puede borrarlas antes.\n- Datos de un invitado: hasta que se borre la celebración o hasta que el anfitrión o el propio invitado pida borrarlos. Al borrarlo, su nombre y contacto se reemplazan y sus notas se eliminan.\n- Copias de seguridad: se hacen cada día, en nuestro servidor y en el proveedor de copias externas, y se conservan como máximo 90 días. Lo que borras desaparece de ellas cuando caducan.\n- Sesiones: el acceso dura 15 minutos y se renueva hasta por 30 días. Un dispositivo de confianza se recuerda 60 días desde su último uso y nunca más de 180.\n- Códigos y enlaces: los códigos por correo vencen en 10 minutos, el enlace para cambiar la contraseña en 30 minutos y el de verificar tu correo en 24 horas.\n- Registros de seguridad de tu cuenta: 180 días.\n- Búsquedas de direcciones: guardamos la respuesta 30 días, identificada solo por una huella del texto buscado.\n- Clics hacia proveedores: el tiempo necesario para las estadísticas y la facturación de cada proveedor. Si se borra la celebración de la que salió el clic, se quita el vínculo con ella.\n- Datos de verificación de proveedores: mientras la cuenta del proveedor exista y, después, el tiempo que exijan las normas comerciales y tributarias.\n\nEstos plazos se pueden ajustar tras la revisión legal; si cambian, lo indicaremos aquí."
      },
      rights: {
        heading: "Tus derechos y cómo ejercerlos",
        body: "La Constitución Política del Estado reconoce tu derecho a la privacidad e intimidad (artículo 21) y a conocer, corregir y eliminar los datos que se guardan sobre ti (acción de protección de privacidad, artículo 130). En DOne puedes pedirnos:\n\n- Acceso: saber qué datos tuyos tenemos y recibir una copia.\n- Corrección: arreglar datos equivocados o incompletos. Muchos los cambias tú mismo en tu perfil.\n- Eliminación: borrar tus datos. Tu cuenta la puedes borrar desde la app, en Perfil.\n- Oposición y retiro del consentimiento: dejar de recibir novedades o pedir que dejemos de usar un dato. Cada correo de invitación trae un enlace para darte de baja.\n- Portabilidad: recibir tus datos en un formato que puedas llevar a otro servicio.\n\n### Cómo pedirlo\nEscribe a privacidad@doneapp.events desde el correo de tu cuenta, o indícanos de qué invitación se trata si eres invitado. Si no podemos confirmar que eres tú, te pediremos un dato adicional, nunca más de lo necesario. Responderemos en un máximo de 15 días hábiles y es gratis.\n\nSi eres invitado, también puedes pedir a tu anfitrión que te borre de su lista.\n\nSi no quedas conforme con nuestra respuesta, puedes acudir a los jueces de Bolivia mediante la acción de protección de privacidad. Si vives en la Unión Europea, también puedes reclamar ante la autoridad de protección de datos de tu país."
      },
      minors: {
        heading: "Menores de edad",
        body: "Para crear una cuenta en DOne debes tener al menos 18 años. DOne no está dirigido a niñas, niños ni adolescentes.\n\nUna invitación puede incluir a menores como invitados (por ejemplo, en un cumpleaños infantil). En ese caso, el anfitrión debe contar con el permiso de sus padres, madres o tutores para cargar sus datos y debe cargar solo lo indispensable, como el nombre.\n\nSi crees que tenemos datos de un menor sin ese permiso, escríbenos a privacidad@doneapp.events y los borraremos."
      },
      security: {
        heading: "Cómo protegemos tus datos",
        body: "- Todas las conexiones con DOne van cifradas (HTTPS).\n- Los nombres, contactos, notas y mensajes de los invitados, los nombres y teléfonos de las cuentas, los códigos de notificaciones y los datos sensibles de proveedores se guardan cifrados (AES-256).\n- Las contraseñas y los códigos de verificación se guardan como huellas irreversibles.\n- Limitamos los intentos de inicio de sesión y las peticiones repetidas desde una misma red.\n- Los registros técnicos ocultan correos, teléfonos, nombres y notas.\n- Solo accede a los datos el personal que lo necesita para operar el servicio.\n\nNingún sistema es infalible. Si ocurre un incidente de seguridad que ponga en riesgo tus datos, te avisaremos sin demora con lo que pasó y lo que puedes hacer."
      },
      cookies: {
        heading: "Cookies y almacenamiento en tu dispositivo",
        body: "DOne no usa cookies de publicidad ni de analítica. Solo guarda en tu navegador o en tu teléfono lo necesario para que funcione:\n\n- Sesión: la cookie segura «rsvp_refresh» (httpOnly) te mantiene conectado en la web hasta 30 días. En la app, la sesión se guarda en el almacenamiento seguro del teléfono.\n- Dispositivo de confianza: si eliges que recordemos este dispositivo, la cookie segura «rsvp_device» (httpOnly) evita pedirte un código en cada inicio de sesión. Dura 60 días desde su último uso y nunca más de 180.\n- Idioma: la cookie «rsvp-lang» recuerda el idioma del sitio público durante un año.\n- Preferencias: el idioma y el tema claro u oscuro que elegiste.\n- Acceso del invitado: la credencial de tu enlace de invitación, solo mientras la pestaña está abierta.\n- Regalos: un recordatorio local de los regalos que fuiste a mirar en una tienda, que se borra a los 14 días. No sale de tu dispositivo.\n- Directorio: de qué invitación llegaste al directorio de proveedores, durante dos horas y solo en esa pestaña.\n- Notificaciones: el identificador de tu instalación, si las activaste.\n\nComo todo esto es necesario para el servicio, no te pedimos un permiso aparte. Puedes borrarlo desde la configuración de tu navegador o desinstalando la app; algunas funciones dejarán de recordarte."
      },
      app: {
        heading: "Permisos de la app",
        body: "La app de DOne para iOS y Android solo pide permisos cuando usas la función que los necesita:\n\n- Cámara y fotos: para subir fotos, un logo o una portada a tu invitación o a tu catálogo. Solo vemos las fotos que eliges.\n- Notificaciones: para avisarte de respuestas de invitados y de tu lista de regalos. Puedes desactivarlas en el sistema.\n- Archivos: para subir un documento de verificación de proveedor o una canción, eliges tú el archivo en el selector del sistema; no hace falta un permiso aparte.\n\nLa app no pide tu ubicación ni tus contactos, ni usa el micrófono. En la web, el botón «Usar mi ubicación» del directorio pide permiso a tu navegador y envía solo una ubicación aproximada (redondeada a un kilómetro, más o menos) para buscar proveedores cerca; no la guardamos. En el mapa donde el anfitrión marca el lugar del evento, «Usar mi ubicación» solo centra el mapa: se guarda únicamente el punto que confirmas."
      },
      changes: {
        heading: "Cambios en esta política",
        body: "Si cambiamos esta política, publicaremos la nueva versión en esta página con su número y su fecha de vigencia. Si el cambio es importante (por ejemplo, un nuevo uso de tus datos), te avisaremos por correo antes de que se aplique. Si el cambio necesita tu consentimiento, no lo aplicaremos a tus datos hasta tenerlo."
      },
      contact: {
        heading: "Contacto",
        body: "- Correo de privacidad: privacidad@doneapp.events\n- Responsable: [RAZÓN SOCIAL], NIT [NIT]\n- Domicilio: [DOMICILIO], Bolivia"
      }
    }
  },
  terms: {
    title: "Términos de uso",
    description: "Las reglas para usar DOne: tu cuenta, tus celebraciones, los datos de tus invitados, el directorio de proveedores y tus derechos como consumidor.",
    lead: "Estos términos son el acuerdo entre tú y DOne. Al crear una cuenta o usar el servicio los aceptas, así que léelos con calma. Si algo no está claro, escríbenos antes de aceptar.",
    sections: {
      acceptance: {
        heading: "Quién presta el servicio",
        body: "DOne es un servicio de [RAZÓN SOCIAL], con NIT [NIT] y domicilio en [DOMICILIO], Bolivia.\n\nAl marcar la casilla de aceptación al registrarte, o al usar DOne sin cuenta (por ejemplo, para responder a una invitación), aceptas estos términos y la Política de privacidad. Esa aceptación electrónica tiene validez según la Ley 164 y su reglamento. Guardamos qué versión aceptaste y cuándo."
      },
      definitions: {
        heading: "Palabras que usamos",
        body: "- DOne o «nosotros»: el servicio y la empresa que lo presta.\n- Anfitrión: quien crea una celebración y su invitación. Incluye a los organizadores a quienes da acceso.\n- Invitado: quien recibe una invitación y responde.\n- Proveedor: el negocio que publica servicios o productos en el directorio.\n- Celebración: el evento que crea el anfitrión, con su invitación, su lista de invitados y su lista de regalos.\n- Contenido: los textos, fotos, música, diseños y demás que alguien sube a DOne."
      },
      service: {
        heading: "Qué es DOne",
        body: "DOne permite:\n\n- Crear y publicar invitaciones digitales con un enlace propio.\n- Recibir y ordenar las confirmaciones de asistencia.\n- Compartir una lista de regalos.\n- Encontrar proveedores para la celebración y pedirles cotizaciones.\n- Traducir la invitación a otros idiomas.\n\nDOne funciona en la web y en las apps para iOS y Android. Algunas funciones pueden estar disponibles solo en una de ellas."
      },
      eligibility: {
        heading: "Quién puede usar DOne",
        body: "- Para crear una cuenta debes ser mayor de 18 años y tener capacidad para aceptar este acuerdo.\n- Si creas una cuenta en nombre de una empresa, confirmas que puedes representarla.\n- Responder a una invitación no exige cuenta. Si el invitado es menor de edad, responde con permiso de quien lo tiene a su cargo."
      },
      account: {
        heading: "Tu cuenta",
        body: "- Usa datos reales y mantenlos al día.\n- Elige una contraseña segura y no la compartas. Si crees que alguien entró a tu cuenta, cámbiala y escríbenos.\n- Eres responsable de lo que se haga desde tu cuenta, salvo que nos hayas avisado de un acceso indebido.\n- Puedes borrar tu cuenta cuando quieras desde la app, en Perfil. Al borrarla se borran también tus celebraciones y sus invitados."
      },
      hosts: {
        heading: "Si eres anfitrión",
        body: "Cuando cargas invitados, tú decides a quién invitas y para qué. Por eso te comprometes a:\n\n- Contar con el permiso de esas personas para usar su nombre y su contacto, y con el de sus padres o tutores si son menores.\n- Usar los datos y las respuestas solo para organizar tu celebración, sin compartirlos ni usarlos para otra cosa.\n- No cargar datos que no necesitas, como documentos de identidad o información de salud que la persona no te haya dado para eso.\n- Atender o reenviarnos los pedidos de tus invitados sobre sus datos.\n\nLa información de la celebración (fecha, lugar, horarios) es tuya. Revisa que sea correcta antes de compartir el enlace."
      },
      guests: {
        heading: "Si eres invitado",
        body: "- Puedes responder sin crear una cuenta. Tu enlace es personal: no lo compartas si no quieres que otra persona responda por ti.\n- Lo que escribes (tu respuesta, tus acompañantes, tus notas y tu mensaje) lo ve el anfitrión.\n- Si reservas un regalo, la reserva avisa al resto para que no se repita. Puedes cancelarla con tu enlace.\n- Si no quieres recibir más correos de una invitación, usa el enlace de baja del correo."
      },
      providers: {
        heading: "Si eres proveedor",
        body: "- La información de tu ficha (servicios, precios, fotos, horarios y condiciones) debe ser veraz, actual y completa, como exige la Ley 453. Eres responsable de ella.\n- Podemos verificar tu negocio antes de mostrar tu ficha o tus productos como regalos, y pedirte documentos para hacerlo.\n- Los acuerdos, precios, pagos, facturas, entregas y garantías son entre tú y tu cliente. DOne facilita el contacto, pero no es parte de esa venta.\n- Los datos de quienes te contactan solo puedes usarlos para responder a esa consulta.\n- Las condiciones comerciales con DOne (por ejemplo, el cobro por contactos recibidos) se rigen por el acuerdo de proveedor que aceptas aparte."
      },
      gifts: {
        heading: "Lista de regalos y compras",
        body: "DOne no vende productos, no cobra y no procesa pagos. La lista de regalos muestra productos de proveedores o enlaces que eligió el anfitrión; al tocar «Ver en la tienda» o «Pedir por WhatsApp» sales de DOne y compras directamente al proveedor, con sus condiciones.\n\nLos precios y la disponibilidad los informa el proveedor y pueden cambiar. Una reserva en la lista solo avisa a los demás invitados: no aparta stock ni garantiza la compra."
      },
      content: {
        heading: "Tu contenido",
        body: "Lo que subes (textos, fotos, música, diseños) sigue siendo tuyo. Para poder mostrarlo nos das un permiso gratuito, no exclusivo y limitado a prestar el servicio: guardarlo, adaptarlo al tamaño de cada pantalla, traducirlo y mostrarlo a quienes tengan el enlace. Ese permiso termina cuando lo borras, salvo en las copias de seguridad hasta que caducan.\n\nSolo sube contenido sobre el que tengas derechos. Si usas música, fotos o textos de otra persona, necesitas su permiso. Si alguien nos avisa con fundamento de que un contenido infringe sus derechos, podemos retirarlo."
      },
      translation: {
        heading: "Traducción automática",
        body: "DOne puede traducir automáticamente tu invitación a otros idiomas con un motor instalado en nuestro propio servidor. Una traducción automática puede tener errores o sonar poco natural: revisa el resultado antes de publicarlo y corrígelo cuando haga falta. El texto que escribiste en tu idioma es el que vale."
      },
      acceptableUse: {
        heading: "Lo que no está permitido",
        body: "No uses DOne para:\n\n- Enviar mensajes no solicitados, cadenas o publicidad masiva.\n- Hacerte pasar por otra persona o empresa.\n- Publicar contenido ilegal, violento, discriminatorio, sexual explícito o que vulnere la intimidad de alguien.\n- Recoger datos de otras personas sin su permiso.\n- Intentar entrar a cuentas ajenas, saltarte los controles de seguridad, copiar el servicio de forma automatizada o afectar su funcionamiento.\n\nCualquier persona puede denunciar una invitación desde la propia invitación. Revisamos cada denuncia."
      },
      price: {
        heading: "Precio",
        body: "Hoy crear invitaciones, responder a ellas y usar la lista de regalos es gratis. Si en el futuro ofrecemos funciones de pago, antes de contratarlas verás el precio total en bolivianos, con impuestos, y lo que incluye. Nada se cobrará sin que lo aceptes de forma expresa. Para proveedores rige el acuerdo de proveedor."
      },
      consumer: {
        heading: "Tus derechos como consumidor",
        body: "Estos términos no limitan los derechos que te da la Ley 453, General de los Derechos de las Usuarias y los Usuarios y de las Consumidoras y los Consumidores. Entre otros, tienes derecho a:\n\n- Recibir información veraz, clara y completa sobre el servicio.\n- Un trato equitativo y no discriminatorio.\n- Que tu reclamo se atienda.\n\nSi tienes un reclamo, escríbenos a contacto@doneapp.events. Te responderemos en un máximo de 15 días hábiles. Si no quedas conforme, puedes acudir a la autoridad de defensa del consumidor."
      },
      availability: {
        heading: "Disponibilidad y cambios del servicio",
        body: "Trabajamos para que DOne esté disponible siempre, pero puede haber interrupciones por mantenimiento, fallas o causas ajenas a nosotros. Avisaremos con anticipación los mantenimientos programados cuando sea posible.\n\nPodemos mejorar, cambiar o retirar funciones. Si retiramos una función importante o dejamos de prestar el servicio, te avisaremos con al menos 30 días de anticipación para que descargues lo que necesites."
      },
      liability: {
        heading: "Responsabilidad",
        body: "- Respondemos por los daños que cause un incumplimiento nuestro, según la ley boliviana.\n- No respondemos por lo que acuerdan entre sí anfitriones, invitados y proveedores, ni por la calidad de los productos o servicios de los proveedores.\n- No respondemos por el contenido que publica cada persona, ni por interrupciones causadas por fuerza mayor o por servicios de terceros que no controlamos.\n- Nada de esto limita la responsabilidad que la ley no permite limitar, como la que corresponde por dolo o la que protege a los consumidores."
      },
      ip: {
        heading: "Marca y software de DOne",
        body: "El nombre DOne, su logotipo, las plantillas de diseño y el software son de [RAZÓN SOCIAL] o de quienes nos dieron licencia. Puedes usarlos solo para usar el servicio. Los mapas son © colaboradores de OpenStreetMap (licencia ODbL)."
      },
      termination: {
        heading: "Suspensión y baja",
        body: "- Puedes dejar de usar DOne y borrar tu cuenta cuando quieras.\n- Podemos suspender o cerrar una cuenta que incumpla estos términos de forma grave o repetida, o cuando una autoridad lo ordene. Salvo urgencia o riesgo para otras personas, te avisaremos antes, con el motivo, para que puedas responder.\n- Al cerrarse una cuenta, sus datos se borran según la Política de privacidad."
      },
      changes: {
        heading: "Cambios en estos términos",
        body: "Si cambiamos estos términos, publicaremos la nueva versión con su número y su fecha de vigencia. Si el cambio te afecta, te avisaremos por correo antes de que se aplique. Si no estás de acuerdo, puedes borrar tu cuenta antes de esa fecha."
      },
      law: {
        heading: "Ley aplicable y reclamos",
        body: "Estos términos se rigen por las leyes del Estado Plurinacional de Bolivia, en especial el Código de Comercio, la Ley 164 y su reglamento y la Ley 453.\n\nAntes de cualquier otra vía, escríbenos: casi todo se resuelve así. Si no llegamos a un acuerdo, serán competentes los jueces de la ciudad del domicilio indicado al inicio de estos términos, sin perjuicio de tu derecho como consumidor a reclamar ante la autoridad de defensa del consumidor o ante los jueces de tu domicilio."
      },
      contact: {
        heading: "Contacto",
        body: "- Consultas y reclamos: contacto@doneapp.events\n- Datos personales: privacidad@doneapp.events\n- [RAZÓN SOCIAL], NIT [NIT], [DOMICILIO], Bolivia"
      }
    }
  },
  consent: {
    accept: "Acepto los Términos de uso y la Política de privacidad.",
    required: "Para crear tu cuenta necesitas aceptar los términos y la política de privacidad.",
    read: "Leer los términos y la política"
  }
} as const;
