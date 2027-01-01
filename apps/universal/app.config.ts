import type { ExpoConfig, ConfigContext } from "expo/config";

/**
 * Host of the universal / app links. `EXPO_PUBLIC_LINK_DOMAIN` wins; without it the host is derived from the origin of the links
 * (EXPO_PUBLIC_RSVP_ORIGIN, then EXPO_PUBLIC_SITE_URL: the same order as the app), so one variable is enough to get associatedDomains
 * and intentFilters. Without any of them, no domain is claimed (the `rsvp://` scheme still opens the app).
 */
export function resolveLinkDomain(environment: Record<string, string | undefined> = process.env): string | undefined {
  const explicit = environment.EXPO_PUBLIC_LINK_DOMAIN?.trim();
  if (explicit) return explicit;
  const origin = [environment.EXPO_PUBLIC_RSVP_ORIGIN, environment.EXPO_PUBLIC_SITE_URL].map((value) => value?.trim()).find(Boolean);
  if (!origin) return undefined;
  try { return new URL(origin).hostname || undefined; } catch { return undefined; }
}

/**
 * Paths the Android intent filter opens. Same set as `APP_LINK_PATHS` of @rsvp/auth (the AASA/assetlinks list; a test keeps them in
 * step), written in Android's matchers (a trailing wildcard is a prefix, an inner one a glob). `/r/*` is excluded on purpose (the partner redirector stays in the browser).
 */
export const ANDROID_LINK_DATA: readonly { readonly pathPrefix?: string; readonly pathPattern?: string }[] = [
  { pathPattern: "/c/.*/rsvp/.*" },
  { pathPrefix: "/rsvp" },
  { pathPattern: "/c/.*/proveedores" },
  { pathPrefix: "/p/" },
  { pathPrefix: "/proveedores" }
];

/**
 * Firebase file of the Android app (FCM v1, the channel Expo delivers Android push through). It is NEVER in the repository:
 * it lives in the EAS environment variable `GOOGLE_SERVICES_JSON` of type file, which EAS Build materialises as a path on the
 * build machine. Without it (local development, tests, iOS-only work, `expo config`) the field is omitted and the config keeps
 * working; only an Android build without it would lack FCM. See docs/progress/fcm-android.md.
 */
export function resolveGoogleServicesFile(environment: Record<string, string | undefined> = process.env): string | undefined {
  return environment.GOOGLE_SERVICES_JSON?.trim() || undefined;
}

const linkDomain = resolveLinkDomain();
const googleServicesFile = resolveGoogleServicesFile();
/**
 * Identity of the app in EAS (@pablo28809s-team/rsvp) and in Apple. Neither is secret nor depends on the environment: every
 * EAS command (build, submit, update) reads them from here. The variables exist only to point a fork at another project.
 * The bundle id cannot change once the first build is uploaded to App Store Connect. The `testflight` profile of eas.json
 * points all three at the original app (@pablo28809/rsvp, com.pablo28809.done), whose EAS credentials carry the APNs key.
 * The Android package differs from the iOS bundle id: `com.arauzsoftware.done_mobile` is the Android app registered in Firebase
 * (decision of Pablo, 2026-12-06, before any Android build existed). It cannot change once the first build reaches Google Play.
 */
const EAS_OWNER = process.env.EXPO_PUBLIC_EAS_OWNER ?? "pablo28809s-team";
const EAS_PROJECT_ID = "a7c4435b-6494-458c-b142-83b2b0705ef1";
const IOS_BUNDLE_ID = "com.arauzsoftware.done";
const ANDROID_PACKAGE = "com.arauzsoftware.done_mobile";
const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? EAS_PROJECT_ID;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "DOne",
  owner: EAS_OWNER,
  slug: "rsvp",
  scheme: "rsvp",
  icon: "./assets/icon.png",
  splash: { image: "./assets/splash-icon.png", resizeMode: "contain", backgroundColor: "#F7F6F3", dark: { image: "./assets/splash-icon-dark.png", backgroundColor: "#151514" } },
  web: { bundler: "metro", output: "single", favicon: "./assets/favicon.png" },
  plugins: [
    "expo-router",
    // Camera and library only to upload photos. No video is recorded, so no microphone: without this the plugin adds RECORD_AUDIO.
    ["expo-image-picker", { photosPermission: "DOne usa tus fotos solo para la galería de tu invitación y el catálogo de regalos.", cameraPermission: "DOne usa la cámara solo para tomar las fotos que decides subir.", microphonePermission: false }],
    ["expo-notifications", { icon: "./assets/notification-icon.png", color: "#111111" }],
    // The app's languages, declared to the OS: iOS writes CFBundleLocalizations (without it the bundle runs in English and
    // Settings offers no per-app language) and Android its locales_config. Keep in step with `supportedLocales` of @rsvp/i18n.
    ["expo-localization", { supportedLocales: ["es", "en"] }]
  ],
  runtimeVersion: { policy: "appVersion" },
  updates: { url: `https://u.expo.dev/${projectId}` },
  extra: { eas: { projectId } },
  ios: {
    bundleIdentifier: process.env.EXPO_IOS_BUNDLE_IDENTIFIER ?? IOS_BUNDLE_ID,
    supportsTablet: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
    ...(linkDomain ? { associatedDomains: [`applinks:${linkDomain}`] } : {})
  },
  android: {
    package: process.env.EXPO_ANDROID_PACKAGE ?? ANDROID_PACKAGE,
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#111111" },
    ...(googleServicesFile ? { googleServicesFile } : {}),
    ...(linkDomain ? { intentFilters: [{ action: "VIEW", autoVerify: true, data: ANDROID_LINK_DATA.map((path) => ({ scheme: "https", host: linkDomain, ...path })), category: ["BROWSABLE", "DEFAULT"] }] } : {})
  }
});
