import { createContext, useContext } from "react";

/** Test stub: the real package ships Flow syntax jsdom cannot parse. A test sets insets with the provider it exports. */
export const SafeAreaInsetsContext = createContext<{ top: number; bottom: number; left: number; right: number } | null>(null);

/** Same as the real hook: throws without a provider (the real one does), so a test that forgets it fails as the app would. */
export const useSafeAreaInsets = (): { top: number; bottom: number; left: number; right: number } => {
  const insets = useContext(SafeAreaInsetsContext);
  if (!insets) throw new Error("No safe area value available. Make sure you are rendering `<SafeAreaProvider>` at the top of your app.");
  return insets;
};
