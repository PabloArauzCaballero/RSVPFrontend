import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// W6 · visual evidence harness (test-only, never bundled by Expo or published): renders the W6 screens against the contract simulator with
// react-native-web and the same module stubs as `apps/universal/vitest.config.ts`, so Playwright + axe can capture each state.
const stub = (name: string): string => fileURLToPath(new URL(`../stubs/${name}.${name === "react-native-webview" ? "tsx" : "ts"}`, import.meta.url));
const repo = fileURLToPath(new URL("../../../../", import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  esbuild: { jsx: "automatic" },
  define: { __DEV__: "false", "process.env.EXPO_OS": JSON.stringify("web"), __GEIST__: JSON.stringify(`/@fs${repo}node_modules/@expo-google-fonts/geist/`) },
  server: { fs: { allow: [repo] } },
  optimizeDeps: { esbuildOptions: { loader: { ".js": "jsx" }, resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".js"] } },
  resolve: {
    extensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".mjs", ".js", ".json"],
    alias: [
      { find: /^react-native$/, replacement: "react-native-web" },
      { find: /^expo-image-picker$/, replacement: stub("expo-image-picker") },
      { find: /^expo-document-picker$/, replacement: stub("expo-document-picker") },
      { find: /^expo-router$/, replacement: fileURLToPath(new URL("./expo-router.ts", import.meta.url)) },
      { find: /^expo-secure-store$/, replacement: stub("expo-secure-store") },
      { find: /^react-native-webview$/, replacement: stub("react-native-webview") },
      { find: /^expo-clipboard$/, replacement: stub("expo-clipboard") },
      { find: /^expo-notifications$/, replacement: stub("expo-notifications") },
      { find: /^expo-device$/, replacement: stub("expo-device") },
      { find: /^expo-constants$/, replacement: stub("expo-constants") },
      { find: /^expo-localization$/, replacement: stub("expo-localization") },
      { find: /^react-native-safe-area-context$/, replacement: stub("react-native-safe-area-context") }
    ]
  }
});
