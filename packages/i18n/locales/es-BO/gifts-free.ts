/** D-11 · «Regalos libres»: el catálogo, «Agregar algo mío», el detalle de un regalo y el orden de la lista. Cuelga de `gifts.host.free`. Tuteo. */
export const giftsFreeEsBO = {
  catalog: {
    title: "Agregar regalo", seeList: "Ver mi lista", own: "Agregar algo mío",
    search: "Buscar un regalo", searchPlaceholder: "Olla, sábanas, cafetera…", ideas: "Ideas de regalo", filters: "Filtros",
    category: "Categoría", categoryAny: "Todas las categorías", price: "Precio", priceAny: "Cualquier precio", city: "Ciudad de entrega", cityAny: "Todas las ciudades",
    sort: "Ordenar", sorts: { recommended: "Recomendados", price_asc: "Menor precio", price_desc: "Mayor precio" },
    clear: "Quitar filtros", count_one: "{{count}} producto", count_other: "{{count}} productos",
    add: "Agregar", addFor: "Agregar {{title}}, {{price}}", adding: "Agregando…", retry: "Reintentar", listed: "En tu lista", open: "Ver o editar", openFor: "Ver o editar {{title}}",
    announced: "Agregaste {{title}} a tu lista.", added_one: "Agregaste {{count}} regalo", added_other: "Agregaste {{count}} regalos",
    more: "Ver más productos", loadingMore: "Cargando más productos…", moreFailed: "No pudimos cargar más productos.",
    empty: "No encontramos productos así", emptyBody: "Prueba con otra palabra o quita los filtros. También puedes escribir el regalo tú.",
    none: "Todavía no hay productos en el catálogo", noneBody: "Mientras tanto, escribe tú los regalos que quieres.",
    failed: "No pudimos cargar los productos.", offline: "Sin conexión por ahora. Revisa tu internet y vuelve a intentarlo.",
    maybeAdded: "No sabemos si se agregó. Toca «Reintentar»: no se agregará dos veces.", maybeAddedOffline: "Sin conexión: no sabemos si se agregó. Cuando vuelva internet toca «Reintentar»: no se agregará dos veces.", addFailed: "No pudimos agregarlo. Inténtalo otra vez.",
    provider: "De {{name}}", sponsored: "Patrocinado", photo: "Foto de {{title}}", noPhoto: "Sin foto", madeToOrder: "Por encargo", deliveryHere: "Entrega en tu ciudad", deliveryOther: "Entrega en otra ciudad",
    disclaimer: "DOne te conecta con el proveedor; no vende ni garantiza el producto. Acuerda precio, entrega y plazos con él.", currencyNote: "Los precios de los proveedores están en bolivianos (Bs)."
  },
  own: {
    title: "Agregar algo mío", back: "Volver al catálogo", backLabel: "Catálogo",
    name: "¿Qué quieres que te regalen?", nameHelp: "Con el nombre basta.", nameRequired: "Escribe el nombre del regalo.", nameTooLong: "El nombre admite hasta {{max}} caracteres.",
    save: "Guardar", more: "Agregar enlace, precio, foto…", added: "«{{title}}» ya está en tu lista.", addedMore: "Escribe otro si quieres.", similar: "Parecidos de nuestros aliados", similarHelp: "Por si alguno te sirve. Si no, guarda el tuyo.",
    url: "Enlace (opcional)", urlInvalid: "Escribe un enlace que empiece con http:// o https://.",
    price: "Precio en {{currency}} (opcional)", priceHelp: "Si no lo sabes, déjalo vacío.", priceInvalid: "Escribe un monto, por ejemplo 150 o 1.500,50.", priceCurrency: "Este precio va en {{currency}}. Escribe el monto en esa moneda.",
    kind: "Tipo de regalo (opcional)", kindNone: "Sin tipo", kindOther: "Otro…", category: "¿Cuál?", categoryTooLong: "Hasta {{max}} caracteres.",
    note: "Nota para tus invitados (opcional)", noteHelp: "Por ejemplo: color, talla o medida.", noteTooLong: "La nota admite hasta {{max}} caracteres.",
    photo: "Foto (opcional)", photoPick: "Elegir foto", photoChange: "Cambiar foto", photoRemove: "Quitar foto", photoUploading: "Subiendo la foto…", photoReady: "Foto lista", photoAlt: "Foto del regalo", photoFailed: "No pudimos subir la foto. Prueba con otra o guarda sin foto.", photoDenied: "Danos permiso para ver tus fotos en los ajustes del teléfono, o guarda sin foto.", photoWait: "Espera a que termine de subir la foto."
  },
  options: {
    quantity: "¿Cuántos quieres?", less: "Menos", more: "Más", value: "Cantidad: {{count}}", help: "Entre {{min}} y {{max}}.", floor_one: "Ya hay {{count}} reservado: no puede ser menos.", floor_other: "Ya hay {{count}} reservados: no puede ser menos.",
    group: "Se puede regalar entre varios", groupHelp: "Una persona lo compra y las demás ponen su parte.", groupInUse: "Ya hay personas que reservaron este regalo; por eso no se puede cambiar.",
    version: "Versión", versionOption: "{{label}} · {{price}}", versionOut: "{{label}} · agotada"
  },
  item: {
    name: "Nombre", move: "Mover", moveDone: "Cerrar", title: "Tu regalo", backLabel: "Mi lista", back: "Volver a mi lista", edit: "Editar", save: "Guardar cambios", saved: "Cambios guardados.", unchanged: "Aún no cambiaste nada.",
    fromPartner: "De un aliado. El nombre y el precio son los de su catálogo.", noPrice: "Sin precio", noLink: "Sin enlace", own: "Agregado por ti",
    conflict: "Otra persona cambió este regalo mientras lo editabas. Actualizamos los datos y conservamos lo que escribiste: revísalo y guarda otra vez.",
    gone: "Este regalo ya no está en la lista", goneBody: "Puede que otra persona lo haya quitado.",
    versionsFailed: "No pudimos leer las versiones de este producto.",
    order: "Lugar en la lista", position: "Lugar {{position}} de {{total}}. Tus invitados lo ven en este orden.", first: "Al principio", up: "Subir", down: "Bajar", last: "Al final", place: "Mover al lugar", placeGo: "Mover", placeInvalid: "Escribe un número entre 1 y {{total}}.", moved: "Ahora está en el lugar {{position}}.", orderConflict: "Otra persona ordenó la lista al mismo tiempo. La actualizamos: vuelve a moverlo.",
    remove: "Quitar de la lista", removeShort: "Quitar", confirmTitle: "¿Quitar «{{title}}»?", confirmBody: "Sale de tu lista y tus invitados ya no lo ven.",
    confirmReservedTitle: "«{{title}}» ya está reservado", confirmReservedBody_one: "Si lo quitas, cancelamos {{count}} reserva. Quien lo reservó lo verá al abrir su enlace. No se puede deshacer.", confirmReservedBody_other: "Si lo quitas, cancelamos {{count}} reservas. Quienes lo reservaron lo verán al abrir su enlace. No se puede deshacer.",
    confirm: "Sí, quitarlo", confirmReserved_one: "Quitar y cancelar la reserva", confirmReserved_other: "Quitar y cancelar las reservas", keep: "No, dejarlo", removed: "Quitaste «{{title}}» de tu lista."
  },
  list: { open: "Toca un regalo para editarlo, quitarlo o moverlo.", quantity: "Cantidad: {{count}}", group: "Entre varios" },
  balance: {
    title: "Precios de tu lista", intro: "Cuántos regalos tienes de cada precio.", b1: "Hasta {{max}}", b2: "De {{min}} a {{max}}", b3: "De {{min}} a {{max}}", b4: "Más de {{min}}",
    units_one: "{{count}} regalo", units_other: "{{count}} regalos", unpriced_one: "{{count}} regalo no tiene precio y no se cuenta aquí.", unpriced_other: "{{count}} regalos no tienen precio y no se cuentan aquí.",
    guestsCount_one: "{{count}} invitado", guestsCount_other: "{{count}} invitados",
    need_one: "Tienes {{have}} regalo hasta {{max}} para {{guests}}. Más opciones económicas ayudan a que todos encuentren algo.", need_other: "Tienes {{have}} regalos hasta {{max}} para {{guests}}. Más opciones económicas ayudan a que todos encuentren algo.", needNone: "No tienes regalos hasta {{max}} para {{guests}}. Más opciones económicas ayudan a que todos encuentren algo.",
    seeCheap: "Ver productos hasta {{max}}", ok: "Tu lista tiene regalos para distintos bolsillos."
  },
  delivery: {
    title: "Indicaciones de entrega", label: "¿Dónde y cuándo recibes los regalos? (opcional)", help: "Por ejemplo: «En portería, por la tarde». Las ven tus invitados. No escribas la dirección exacta.",
    control: "Quita los caracteres especiales: solo se admite texto.", counter: "{{count}} de {{max}} caracteres", tooLong_one: "Quita {{count}} carácter: el máximo es {{max}}.", tooLong_other: "Quita {{count}} caracteres: el máximo es {{max}}.",
    save: "Guardar indicaciones", saveShort: "Guardar", saved: "Indicaciones guardadas.", contact: "Tus invitados ven estas indicaciones: quita teléfonos y direcciones web."
  }
} as const;
