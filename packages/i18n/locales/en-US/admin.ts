import type { DeepStrings } from "../types.js";
import type { adminEsBO } from "../es-BO/admin.js";

/** Platform administration (F14, screens E1–E12). */
export const adminEnUS: DeepStrings<typeof adminEsBO> = {
  title: "Platform administration",
  denied: "Access denied: this area is for platform administrators only.",
  nav: { label: "Administration modules", dashboard: "Overview", templates: "Templates", eventTypes: "Event types", categories: "Categories", giftIdeas: "Gift ideas", geography: "Geography", reports: "Reports", verification: "Verification", moderation: "Moderation", products: "Products", users: "Users", organizations: "Organizations", partners: "Partners", metrics: "Metrics", operations: "Operations", account: "Profile" },
  dest: { review: "Review", catalog: "Catalog", people: "People", operation: "Operations", profile: "Profile" },
  account: {
    group: "Administration", operationsHint: "If something stops answering, you see it here first.", detailsIntro: "Your name, mobile number and city. Your e-mail can't be changed here.", deleteIntro: "We delete your account and your data in all our services. If you are the last administrator, name another one first. This can't be undone."
  },
  unavailable: "This module uses the {{service}} API, which is not available yet. Its data will show here once it is published.",
  sample: { title: "Ana & Luis", story: "We met in La Paz and today we celebrate with the people we love.", venue: "Hacienda El Prado", dressCode: "Formal", question: "Is there parking?", answer: "Yes, at the venue.", ceremony: "Ceremony", party: "Party" },
  saved: "Saved.",
  reportRow: { invitation: "Invitation /c/{{slug}} · {{when}}" },
  roles: { ADMIN: "Administrator", HOST: "Host", PLANNER: "Planner", PROVIDER: "Provider" },
  dashboard: { activityTitle: "Activity", title: "Overview", intro: "How the platform is doing today.", templatesDown: "Templates are not responding for now. The rest of the overview is still available.", more: "Other actions", less: "Hide", showMore: "Show more ({{count}} left)", eventTypes: "Active event types", templates: "Published templates", drafts: "Draft templates", count: "{{label}}: {{count}}",
    platform: "Platform", providersTitle: "Providers and offers", accountsTitle: "Accounts and organizations",
    statuses: { DRAFT: "Draft", PENDING_VERIFICATION: "Pending verification", VERIFIED: "Verified", SUSPENDED: "Suspended", REJECTED: "Rejected" },
    listingsPublished: "Published offers", leadsValid: "Valid leads", leadsInvalid: "Discarded leads", leadsRecent: "Valid leads (30 days)", quotes: "Quotes", bookings: "Confirmed bookings",
    users: "Accounts", usersByRole: "Accounts with the {{role}} role", organizations: "Organizations" },
  templates: {
    designReadOnly: "This template is a design document v2. The design editor arrives in a later phase: here you can view, publish or archive it.", designSummary: "Heading font: {{heading}}. Body font: {{body}}. Pages: {{pages}}.",
    title: "Invitation templates", intro: "The designs hosts choose for their invitation.", new: "New template", edit: "Edit {{name}}", name: "Name", description: "Description", tags: "Event types", tagsHelp: "Tick the event types this template is offered for.", tagsEmpty: "No event type has template tags yet. Add them under “Event types”.",
    layout: "Layout", layouts: { classic: "Classic", minimal: "Minimal", editorial: "Editorial", festive: "Festive", corporate: "Corporate" },
    palette: "Palette", colors: { canvas: "Background", surface: "Surface", text: "Text", accent: "Accent", muted: "Secondary" }, colorHelp: "Pick the color or type its code, for example #865E36.", colorInvalid: "Type a 3- or 6-digit color code, for example #865E36.", colorPick: "Pick the color: {{name}}", colorOther: "Another color for {{name}}", coloursInvalid: "Check the code of these colors before saving: {{names}}.", swatchesHelp: "Tap a color to use it. You can also type its code.", swatches: { ivory: "Ivory", white: "White", charcoal: "Charcoal", cocoa: "Cocoa", terracotta: "Terracotta", gold: "Gold", sage: "Sage", navy: "Navy", blush: "Blush", burgundy: "Burgundy" },
    headingFont: "Heading font", bodyFont: "Body font", fontKinds: { serif: "{{name}} · serif", sans: "{{name}} · sans serif", mono: "{{name}} · typewriter", current: "{{name}} · current one" }, sectionStyle: "Section style", styles: { plain: "Plain", cards: "Cards", bands: "Bands" },
    sectionOrder: "Sections and order", include: "Include {{section}}",
    publish: "Publish", archive: "Archive", archiveConfirm: "Archiving is final: the template is no longer offered.",
    status: { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" }, version: "Version {{version}}", preview: "Preview"
  },
  eventTypes: {
    title: "Event types", intro: "The celebrations a host can create.", new: "New event type", edit: "Edit {{code}}", code: "Code", codeHelp: "Uppercase with underscores, for example GRADUATION.",
    status: "Status", statuses: { ACTIVE: "Active", RETIRED: "Retired" }, defaultLocale: "Default language",
    hostRoles: "Host roles", hostRolesHelp: "Type a role, for example GRADUATE, and tap “Add”. Below you write what it is called in each language.", add: "Add", addTo: "Add to {{list}}", addNamed: "Add {{name}}", removeNamed: "Remove {{name}}", inUse: "Already used by templates:", listed: "{{list}}: in the list", sections: "Enabled sections",
    requiredFields: "Fields required to publish", requiredFieldsHelp: "Tick what the host must fill in before publishing.", fields: { title: "Title", eventDate: "Date", venueName: "Venue", childName: "Child's name", companyName: "Company name", host: "Name of: {{role}}" },
    templateTags: "Compatible template tags", templateTagsHelp: "Pick one the templates already use or type a new one and tap “Add”. Templates with any of these tags are offered for this event type.", translations: "Translations", name: "Name in {{language}}", description: "Description in {{language}}", roleLabel: "{{role}} in {{language}}",
    problems: { code: "The code uses upper case letters and underscores, 2 to 40 characters, starting with a letter.", roles: "Enter at least one host role.", sections: "Choose at least one section.", tags: "Enter at least one compatible template tag.", name: "Enter the name in the default language." },
    save: "Save event type", savedHelp: "It can be used in new celebrations right away, with no deploy."
  },
  errors: { state: { network: "No connection right now", unavailable: "Under maintenance", server: "Something failed on our side" }, code: { CATEGORY_TYPE_IN_USE: "The category has offers of the other type. Move them to another category and try again.", GIFT_IDEA_CATEGORY_INVALID: "A category no longer exists or only takes services. Remove it and save again.", GIFT_IDEA_EVENT_TYPE_INVALID: "An event no longer exists or was retired. Remove it and save again.", OWN_CATEGORY_NOT_FOUND: "That text is no longer in the list. Reload it.", INVALID_PARENT: "That parent location does not fit: a city hangs from a region or country, and a region from a country.", INVALID_TRANSITION: "This item changed state already and that action no longer applies. Reload the list.", OUTSIDE_AVAILABILITY: "That time is outside the working hours. Pick a time within the provider hours.", CODE_TAKEN: "That code already exists. Pick another.", LISTING_HIDDEN: "This product is hidden and cannot be featured. Show it first.", LISTING_ALREADY_HIDDEN: "This product is already hidden with another reason. Reload the list to see the current state.", MODERATION_PRODUCT_ONLY: "Only products are moderated here, not services.", FEATURED_PRODUCT_ONLY: "Only a product can be featured.", REASON_REQUIRED: "Write the reason: it is required.", REASON_TOO_LONG: "The reason is too long: 500 characters at most.", INVALID_REASON: "The reason cannot have line breaks or control characters.", INVALID_CURSOR: "The page you asked for is no longer valid. Reload the list.", INVALID_QUERY: "A filter is not valid. Clear the filters and try again." }, unauthorized: "Your session ended. Sign in again.", forbidden: "Your account is not allowed to do this.", notFound: "We could not find it: it may no longer exist. Reload the list.", conflict: "Someone else already resolved this item. Reload the list to see the current state.", invalid: "The server rejected the data. Check it and try again.", generic: "The action could not be completed. Check your connection and try again.", network: "Cannot reach the server. Check your internet and try again.", rateLimited: "Too many requests in a row. Wait {{seconds}} seconds and try again.", rateLimitedNoWait: "Too many requests in a row. Wait a moment and try again.", unavailable: "The service is unavailable for now. Try again in a few minutes.", server: "The server had a problem. Try again in a few minutes.", transition: "The vendor's status already changed and that action no longer applies. Reload the list.", notOwner: "Only the owner or an administrator can do this.", planAdmin: "Only an administrator can change the plan.", storage: "Storage is not active in this environment.", other: "The action could not be completed." },
  common: { search: "Search", noMatches: "Nothing matches your search.", codeFixed: "The code identifies the entry and does not change.", allClearTitle: "All caught up", emptyTitle: "Nothing here", reason: "Reason", reasonRequired: "Write the reason: it is recorded and the vendor can see it.", reasonOn: "Reason: {{reason}}", reasonTooLong: "The reason can be up to {{max}} characters.", reasonTooShort: "The reason needs at least {{min}} characters.", filter: "Show", nameIn: { "es-BO": "Name in Spanish", "en-US": "Name in English" }, nameRequired: "Write at least one name.", code: "Code", codeHelp: "Uppercase letters, digits and underscores, for example PHOTOGRAPHY.", codeInvalid: "Use 2 to 40 characters: uppercase letters, digits or underscore, starting with a letter.", state: "Status", active: "Active", inactive: "Inactive", save: "Save", close: "Close", editItem: "Edit {{name}}" },
  categories: { type: "What is offered here?", types: { PRODUCT: "Products", SERVICE: "Services", BOTH: "Products and services" }, stranded: { products_one: "It cannot be for services only: it has {{count}} product. Move it to another category first.", products_other: "It cannot be for services only: it has {{count}} products. Move them to another category first.", services_one: "It cannot be for products only: it has {{count}} service. Move it to another category first.", services_other: "It cannot be for products only: it has {{count}} services. Move them to another category first." }, strandedNone: "None is published.", strandedPublished_one: "{{count}} is published.", strandedPublished_other: "{{count}} are published.", count_one: "{{count}} category", count_other: "{{count}} categories", title: "Vendor categories", intro: "Vendors are sorted with these categories.", new: "New category", edit: "Edit {{code}}", list: "Existing categories", empty: "There are no categories yet. Create the first one with the form." },
  giftIdeas: {
    title: "Gift ideas", intro: "Shortcuts for building a gift list. They are suggestions: every host can write their own.", new: "New idea", empty: "There are no ideas yet. Create the first one with “New idea”.",
    count_one: "{{count}} idea", count_other: "{{count}} ideas", tabIdeas: "Ideas", tabQueue: "Written by hosts", tabQueueCount: "Written by hosts ({{count}})",
    everyEvent: "Every event", eventCount_one: "{{count}} event", eventCount_other: "{{count}} events", products_one: "{{count}} product", products_other: "{{count}} products", noEnglish: "No English name",
    check: "Something needs fixing. Check the marked fields.", nameRequired: "Write the name in Spanish.", nameTooLong: "Each name can be up to 80 characters.",
    events: "Which events is it suggested for?", eventsHelp: "With none ticked, it is suggested for all of them.", categories: "Product categories", categoriesHelp: "Vendors in these categories can mark their products with this idea.",
    price: "Reference price in Bs (optional)", priceHelp: "Only a guide; it limits nothing.", priceInvalid: "Write an amount above zero, for example 150.50.",
    order: "Order (optional)", orderHelp: "The lowest number goes first. Left empty on a new idea, it goes last.", orderInvalid: "Write a number between 1 and 32000.",
    inactiveNote: "An inactive idea is no longer suggested. Gifts and products that already have it keep it.",
    nameTaken: "The idea “{{name}}” already exists. Edit it or use another name.", nameTakenInactive: "The idea “{{name}}” already exists but is inactive. Activate it or use another name.",
    categoryInUse_one: "“{{category}}” cannot be removed: {{count}} product uses this idea and would be left incomplete.", categoryInUse_other: "“{{category}}” cannot be removed: {{count}} products use this idea and would be left incomplete.",
    conflict: "Someone else changed this idea while you were editing it. We updated the data and kept what you wrote: check it and save again.",
    queue: {
      intro: "What hosts write when they choose “Other”. Turn it into an idea with one tap. We do not show who wrote it or for which celebration.", used_one: "In {{count}} celebration", used_other: "In {{count}} celebrations",
      convert: "Turn into idea", convertFor: "Turn into idea: {{name}}", dismiss: "Dismiss", dismissFor: "Dismiss: {{name}}",
      inactive: "The idea “{{name}}” already exists, but it is inactive and nobody sees it. If you activate it, we use it for this text.", activate: "Activate and use it", activated: "“{{name}}” is active again and used for this text.", 
      converted: "“{{name}}” is now an idea, suggested for every event.", linked: "There was already an idea called “{{name}}”. We used it and did not create another.", complete: "Complete the idea", dismissed: "You dismissed “{{name}}”.", undo: "Undo",
      empty: "There are no new categories to review.",
      withheld_one: "{{count}} text is not shown: only one person wrote it or it carries a contact, so it could identify someone.", withheld_other: "{{count}} texts are not shown: only one person wrote them or they carry a contact, so they could identify someone."
    }
  },
  geography: { markOnMap: "Mark on the map", markOnMapHelp: "Search for the city or move the map to the centre of the city; you can also type the latitude and longitude.", count_one: "{{count}} location", count_other: "{{count}} locations", parentChoose: "Choose a location", inside: "in {{parent}}", title: "Geography", intro: "Countries, regions and cities where vendors are.", new: "New location", edit: "Edit {{code}}", list: "Countries, regions and cities", empty: "There are no locations yet. Create the first one with “New location”.", kind: "Type", kinds: { COUNTRY: "Country", REGION: "Region", CITY: "City" }, parent: "Belongs to", parentHelp: "A city belongs to a region or country; a region, to a country.", parentRequired: "Say which location it belongs to.", codeHelpCity: "Cities: lowercase letters, digits and hyphens, for example santa-cruz. Countries and regions: uppercase.", codeInvalidCity: "Use 2 to 40 lowercase characters, digits or hyphens, starting with a letter.", latitude: "Latitude", longitude: "Longitude", coordsRequired: "A new city needs a valid latitude and longitude.", coordsHelp: "Use a point or a comma for decimals. In Bolivia both numbers are negative, for example -17.7833 and -63.1821.", countryReadOnly: "The country cannot be modified." },
  verification: {
    title: "Vendor verification", intro: "Vendors asking to appear in the directory. Pending goes first.", statuses: { PENDING: "Pending", VERIFIED: "Verified", REJECTED: "Rejected", SUSPENDED: "Suspended" },
    state: { PENDING: "Pending", VERIFIED: "Verified", REJECTED: "Rejected", SUSPENDED: "Suspended" }, submitted: "Submitted {{when}}", verify: "Verify", reject: "Reject", suspend: "Suspend",
    verifyNamed: "Verify {{name}}", rejectNamed: "Reject {{name}}", suspendNamed: "Suspend {{name}}",
    rejectTitle: "Reject {{name}}", rejectBody: "The vendor will not appear in search. Write the reason so they can fix their application.",
    suspendTitle: "Suspend {{name}}", suspendBody: "The vendor stops appearing in search and gets no new leads. The platform cannot reinstate a vendor today: confirm only if you are sure.", noActionRejected: "Waiting for the vendor to fix the profile and resubmit.", noActionSuspended: "Suspended. The platform cannot reinstate vendors yet.",
    empty: "No vendors are \"{{status}}\".", done: "Vendor updated."
  },
  moderation: {
    title: "Moderation", intro: "Pages and gifts people propose, before anyone sees them.", statuses: { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" }, state: { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" }, kinds: { MICROSITE: "Microsite", EXTERNAL_GIFT: "External gift" },
    empty: "No submissions are \"{{status}}\".", done: "Decision recorded.", open: "Open {{name}}", approveNamed: "Approve {{name}}", rejectNamed: "Reject {{name}}",
    approve: "Approve", reject: "Reject", rejectTitle: "Reject {{name}}", rejectBody: "Whoever submitted it will see the reason. Make it clear."
  },
  products: {
    title: "Products", intro: "New and hidden products. If one breaks the rules, hide it and its owner will see the reason.",
    views: { label: "Product view", RECENT: "Recent", HIDDEN: "Hidden" },
    filters: { label: "Product filters", toggle: "Filters", toggleActive: "Filters ({{count}})", days: "Published in the last", daysOption_one: "{{count}} day", daysOption_other: "{{count}} days", category: "Category", all: "All", featured: "Featured", allFeatured: "All", featuredOn: "Featured", featuredOff: "Not featured", completeness: "Sheet", provider: "Provider", providerHelp: "Type the name, legal name or NIT and pick the provider from the list.", providerSearch: "Search provider", providerResults: "Providers found", providerNone: "No provider matches “{{query}}”.", providerPick: "See the products of {{name}}", providerChosen: "Only products of {{name}}", providerRemove: "See every provider", clear: "Clear filters" },
    completeness: { COMPLETE: "Complete sheet", INCOMPLETE: "Incomplete sheet", HIDDEN_BY_ADMIN: "Hidden" },
    empty: { RECENT: "No products were published in the last {{days}} days with these filters.", HIDDEN: "There are no hidden products with these filters." },
    row: { provider: "Provider: {{name}}", noPrice: "No price", published: "Published on {{when}}", unpublished: "Not published", featured: "Featured", ownCatalog: "Own catalog", noReason: "No reason recorded.", hiddenOn: "Hidden on {{when}}", featuredNamed: "Feature {{name}}", featuredHint: "Prepared and off by default. No charge.", featuredHidden: "A hidden product cannot be featured. Show it first." },
    actions: { hide: "Hide", show: "Show", hideNamed: "Hide {{name}}", showNamed: "Show {{name}}" },
    hide: { title: "Hide {{name}}", body: "The product stops being recommended and accepted as a gift, is unpublished and loses its featured mark. Its owner will see the reason in their portal. You can show it again at any time." },
    done: { hidden: "Product hidden. Its owner will see the reason.", shown: "Hiding was lifted. The product gets back the publication it had before and is shown only if its sheet is complete and its provider is verified. It is not featured again.", featuredOn: "Product featured.", featuredOff: "Product no longer featured.", replayed: "It was already like that: nothing changed." },
    more: "Load more"
  },
  users: { title: "Users and roles", intro: "Find an account and give it the role it needs.", search: "Search users", searchHelp: "By email address. Leave empty to see everyone.", searchAction: "Search", empty: "No users match.", noRoles: "No roles", statuses: { ACTIVE: "Active", SUSPENDED: "Suspended" }, grant: "Grant the {{role}} role", grantNamed: "Grant the {{role}} role to {{email}}", grantTitle: "Grant the {{role}} role to {{email}}?", grantBody: "The role applies at their next sign-in and cannot be removed from here. The change is recorded.", granted: "Role granted.", hasRole: "Already has the {{role}} role.", page: "Page {{page}} of {{pages}}", prev: "Previous", next: "Next", total: "{{count}} accounts" },
  organizations: { title: "Organizations", intro: "Who is behind each organization.", empty: "There are no registered organizations yet.", owner: "Owner: {{email}}", members: "Members: {{count}}", member: "{{email}} · {{role}}", memberRoles: { HOST: "Host", PLANNER: "Planner" }, noEmail: "Account without e-mail", ownerMissing: "Owner not found in the list" },
  metrics: {
    title: "Requests by period", intro: "How many requests each partner and category generated.", groupBy: "Group by", groups: { partner: "Partner", category: "Category" }, from: "From", to: "To", dateHelp: "Days are counted in UTC.", invalidRange: "Check the dates: make sure \"From\" is not after \"To\".",
    empty: "There are no leads in this period.", total: "Leads in the period: {{count}}", columns: { name: "Name", leads: "Leads", quotes: "Quotes", bookings: "Booked" }
  },
  leadReport: {
    title: "Billable lead report", intro: "The month's leads by provider, product and button. Valid, not valid by reason and the billable total by billing model. No personal data.", month: "Month", provider: "Provider", allProviders: "All providers", download: "Download CSV", downloading: "Preparing the CSV…",
    downloaded: "We downloaded {{name}}.", shared: "We shared {{name}}.", downloadFailed: "We could not prepare the CSV. Try again.", fileName: "leads-{{month}}.csv",
    row: "{{product}} · {{button}}", rowFigures: "{{valid}} valid · {{invalid}} not valid",
    valid: "Valid", invalid: "Not valid", billable: "Billable", billingModel: { CPC: "CPC (per click)", CPA: "CPA", FLAT: "Flat fee", COMMISSION: "Commission" },
    notPerClick: "Not billed per click ({{model}})", cap: "Cap: {{cap}} (informational)", noCap: "No cap",
    invalidReason: { dup: "Duplicate (same visitor within 24 h)", bot: "Discarded bot", PREVIEW: "Preview", NOT_ELIGIBLE: "Product not eligible", PROVIDER_SELF: "Click from the provider's own account", HOST_OR_PLANNER: "Host or organizer", OTHER: "Other reasons" },
    emptyTitle: "No leads this month", empty: "No clicks were recorded for this month and filter.", unknownProduct: "Untitled product", tz: "Each provider counts the month in its own time zone.", rowsTitle: "Detail by product and button"
  },
  operations: {
    title: "Operational status", intro: "If something stops answering, you see it here first.", services: "Services", allUpTitle: "Everything works", allUpBody: "All services are responding normally.", someDownTitle: "Something is not responding", someDownBody: "Check the services listed below; the rest is still available.", healthy: "Available", down: "Not responding", service: "{{name}}: {{state}}", serviceNames: { celebrations: "Invitations and public pages", media: "Templates, photos and music" },
    replay: "Rebuild public sites", replayConfirm: "They are rebuilt from the history. Sites stay available.",
    replayDone: "Done: {{count}} events applied.", grafana: "Open Grafana", rabbit: "Open RabbitMQ"
  },
  table: {
    pagination: "Result pages", range: "{{from}}–{{to}} of {{total}}", page: "Page {{page}} of {{pages}}", prev: "Previous", next: "Next",
    actions: "Actions", sortBy: "Sort by", sortAction: "Sort by {{column}}", sortOption: { ascending: "{{column}} (A-Z)", descending: "{{column}} (newest first)" }, updating: "Updating the list…"
  },
  stepper: { progress: "Form progress", step: "Step {{step}} of {{total}}" },
  partners: {
    list: {
      sort: "Sort:", updatedSort: "Last updated", ascending: "{{column}}, ascending", descending: "{{column}}, descending",
      offers_one: "{{count}} offer", offers_other: "{{count}} offers", origins: { ADMIN: "Backoffice", SELF_SERVICE: "Self-service" },
      created: "Added: {{date}}", modified: "Updated: {{date}}", see: "Show:", pageSize: "Partners per page", page: "Page {{page}} / {{pages}}"
    },
    title: "Partners", intro: "The platform's providers. They are created here, with their identity documents reviewed, and managed.", create: "Create partner",
    total_one: "{{count}} partner", total_other: "{{count}} partners", unknownUser: "Account not found", noSlug: "No microsite", ciDue: "ID card expires {{date}}", choose: "Choose an option",
    columns: { partner: "Partner", owner: "Owner", status: "Status", kyp: "Documents", categoryCity: "Category and city", created: "Created", updated: "Last change", origin: "Origin", listings: "Published offers" },
    statuses: { DRAFT: "Draft", PENDING_VERIFICATION: "In verification", VERIFIED: "Verified", SUSPENDED: "Suspended", REJECTED: "Rejected" },
    kypStatuses: { COMPLETE: "Documents up to date", PENDING: "Documents pending", EXPIRING: "Documents expiring", EXPIRED: "Documents expired" },
    origins: { ADMIN: "Admin", SELF_SERVICE: "Self-service" },
    plans: { FREE: "Free", FEATURED: "Featured", PREMIUM: "Premium" },
    personTypes: { NATURAL: "Individual", UNIPERSONAL: "Sole proprietorship", JURIDICA: "Company" },
    personTypeHelp: { NATURAL: "Works under their own name, with a NIT and no trade registration.", UNIPERSONAL: "One-person business with a SEPREC registration.", JURIDICA: "Company (SRL, SA…) with a SEPREC registration and a legal representative." },
    extensions: { LP: "La Paz", CB: "Cochabamba", SC: "Santa Cruz", OR: "Oruro", PT: "Potosí", CH: "Chuquisaca", TJ: "Tarija", BE: "Beni", PD: "Pando" },
    review: { PENDING: "Not reviewed", ACCEPTED: "Accepted", REJECTED: "Rejected" },
    filters: {
      label: "Filter partners", q: "Search", qHelp: "Name, legal name, NIT or the address of their page (what comes after /p/).", search: "Search", category: "Category", city: "City",
      expiring: "Documents expiring within {{days}} days", more: "More filters", less: "Fewer filters", clear: "Clear ({{count}})", listings: "Published offers", withListings: "With published offers", withoutListings: "Without published offers", from: "Created from", to: "Created until"
    },
    empty: { title: "No partners yet", body: "Create the first one with “Create partner”.", filteredTitle: "No partner matches", filtered: "Change or clear the filters to see more." },
    drafts: { title_one: "You have {{count}} unfinished partner", title_other: "You have {{count}} unfinished partners", item: "{{name}} · saved {{when}}", unnamed: "No name yet", continue: "Continue draft" },
    actions: {
      menu: "Actions for {{name}}", view: "View details", viewNamed: "View details of {{name}}", edit: "Edit", suspend: "Suspend", reactivate: "Reactivate", completeKyp: "Complete documents", reviewDocuments: "Review documents",
      microsite: "View microsite", micrositeNamed: "View the microsite of {{name}}", copyId: "Copy ID", changeOwner: "Change owner"
    },
    suspend: { title: "Suspend {{name}}", body: "Their offers are unpublished and they get no new requests. The reason is recorded and sent to the provider." },
    reactivate: { title: "Reactivate {{name}}", body: "They become verified again if their documents are up to date or expiring. The reason is recorded." },
    done: { created: "Partner created and verified.", saved: "Changes saved.", kyp: "Documents complete: the partner is up to date.", suspended: "Partner suspended.", reactivated: "Partner reactivated.", copied: "ID copied: {{id}}", copyFailed: "Could not copy. The ID is {{id}}", ownerChanged: "Owner changed." },
    steps: { owner: "Owner", identity: "Identity", contact: "Contact", coverage: "Coverage", kyp: "Documents", summary: "Summary" },
    owner: {
      intro: "The partner is linked to an account that already exists. Search its exact e-mail.", email: "Owner account e-mail", search: "Find account",
      notFound: "There is no account with that e-mail: ask the provider to sign up.", found: "Account found: {{email}}", since: "Account created", roles: "Current roles",
      roleNote: "When the partner is created this account gets the PROVIDER role.", required: "Find and confirm the owner's account to continue.",
      changeTitle: "Change the owner of {{name}}", changeIntro: "The partner moves to another existing account. Look up its exact e-mail and write the reason.", current: "Current owner", newEmail: "E-mail of the new owner's account",
      confirm: "Change owner", reload: "Reload the partner", reasonRequired: "Write the reason: it is recorded in the audit log.",
      roleSteps: "The new owner gets the PROVIDER role. The previous one loses it if they have no other partners.",
      grantFailed: "The PROVIDER role could not be given to the new owner, so the owner did not change. Try again.",
      changed: "The partner now belongs to {{email}}.", revoked: "The previous owner no longer has the PROVIDER role.",
      keepsRole_one: "The previous owner keeps the PROVIDER role because they have {{count}} more partner.", keepsRole_other: "The previous owner keeps the PROVIDER role because they have {{count}} more partners.",
      revokeFailed: "The previous owner keeps the PROVIDER role; revoke it from Users.", reloginBoth: "Both must sign in again to see the change in their portal.",
      codes: {
        OWNER_CHANGE_UNAVAILABLE: "Changing the owner is not enabled on the server yet.", SAME_OWNER: "That account already owns this partner. Choose another one.",
        REASON_REQUIRED: "The server did not get the reason. Reload the partner and write it again.", PARTNER_VERSION_CONFLICT: "Someone changed this partner while you were editing it. Reload it and try again."
      }
    },
    fields: {
      name: "Business name", slug: "Microsite address", slugHelp: "It will be /p/{{slug}}. Lowercase letters, numbers and hyphens.", categories: "Categories", categoriesHelp: "Choose one to ten.", description: "Description", plan: "Plan",
      whatsapp: "WhatsApp", phone: "Phone", phoneHelp: "Where customers message the business.", publicEmail: "Public e-mail", website: "Website", websiteHelp: "The full address, with https://.", social: "Social networks", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok",
      department: "Department", city: "City", cityFirst: "Choose the department first.", zones: "Cities served", zonesHelp: "Only cities of the platform's geography.",
      personType: "Person type", legalName: "Legal name", legalNameNatural: "Full name", nit: "NIT", nitHelp: "Digits only, 7 to 12.", seprec: "SEPREC registration", seprecDate: "Registration date",
      companyType: "Company type", companyTypeHelp: "For example SRL or SA.", addressLine: "Legal address",
      repFullName: "Full name", ci: "Identity card", ciNumber: "ID card number", ciNumberHelp: "Digits only.", ciExtension: "Extension", ciComplement: "Complement", ciComplementHelp: "Optional, 1 or 2 characters.", ciExpiresOn: "ID card expiry",
      inRegistration: "The representative is listed in the registration", poaNumber: "Power of attorney number", poaNotary: "Notary", poaDate: "Power of attorney date",
      hasBank: "Add a bank account", hasBankHelp: "Optional. If you add it, the bank certificate is required too.", bank: "Bank", accountNumber: "Account number", holder: "Account holder", currency: "Currency", noBank: "No bank account"
    },
    kyp: {
      chooseType: "Choose the person type to see what is needed.", business: "Legal data", address: "Legal address", holder: "Holder", representative: "Legal representative", powerOfAttorney: "Representative's power of attorney",
      poaRequired: "The power of attorney is required because the representative is not listed in the registration.", poaOptional: "The power of attorney is optional here."
    },
    documents: {
      title: "Identity documents", help: "PDF, JPG, PNG or WebP up to 10 MB. The required ones depend on the person type.", choose: "Upload file", replace: "Upload another", remove: "Remove", uploading: "Uploading", uploaded: "Received", missing: "Missing",
      putFailed: "The file could not be sent. Try again.", others: "Other documents: {{names}}", pendingUpload: "upload not finished", download: "Download", accept: "Accept", reject: "Reject",
      rejectTitle: "Reject {{name}}", rejectBody: "The provider will see the reason. Say what they need to fix.", unknownKind: "Document ({{kind}})",
      kinds: { IDENTITY: "Identity card", BUSINESS_REGISTRATION: "Trade registration (SEPREC)", TAX_ID: "NIT certificate", ADDRESS_PROOF: "Proof of address", POWER_OF_ATTORNEY: "Representative's power of attorney", BANK_CERTIFICATE: "Bank certificate", OTHER: "Other document" }
    },
    codes: {
      REQUIRED: "This is missing.", TOO_LONG: "It is too long.", INVALID_SLUG: "Use 3 to 60 characters: lowercase letters, numbers and single hyphens.", SLUG_TAKEN: "Another partner already uses that address. Choose another one.", TOO_MANY: "Choose ten at most.",
      UNKNOWN_CATEGORY: "That category no longer exists. Choose another one.", INVALID_PLAN: "Choose a plan from the list.", INVALID_PHONE: "Check the number: digits are missing or there are too many.", INVALID_EMAIL: "Enter a valid e-mail, e.g. name@domain.bo.",
      INVALID_URL: "Enter the full address, starting with https://.", UNKNOWN_DEPARTMENT: "Choose a department from the list.", UNKNOWN_CITY: "Choose a city from the list.", CITY_NOT_IN_DEPARTMENT: "That city is not in that department.",
      UNKNOWN_ZONE: "A chosen city no longer exists. Check them.", INVALID_PERSON_TYPE: "Choose the person type.", INVALID_NIT: "The NIT has digits only, 7 to 12.", INVALID_SEPREC: "Use letters, numbers and hyphens (up to 40).",
      INVALID_DATE: "Choose a valid date.", DATE_IN_FUTURE: "The date cannot be in the future.", INVALID_CI: "The ID card number has digits only, 4 to 10.", INVALID_CI_EXTENSION: "Choose the extension from the list.", INVALID_CI_COMPLEMENT: "The complement has 1 or 2 letters or digits.",
      CI_EXPIRED: "The ID card has expired: ask for a valid one to create the partner.", INVALID_ACCOUNT: "The account number has digits only, 6 to 20.", INVALID_CURRENCY: "Choose BOB or USD.",
      MISSING: "Missing or not valid: check it.", MISSING_DOCUMENT: "This document still has to be uploaded.", INVALID: "Check this value."
    },
    nit: {
      inUse_one: "Another partner already uses this NIT:", inUse_other: "{{count}} other partners already use this NIT:", inUseHelp: "It may be the same company under another brand. Check the NIT is typed correctly before you continue.",
      acknowledge: "I confirm another partner already uses this NIT and I want to continue", acknowledgeRequired: "Tick the box to continue with a NIT that is already in use."
    },
    detail: {
      title: "Partner", audit: "Audit history", noAudit: "No recorded changes yet.", auditLine: "{{action}} · {{who}} · {{when}}", noKyp: "This partner has no identity documents yet. Use “Complete documents”.", noDocuments: "No documents.",
      revealCi: "Show ID card", revealAudited: "Viewing the full ID card number is recorded in the audit log.", kypDue: "ID card expiry", yes: "Yes", no: "No"
    },
    wizard: {
      createTitle: "Create partner", editTitle: "Edit {{name}}", kypTitle: "Complete the documents of {{name}}", next: "Next", save: "Save changes", completeKyp: "Complete documents", create: "Create partner", saveAndClose: "Save and close",
      confirmReviewed: "I confirm I reviewed the identity documents", confirmRequired: "Tick the box to confirm you reviewed the documents.",
      fixErrors_one: "{{count}} value needs fixing. We took you to its step.", fixErrors_other: "{{count}} values need fixing. We took you to the first step that has them.",
      grantFailed: "The owner could not get the PROVIDER role, so the partner was not created. Try again.", alreadyCommitted: "This draft already created its partner. Close it and find it in the list.",
      created: "{{name}} is now a partner", reloginNote: "The owner has to sign in again to see their portal."
    },
    views: { label: "Partners view", partners: "Partners", requests: "Requests", requestsBadge_one: "Requests, {{count}} to handle", requestsBadge_other: "Requests, {{count}} to handle" },
    requests: {
      title: "Partner requests", intro: "Vendors who asked to become a partner from the app. Take one to review it, convert it into a sign-up to complete its documents, or reject it with a reason the requester will see.",
      total_one: "{{count}} request", total_other: "{{count}} requests",
      columns: { business: "Business", category: "Category", city: "City", contact: "Contact", requester: "Requester", status: "Status", created: "Received" },
      statuses: { OPEN: "New", IN_REVIEW: "In review", CONVERTED: "Converted", REJECTED: "Rejected", WITHDRAWN: "Withdrawn" },
      channels: { WHATSAPP: "WhatsApp", PHONE: "Phone" },
      contact: "{{channel}} · {{phone}}",
      filters: { label: "Filter requests", q: "Search", qHelp: "Business name.", search: "Search", status: "Status", pending: "To handle", all: "All", clear: "Clear filters" },
      actions: { menu: "Actions for {{name}}", take: "Take", reject: "Reject", convert: "Convert into sign-up", openIntake: "Open the sign-up" },
      reject: { title: "Reject the request from {{name}}", body: "The requester will see this reason in the app. Explain what is missing or why it does not fit." },
      done: { taken: "You took the request from {{name}}: it is now in review.", rejected: "You rejected the request from {{name}}.", converted: "Sign-up created for {{name}}. Complete its documents and create it." },
      codes: {
        PARTNER_REQUEST_VERSION_CONFLICT: "Someone changed this request while you were looking at it. Reload the list and try again.",
        INVALID_REQUEST_TRANSITION: "This request already changed status and does not allow that action. Reload the list to see its current status.",
        PARTNER_REQUEST_NOT_FOUND: "That request no longer exists. Reload the list.",
        REASON_REQUIRED: "The server did not get the reason. Reject it again and write it.", REASON_TOO_LONG: "The reason can be up to 500 characters. Shorten it and reject it again."
      },
      reload: "Reload the list",
      empty: { title: "No requests to handle", body: "When a vendor asks to become a partner from the app, it shows up here.", filteredTitle: "No request matches", filtered: "Change or clear the filters to see more." }
    }
  }
};
