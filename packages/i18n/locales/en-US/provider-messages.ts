import type { DeepStrings } from "../types.js";
import type { providerMessagesEsBO } from "../es-BO/provider-messages.js";

/** W4 (WhatsApp plan 04-12): the provider's «My messages», a service's WhatsApp message and «Reply on WhatsApp». Mirrors es-BO key by key. */
export const providerMessagesEnUS: DeepStrings<typeof providerMessagesEsBO> = {
  nav: "My messages",
  title: "My WhatsApp messages",
  intro: "The messages your clients write to you with and the ones you reply with. DOne builds the link; you and your client talk on WhatsApp.",
  caseLabel: "What the message is for",
  cases: {
    PROVIDER_INBOUND_PRODUCT: { label: "They write about a product", help: "What your client sees written in WhatsApp after tapping «Order on WhatsApp» on one of your products." },
    PROVIDER_INBOUND_SERVICE: { label: "They write about a service", help: "What your client sees written when they contact you from one of your services." },
    PROVIDER_INBOUND_GENERAL: { label: "They write from your profile", help: "What your client sees written when they contact you from your profile or your card, without picking an offer." },
    PROVIDER_REPLY_QUOTE: { label: "Reply to a quote", help: "What you write when you reply to a quote from «Quotes»." },
    PROVIDER_REPLY_AVAILABILITY: { label: "Availability", help: "What you write to say the date is free." },
    PROVIDER_REPLY_THANKS: { label: "Thank you", help: "What you write to thank your client." }
  },
  defaultLine: "Default: {{name}}",
  defaultOwn: "yours",
  defaultDone: "from DOne",
  defaultBadge: "Default",
  offeredBadge: "Clients can pick it",
  languagesBadge: "Languages: {{list}}",
  own: {
    title: "Your messages",
    empty: "You have no messages of your own for this case yet. Start from one of DOne's or write yours.",
    add: "New message",
    limit: "You already have {{max}} messages for this case. Delete one to create another.",
    edit: "Edit «{{name}}»",
    editShort: "Edit",
    menu: "More actions for «{{name}}»",
    makeDefault: "Use as default",
    offer: "Offer to my clients",
    unoffer: "Stop offering",
    offerFull: "You already offer {{max}} messages in this case",
    remove: "Delete"
  },
  library: {
    title: "From DOne",
    intro: "Ready-made messages from DOne. They cannot be changed, but you can start yours from one.",
    useBase: "Start from «{{name}}»",
    makeDefault: "Use «{{name}}» as default",
    isDefault: "It is your default message"
  },
  business: {
    title: "General business message",
    intro: "Unless you pick another default, your products and services without a message of their own use this one. What you already saved stays as it is."
  },
  editor: {
    newTitle: "New message",
    editTitle: "Edit message",
    name: "Message name",
    nameHelp: "Only you see it and, if you offer it, your client when picking. Up to 60 characters.",
    language: "Language of the text",
    languageFilled: "{{language}}, written",
    languageEmpty: "{{language}}, no text",
    text: "Text in {{language}}",
    textHelp: "Tap a variable to add it. DOne replaces it with the real value.",
    count: "{{count}}/{{max}}",
    variables: "Variables of this case",
    insert: "Add {{variable}}",
    preview: "How it will look (with sample data)",
    previewEmpty: "Write the text to see how it will look.",
    tryPicker: "Try it in the picker",
    offer: "Offer this message to my clients",
    offerHelp: "Your clients can pick it before writing to you. Up to {{max}} per case.",
    save: "Save message",
    saving: "Saving…",
    cancel: "Cancel",
    saved: "Message saved.",
    removed: "Message deleted.",
    defaultSaved: "Done: «{{name}}» is your default message.",
    offerSaved: "Done: your clients can pick «{{name}}».",
    unofferSaved: "Done: «{{name}}» is no longer offered to your clients."
  },
  errors: {
    name: "Write a name of up to 60 characters.",
    noText: "Write the text in at least one language.",
    textLong: "The text in {{language}} is longer than {{max}} characters.",
    unknownVariable: "{{variable}} does not exist in this case. You can use: {{allowed}}.",
    contactInText: "Remove the phone or link from the text in {{language}}: «{{fragment}}». Your clients write to you through DOne.",
    limit: "You already have 10 messages for this case. Delete one to create another.",
    offerLimit: "You already offer 3 messages in this case. Stop offering one first.",
    conflict: "Someone else changed this message while you were editing it.",
    conflictReload: "Load the new version",
    conflictLoaded: "We loaded the new version. What you wrote is still here: saving replaces their changes.",
    gone: "This message no longer exists. Someone may have deleted it.",
    removeTitle: "Delete «{{name}}»?",
    removeBody: "It is deleted in all three languages. If it was your default, DOne's is used again.",
    removeConfirm: "Delete message"
  },
  sample: {
    proveedor: "Your business", producto: "Set of 6 glasses", version: "Gold", precio: "Bs 350", cantidad: "2", celebracion: "Ann and Luis's wedding", fecha: "December 19, 2026",
    ciudad: "La Paz", entrega: "Delivery to Calle 21, Calacoto", servicio: "Venue decoration", cliente: "Ann", oferta: "Venue decoration", invitados: "120"
  },
  languages: { "es-BO": "Spanish", "en-US": "English", "pt-BR": "Portuguese" },
  template: {
    kept_one: "Your own message in {{list}} stays saved: customers who use that language will see it.",
    kept_other: "Your own messages in {{list}} stay saved: customers who use those languages will see them.",
    and: " and ",
    /** Inside a sentence («en inglés»): lower case where the language writes it so. */
    inSentence: { "es-BO": "Spanish", "en-US": "English", "pt-BR": "Portuguese" }
  },
  service: {
    templateTitle: "WhatsApp message of the service",
    templateOwn: "Use a message of its own for this service",
    usesDefault: "Uses your default message of «They write about a service».",
    base: "Start from a message",
    basePlaceholder: "Pick a message…",
    baseHelp: "Pick one of your messages or one of DOne's and change it if you like.",
    editContact: "Contact and message",
    hideContact: "Hide contact and message",
    contactIntro: "Your number and the message clients write to you with about this service.",
    savedContacts: "Saved: {{list}}.",
    replaceNote: "A number or a site you type replaces this service's saved contacts: type both if you want to keep both.",
    site: "Website (optional)",
    save: "Save contact and message",
    saving: "Saving…",
    saved: "Contact and message saved.",
    noVersion: "We could not read this service's version. Reload and try again.",
    reload: "Reload"
  },
  /** W4-8 (provider-catalog 3.20.0): the WhatsApp stored for an offer cannot be read, so its button does not open the chat. Never the stored value (PF-1). */
  unreadable: {
    title: "Check your WhatsApp number",
    bodyOffer: "We can't read the WhatsApp number saved for «{{title}}», so your customers can't open the chat from this offer.",
    body: "We can't read the WhatsApp number saved for this offer, so your customers can't open the chat from it.",
    how: "To fix it, enter your number again with the country code and save.",
    howHere: "To fix it, enter your number again with the country code in the WhatsApp field below and save.",
    fix: "Enter the number again",
    fixOffer: "Enter the WhatsApp number of «{{title}}» again"
  },
  phone: {
    invalid: "Write the WhatsApp number with the country code, for example +591 70000000.",
    stored: "We store the number with its country code."
  },
  preview: {
    title: "Message your client will see",
    note: "With sample data. The real message carries your client's product, date and city.",
    source: {
      listing: "This offer's own message",
      default: "Your default message",
      business: "General business message",
      done: "DOne's message"
    }
  },
  quotes: {
    replyTitle: "Reply",
    replyKind: "Kind of reply",
    replyWhatsapp: "Reply on WhatsApp",
    replyWhatsappFor: "Reply on WhatsApp to {{name}}",
    noWhatsapp: "The client did not leave a valid WhatsApp number. Write to them by e-mail or call them.",
    noWhatsappPhone: "The number they left ({{phone}}) has no country code, so we do not build the chat and never write to someone else.",
    unavailableName: "Contact not available",
    unavailable: "We could not open this quote's contact details. Try again later.",
    openFailed: {
      email: "We could not open your e-mail app. Copy the address and write from wherever you like.",
      phone: "We could not start the call. Copy the number and call from your phone."
    },
    copy: "Copy",
    copied: "Copied.",
    copyFailed: "We could not copy. Press and hold the text to copy it."
  }
};
