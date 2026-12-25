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
    create: "Create a celebration",
    /** Marca, en la elección al llegar a Mi invitación o Regalos, la celebración activa (primera de la lista). */
    previous: "The one you were viewing"
  },
  /** La barra grande de Mi invitación y Regalos: «Celebración», el nombre y «Cambiar». */
  bar: {
    label: "Celebration",
    change: "Change"
  },
  created: { style: "Choose the style" },
  team: { soon: "You cannot add another person from here yet. Later you will be able to invite them by email.", member: "Person with access", memberCode: "Person {{number}} (their code ends in {{code}})" },
  untitled: "Untitled celebration"
};
