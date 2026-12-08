import type { DeepStrings } from "../types.js";
import type { hostCelebrationEsBO } from "../es-BO/host-celebration.js";

/** The host's active celebration: the header switcher and the in-place choice when a screen opens without one. Typed against es-BO. */
export const hostCelebrationEnUS: DeepStrings<typeof hostCelebrationEsBO> = {
  switcher: {
    label: "{{name}}, the celebration you are viewing. Switch celebration",
    title: "Which celebration do you want to see?",
    intro: "What you change here changes the whole app: Home, Guests, Gifts and My invitation.",
    current: "The one you are viewing",
    all: "See all my celebrations",
    close: "Close"
  },
  chooser: {
    title: "Which celebration do you want to continue with?",
    body: "You have more than one. Choose one and you stay in this same section.",
    failed: "We could not load your celebrations.",
    empty: "You do not have any celebrations yet.",
    create: "Create a celebration"
  },
  untitled: "Untitled celebration"
};
