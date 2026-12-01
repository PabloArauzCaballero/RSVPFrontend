import { createContext, useContext } from "react";

/** Test stub: the real package ships Flow syntax jsdom cannot parse. A test sets insets with the provider it exports. */
export const SafeAreaInsetsContext = createContext<{ top: number; bottom: number; left: number; right: number } | null>(null);

/** Same as the real hook: zero insets when no provider gives them (the real one throws; tests should set the provider). */
export const useSafeAreaInsets = (): { top: number; bottom: number; left: number; right: number } => useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0, left: 0, right: 0 };
