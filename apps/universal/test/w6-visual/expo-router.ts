/** W6 harness only: the test stub of expo-router plus the imperative `router` the guest RSVP screen imports (navigation is a no-op here). */
export * from "../stubs/expo-router";
export const router = { push: () => undefined, replace: () => undefined, back: () => undefined, dismissTo: () => undefined, setParams: () => undefined, canGoBack: () => false };
