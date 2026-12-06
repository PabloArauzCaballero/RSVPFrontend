import { mergeConfig } from "vite";
import { fileURLToPath } from "node:url";
import base from "../w1-visual/vite.config";

// W5 · visual evidence harness (test-only, never bundled by Expo or published): the W1 harness config (react-native-web and the app's stubs) with
// this folder as root and the public site's origin, so `partnerRedirectUrl` builds the same /r links as the app.
export default mergeConfig(base, {
  root: fileURLToPath(new URL(".", import.meta.url)),
  define: { "process.env.EXPO_PUBLIC_SITE_URL": JSON.stringify("https://done.example"), "process.env.EXPO_PUBLIC_RSVP_ORIGIN": JSON.stringify("https://done.example"), "process.env.EXPO_PUBLIC_APP_URL": "undefined" }
});
