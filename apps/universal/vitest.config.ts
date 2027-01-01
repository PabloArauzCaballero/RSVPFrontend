import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Component-level E2E flows render whole screens in jsdom and take 8–11 s on slower machines.
const TEST_TIMEOUT_MS = 20_000;
const MIN_LINE_COVERAGE_PERCENT = 85;

const stub = (name: string): string => fileURLToPath(new URL(`./test/stubs/${name}.${name === "react-native-webview" ? "tsx" : "ts"}`, import.meta.url));

// jsdom that keeps Node's AbortController, so a signal reaches Node's fetch (contract server, MSW) on Node 24 (`.nvmrc`).
const environment = fileURLToPath(new URL("../../packages/testing/src/vitest-jsdom-environment.ts", import.meta.url));

export default defineConfig({
  esbuild: { jsx: "automatic" },
  define: { __DEV__: "true" },
  test: {
    environment,
    setupFiles: ["./test/setup.ts"],
    // Playwright specs (visual gate) run with `yarn test:visual`, not here.
    exclude: ["e2e/**", "node_modules/**"],
    testTimeout: TEST_TIMEOUT_MS,
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: ["src/platform/pick-image*.ts", "src/platform/pick-document.ts", "src/platform/route.ts"],
      thresholds: { lines: MIN_LINE_COVERAGE_PERCENT, statements: MIN_LINE_COVERAGE_PERCENT }
    }
  },
  resolve: {
    alias: [
      // Exact module id only: matches "react-native", rejects "react-native-web".
      // https://regex101.com/?regex=%5Ereact-native%24&testString=react-native
      { find: /^react-native$/, replacement: "react-native-web" },
      // Exact module id only: matches "expo-image-picker", rejects "expo-image-picker/build".
      // https://regex101.com/?regex=%5Eexpo-image-picker%24&testString=expo-image-picker
      { find: /^expo-image-picker$/, replacement: stub("expo-image-picker") },
      { find: /^expo-document-picker$/, replacement: stub("expo-document-picker") },
      // Exact module id only: the real package needs the native FileSystem module (V47 writes a real CSV file on the phone).
      { find: /^expo-file-system$/, replacement: stub("expo-file-system") },
      // Exact module id only: matches "expo-router", rejects "expo-router/entry".
      // https://regex101.com/?regex=%5Eexpo-router%24&testString=expo-router
      { find: /^expo-router$/, replacement: stub("expo-router") },
      // Exact module id only: matches "expo-secure-store".
      { find: /^expo-secure-store$/, replacement: stub("expo-secure-store") },
      // The real package is a native module; the stub lets a test play the page.
      { find: /^react-native-webview$/, replacement: stub("react-native-webview") },
      { find: /^expo-clipboard$/, replacement: stub("expo-clipboard") },
      { find: /^expo-notifications$/, replacement: stub("expo-notifications") },
      { find: /^expo-device$/, replacement: stub("expo-device") },
      { find: /^expo-constants$/, replacement: stub("expo-constants") },
      // Exact module id only: the device's preferred languages, set per test with `setDeviceLocales`.
      { find: /^expo-localization$/, replacement: stub("expo-localization") },
      // Exact module id only: the real package ships Flow syntax that jsdom cannot parse.
      { find: /^react-native-safe-area-context$/, replacement: stub("react-native-safe-area-context") }
    ]
  }
});
