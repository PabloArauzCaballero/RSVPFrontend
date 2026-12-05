import type { DeepStrings } from "../types.js";
import type { hostMessagesEsBO } from "../es-BO/host-messages.js";

/** W6: the host invites and reminds on WhatsApp, «My messages», sharing on WhatsApp when publishing, and the guest's button to the host. Mirrors `es-BO/host-messages.ts` key by key. */
export const hostMessagesEnUS: DeepStrings<typeof hostMessagesEsBO> = {
  cases: {
    HOST_INVITATION: "Invitation",
    HOST_REMINDER: "Reminder",
    HOST_THANKS: "Thank-you"
  },
  detail: {
    title: "Write on WhatsApp",
    intro: "Choose the message, check the text, and {{name}}'s chat opens in your WhatsApp with their personal link.",
    invite: "Invite on WhatsApp",
    remind: "Remind on WhatsApp",
    noPhone: "{{name}} has no WhatsApp number. Add one to write from your WhatsApp.",
    addPhone: "Add number",
    hidden: "Only the people who manage the celebration can write to guests on WhatsApp.",
    answered: "{{name}} already answered. You can still write from your WhatsApp."
  },
  status: {
    opened: "Opened in WhatsApp on {{date}}",
    openedCase: "{{case}}: opened in WhatsApp on {{date}}",
    never: "You have not opened WhatsApp for this guest yet."
  },
  confirm: {
    checking: "Checking the text with DOne…",
    confirmed: "This is the exact text. The personal link shows as ••• and is filled in when WhatsApp opens.",
    failed: "We could not check the text. Check your connection and try again.",
    retry: "Check again"
  },
  errors: {
    notPublished: "Publish the invitation before writing on WhatsApp: the personal link only works once the invitation is published.",
    goPublish: "Go to publish",
    limit: "You reached the message limit for now. Try again later.",
    generic: "We could not prepare the WhatsApp link. Try again.",
    retry: "Try again",
    leftOut: "We could not prepare {{name}}'s link: {{reason}}."
  },
  reasons: {
    NO_PHONE: "no WhatsApp number",
    OPTED_OUT: "asked not to receive invitations",
    LIMIT: "reached the message limit for now",
    BOUNCED: "their number does not receive messages"
  },
  queue: {
    invite: "Invite pending guests on WhatsApp",
    remind: "Remind pending guests",
    titleInvite: "Invite pending guests",
    titleRemind: "Remind pending guests",
    intro: "One chat opens at a time. Send the message in WhatsApp and come back to DOne to go on with the next one.",
    preparing: "Preparing the links…",
    progress: "{{done}} of {{total}}",
    openFor: "Open WhatsApp for {{name}}",
    openedFor: "Opened in WhatsApp for {{name}}. When you come back, go on with the next one.",
    failedFor: "We could not open WhatsApp for {{name}}. Copy the message or try again.",
    next: "Next: {{name}}",
    skip: "Skip",
    summary: "See the summary",
    finish: "Finish",
    done: "Done. You opened WhatsApp for {{opened}} of {{total}} guests.",
    none: "No pending guests with a WhatsApp number.",
    leftOutTitle: "Left out ({{count}})",
    leftOutItem: "{{name}}: {{reason}}",
    expired: "The links expired. We are asking again, with a new link for each guest.",
    current: "Now: {{name}}",
    choose: "Choose the message",
    rowAction: "Write to {{name}} on WhatsApp"
  },
  messages: {
    entry: "My messages",
    title: "My messages",
    intro: "The messages you use to write to your guests on WhatsApp. They work for all your celebrations.",
    caseGroup: "Kind of message",
    own: "Your messages",
    done: "From DOne",
    defaultBadge: "Default",
    makeDefault: "Use as default",
    madeDefault: "«{{name}}» is now the default message.",
    create: "New message",
    edit: "Edit",
    remove: "Delete",
    removeTitle: "Delete «{{name}}»?",
    removeBody: "If it was the default message, DOne's is used again.",
    removed: "Message deleted.",
    name: "Message name",
    nameHelp: "Only you see it. Up to 60 characters.",
    textFor: "Text in {{language}}",
    textHelp: "Write at least one language. The guest gets theirs; if it is missing, another one of this message.",
    variables: "Variables you can use",
    insert: "Insert {{variable}}",
    nameNotice: "{nombre} is the guest's name as you entered it.",
    preview: "Preview",
    previewNote: "With sample data. DOne checks the real text when WhatsApp opens.",
    save: "Save",
    cancel: "Cancel",
    saved: "Message saved.",
    empty: "You have no messages of your own for this case yet.",
    loading: "Loading your messages…",
    loadError: "We could not load your messages. Check your connection and try again.",
    retry: "Try again",
    stale: "This message changed somewhere else. We loaded it again: check it and save again.",
    limit: "You can have up to 10 messages of your own per case. Delete one to create another.",
    unknownVariable: "{{variable}} cannot be used in this message. Use {{allowed}}.",
    nameRequired: "Write a name for the message.",
    textRequired: "Write the text in at least one language.",
    tooLong: "At most {{max}} characters ({{count}} now).",
    saveError: "We could not save the message. Try again.",
    languages: { "es-BO": "Spanish", "en-US": "English", "pt-BR": "Portuguese" },
    sample: {
      nombre: "Ana",
      anfitrion: "Luis",
      celebracion: "Our wedding",
      fecha: "December 19, 2026",
      hora: "7:00 PM",
      lugar: "Los Pinos Hall",
      fechaLimite: "December 10"
    }
  },
  publish: {
    share: "Share on WhatsApp",
    shareHint: "Opens WhatsApp so you choose the chat. Leaves DOne.",
    failed: "We could not open WhatsApp. Copy the link and paste it in the chat."
  },
  guestToHost: {
    action: "Write on WhatsApp",
    actionFor: "Write to {{hosts}} on WhatsApp",
    hint: "Leaves DOne and opens WhatsApp with a greeting you can change."
  }
};
