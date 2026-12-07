import { defineConfig, type Alias } from "vite";
import { fileURLToPath } from "node:url";
import base from "./vite.config";

// The W6 harness with the native css interop's `Pressable` (interop-react-native.tsx): what a phone does to a style function.
const interop = fileURLToPath(new URL("./interop-react-native.tsx", import.meta.url));
const aliases = (base.resolve?.alias ?? []) as Alias[];
// The sample public origin of the simulator, so the preview shows the link as https://done.example/c/…/rsvp/••• (sample data only).
const define = { ...base.define, "process.env.EXPO_PUBLIC_RSVP_ORIGIN": JSON.stringify("https://done.example"), "process.env.EXPO_PUBLIC_SITE_URL": JSON.stringify("https://done.example") };
export default defineConfig({ ...base, define, resolve: { ...base.resolve, alias: [{ find: /^react-native$/, replacement: interop }, ...aliases.filter((alias) => String(alias.find) !== String(/^react-native$/))] } });
