import type { DeepStrings } from "../types.js";
import type { hostEsBO } from "../es-BO/host.js";

/** Host workspace: onboarding, editor, templates, preview, publishing and settings (F11–F13). */
export const hostEnUS: DeepStrings<typeof hostEsBO> = {
  /** V48 · a reservation whose gift is not in the list says so in words, never with a piece of its id. */
  giftInbox: { giftLoading: "Loading the gift's name…", giftUnknown: "A gift from your list", giftGone: "A gift that is no longer on your list", listFailed: "We could not load the names of your gifts." },
  common: {
    save: "Save", saving: "Saving…", saved: "Changes saved.", retry: "Try again", reload: "See the new version", cancel: "Cancel", confirm: "Confirm",
    back: "Back", next: "Next", loading: "Loading…", add: "Add", remove: "Remove", moveUp: "Move up", moveDown: "Move down",
    error: "Something didn't go as expected. Check your connection and try again; what you wrote is still here.",
    conflict: "Someone saved changes while you were editing. What you wrote is still here: open the new version and save again what you need.",
    forbidden: "You can see this celebration, but only its hosts or the organization's planner can change it.",
    notFound: "We could not find this celebration, or you do not have access to it.",
    accessDenied: "This area is for hosts and planners only.",
    invalid: "Check this value: {{detail}}",
    noCelebration: "Choose a celebration to continue.",
    chooseCelebration: "Choose a celebration",
    noCelebrationTitle: "Choose a celebration", noCelebrationBody: "Your guests, gifts and notices live inside each celebration.", archivedTitle: "This celebration is archived", archivedBody: "It is read-only. To keep editing, create a new celebration.",
    archivedReadOnly: "This celebration is archived: you can only view it. To keep editing, create a new celebration."
  },
  creating: {
    offline: "There is no connection to the server and we do not know if it was saved. What you typed is still here.",
    server: "The server did not answer and we do not know if it was saved. What you typed is still here.",
    back: "You are connected again. It may already be saved.",
    check: { guests: "Check your guest list before repeating.", groups: "Check your groups before repeating.", gifts: "Check your gift list before repeating.", celebrations: "Check your celebrations before repeating.", pasted: "When you save again we check who already made it, so nobody is repeated." }
  },
  errors: {
    slugTaken: "Another celebration already uses that link. Try a different one.",
    slugImmutable: "The link can no longer be changed because the invitation was published or archived.",
    archived: "This celebration is archived: it no longer accepts changes.",
    invalidTransition: "That no longer applies to the celebration's current state. Reload the page to see where it stands.",
    rateLimited: "You're going fast. Wait {{seconds}} seconds and try again; what you wrote is still here.",
    rateLimitedNoWait: "You're going fast. Wait a moment and try again; what you wrote is still here.",
    server: "The server did not respond as expected. Try again in a few minutes; your changes are still here.",
    network: "Cannot reach the server. Check your internet and try again; your changes are still here.",
    serverLoad: "The server did not respond as expected. Try again in a few minutes.",
    networkLoad: "Cannot reach the server. Check your internet and try again.",
    networkUnconfirmed: "We could not confirm the change: the connection to the server dropped. When it is back, we will show you how it ended up.",
    backUnconfirmed: "You are connected again. Check how it ended up before repeating the change.",
    backTyped: "You are connected again. What you typed is still here: you can save it now.",
    save: {
      INVALID: "A value is not valid. Check what you wrote and try again.",
      BAD_REQUEST: "A value is not in the expected format. Check what you wrote and try again.",
      INVALID_SLUG: "The link must have 3 to 80 characters: lowercase letters, numbers and single hyphens.",
      RESERVED_SLUG: "That link is reserved. Try another one.",
      CONTENT_TOO_LARGE: "Your invitation has too much content. Shorten texts or remove items.",
      INVALID_HOSTS: "Check the host names: we could not save them.",
      INVALID_HOST_CONTACT: "Check the host contact: enter a valid email or phone.",
      HOST_CONTACT_CONSENT_REQUIRED: "To show your contact, agree to make it public.",
      INVALID_LOCALES: "Check the languages: we could not save them.",
      INVALID_TRANSLATION: "Translations cannot include dates or times.",
      UNSUPPORTED_LOCALE: "That language isn't available. You can choose Spanish, English or Portuguese.", INVALID_BLOCK_TRANSLATION: "Check the design texts: one is empty or longer than allowed.",
      INVALID_EVENT_END: "Check the end date and time. The end must be at or after the start.",
      INVALID_TIME_ZONE: "That time zone is not valid.",
      UNSUPPORTED_CURRENCY: "That currency is not available.",
      PRECONDITION_REQUIRED: "We could not confirm your invitation's version. Reload the page and try again."
    }
  },
  location: {
    mark: "Mark on the map", change: "Change the point", remove: "Remove the point", marked: "Point marked on the map. Your guests will see the map and “Get directions”.",
    markedNear: "Point marked near “{{address}}”.", unmarked: "No point: your guests will see only the name and address.", unmarkedNoSearch: "No point: your guests will see only the name and address.",
    needsReview: "You changed the venue name. Check that the point is still in the right place.", reference: "Reference (optional)", referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".", referencePlaceholder: "Across from the square, second floor",
    privacy: "Anyone with the link will see the exact point. If it is a home, do not mark it.",
    pickerTitle: "Mark the place on the map", search: "Search for a place or address", searchPlaceholder: "Venue name or street", searchButton: "Search", searchPrivacy: "Search uses OpenStreetMap. Do not type personal data.", searchFirstIn: "We search {{city}} first.", zoomIn: "Zoom in", zoomOut: "Zoom out",
    results: "Search results", noResults: "We could not find that place. Try the street or area, or mark it on the map.", searchError: "We could not search right now. Try again or mark it on the map.",
    searchBusy: "There are a lot of searches right now. Wait a few seconds and try again.", searchOff: "Search is not available right now. Mark the point on the map or write the place as text.", searching: "Searching for places…",
    resultsCount_one: "We found one place", resultsCount_other: "We found {{count}} places", attribution: "© OpenStreetMap", locationError: "We could not get your location. Check the browser permission or search for the place by name.",
    mapLabel: "Map: move it until the pin sits on the place", mapUnavailable: "We could not load the map. You can search for the place by name.", mapUnavailableNoSearch: "We could not load the map. Write the place as text.", hint: "Move the map until the pin sits right on the place.", myLocation: "Use my location", use: "Done", cancel: "Cancel"
  },
  limits: {
    requiredMissing: "To save, fill in: {{fields}}.", fieldsTooLong: "Some texts are too long. Shorten them to save.", fieldsTooLongIn: "Some texts are too long in: {{sections}}. Shorten them to save.",
    tooLong_one: "Remove {{count}} character: the maximum is {{max}}.",
    tooLong_other: "Remove {{count}} characters: the maximum is {{max}}.",
    slugLength: "The link must be between 3 and 80 characters.",
    slugPattern: "Use only lowercase letters, numbers and single hyphens, with no hyphen at the start or end.",
    userId: "Enter a valid user identifier (UUID format)."
  },
  nav: { label: "Dashboard sections" },
  dest: { home: "Home", guests: "Guests", gifts: "Gifts", invitation: "My invitation", alerts: "Notices", settings: "Settings", profile: "Profile" },
  tabs: { summary: "Summary", guests: "Who is coming", report: "Replies", requests: "Companions", gifts: "My list", giftInbox: "Reservations", editor: "Content", gallery: "Gallery", translations: "Languages", templates: "Style", design: "Customize", preview: "Preview", notifications: "Inbox", preferences: "Preferences", publish: "Publish", settings: "Configuration", modes: "Control modes", celebrations: "My celebrations", organizations: "Team", profile: "Profile", providers: "Providers", providerQuotes: "Quotes", label: "Section tabs" },
  providers: {
    home: {
      title: "Providers for your event", inCity: "Providers in {{city}}", nationwide: "Providers across Bolivia", categoriesLabel: "Provider categories for your event",
      count_one: "{{count}} provider", count_other: "{{count}} providers",
      seeAll: "See all providers", seeAllHint: "Filter by category, city and price", myQuotes: "My quotes", myQuotesHint: "What you asked for and where it stands", loading: "Loading providers…",
      fallbackCity: "No providers in {{city}} yet. Here are the ones across Bolivia: many travel to work events.",
      swipeHint: "Swipe to see more", featuredTitle: "Featured", featuredLabel: "Featured providers",
      emptyTitle: "Providers will show up here soon", emptyBody: "There are no verified providers for this kind of event yet. Check again in a few days.",
      waiting: "Providers show up by themselves once the connection is back.",
      error: "We could not load the providers. Check your connection and try again.", retry: "Try again"
    },
    list: {
      title: "Providers for your event", intro: "Verified providers. Ask for a quote and we fill in your event details for you.",
      filtersLabel: "Filter providers", category: "Category", allCategories: "All categories", city: "City", allBolivia: "All of Bolivia",
      maxPrice: "Maximum price (Bs.)", maxPriceHelp: "Shows offers that start at this amount or less.", apply: "Apply price", clear: "Clear filters", priceToggle: "Filter by price", priceToggleApplied: "Price up to {{price}}",
      resultCount_one: "{{count}} provider", resultCount_other: "{{count}} providers",
      priceFrom: "From {{price}}", verified: "Verified", sponsored: "Featured", view: "See details", viewLabel: "See the details of {{name}}", loadMore: "See more providers",
      emptyTitle: "No provider matches these filters", emptyBody: "Try another category or remove the maximum price.",
      emptyCityTitle: "No providers in {{city}} yet", emptyCityBody: "See the ones across the country: many travel to work events.", widen: "See the whole country",
      errorTitle: "We could not load the providers", errorBody: "Check your connection and try again.", retry: "Try again", loading: "Loading providers…"
    },
    sheet: {
      back: "Providers", backLabel: "Back to the providers", quote: "Ask for a quote", verified: "Verified provider", priceFrom: "From {{price}}",
      notFoundTitle: "This provider is no longer available", notFoundBody: "They may have paused their profile. See other providers for your event.",
      errorTitle: "We could not open the details", errorBody: "Check your connection and try again.", retry: "Try again", loading: "Loading the provider's details…",
      photo: "Photo {{index}} of {{total}} from {{name}}", photosLabel: "Photos from {{name}}"
    },
    quote: {
      title: "Ask for a quote", intro: "We filled in your event details. Check them and send: {{name}} will answer by your e-mail or phone.",
      back: "{{name}}", backLabel: "Back to the details of {{name}}", eventSection: "Your event", contactSection: "How they answer you",
      prefilled: "We took the date, the city and the guests from your celebration. You can change them.", guestsHelp: "Your list adds up to {{count}} with companions.",
      sentTitle: "Request sent", sentBody: "{{name}} got your request and will answer at {{email}}.", sentList: "You will find it in “My quotes.”",
      seeMyQuotes: "See my quotes", keepLooking: "Keep looking at providers",
      outOfCoverage: "This provider does not work in the city you picked. Pick another one, or leave the city empty and say where it is in the message."
    },
    quotes: {
      title: "My quotes", intro: "What you asked providers for, newest first. Each provider answers through the contact you left.",
      status: { REQUESTED: "Sent" }, statusUnknown: "Sent",
      statusHelp: { REQUESTED: "The provider already got it and will answer by e-mail or phone." }, statusHelpUnknown: "The provider already got it.",
      event: "For {{date}}", guests_one: "{{count}} guest", guests_other: "{{count}} guests", budget: "Budget: {{amount}}", sentOn: "Asked on {{date}}",
      offerUnnamed: "Unnamed offer", viewProvider: "See provider", viewProviderLabel: "See the details of {{name}}",
      emptyTitle: "You have not asked for quotes yet", emptyBody: "Pick a provider and ask for a quote: we fill in your event details for you.", browse: "Find providers",
      errorTitle: "We could not load your quotes", errorBody: "Check your connection and try again.", retry: "Try again", loadMore: "See more", loading: "Loading your quotes…",
      allCelebrations: "Includes what you asked for all your celebrations."
    }
  },
  organizer: {
    portal: { title: "Your provider portal", body: "This is where you run your clients' events. Your profile, offers and quote requests are in your portal.", action: "Go to my portal" },
    enroll: { title: "Appear in the marketplace as an event planner", body: "Event planners are now providers too: you create your profile in “Wedding & event planners”, we verify it and you get quote requests. Your clients' events stay here.", action: "Create my provider profile", busy: "Preparing your profile…", failed: "We could not turn on your provider profile. Check your connection and try again.", refused: "Your account cannot turn on a provider profile. If you think this is a mistake, write to us:", contact: "Write to support" }
  },
  picker: { title: "My celebrations", intro: "Each celebration has its own invitation, guests and gifts. Create as many as you need.", emptyTitle: "Your celebrations will live here", emptyBody: "Create the first one in three steps and see how it looks before you share it.", create: "Create a celebration", open: "Open {{title}}", untitled: "Untitled", noDate: "No date yet", status: { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived", FINISHED: "Finished" },
    createAnother: "Create another celebration", tableLabel: "Your celebrations", unknownType: "Other",
    columns: { name: "Name", type: "Event type", date: "Date", status: "Status", confirmed: "Confirmed", gifts: "Gifts", actions: "Actions" },
    noData: "No data", moreOptions: "More options",
    view: { label: "Show", active: "Active", archived: "Archived" },
    archivedEmptyTitle: "You have no archived celebrations", archivedEmptyBody: "The ones you archive will show up here, and you can bring them back.",
    actions: { open: "Open", customize: "Customize", duplicate: "Duplicate", archive: "Archive", unarchive: "Unarchive" },
    actionLabels: { open: "Open {{title}}", customize: "Customize {{title}}", duplicate: "Duplicate {{title}}", archive: "Archive {{title}}", unarchive: "Unarchive {{title}}" },
    working: { duplicate: "Duplicating…", archive: "Archiving…", unarchive: "Unarchiving…" },
    failed: { duplicate: "We could not duplicate it.", archive: "We could not archive it.", unarchive: "We could not unarchive it." },
    duplicate: { title: "Duplicate celebration", body: "We copy the text, places and programme. We do not copy guests, reservations or the custom design.", name: "Name", date: "Date", confirm: "Duplicate", nameRequired: "Enter the name.", dateInvalid: "Pick the date.", datePast: "Pick a date that has not passed.", copyOf: "Copy of {{title}}", dateRejected: "Pick a valid date.", nameRejected: "Check the name.", schedulePast: "An activity of the programme would fall on a date that has passed. Pick a later date." },
    archive: { title: "Archive {{title}}?", bodyDraft: "You will find it under “Archived”. You can unarchive it any time.", bodyPublished: "Its invitation will stop showing. Unarchive it and it comes back at the same link.", confirm: "Archive" },
    listError: "We could not load your celebrations.", totalsError: "We could not load the totals.", totalsRetry: "Retry totals", limitNote: "Showing the first {{count}}. Archive the ones you no longer use.", moreFor: "More options for {{title}}",
    undo: { archived: "Archived: {{title}}", unarchived: "Unarchived: {{title}}", action: "Undo", close: "Dismiss" } },
  onboarding: {
    joinNames: "{{first}} and {{second}}",
    title: "Create your invitation", intro: "Three short steps and your invitation has its own link.",
    step: "Step {{step}} of 3", stepLabels: { type: "What you're celebrating", who: "Who, when and where", name: "Name and link" }, progress: "Your steps",
    typeLabel: "Pick one",
    typeTitle: "What are you celebrating?", typeHelp: "This sets up the wording and the sections that suit it best.",
    whoTitle: "Who is it, when and where?",
    dateLabel: "Date", timeLabel: "Time", dateHelp: "Your invitation is ready. You can change it anytime. More than one place? Add them later under Where.",
    nameTitle: "Give it a name and a link", titleLabel: "Celebration name", titleHelp: "It's the first thing your guests see.",
    slugLabel: "Your invitation's link", slugHelp: "This is how your guests will get it: {{url}}. Lowercase letters, numbers and hyphens only.",
    defaultsSummary: "Already set for you: {{timeZone}} time, {{language}} and {{currency}}.",
    timeZoneLabel: "Event time zone", timeZoneHelp: "Your guests see times in this zone, wherever they are.", languageLabel: "Main language", currencyLabel: "Currency",
    titleRequired: "Write your celebration's name.", dateInvalid: "Choose the date.", timeInvalid: "Choose the time.", required: "Fill in this field.", requiredNotice: "Fill in the marked fields to continue.", slugRequired: "Write your invitation's link.",
    dateRejected: "Choose a valid date.",
    previewTitle: "How it's shaping up", previewHint: "It changes as you type.", previewShow: "See how it looks", previewHide: "Hide", previewFallbackTitle: "Your celebration",
    create: "Create my invitation", readyTitle: "Your invitation is ready", readyBody: "For now it's a draft: only you can see it. Fill in what's missing and publish it whenever you like.",
    another: "Create another celebration", finish: "Finish my invitation", chooseStyle: "Pick another style"
  },
  eventCopy: {
    wedding: {
      storyName: "Story",
      storyLabel: "Your story",
      storyHelp: "Tell how you met. Separate paragraphs with a blank line.",
      storyAbout: "Tell how it all began.",
      venuesAbout: "Where it happens. If the ceremony and the party are in different places, add each one.",
      titlePlaceholder: "Ana and Luis",
      hostsHelp: "Write the names the way you want them to read on the invitation.",
      venuePlaceholder: "Church, estate or hall",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "Your story's photos go here"
    },
    anniversary: {
      storyName: "Story",
      storyLabel: "Your story",
      storyHelp: "Tell the road you have walked together. Separate paragraphs with a blank line.",
      storyAbout: "Tell your road together.",
      venuesAbout: "Where the celebration is.",
      titlePlaceholder: "Ana and Luis's anniversary",
      hostsHelp: "Write the names the way you want them to read on the invitation.",
      venuePlaceholder: "Restaurant, home or hall",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "Photos of your road together go here"
    },
    quince: {
      storyName: "About her",
      storyLabel: "About the quinceañera",
      storyHelp: "A few lines about the girl turning fifteen. Separate paragraphs with a blank line.",
      storyAbout: "A few lines about the girl turning fifteen.",
      venuesAbout: "Where it happens: Mass, party or another place.",
      titlePlaceholder: "Luciana's quinceañera",
      hostsHelp: "Write the name the way you want it to read on the invitation.",
      venuePlaceholder: "Event hall or church",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "The quinceañera's photos go here"
    },
    birthday: {
      venueKinds: { reception: "Party", other: "Other place" },
      storyName: "About the party",
      storyLabel: "About the party",
      storyHelp: "Say something about the party or the birthday person. Separate paragraphs with a blank line.",
      storyAbout: "Say something about the party.",
      venuesAbout: "Where the party is.",
      titlePlaceholder: "Mateo's birthday",
      hostsHelp: "Write the name the way you want it to read on the invitation.",
      venuePlaceholder: "Home, hall or restaurant",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "The party's photos go here"
    },
    baptism: {
      storyName: "About the baptism",
      storyLabel: "About the baptism",
      storyHelp: "A few lines about the ceremony and who is baptized. Separate paragraphs with a blank line.",
      storyAbout: "A few lines about the ceremony.",
      venuesAbout: "Where it happens: church, celebration or another place.",
      titlePlaceholder: "Mateo's baptism",
      hostsHelp: "Write the names the way you want them to read on the invitation.",
      venuePlaceholder: "Church or hall",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "The baptism's photos go here"
    },
    corporate: {
      venueKinds: { ceremony: "Main session", other: "Other space" },
      storyName: "About the event",
      storyLabel: "About the event",
      storyHelp: "Explain what it is about and who it is for. Separate paragraphs with a blank line.",
      storyAbout: "Explain what the event is about.",
      venuesAbout: "Where the event is.",
      titlePlaceholder: "Year-end dinner",
      hostsHelp: "Write who organizes it the way you want it to read on the invitation.",
      venuePlaceholder: "Hotel, auditorium or room",
      referenceHelp: "A hint to find it: \"floor 3\", \"main reception\".",
      referencePlaceholder: "Floor 3, Illimani room",
      galleryEmptyTitle: "The event's photos go here"
    },
    graduation: {
      storyName: "About the graduation",
      storyLabel: "About the graduation",
      storyHelp: "Say what is being celebrated and who graduates. Separate paragraphs with a blank line.",
      storyAbout: "Say what is being celebrated.",
      venuesAbout: "Where it is: ceremony, party or another place.",
      titlePlaceholder: "Camila's graduation",
      hostsHelp: "Write the name the way you want it to read on the invitation.",
      venuePlaceholder: "Auditorium, hall or home",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "The graduation photos go here"
    },
    babyShower: {
      venueKinds: { reception: "Celebration", other: "Other place" },
      storyName: "About the baby shower",
      storyLabel: "About the baby shower",
      storyHelp: "Share something about the wait for the baby. Separate paragraphs with a blank line.",
      storyAbout: "Share something about the wait for the baby.",
      venuesAbout: "Where the party is.",
      titlePlaceholder: "Valeria's baby shower",
      hostsHelp: "Write the names the way you want them to read on the invitation.",
      venuePlaceholder: "Home, hall or restaurant",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "The party photos go here"
    },
    party: {
      venueKinds: { reception: "Party", other: "Other place" },
      storyName: "About the party",
      storyLabel: "About the party",
      storyHelp: "Say what the party is about. Separate paragraphs with a blank line.",
      storyAbout: "Say what the party is about.",
      venuesAbout: "Where the party is.",
      titlePlaceholder: "Year-end party",
      hostsHelp: "Write who is inviting the way you want it to read on the invitation.",
      venuePlaceholder: "Home, hall or venue",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "The party photos go here"
    },
    generic: {
      storyName: "About the event",
      storyLabel: "About the event",
      storyHelp: "Tell what it is about. Separate paragraphs with a blank line.",
      storyAbout: "Tell what it is about.",
      venuesAbout: "Where the event is.",
      titlePlaceholder: "My celebration",
      hostsHelp: "Write the names the way you want them to read on the invitation.",
      venuePlaceholder: "Venue name",
      referenceHelp: "A hint to find it: \"across from the square\", \"second floor\".",
      referencePlaceholder: "Across from the square, second floor",
      galleryEmptyTitle: "Your photos go here"
    }
  },
  editor: {
    title: "Your invitation", intro: "Fill in each part at your own pace and see how it looks without leaving.",
    progress: "{{done}} of {{total}} parts ready", list: "Parts of your invitation", status: { ready: "Ready", missing: "Something's missing", optional: "Optional", review: "Review" },
    save: "Save changes", dirty: "You have unsaved changes.", leaveTitle: "You have unsaved changes", leaveBody: "If you leave now, what you typed is lost. Leave anyway?", leave: "Leave without saving", stay: "Keep editing", viewPreview: "See how it looks", previewTitle: "How your guests see it", closePreview: "Close preview", previewDraftNote: "It includes what you typed, even if you haven't saved it yet.",
    sections: { general: "The basics", hosts: "Who", venues: "Where", story: "About the event", schedule: "Schedule", sections: "More details" },
    about: { general: "The first thing your guests see.", anfitriones: "The names shown on the invitation.", extras: "Add {{list}}.", itinerario: "What happens, and when." },
    general: { slug: "Your invitation's link", slugLocked: "The link can no longer be changed because the invitation was published or archived.", title: "Celebration name", subtitle: "Welcome line", eventDate: "Date", eventTime: "Time", endDate: "Last day", endTime: "End time", endTimeHelp: "If left blank, the end time is 11:59 p.m.", multiDay: "Lasts more than one day", venueName: "Location", extraField: "Extra detail: {{field}}" },
    hosts: { help: "The roles come from the event type: {{eventType}}." },
    venues: { name: "Venue name", address: "Address", kind: "Type", kinds: { ceremony: "Ceremony", reception: "Reception", other: "Other" }, add: "Add venue", item: "Venue {{n}}" },
    schedule: {
      title: "Activity", date: "Date", time: "Time", description: "Details", add: "Add activity", item: "Activity {{n}}",
      zoneHelp: "Enter times in the event's time zone: {{timeZone}}.", venue: "Venue (optional)", noVenue: "No venue",
      startInvalid: "Choose a valid date and time for this activity.",
      startNotFuture: "That time has passed. Pick a later one.",
      outOfRange: "Pick a day within the event dates.",
      endBeforeStart: "The last day can't be before the first.",
      day: "Day (optional)"
    },
    extra: { dressCode: "Dress code", faq: "FAQ", question: "Question", answer: "Answer", addFaq: "Add question", recommendations: "Recommendations", recommendationName: "Name", recommendationDescription: "Description", recommendationKind: "Type", kinds: { lodging: "Lodging", transport: "Transport", other: "Other" }, listingId: "DOne provider (optional)", listingHelp: "If the recommendation is a DOne provider, choose it: its link goes through our redirector.", listingNone: "None", listingSaved: "The provider you chose before", listingShown: "Showing {{shown}} of {{total}} providers in the city. Search by name or load more.", listingMore: "Load more providers", listingFailed: "We could not load the providers. You can save without choosing one.", addRecommendation: "Add recommendation", item: "Item {{n}}" }
  },
  gallery: {
    processing: "Preparing {{name}}… It will appear here when it's ready.", processingSlow: "{{name}} is taking longer than usual. You can check again or delete it and try another photo.", checkAgain: "Check again", rejected: "We couldn't prepare {{name}}. Delete this photo and try uploading another.", refreshFailedTitle: "We couldn't refresh your photos",
    title: "Your photos", intro: "The first one is the cover. You can change it whenever you like.", dropHint: "Drag your photos here or use “Add photos”.",
    add: "Add photos", cover: "Cover", makeCover: "Use as cover", delete: "Delete",
    emptyBody: "Upload the first one and it becomes your invitation's cover.", loadFailedTitle: "We couldn't load your photos",
    deleteTitle: "Delete this photo?", deleteBody: "It's removed from your invitation and can't be undone.", deleted: "Photo deleted.", orderSaved: "Order saved.",
    photo: "Photo {{n}}"
  },
  documentDrop: {
    zone: "Upload a document", hint: "Drag your document here or choose it. PDF, JPG, PNG or WebP, up to {{max}} MB.", dropNow: "Drop to upload.", dropInvalid: "That file can't be uploaded here.",
    takePhoto: "Take a photo of the document", notAFile: "That is not a file. If it is an image from another page, save it to your device and upload it from there.", severalFiles: "One document is uploaded at a time: we took the first one.",
    cameraDenied: "We don't have permission to use the camera. Turn it on in your phone settings or choose the file.", unreadable: "We could not open that file. Choose it again.", openSettings: "Open settings"
  },
  media: {
    title: "Files", quota: "{{assets}} of {{maxAssets}} files · {{used}} of {{max}} used", quotaFull: "You reached the file limit of this invitation. Delete one to upload another.",
    add: "Add files", addMusic: "Upload music (MP3)", help: "JPG, PNG, WebP, GIF, AVIF, SVG or HEIC, up to {{max}} MB each (SVG: up to {{svgMax}} MB).", helpMusic: "MP3 up to {{max}} MB and {{minutes}} minutes.",
    queued: "Waiting", uploading: "Uploading {{name}}…", progressLabel: "Progress of {{name}}", quotaLabel: "Space used", processing: "Preparing {{name}}…", done: "Done: {{name}}.", retry: "Retry", remove: "Remove from list", clear: "Clear list",
    retryNamed: "Retry {{name}}", removeNamed: "Remove from list {{name}}", takePhoto: "Take photo", openSettings: "Open settings",
    zone: "Upload files", zoneMusic: "Upload music", dropHint: "Drag your files here or choose them.", dropHintMusic: "Drag your MP3 here or choose it.", dropNow: "Drop to upload.", dropInvalid: "That can't be uploaded here.",
    pickProblems: {
      libraryDenied: "We don't have permission to see your photos. Turn it on in your phone settings and try again.", cameraDenied: "We don't have permission to use the camera. Turn it on in your phone settings or choose a photo from your library.",
      unreadable: "We couldn't open those files. Choose them again.", batch: "Up to {{max}} files go at a time. {{left}} stayed out: choose them when these finish.", notAFile: "That isn't a file. If it's a picture from another page, save it to your device and upload it from there."
    },
    rightsTitle: "Copyright notice", rights: "I confirm I have the right to use this music in my invitation and I understand it will be removed if we receive a copyright report.", rightsRequired: "Accept the rights notice to upload music.",
    failures: {
      type: "{{name}}: this file type cannot be uploaded here.", tooLarge: "{{name}} is too large. Try a lighter version.", quotaAssets: "{{name}}: this invitation has no room for more files.",
      quotaBytes: "{{name}} does not fit in the space you have left. Delete something or upload a lighter file.", rights: "{{name}}: the rights notice changed. Read and accept it again.", invalid: "{{name}} could not be read as a valid file. Try another one.",
      tooLong: "{{name}} is too long. Trim it and try again.", rejected: "We could not prepare {{name}}. Remove it and try another one.", forbidden: "You do not have permission to upload files to this invitation.",
      network: "{{name}}: the connection dropped. Retry when it is back.", server: "{{name}}: something failed on our side. Retry in a moment."
    }
  },
  translations: {
    title: "Languages", intro: "Choose the languages your invitation can be read in. We translate it for you.",
    back: "Back to languages", single: "Your invitation reads in one language. Pick another and we translate it for you.",
    choose: { title: "Your invitation's languages", body: "Your guests choose between these languages when they open it." },
    main: {
      label: "Main language", help: "It's the language you write in. The others are translated from it automatically.", chip: "{{language}} · main",
      confirm: {
        title: "Change the main language to {{language}}?", keep: "Keep it as it is", action: "Change to {{language}}",
        body: "Changing it doesn't translate anything. What you wrote will be treated as {{language}} text for all your guests, and the other languages will be translated from it. Only do this if your invitation is already written in {{language}}; if it's in {{from}}, keep it as it is."
      }
    },
    auto: {
      title: "Automatic translation", body: "Every time you save something in {{language}}, we translate it into the other languages within a few minutes.",
      disabled: "Automatic translation isn't available right now. Meanwhile, your guests read in {{language}} whatever you don't correct by hand.",
      corrected: "It has texts you corrected by hand. Those never change by themselves.",
      status: { ORIGINAL: "Original language", TRANSLATING: "Translating…", READY: "Translated", UNAVAILABLE: "Not translated yet" }
    },
    correct: {
      action: "Correct translation", accessible: "Correct translation: {{language}}", title: "Correct {{language}}",
      intro: "Each field starts with the automatic translation: change only what you want. If you clear a text, the automatic translation comes back."
    },
    leave: { title: "Leave without saving?", body: "You'll lose what you corrected in {{language}}.", confirm: "Leave without saving", stay: "Keep correcting" },
    progress: "{{done}} of {{total}} texts corrected by hand", original: "Original: {{text}}",
    fields: { title: "Name", subtitle: "Welcome line", story: "Story", dressCode: "Dress code" }, faqItem: "Question {{n}}", scheduleItem: "Activity {{n}}",
    design: {
      title: "Design texts", intro: "The headings, texts and buttons you wrote in your invitation design.", loading: "Loading the design texts…", failed: "We couldn't load the design texts. You can still translate and save everything else.",
      unpublished: "Your design has unpublished changes. You see its current texts here; your guests will see these translations once you publish the design.",
      blocks: { heading: "Heading {{n}}", text: "Text {{n}}", quote: "Quote {{n}}", button: "Button {{n}}", rsvpCta: "Reply button {{n}}", giftsCta: "Gifts button {{n}}" }
    }
  },
  customize: { accessible: "Customize my invitation", applyAndOpen: "Use and customize", action: "Customize", failed: "We couldn't open the editor. Try again." },
  templates: {
    title: "Pick the style", intro: "Tap one and see it right away with your details.", current: "In use", apply: "Use this style",
    applied: "Done, your invitation now uses {{name}}.", preserved: "Changing style doesn't erase anything you wrote.", emptyTitle: "No styles for this event type yet", emptyBody: "Meanwhile your invitation uses the basic design. Check back in a few days.",
    loadFailedTitle: "We couldn't load the styles", preview: "Preview of {{name}}", list: "Available styles", seeFull: "See it full size"
  },
  preview: {
    title: "Preview", intro: "This is how your invitation looks on each screen.", devices: { mobile: "Phone", tablet: "Tablet", desktop: "Computer" }, device: "Size", widerScreen: "To see it as on a computer, open this screen on a wider screen.", frame: "Preview of your invitation",
    openPublic: "Open my published invitation", templateFallback: "Meanwhile we use the basic design, not the style you picked.", notPublished: "It isn't published yet: this is how it will look when you publish.", changeStyle: "Change style", language: "Preview language", designUnpublished: "Your design has unpublished changes: you see the new version here, but your guests still see the previous one.", designNeverPublished: "Your design is not published yet: your guests see the template's basic style.", publishDesign: "Publish my design"
  },
  publish: {
    title: "Publish", intro: "Complete what is missing, publish and share the link.", ready: "Your celebration is ready to publish.", readyBody: "Everything needed is complete. Publish whenever you like.", missing: "Before publishing, complete:", pending: "Items left: {{count}}",
    fields: { title: "The celebration name", subtitle: "The welcome line", eventDate: "The event date", venueName: "The location", childName: "The name of the child being baptised", companyName: "The company name", celebrantName: "The name of the celebrant", host: "The name of: {{role}}", other: "The field “{{field}}”" },
    place: { withPoint: "Your guests will see the map of the place and «How to get there». Anyone with the invitation link sees the exact point: for a home, remove the point and leave only the area or a reference.", withoutPoint: "You have not marked the place on the map yet. Your guests will see only the name and the address, and «How to get there» will search that address in OpenStreetMap. Mark the point so they arrive without doubt.", mark: "Mark the place" },
    goTo: "Complete", publish: "Publish celebration", publishConfirm: "Your invitation will be visible to anyone with the link. Publish now?",
    done: { title: "Your invitation is published", body: "Share the link and tomorrow you will know who is coming." },
    unpublish: "Unpublish", unpublishConfirm: "The site stops showing until you publish it again. The link stays the same.", reasonLabel: "Reason (optional)",
    archive: "Archive", archiveConfirm: "Archiving is final: the celebration can no longer be published or edited.", more: "More options",
    status: { DRAFT: "Draft: only you can see it.", PUBLISHED: "Published: anyone with the link can see it.", ARCHIVED: "Archived." },
    live: { PUBLISHING: "Publishing… Your invitation will be visible in a few seconds. We will tell you here when it is ready to share.", UNPUBLISHING: "Taking your invitation down… It may stay visible for a few seconds.", HIDDEN: "A moderation decision hides your invitation: your guests cannot see it.", slow: "This is taking longer than usual. You can leave this screen; if nothing changes in a few minutes, contact us.", unknown: "We could not check whether your invitation is visible yet. Try again before sharing the link." },
    searchIndexing: { label: "Show in search engines", on: "Google and other search engines may show your invitation, and it is listed in the sitemap.", off: "Only people with the link see it: we ask search engines not to show it." },
    share: "Share the link", link: "Public link", copy: "Copy link", copied: "Link copied.", whatsappPreview: "How it looks on WhatsApp"
  },
  settings: {
    title: "Settings", intro: "Languages and RSVP deadline for your celebration.", general: "Languages", saved: "Settings saved.", languages: "Site languages", defaultLanguage: "Main language", timeZone: "Time zone", currency: "Currency", more: "More options", format: "Time and currency", formatHelp: "They already match your area. Change them only if your celebration is somewhere else.",
    deadline: { label: "RSVP deadline", date: "Date", time: "Time", help: "Enter the date and time in the event's time zone: {{timeZone}}.", none: "No deadline: your guests reply whenever they like.", clear: "Remove deadline",
      past: "That date has passed: your guests can no longer reply or change their answer.", effect: "Your guests can reply until {{date}} ({{zone}})." }
  },
  settingsExtra: {
    eventType: { label: "Celebration type", help: "Changing it changes the hosts and the data required to publish. Your content is kept.", locked: "The type can only be changed while the celebration is a draft.", save: "Change type" },
    team: { title: "Team", help: "People with access to this celebration. A co-host can edit; a read-only person can only view.", empty: "For now only you have access.",
      roles: { CO_HOST: "Co-host", VIEWER: "Read-only" }, userId: "Person's identifier (UUID)", role: "Permission", add: "Give access", remove: "Remove access", removeTitle: "Remove access", removeBody: "This person will no longer see your celebration.", added: "Access saved.", removed: "Access removed." },
    audit: { title: "Change history", empty: "No changes recorded yet.", item: "{{action}} · {{at}}",
      actions: { CREATED: "You created the celebration", TYPE_ASSIGNED: "The celebration type changed", CONFIGURED: "The content was updated", SETTINGS_UPDATED: "The settings were updated", PUBLISHED: "It was published", UNPUBLISHED: "It was unpublished", ARCHIVED: "It was archived", TEMPLATE_SELECTED: "A template was chosen", other: "A change to the celebration" } }
  },
  modes: {
    title: "Control modes", intro: "Choose what is approved on its own and what goes through you.", help: "You can change it any time.",
    nonRetroactive: "The change applies to what comes next. What already waits for your answer keeps waiting.",
    values: { AUTO_ACCEPT: "Automatic", RESTRICTED: "With my review" }, current: "Now: {{value}}",
    confirmTitle: "Switch to “{{value}}”", confirm: "Yes, switch", change: "Switch to “{{value}}”",
    switches: {
      giftReservationMode: { label: "Gift reservations", AUTO_ACCEPT: "When a guest reserves a gift it is committed at once and nobody else can choose it.", RESTRICTED: "Every reservation reaches Reservations and the gift is held until you approve or reject it." },
      unregisteredRsvpMode: { label: "Replies from people without an invitation", AUTO_ACCEPT: "Anyone with the link can confirm attendance without being on your list.", RESTRICTED: "Only the people on your guest list can confirm." },
      extraCompanionMode: { label: "Extra companions", AUTO_ACCEPT: "If a guest asks for more companions than you gave them, they are approved automatically.", RESTRICTED: "Extra companions stay pending until you approve them." },
      externalGiftMode: { label: "Store gifts", AUTO_ACCEPT: "Store gifts that get proposed show on the list without review.", RESTRICTED: "Store gifts that get proposed wait for your approval before they show." }
    },
    saved: "Mode updated.",
    partnerPriority: { enable: "Turn on", disable: "Turn off", label: "Partners first", help: "Gifts from verified providers go first until you sort your list, and when you write a gift of your own we suggest similar ones from partners. It never holds you back.", on: "On", off: "Off" }
  },
  profile: {
    title: "Profile", intro: "Your account and how the app looks on this device.",
    identityLabel: "Your account", nameMissing: "No name yet", verified: "E-mail verified", unverified: "E-mail not verified",
    verify: "Verify e-mail", verifyDone: "Done, your e-mail is verified.",
    loadError: "We couldn't load your account details. You can still change your settings.",
    sections: { account: "Account", preferences: "Preferences", celebrations: "Celebrations", help: "Help and legal" },
    rows: {
      details: "Personal details", detailsHint: "Name, surname, mobile and city",
      password: "Password", passwordHint: "Change it whenever you like",
      devices: "Trusted devices", devicesHint: "Where you sign in without a verification code",
      organizations: "Team and organizations", invitations: "Team invitations",
      deleteAccount: "Delete account",
      appearance: "Appearance", language: "App language",
      channels: "Notices by channel", channelsHint: "Which notices reach you and where",
      inbox: "Notice inbox", unread_one: "{{count}} unread notice", unread_other: "{{count}} unread notices", push: "Notifications on this device",
      celebrations: "My celebrations", settings: "Celebration settings", settingsHint: "Languages, deadline, team and history",
      modes: "Control modes", publish: "Publish invitation",
      noCelebration: "Open a celebration to see its settings, notices and modes.",
      terms: "Terms and conditions", privacy: "Privacy policy", contact: "Write to us"
    },
    signOut: "Sign out", version: "DOne {{version}}", versionBuild: "DOne {{version}} ({{build}})",
    back: "Back to profile",
    details: {
      title: "Personal details", intro: "This is how your team and the providers you talk to see you. Your e-mail can't be changed here.",
      email: "E-mail", givenName: "First name", familyName: "Last name", phone: "Mobile", phoneHelp: "We use it for important notices.", city: "City", country: "Country",
      save: "Save changes", saving: "Saving…", saved: "Your details are saved.", unchanged: "There are no changes to save.",
      tooLong: "Up to {{max}} characters.", invalidPhone: "Check the mobile number: digits are missing or there are too many.",
      invalid: "Check «{{field}}»: we couldn't save it like that."
    },
    password: {
      title: "Password", intro: "Changing it signs you out on your other devices and forgets your trusted devices. You stay signed in here.",
      current: "Current password", next: "New password", confirm: "Repeat the new password",
      save: "Change password", saving: "Changing…", saved: "Done, your password changed.",
      wrongCurrent: "The current password is not correct.", forgot: "Can't remember it? Recover it by e-mail"
    },
    devices: {
      title: "Trusted devices", intro: "On these devices you sign in without the code we e-mail you. Remove the ones you no longer use: next time we'll ask for the code.",
      empty: "You have no trusted devices. When you sign in from a new one, tick «Remember this device».",
      emptyTitle: "No remembered devices yet", emptyBody: "Next time you sign in from a new phone or computer, leave «Remember this device» ticked and it will show up here. That device won't ask for the code again.",
      thisNotRemembered: "This device is not remembered: next time you sign in here we'll ask for the code.",
      unnamed: "Unnamed device", current: "This device", lastUsed: "Last used: {{date}}", expires: "Expires: {{date}}", listLabel: "Your trusted devices",
      confirmTitle: "Remove {{name}}?", confirmBody: "Next time you sign in from that device we'll ask for the code.", confirmCurrentBody: "It's the device you're using now. You stay signed in, but next time you sign in here we'll ask for the code.",
      remove: "Remove", removeLabel: "Remove {{name}}", removeAll: "Remove all", removing: "Removing…",
      removed: "The device was removed.", removedAll: "All devices were removed.",
      confirmAllTitle: "Remove every device?", confirmAllBody: "Each one will ask for the code the next time you sign in. This session stays open."
    },
    deleteAccount: {
      title: "Delete account", intro: "We erase your account and everything that is yours: celebrations, guests, photos, gift lists and the organizations you created. This can't be undone.",
      password: "Type your password to confirm", confirm: "Delete my account forever", deleting: "Deleting…",
      wrongPassword: "The password is not correct.", lastAdmin: "You are the last administrator: appoint another one before deleting your account.",
      dialogTitle: "Delete your account?", dialogBody: "This erases your data in all our services and signs you out on every device."
    }
  }
};
