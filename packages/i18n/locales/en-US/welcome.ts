/** First-launch welcome of the app (M5): one idea per page. Mirrors `es-BO/welcome.ts`. */
export const welcomeEnUS = {
  label: "Welcome to DOne",
  pageOf: "Page {{current}} of {{total}}",
  skip: "Skip",
  skipLabel: "Skip the welcome and go to sign in",
  /** Development demo /arranque only. */
  replay: "Play the launch again",
  next: "Next",
  register: "Create my account",
  signIn: "I already have an account",
  slides: {
    create: { title: "Create your invitation in minutes", body: "Pick the kind of event, add the details and your invitation is ready to share." },
    template: { title: "Pick a template and make it yours", body: "Change colors, fonts and photos, and see how it looks as you go." },
    guests: { title: "Your guests reply without an account", body: "Each guest gets a personal link and replies in one tap. You see the list as it fills up." },
    gifts: { title: "Gifts and vendors for your event", body: "Set up your gift list and find vendors in Bolivia for every detail." },
    start: { title: "Ready when you are", body: "Create your account and set up your first invitation. Already have one? Sign in and pick up where you left off." }
  }
} as const;
