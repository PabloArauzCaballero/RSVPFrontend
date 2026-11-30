import { createContext } from "react";

/** Test stub: the real package ships Flow syntax jsdom cannot parse. A test sets insets with the provider it exports. */
export const SafeAreaInsetsContext = createContext<{ top: number; bottom: number; left: number; right: number } | null>(null);
