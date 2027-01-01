import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: { environment: "jsdom", coverage: { provider: "v8", include: ["src/**"], exclude: ["**/types.ts", "**/*.d.ts", "src/celebration/contract-conformance.ts"], reporter: ["text-summary", "json-summary"], thresholds: { lines: 85, statements: 85, functions: 80, branches: 75 } } },
  resolve: {
    alias: {
      "react-native": "react-native-web",
      // The real package is native (Flow source); the stub exposes the same context so a test can give the sheet its insets.
      "react-native-safe-area-context": fileURLToPath(new URL("./test-stubs/react-native-safe-area-context.ts", import.meta.url))
    }
  }
});
