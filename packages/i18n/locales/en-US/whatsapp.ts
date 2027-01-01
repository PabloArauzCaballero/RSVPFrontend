import type { DeepStrings } from "../types.js";
import type { whatsappEsBO } from "../es-BO/whatsapp.js";

/** W1-6: choosing the message, previewing it and the fallback when WhatsApp does not open. Mirrors `es-BO/whatsapp.ts` key by key. */
export const whatsappEnUS: DeepStrings<typeof whatsappEsBO> = {
  word: "WhatsApp",
  picker: {
    title: "Choose the message",
    titleFor: "Message for {{name}}",
    group: "Messages to choose from",
    own: "Your messages",
    done: "From DOne",
    defaultBadge: "Default",
    preview: "How it will look",
    previewHint: "This is the text written into WhatsApp. You can change it there before you send it.",
    count: "{{count}}/{{max}}",
    countAnnounce: "{{count}} of {{max}} characters",
    edit: "Edit this message",
    editLabel: "Message for this send",
    editHelp: "The change applies to this send only. The template stays the same.",
    editReset: "Back to the template text",
    empty: "Write a message before opening WhatsApp.",
    tooLong: "The message has {{count}} characters. Shorten it to {{max}} at most.",
    loading: "Loading the messages…",
    error: "We couldn't load the messages. Check your connection and try again.",
    retry: "Try again",
    noTemplates: "There are no messages to choose from yet."
  },
  open: {
    action: "Open WhatsApp",
    actionFor: "Open WhatsApp to write to {{name}}",
    hint: "Leaves DOne",
    opening: "Opening WhatsApp…"
  },
  fallback: {
    openedTitle: "Opened in WhatsApp",
    openedBody: "DOne can't tell whether the message was sent. If WhatsApp didn't open, copy the message and the number, and write from WhatsApp.",
    failedTitle: "We couldn't open WhatsApp",
    failedBody: "Copy the message and the number, and write from WhatsApp.",
    noPhone: "Copy the message and pick the chat in WhatsApp.",
    message: "Message",
    number: "Number",
    copyMessage: "Copy message",
    copyNumber: "Copy number",
    copiedMessage: "Message copied",
    copiedNumber: "Number copied",
    copyFailed: "Couldn't copy. Press and hold the text to select and copy it.",
    retry: "Open WhatsApp again",
    close: "Close"
  }
};
