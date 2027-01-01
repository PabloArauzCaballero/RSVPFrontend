import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { newIdempotencyKey, type DeviceRegistration } from "@rsvp/query-hooks";
import { readLocal, writeLocal } from "../platform/local-store";

/**
 * Registers this installation for push (REQ-F19-01/02 code path). Only a physical phone with granted permission
 * gets an Expo token; every other situation returns a state the screen can explain. This is NOT proof of
 * delivery: that needs a real device, the EAS build and a push credential (see BLOCKERS).
 */

export type PushPermission = "undetermined" | "granted" | "denied" | "unsupported";
export type PushOutcome =
  | { readonly kind: "registered" }
  | { readonly kind: "denied" }
  | { readonly kind: "unsupported" }
  | { readonly kind: "no-project" }
  | { readonly kind: "failed" };

const INSTALLATION_KEY = "rsvp.push.installation";
const IOS_OR_ANDROID = Platform.OS === "ios" || Platform.OS === "android";

export const supportsPush = (): boolean => IOS_OR_ANDROID && Device.isDevice;

export async function currentPermission(): Promise<PushPermission> {
  if (!supportsPush()) return "unsupported";
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted" ? "granted" : status === "denied" ? "denied" : "undetermined";
}

/** A stable per-install id (UUID) the backend uses to replace, not duplicate, this device. */
export async function installationId(): Promise<string> {
  const stored = await readLocal(INSTALLATION_KEY);
  if (stored) return stored;
  const created = newIdempotencyKey();
  const uuid = /^[0-9a-f-]{36}$/i.test(created) ? created : "00000000-0000-4000-8000-000000000000";
  await writeLocal(INSTALLATION_KEY, uuid);
  return uuid;
}

export function easProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId;
}

/**
 * The Android (8+) channel the app's push shows in. Its id stays `default`, the one the app always used (the backend sends no
 * `channelId`). It must exist BEFORE asking: on Android 13+ the system prompt for POST_NOTIFICATIONS does not appear until the
 * app has at least one channel. Creating it again only renames it, so the name follows the app's language (Android keeps the
 * importance a channel was first created with). iOS and the web have no channels.
 */
export const ANDROID_CHANNEL_ID = "default";
export async function ensureAndroidChannel(name: string): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, { name, importance: Notifications.AndroidImportance.HIGH });
}

/** `channelName` is the translated name of the Android channel (Settings › Apps › DOne › Notifications); unused on iOS. */
export async function enablePush(register: (body: DeviceRegistration) => Promise<unknown>, channelName: string): Promise<PushOutcome> {
  if (!supportsPush()) return { kind: "unsupported" };
  const projectId = easProjectId();
  if (!projectId) return { kind: "no-project" };
  try {
    await ensureAndroidChannel(channelName);
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return { kind: "denied" };
    await register(await registrationBody(projectId));
    return { kind: "registered" };
  } catch { return { kind: "failed" }; }
}

/** The registration of this installation: its Expo token for the EAS project the backend expects (EXPO_PROJECT_ID). */
async function registrationBody(projectId: string): Promise<DeviceRegistration> {
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return { installationId: await installationId(), projectId, platform: Platform.OS === "ios" ? "ios" : "android", token: token.data };
}

/**
 * F12 · The registration when permission was ALREADY granted, for refreshing a token or adding another celebration without
 * asking anything. Never shows the system prompt; null when there is nothing to register (web, simulator, no permission, no token).
 */
export async function silentRegistration(channelName: string): Promise<DeviceRegistration | null> {
  if (!supportsPush()) return null;
  const projectId = easProjectId();
  if (!projectId) return null;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return null;
    // Below Android 13 the permission is granted at install, so this may be the first code that runs: the channel comes first.
    await ensureAndroidChannel(channelName);
    return await registrationBody(projectId);
  } catch { return null; }
}
