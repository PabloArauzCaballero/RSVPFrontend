import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * The version shown at the foot of the Profile: the marketing version of app.json and, when the config carries it, the build
 * number. EAS keeps the build number remotely (`appVersionSource: "remote"`), so on store builds it is usually absent from the
 * embedded config; reading it from the binary would need `expo-application`, a native module that is not in the current builds.
 */
export function appVersion(): { readonly version: string | null; readonly build: string | null } {
  const config = Constants.expoConfig;
  const version = typeof config?.version === "string" && config.version ? config.version : null;
  const raw = Platform.OS === "ios" ? config?.ios?.buildNumber : Platform.OS === "android" ? config?.android?.versionCode : undefined;
  const build = raw === undefined || raw === null || raw === "" ? null : String(raw);
  return { version, build };
}
