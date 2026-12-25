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
    noPhone: "{{name}} has no WhatsApp number on your list. Add it to open their chat with their personal link.",
    hidden: "Only the people who manage the celebration can write to guests on WhatsApp.",
    answered: "{{name}} already answered. You can still write from your WhatsApp."
  },
  phone: {
    add: "Add number",
    change: "Change number",
    addFor: "Add number on WhatsApp for {{name}}",
    changeFor: "Change number on WhatsApp for {{name}}",
    addTitle: "Add {{name}}'s number",
    changeTitle: "Change {{name}}'s number",
    label: "{{name}}'s WhatsApp number",
    help: "Choose the country and type the number without the code.",
    changeNote: "If you already wrote to the previous number, that chat stops counting here. The personal link they already have keeps working.",
    save: "Save number",
    cancel: "Cancel",
    added: "We saved {{name}}'s number. You can now write to them on WhatsApp.",
    changed: "We changed {{name}}'s number. The next chat opens with the new number.",
    errors: {
      required: "Type {{name}}'s WhatsApp number.",
      phone: "Check the number: there are missing or extra digits.",
      server: "We couldn't save that number. Choose the country and type the full number, for example +1 212 555 0100.",
      contactRequired: "{{name}} needs an email or a phone. Type another number.",
      forbidden: "Only the people who manage the celebration can change a guest's number.",
      missing: "We can no longer find {{name}} on your list. Go back to the guest list."
    }
  },
  status: {
    openedCase: "{{case}}: opened in WhatsApp on {{date}}"
  },
  confirm: {
    checking: "Checking the text with DOne…",
    confirmed: "This is the exact text. The personal link shows as ••• and is filled in when WhatsApp opens.",
    failed: "We could not check the text. Check your connection and try again.",
    retry: "Check again",
    problems: {
      connection: "We could not check the text. Check your connection and try again.",
      unavailable: "DOne could not prepare the text right now. Try again in a few minutes.",
      disabled: "Writing on WhatsApp is not turned on yet on this DOne server. Let the DOne team know.",
      notPublished: "Publish the invitation before writing on WhatsApp: the personal link only works once the invitation is published.",
      template: "That message is no longer available. Choose another one from the list.",
      text: "DOne did not accept the edited text. Make sure it only uses this message's variables and is not too long.",
      missing: "We can no longer find this guest or the celebration. Go back to the guest list.",
      forbidden: "Only people who manage the celebration can write to guests.",
      session: "Your session ended. Sign in again to write on WhatsApp."
    }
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
    progress: "{{done}} of {{total}}",
    openFor: "Open WhatsApp for {{name}}",
    openedFor: "Opened in WhatsApp for {{name}}. When you come back, go on with the next one.",
    skip: "Skip",
    skipTo: "Skip {{name}}",
    summary: "See the summary",
    finish: "Finish",
    done: "Done. You opened WhatsApp for {{opened}} of {{total}} guests.",
    none: "No pending guests with a WhatsApp number.",
    leftOutTitle: "Left out ({{count}})",
    leftOutItem: "{{name}}: {{reason}}",
    current: "Now: {{name}}",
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
    shareHint: "Opens WhatsApp so you choose the chat. Leaves DOne."
  },
  guestToHost: {
    action: "Write on WhatsApp",
    actionFor: "Write on WhatsApp to {{hosts}}",
    hint: "Leaves DOne and opens WhatsApp with a greeting you can change."
  }
};
