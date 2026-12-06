import type { DeepStrings } from "../types.js";
import type { partnerEsBO } from "../es-BO/partner.js";

/** Partner microsite (F25) and outbound redirector (F27). */
export const partnerEnUS: DeepStrings<typeof partnerEsBO> = {
  meta: { title: "{{name}} · {{category}} in {{city}}", description: "{{name}}: verified {{category}} in {{city}}. See what they offer and their coverage area, and contact them directly." },
  about: "About the vendor",
  factLeadService_one: "{{name}} is a {{category}} vendor in {{city}}, verified by DOne. It lists {{count}} service.",
  factLeadService_other: "{{name}} is a {{category}} vendor in {{city}}, verified by DOne. It lists {{count}} services.",
  factLeadProduct_one: "{{name}} is a {{category}} vendor in {{city}}, verified by DOne. It lists {{count}} product.",
  factLeadProduct_other: "{{name}} is a {{category}} vendor in {{city}}, verified by DOne. It lists {{count}} products.",
  factLeadOffer_one: "{{name}} is a {{category}} vendor in {{city}}, verified by DOne. It lists {{count}} offer.",
  factLeadOffer_other: "{{name}} is a {{category}} vendor in {{city}}, verified by DOne. It lists {{count}} offers.",
  factLeadNone: "{{name}} is a {{category}} vendor in {{city}}, verified by DOne.",
  logoAlt: "{{name}} logo",
  gallery: "Photos",
  imageAlt: "{{name}}, {{category}} in {{city}}",
  noSummary: "This vendor has not added a description yet.",
  coverage: "Coverage area",
  hours: "Opening hours",
  noCoverage: "Serves {{city}}. Ask the vendor whether they reach other areas.",
  services: "What they offer",
  catalogLink: "See the full catalog",
  verifiedHint: "Passed DOne’s verification",
  noServices: "This vendor has not published anything yet. Message them to ask what they offer.",
  contact: "Talk to the vendor directly",
  fineprint: "Before you hire",
  disclaimer: "DOne connects you with {{name}} but does not provide or guarantee the service. The vendor alone is responsible for their offer, prices, coverage, travel costs and lead times: agree on them with the vendor before you book.",
  noContact: "This vendor has no contact methods enabled yet.",
  destination: { WHATSAPP: "Message on WhatsApp", PHONE: "Call", EMAIL: "Send an email", INSTAGRAM: "View Instagram", OFFICIAL_SITE: "Visit their website", LANDING: "Visit their page", PRODUCT_PAGE: "See the product in their store" },
  contactMessage: {
    fromProvider: "From the provider",
    providerDefault: "The provider's message",
    openedNote: "DOne can't tell whether the message was sent. If WhatsApp didn't open, copy the message and try again.",
    failedNote: "Copy the message and try again. If it still doesn't open, use another way to contact the provider.",
    openFailed: "We couldn't open the link. Check your connection and try again.",
    previewLimit: "In WhatsApp the message also names the version you chose."
  },
  backToDirectory: "Back to vendors",
  backToInvitation: "Back to the invitation",
  notFound: { title: "We could not find this vendor", body: "The page does not exist or the vendor is no longer available. Browse other verified vendors." },
  unavailable: { title: "We could not load this vendor", body: "The catalog did not respond. Try again in a few minutes." },
  redirect: {
    back: "Go back",
    invalid: { title: "This link is not valid", body: "We could not read the vendor link. Go back to the previous page and try again." },
    "not-found": { title: "This vendor is no longer available", body: "The link does not match an active vendor, or that contact method is no longer enabled." },
    unavailable: { title: "We could not open the link", body: "The vendor service is not responding right now. Nothing was lost: go back and try again in a few minutes." }
  }
};
