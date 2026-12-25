export const giftsFreeEnUS = {
  catalog: {
    title: "Add a gift", seeList: "See my list", own: "Add something of mine",
    search: "Search for a gift", searchPlaceholder: "Pot, sheets, coffee maker…", ideas: "Gift ideas", filters: "Filters",
    category: "Category", categoryAny: "All categories", price: "Price", priceAny: "Any price", city: "Delivery city", cityAny: "All cities",
    sort: "Sort", sorts: { recommended: "Recommended", price_asc: "Lowest price", price_desc: "Highest price" },
    clear: "Clear filters", count_one: "{{count}} product", count_other: "{{count}} products",
    add: "Add", addFor: "Add {{title}}, {{price}}", adding: "Adding…", retry: "Try again", listed: "On your list", open: "View or edit", openFor: "View or edit {{title}}",
    announced: "You added {{title}} to your list.", added_one: "You added {{count}} gift", added_other: "You added {{count}} gifts",
    more: "See more products", loadingMore: "Loading more products…", moreFailed: "We could not load more products.",
    empty: "We found no products like that", emptyBody: "Try another word or clear the filters. You can also write the gift yourself.",
    none: "There are no products in the catalog yet", noneBody: "In the meantime, write down the gifts you want.",
    failed: "We could not load the products.", offline: "No connection right now. Check your internet and try again.",
    maybeAdded: "We are not sure it was added. Tap “Try again”: it is never added twice.", maybeAddedOffline: "No connection: we are not sure it was added. When you are back online, tap “Try again”: it is never added twice.", addFailed: "We could not add it. Please try again.",
    provider: "From {{name}}", sponsored: "Sponsored", photo: "Photo of {{title}}", noPhoto: "No photo", madeToOrder: "Made to order", deliveryHere: "Delivers to your city", deliveryOther: "Delivers to another city",
    disclaimer: "DOne connects you with the provider; it does not sell or guarantee the product. Agree price, delivery and timing with them.", currencyNote: "Provider prices are in bolivianos (Bs)."
  },
  own: {
    title: "Add something of mine", back: "Back to the catalog", backLabel: "Catalog",
    name: "What would you like to receive?", nameHelp: "The name is enough.", nameRequired: "Write the name of the gift.", nameTooLong: "The name can be up to {{max}} characters.",
    save: "Save", more: "Add a link, price, photo…", added: "“{{title}}” is on your list.", addedMore: "Write another one if you like.", similar: "Similar ones from our partners", similarHelp: "In case one suits you. If not, save yours.",
    url: "Link (optional)", urlInvalid: "Enter a link starting with http:// or https://.",
    price: "Price in {{currency}} (optional)", priceHelp: "Leave it empty if you do not know it.", priceInvalid: "Enter an amount, for example 150 or 1,500.50.", priceCurrency: "This price is in {{currency}}. Enter the amount in that currency.",
    kind: "Kind of gift (optional)", kindNone: "No kind", kindOther: "Other…", category: "Which one?", categoryTooLong: "Up to {{max}} characters.",
    note: "Note for your guests (optional)", noteHelp: "For example: color, size or measurements.", noteTooLong: "The note can be up to {{max}} characters.",
    photo: "Photo (optional)", photoPick: "Choose photo", photoChange: "Change photo", photoRemove: "Remove photo", photoUploading: "Uploading the photo…", photoReady: "Photo ready", photoAlt: "Photo of the gift", photoFailed: "We could not upload the photo. Try another one or save without it.", photoDenied: "Allow access to your photos in the phone settings, or save without a photo.", photoWait: "Wait until the photo finishes uploading."
  },
  options: {
    quantity: "How many do you want?", less: "Less", more: "More", value: "Quantity: {{count}}", help: "Between {{min}} and {{max}}.", floor_one: "{{count}} is already reserved, so it cannot be fewer.", floor_other: "{{count}} are already reserved, so it cannot be fewer.",
    group: "Can be given by several people", groupHelp: "One person buys it and the others chip in.", groupInUse: "Some people already reserved this gift, so this cannot change.",
    version: "Version", versionOption: "{{label}} · {{price}}", versionOut: "{{label}} · sold out"
  },
  item: {
    name: "Name", move: "Move", moveDone: "Close", title: "Your gift", backLabel: "My list", back: "Back to my list", edit: "Edit", save: "Save changes", saved: "Changes saved.", unchanged: "You have not changed anything yet.",
    fromPartner: "From a partner. The name and the price are the ones in their catalog.", noPrice: "No price", noLink: "No link", own: "Added by you",
    conflict: "Someone else changed this gift while you were editing. We refreshed it and kept what you wrote: check it and save again.",
    gone: "This gift is no longer on the list", goneBody: "Someone else may have removed it.",
    versionsFailed: "We could not read the versions of this product.",
    order: "Place on the list", position: "Place {{position}} of {{total}}. Your guests see this order.", first: "To the top", up: "Move up", down: "Move down", last: "To the end", place: "Move to place", placeGo: "Move", placeInvalid: "Enter a number between 1 and {{total}}.", moved: "It is now in place {{position}}.", orderConflict: "Someone else sorted the list at the same time. We refreshed it: move the gift again.",
    remove: "Remove from the list", removeShort: "Remove", confirmTitle: "Remove “{{title}}”?", confirmBody: "It leaves your list and your guests no longer see it.",
    confirmReservedTitle: "“{{title}}” is already reserved", confirmReservedBody_one: "If you remove it, we cancel {{count}} reservation. The person who reserved it will see it when they open their link. This cannot be undone.", confirmReservedBody_other: "If you remove it, we cancel {{count}} reservations. The people who reserved it will see it when they open their link. This cannot be undone.",
    confirm: "Yes, remove it", confirmReserved_one: "Remove and cancel the reservation", confirmReserved_other: "Remove and cancel the reservations", keep: "No, keep it", removed: "You removed “{{title}}” from your list."
  },
  list: { open: "Tap a gift to edit, remove or move it.", quantity: "Quantity: {{count}}", group: "By several people" },
  balance: {
    title: "Prices on your list", intro: "How many gifts you have at each price.", b1: "Up to {{max}}", b2: "From {{min}} to {{max}}", b3: "From {{min}} to {{max}}", b4: "Over {{min}}",
    units_one: "{{count}} gift", units_other: "{{count}} gifts", unpriced_one: "{{count}} gift has no price and is not counted here.", unpriced_other: "{{count}} gifts have no price and are not counted here.",
    guestsCount_one: "{{count}} guest", guestsCount_other: "{{count}} guests",
    need_one: "You have {{have}} gift up to {{max}} for {{guests}}. More affordable options help everyone find something.", need_other: "You have {{have}} gifts up to {{max}} for {{guests}}. More affordable options help everyone find something.", needNone: "You have no gifts up to {{max}} for {{guests}}. More affordable options help everyone find something.",
    seeCheap: "See products up to {{max}}", ok: "Your list has gifts for different budgets."
  },
  delivery: {
    title: "Delivery notes", label: "Where and when do you receive gifts? (optional)", help: "For example: “At the front desk, in the afternoon”. Your guests see them. Do not write the exact address.",
    control: "Remove the special characters: only text is allowed.", counter: "{{count}} of {{max}} characters", tooLong_one: "Remove {{count}} character: the limit is {{max}}.", tooLong_other: "Remove {{count}} characters: the limit is {{max}}.",
    save: "Save notes", saveShort: "Save", saved: "Notes saved.", contact: "Your guests see these notes: remove phone numbers and web addresses."
  }
} as const;
