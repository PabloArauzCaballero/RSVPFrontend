import { useEffect, type RefObject } from "react";
import { Alert } from "react-native";
import { useNavigation } from "expo-router";

/**
 * Stops every way of leaving the screen that does not go through «Volver» (the iOS edge swipe, the Android back button) while
 * `unsaved` says the editor holds edits the server does not have. `allow` lets one confirmed exit through.
 */
export function useLeaveGuard({ unsaved, allow, text }: { readonly unsaved: RefObject<boolean>; readonly allow: RefObject<boolean>; readonly text: { readonly title: string; readonly body: string; readonly stay: string; readonly leave: string } }): void {
  const navigation = useNavigation();
  useEffect(() => navigation.addListener("beforeRemove", (event) => {
    if (!unsaved.current || allow.current) return;
    event.preventDefault();
    Alert.alert(text.title, text.body, [
      { text: text.stay, style: "cancel" },
      { text: text.leave, style: "destructive", onPress: () => { allow.current = true; navigation.dispatch(event.data.action); } }
    ]);
  }), [navigation, unsaved, allow, text.title, text.body, text.stay, text.leave]);
}
