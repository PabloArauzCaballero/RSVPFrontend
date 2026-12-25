import type { DeepStrings } from "../types.js";
import type { guestsEsBO } from "../es-BO/guests.js";

/** Home, guests, replies, companion requests and host notices (F16–F18). Same voice as es-BO: warm, short, no exclamation marks in errors. */
export const guestsEnUS: DeepStrings<typeof guestsEsBO> = {
  more: "More options",
  loading: "Loading…",
  errors: {
    invalid: "Check this detail and try again.", invalidField: { name: "Check this detail: the name must be 1 to 200 characters.", email: "Check this detail: enter a valid email.", phone: "Check this detail: the phone number is not valid.", contact: "Check this detail: an email or a phone number is missing.", allowedCompanions: "Check this detail: companions are a whole number, 0 or more.", groupId: "Check this detail: that group no longer exists.", locale: "Check this detail: the language is not valid.", retentionDays: "Check this detail: days go from 1 to 36500.", csv: "Check this detail: the file is not in the expected format." },
    rateLimited: "There are too many requests in a row. Wait a moment and try again.",
    rateLimitedWait: "There are too many requests in a row. Try again in {{seconds}} s.",
    unavailable: "The service is not available right now. What you typed is still here: try again in a few minutes.",
    offline: "There is no connection to the server. Check your internet and try again; what you typed is still here."
  },
  status: { PENDING: "Not answered", CONFIRMED: "Confirmed", DECLINED: "Not attending" },
  email: {
    action: "Send by email", actionMore: "Send the invitation by email", chooseTitle: "Who do you send the invitation to?", chooseIntro: "It reaches them by email with your invitation's design and their personal link. You will see a summary before anything is sent.",
    all: "To everyone", allHint: "To every guest who has an email.", pending: "To those who have not replied", pendingHint: "Only to guests who have not answered yet.", oneByOne: "One by one", oneByOneHint: "Pick in your list who gets it.", close: "Close",
    select: { start: "Pick who to send to", row: "Pick {{name}}", rowHint: "Picks or unpicks this guest for sending", rowNoEmailHint: "Has no email, so they can't be picked for sending", noEmail: "{{name}} has no email", count_one: "{{count}} picked", count_other: "{{count}} picked", none: "Pick who gets the invitation.", review: "Review and send", cancel: "Cancel selection", region: "Selection to send by email" },
    row: { send: "Send email", resend: "Resend", retry: "Try again", sendTo: "Send email with the invitation to {{name}}", resendTo: "Resend the invitation to {{name}}", retryTo: "Try sending to {{name}} again", noEmail: "No email", unknown: "Sending status not available right now.", lastSent: "Last sent: {{date}}", sentTimes_one: "{{count}} send", sentTimes_other: "{{count}} sends" },
    why: { wait: "You can resend in {{time}}.", BOUNCED: "Their email bounced and will not be used again from here. Give them their personal link another way, for example WhatsApp.", UNSUBSCRIBED: "They unsubscribed: they will not get more emails.", QUEUED: "Already queued.", noEmail: "Add their email to send them the invitation." },
    wait: { s: "{{count}} s", min: "{{count}} min", h: "{{count}} h" },
    status: { NONE: "Not sent", QUEUED: "Queued", SENT: "Sent", DELIVERED: "Delivered", BOUNCED: "Bounced", FAILED: "Failed", UNSUBSCRIBED: "Unsubscribed", label: "Email: {{status}}" },
    summary: {
      title: "Sending summary", loading: "Working out who gets it…", willReceive_one: "{{count}} guest will get it", willReceive_other: "{{count}} guests will get it", nobody: "Nobody would get it with this selection.", nobodyHint: "Check the reasons below or change the selection.",
      recipients: "Who gets it", recipientsMore_one: "and {{count}} more", recipientsMore_other: "and {{count}} more", skipped: "{{count}} skipped", skippedNone: "Nobody is skipped.",
      reasons: { noEmail: "No email: {{count}}", unsubscribed: "Unsubscribed: {{count}}", bounced: "Email bounced: {{count}}", limitReached: "Over the sending limit: {{count}}", alreadySentRecently: "Already sent recently: {{count}}" },
      limits: "Limits", limitsLine: "You have {{perDay}} sends left today and {{perCelebration}} for this celebration.", cooldown: "You can resend to each guest after {{time}}.",
      confirm_one: "Send to {{count}} guest", confirm_other: "Send to {{count}} guests", sending: "Sending…", cancel: "Cancel", back: "Back"
    },
    sent_one: "Done: {{count}} email queued. You will see each guest's status in your list.", sent_other: "Done: {{count}} emails queued. You will see each guest's status in your list.",
    errors: { limit: "You reached the sending limit. You have {{perDay}} left today and {{perCelebration}} for this celebration. The daily cap counts the last 24 hours: try again later.", limitWait: "Try again in {{time}}.", limitPlain: "You reached the sending limit. The daily cap counts the last 24 hours: try again later.", notPublished: "Your invitation is not published yet. Publish it to send it by email; your selection is kept.", publish: "Publish invitation", offline: "No connection to the server. Check your internet and try again.", unavailable: "The service is not available right now. Try again in a few minutes." },
    statusTruncated: "Your list is so large that we could not read the sending status of everyone. Guests without a status show as unavailable; refresh to try again.",
    statusError: "We could not refresh the sending status.", statusRetry: "Refresh status", statusUpdating: "Refreshing sending status…"
  },
  fresh: {
    updated: "Updated {{date}}", never: "No processed data yet.",
    lag_one: "The latest changes can take a few seconds to show ({{count}} waiting to be processed).",
    lag_other: "The latest changes can take a few seconds to show ({{count}} waiting to be processed).",
    stale: "We are still adding up the latest changes ({{seconds}} s ago). The numbers catch up on their own; there is nothing you need to do.", refresh: "Refresh"
  },
  summary: {
    shareLink: "Share link", myCelebrations: "My celebrations", createAnother: "Create another celebration",
    title: "Your celebration", intro: "Invite today. Know tomorrow who is coming.",
    progressTitle: "How you are doing",
    confirmed: "Confirmed", pending: "Not answered", declined: "Not attending", companions: "Companions", total: "Guests",
    steps: {
      published: "Invitation published", publishedDone: "Your guests can open it now", publishedTodo: "It is still a draft",
      guests: "Guests on your list", guestsNone: "Nobody yet", guestsSome: "You can give them their link now",
      answers: "Replies", answersEmptyTitle: "You have no guests yet", answersEmptyBody: "Once you add them and share their link, you will see here who is coming, who cannot make it and who has not replied.", answersEmptyAction: "Add guests", answersSome: "{{answered}} of {{total}} have replied"
    },
    next: {
      publish: { title: "Publish your invitation", body: "Until it is published, your guests cannot open it or reply.", action: "Publish" },
      finish: { title: "Finish your invitation", body_one: "{{count}} detail left before you can publish it.", body_other: "{{count}} details left before you can publish it.", action: "Complete" },
      addGuests: { title: "Here you will see who is coming", body: "Add the first people and send them their link. Their replies show up here.", action: "Add guests" },
      requests: { title_one: "Review {{count}} request", title_other: "Review {{count}} requests", body: "Guests asking to bring more people than allowed.", action: "Review requests" },
      gifts: { title_one: "Review {{count}} gift reservation", title_other: "Review {{count}} gift reservations", body: "Someone wants to give you a gift and is waiting for your answer.", action: "See reservations" },
      pending: { title_one: "{{count}} person has not replied", title_other: "{{count}} people have not replied", body: "See who has not answered and send their link again.", action: "See who is missing" },
      done: { title: "Everyone has replied", body: "Your list is complete. When something changes, you will see it here." }
    },
    firstReply: { title: "Your first reply is in", body: "This is how it starts: every tap from a guest shows up here right away." },
    welcome: { title: "Here is where you will see who is coming", body: "Add your first guests and share their personal link. They reply in one tap.", action: "Add guests" },
    allDone: "All caught up",
    viewGuests: "See who is coming",
    shareOfGuests: "{{percent}}% of your guests", heroGuests: "{{total}} guests · {{answered}} replied", daysLeft_one: "day to go", daysLeft_other: "days to go",
    daysToDeadline_one: "{{count}} day left until replies close", daysToDeadline_other: "{{count}} days left until replies close",
    deadlineToday: "Replies close today", deadlinePassed: "Replies are closed", noDeadline: "No reply deadline",
    openRequests_one: "{{count}} companion request to review", openRequests_other: "{{count}} companion requests to review"
  },
  list: {
    title: "Who is coming", tally: { ALL_one: "guest", ALL_other: "guests", CONFIRMED_one: "coming", CONFIRMED_other: "coming", PENDING_one: "no reply yet", PENDING_other: "no reply yet", DECLINED_one: "not coming", DECLINED_other: "not coming" },
    searchShort: "Name or email", groupShort: "Group", found_one: "{{count}} person of {{total}}", found_other: "{{count}} people of {{total}}", foundInGroup_one: "{{count}} person in {{group}}", foundInGroup_other: "{{count}} people in {{group}}", clear: "Show everyone", search: "Search by name or email", filterLabel: "Filter by reply", all: "All",
    emptyTitle: "Here you will see who is coming", empty: "Add the first people and send them their link. Their replies show up here.", appearing: "Appearing…", emptyFilteredTitle: "No matches", emptyFiltered: "We could not find anyone with that search. Try another name or email.", emptyGroup: "There is nobody in {{group}} yet.", emptyGroupReply: "Nobody in {{group}} has given that reply yet.",
    add: "Add guest", import: "Paste a list", groups: "Groups", page: "Showing {{from}}–{{to}} of {{total}}", prev: "Previous", next: "Next",
    companions: "Companions allowed: {{count}}", openHint: "Opens this guest's details and answer", retry: "Try again", settings: "Guest settings", groupFilter: "Filter by group", allGroups: "All groups"
  },
  invite: {
    action: "Invite", title: "How do you want to invite?", queueHint: "One chat per person, with their personal link.", remindHint: "One chat per person, for those who have not replied yet.", emailHint: "With your invitation's design. You choose who gets it.",
    general: "Send the link to a group", generalHint: "One link for a whole WhatsApp group. It carries nobody's name.", generalDraft: "Publish your invitation first. We will take you there.", messagesHint: "Change what your WhatsApp messages say."
  },
  form: {
    title: "Add guest", intro: "An email or a phone number is enough.", name: "Name", email: "Email", emailHelp: "Optional if you enter a phone. With an email you can send them the invitation from your list.", companions: "Companions allowed", companionsHelp: "How many more people they can bring without asking for approval.",
    duplicateTitle: "Add anyway?", duplicateBody: "There is already a guest with this same contact: {{name}}. If you add them, you will have two records and two different links.", duplicateConfirm: "Add anyway",
    group: "Family group", noGroup: "No group", save: "Add to my list", saving: "Adding…", saved: "{{name}} is on your list.", savedDetail: "It can take a few seconds to show in the list. Type the next one whenever you like.", back: "Back to the list",
    firstTitle: "You have your first guest", firstBody: { publish: "Publish your invitation so {{name}} can open it and reply.", whatsapp: "Send {{name}} their personal link: they reply in one tap.", detail: "Give {{name}} their personal link: they reply in one tap." }, firstPublish: "Publish my invitation", firstWhatsapp: "Send on WhatsApp", firstWhatsappFor: "Send on WhatsApp to {{name}}", firstDetail: "Give them their link", firstAnother: "Add another guest", firstAction: "See my list",
    phone: "Phone (WhatsApp)", phoneHelp: "Optional if you enter an email.",
    errors: { contact: "Enter an email or a phone number.", phone: "Check the number: digits are missing or there are too many.", companions: "Enter a whole number, 0 or more.", tooLong: "This text is too long.", required: "This field is required.", email: "Enter a valid email, for example name@mail.com." }
  },
  paste: {
    label: "Your list", help: "One person per line, with their name and phone or email, in any order. If the number has no country code, we add +591.", placeholder: "Marta Quispe 71234567\n72345678 Luis Mamani",
    useCsv: "I have a CSV file", usePaste: "Paste a list instead", review: "Review the list", checking: "Checking…",
    empty: "Type or paste at least one person.", isCsv: "This is a CSV: tap “I have a CSV file” and paste it there.", tooMany: "Paste up to 1000 people at a time.",
    reviewTitle: "Check before saving", ready_one: "{{count}} ready to save", ready_other: "{{count}} ready to save", toFix_one: "{{count}} to fix", toFix_other: "{{count}} to fix", repeated_one: "{{count}} repeated", repeated_other: "{{count}} repeated",
    edit: "Back to my list", unchecked: "We could not check whether someone was already on your list. You can still save.", unverified: "We could not check who already made it onto your list. So nobody is added twice, nothing was sent this time: what you pasted is still here. Try again in a moment.",
    fixTitle: "To fix", fixBody: "Complete the line right here. If you save first, these people are left out and you can fix them later.", fixMore_one: "And {{count}} more, shown as you fix these.", fixMore_other: "And {{count}} more, shown as you fix these.",
    problems: { name: "The name is missing.", nameTooLong: "The name is too long.", contact: "Their phone or email is missing.", phone: "Check the number: digits are missing or there are too many. For another country, start with + and its code.", manyPhones: "There is more than one number. Keep only one.", email: "Check the email.", manyEmails: "There is more than one email. Keep only one." },
    repeatedTitle: "Repeated: not saved", repeatedLine: "Same contact as line {{line}}.", repeatedSaved: "Already on your list as {{name}}.", keep: "Add anyway", keepFor: "Add {{name}} anyway",
    readyTitle: "Ready to save", showAll: "See all {{count}}", more_one: "And {{count}} more.", more_other: "And {{count}} more.",
    save_one: "Save {{count}} guest", save_other: "Save {{count}} guests", saveNone: "Nothing to save", saving: "Saving…",
    saved_one: "{{count}} more guest on your list", saved_other: "{{count}} more guests on your list", noneSaved: "Nobody was saved. Check the reasons and try again.",
    unsaved_one: "{{count}} person was left out", unsaved_other: "{{count}} people were left out", fixUnsaved: "Fix and add", again: "Paste another list"
  },
  import: {
    title: "Bring your list", intro: "Add many people at once.", howTitle: "How to prepare the file", columns: "One row per guest, with these columns in this order: name, email, phone, language, companions allowed and group.", header: "name,email,phone,locale,allowedCompanions,groupId",
    headerNote: "Each row needs an email or a phone (without a country code, we add +591); with an email you can send them the invitation. The language is en-US (English) or es-BO (Spanish). Leave the group column empty: you choose it later on each guest's page. Up to 1000 rows.", example: "Example row:", exampleRow: "Ana Perez,ana@mail.com,+59171234567,en-US,1,", copyExample: "Copy the first row and an example", exampleCopied: "Copied. Paste it into your spreadsheet.", checkTitle: "Check these emails before importing", checkBody: "These rows will be skipped if you import now. Fix them in the file or import the rest.", checkAnyway: "Import the rest", checkFix: "Fix the file", csvLabel: "Or paste the CSV text here", chooseFile: "Choose CSV file", fileChosen: "File chosen: {{name}}. Check it below and tap “Import”.", fileUnreadable: "We could not read that file. Choose a CSV or paste its text below.",
    run: "Import", running: "Importing…", empty: "Paste or choose a CSV first.", tooManyRows: "The CSV has more than 1000 rows. Split it into smaller files.", fileTooBig: "The file is larger than 1 MB.", result: "Import result",
    fields: { name: "name", email: "email", phone: "phone", contact: "contact", csv: "file", locale: "language", allowedCompanions: "companions", groupId: "group" }, reasons: { email: "The email is not valid.", contact: "An email or a phone number is missing.", header: "The first row is not in the expected format.", name: "The name is missing or too long (1 to 200 characters).", phone: "Check the number: digits are missing or there are too many. For another country, start with + and its code.", locale: "The language is not valid.", companions: "Companions are a whole number, 0 or more.", group: "That group does not exist.", other: "Check this row." },
    summary: "{{imported}}, {{failed}}, out of {{total}}.", importedCount_one: "{{count}} imported", importedCount_other: "{{count}} imported", failedCount_one: "{{count}} with an error", failedCount_other: "{{count}} with errors", totalCount_one: "{{count}} row", totalCount_other: "{{count}} rows", errorsTitle: "Rows to review", line: "Line {{line}}", field: "Field: {{field}}",
    celebrateTitle: "Your list just grew", celebrateBody: "You can now give each guest their link.", again: "Import another file", viewList: "View guests"
  },
  groups: {
    title: "Family groups", intro: "Group the people who come together and filter your list by group.", name: "Group name", create: "Create group", creating: "Creating…", created: "Group “{{name}}” created.",
    emptyTitle: "No groups yet", empty: "Create one and assign it when you add each guest.", members_one: "{{count}} member", members_other: "{{count}} members", limit: "To move someone to another group, open their page."
  },
  detail: {
    title: "Guest", intro: "Their reply, their link and their group.", groupTitle: "Family group", groupNone: "No group", groupSaved: "Group updated.", phone: "Phone", email: "Email", companions: "Companions allowed", locale: "Language", group: "Group", consent: "Consent given on {{date}}", missing: "We could not find this guest.",
    erase: {
      title: "Delete guest", intro: "Deletes this guest, their link and their answers from this celebration. It cannot be undone.",
      action: "Delete guest", confirmTitle: "Delete {{name}}?", confirmBody: "Their personal data, link and answers are erased. Notices and reports will no longer include them. This cannot be undone.", confirm: "Delete for good"
    },
    link: {
      title: "Their personal link", intro: "Each guest replies with a unique link. We never show it in full, so nobody can read it over your shoulder.",
      active: "They already have a link that works until {{date}}. For safety we cannot show it again: if it was lost, generate a new one (the previous one will stop working).", unknown: "We could not check whether they already have a link. Try again before generating one.", issueNew: "Generate a new link",
      none: "They do not have a link yet. Generate one and send it.", issue: "Generate and copy link", reissue: "Reissue link", revoke: "Revoke link", manage: "Reissue or revoke the link", copy: "Copy link", copied: "Link copied.", copyFailed: "We could not copy. Use Share.",
      readyTitle: "Link ready for {{name}}", readyBody: "Copy it or share it: one tap and they can reply.",
      share: "Share", shareTitle: "Your invitation", shareText: "You are invited to {{title}}. Confirm your attendance here:", masked: "Link: {{value}}", expires: "Expires on {{date}}",
      once: "For safety, the full link only exists on this screen while you keep it open. If you lose it, reissue it.",
      revokeTitle: "Revoke this link?", revokeBody: "The guest will no longer be able to open it right away. You can generate a new one whenever you want.", reissueTitle: "Reissue the link?", reissueBody: "The link you already sent will stop working and a new one is generated, which you will have to send again.", revoked: "Link revoked."
    }
  },
  settings: {
    title: "Guest settings", intro: "How many companions are allowed by default and how long we keep the data.", save: "Save",
    defaultsTitle: "Default companions", defaultsIntro: "How many companions each new guest is allowed. You can change it per guest when adding them.", defaultCompanions: "Default companions", defaultCompanionsHelp: "A whole number, 0 or more.", defaultsSaved_one: "Saved: {{count}} default companion.", defaultsSaved_other: "Saved: {{count}} default companions.",
    retentionTitle: "Data retention", retentionIntro: "After this period, counted from each guest's registration, their personal data is erased.", retentionCurrent_one: "Data is kept {{count}} day after registration.", retentionCurrent_other: "Data is kept {{count}} days after registration.", retentionNone: "No period set: data is kept until you delete it.",
    retentionDays: "Days to keep data", retentionHelp: "From 1 to 36500. Leave empty to set no period.", retentionInvalid: "Enter a whole number between 1 and 36500.", retentionSaved: "Retention period saved.", retentionClear: "Remove the period",
    retentionConfirmTitle: "Save this period?", retentionConfirmBody_one: "Each guest's data will be erased {{count}} day after they registered. This cannot be undone.", retentionConfirmBody_other: "Each guest's data will be erased {{count}} days after they registered. This cannot be undone.", clearTitle: "Remove the period?", clearBody: "Guest data will be kept until you delete it yourself."
  },
  report: {
    title: "Replies", intro: "Who replied, how many are coming and what they need.", invite: "Invite", filterLabel: "Filter by reply", export: "Export CSV", exporting: "Preparing…", exported: "File {{name}} downloaded.", exportShared: "File {{name}} ready: you sent it from the share menu.", exportSaved: "We saved {{name}} in the folder you chose.", exportFailed: "We could not prepare the file. Try again.", exportCatering: "Export for catering", exportCateringNote: "The catering file has no names or contacts, only diets and head count.",
    emptyTitle: "Replies will show up here", empty: "When your guests answer, you will see how many are coming, their diets and their messages.", emptyFiltered: "Nobody has given that reply yet.", dietary: "Diet: {{value}}", message: "Message: {{value}}", requested: "Asked for {{requested}} · approved {{approved}}",
    requestsLink_one: "You have {{count}} companion request to review", requestsLink_other: "You have {{count}} companion requests to review", requestsAction: "Review requests",
    columns: { name: "Name", email: "Email", phone: "Phone", guestKey: "Guest key", group: "Group", partySize: "People", status: "Reply", allowed: "Companions allowed", requested: "Companions requested", approved: "Companions approved", dietary: "Dietary restrictions", message: "Message" }
  },
  requests: {
    title: "Companion requests", intro: "Guests who ask to bring more people than allowed.", emptyTitle: "All caught up", empty: "When someone asks to bring more people, it will show up here so you can approve it in one tap. Requests you already resolved are not kept in a list.",
    ask: "Asked for {{requested}} companions (allowed: {{allowed}})", guest: "Guest", approve: "Approve", reject: "Reject", approving: "Approving…", rejecting: "Rejecting…",
    approved: "Request approved.", rejected: "Request rejected.", stale: "This request was already resolved or changed. We refreshed the list.", open: "Open guest"
  },
  notifications: {
    title: "Inbox", intro: "What needs your attention in this celebration.", emptyTitle: "Your inbox is quiet", empty: "Requests and replies that need your attention land here.", unread: "Unread", read: "Read",
    markRead: "Mark as read", markAll: "Mark all as read", unreadCount: "{{count}} unread", open: "Open", refresh: "Refresh", markFailed: "It could not be marked as read; we restored the previous state.",
    channel: { EMAIL: "Email", SMS: "SMS", WHATSAPP: "WhatsApp", PUSH: "Push notification", INBOX: "In-app inbox" },
    delivery: { PENDING: "Queued", SENDING: "Sending", SENT: "Sent", DEFERRED: "Deferred", SUPPRESSED: "Skipped by your preferences", FAILED: "Could not be sent", UNCERTAIN: "Unconfirmed", CANCELLED: "Canceled", RETRY: "Retrying" },
    templates: {
      companionRequested: { subject: "Companion request", text: "A guest asks to bring more people. Approve or reject it from your dashboard." },
      giftRequested: { subject: "Gift reservation request", text: "Someone wants to reserve a gift. Review it from your dashboard." },
      leadCapReached: { subject: "Contact limit reached", text: "You reached your configured contact limit. Check the details in your dashboard." },
      celebrationPublished: { subject: "Celebration published", text: "Your invitation is now published. You can check its status in your dashboard." },
      pushTest: { subject: "Notice test", text: "We are checking that this device receives notices." },
      hostRsvpConfirmed: { subject: "A guest confirmed", text: "Someone confirmed they are coming. See the details in Replies." },
      hostRsvpDeclined: { subject: "A guest cannot attend", text: "Someone replied that they will not attend. See the details in Replies." },
      hostRsvpChanged: { subject: "A guest changed their reply", text: "Someone updated their reply. See the details in Replies." }
    },
    via: "By {{channel}} · {{status}} · {{date}}", viewedAt: "{{date}}"
  },
  preferences: {
    title: "How you want to hear", intro: "Choose where notices reach you. We honor your choice when sending.", channelsTitle: "Channels",
    EMAIL: "Email", SMS: "SMS", WHATSAPP: "WhatsApp", PUSH: "Push notifications", saved: "Preference saved.", saveFailed: "It could not be saved; we restored the previous value.", on: "On", off: "Off",
    quietTitle: "Quiet hours", quietIntro: "During this window, in your celebration's time, notices wait and arrive when it ends. None are lost.", quietStart: "From", quietEnd: "Until", quietSave: "Save quiet hours", quietDefault: "Use the service's hours", quietCurrent: "Quiet from {{start}} to {{end}}", quietOff: "No quiet hours", quietSourceDefault: "Service hours", quietSourceMine: "Your hours", quietSameHour: "With the same hour in both, there are no quiet hours.", eventsTitle: "Which notices you want", eventsIntro: "The ones you do not change stay on.", event: { celebrationPublished: "My celebration was published", companionRequested: "A guest asks for more companions", giftRequested: "Someone asks to reserve a gift", leadCapReached: "A vendor reached its inquiry cap" }, pushSetup: "Set up notices on this device"
  },
  push: {
    channelName: "Notices from your celebrations",
    back: "Back to notice preferences",
    title: "Notices on this device", intro: "We tell you when someone confirms or asks for companions. You can turn them off any time in Preferences.",
    enable: "Turn on push notices", registering: "Turning on…", enabled: "This device will receive push notices.", denied: "Notices are blocked. Turn them on in the system settings for this app.", openSettings: "Open settings",
    unsupported: "Push notices need a real phone with the app installed. This environment does not support them.", failed: "We could not turn notices on. Try again.", noProject: "The app's notification project is not configured.", disable: "Remove this device", preferences: "Notice preferences",
    state: { ready: "Instant alerts", enabled: "This phone already gets alerts", denied: "Alerts are turned off", unsupported: "No push alerts here" },
    invite: { title: "Get these notices on your phone", body: "We tell you right away when someone confirms, changes their reply or asks for companions, even with the app closed.", action: "Turn on push notices" },
    readyBody: "Turn them on and this phone gets every alert right away.", 
    advanced: "Devices and deliveries",
    devicesTitle: "Registered devices", devicesEmpty: "No devices are registered for push notices yet.", platform: { ios: "iPhone", android: "Android" },
    deviceStatus: { ACTIVE: "Active", REVOKED: "Removed", INVALID: "Invalid" }, registeredOn: "registered on {{date}}", inactiveReason: "This device no longer receives notices; turn it on again from the phone.",
    test: "Send a test notice", testQueued: "Test notice on its way.", removeTitle: "Remove this device?", removeBody: "It will stop receiving push notices for this celebration. You can turn it on again from the phone.",
    deliveriesTitle: "Recent deliveries", deliveriesIntro: "What happened to each push notice sent to your devices.", deliveriesEmpty: "No push notice has been sent yet.",
    delivery: { PENDING: "Queued", SENDING: "Sending", TICKETED: "Handed to the push service", ACCEPTED: "Accepted by the device", RETRY: "Retrying", FAILED: "Could not be sent", UNCERTAIN: "Unconfirmed", DEFERRED: "Deferred", SUPPRESSED: "Skipped per your preferences", CANCELLED: "Canceled" },
    attempts: "{{count}} attempts · available from {{date}}", problem: { deviceGone: "This phone is no longer registered for notices. Turn them on again from the phone.", other: "The notice service could not deliver this notice." }
  }
};
