import { Platform } from "react-native";

/**
 * Screen options of every \`Stack\` of the app. On native (iOS/Android) there is NO transition between screens (user decision
 * after BUG-18: the slides made people dizzy); on web the browser's own navigation applies and the options stay untouched.
 */
export const stackScreenOptions: { readonly headerShown: false; readonly animation?: "none" } = Platform.OS === "web" ? { headerShown: false } : { headerShown: false, animation: "none" };
