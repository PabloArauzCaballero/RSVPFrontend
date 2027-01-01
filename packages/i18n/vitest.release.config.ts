import { defineConfig } from "vitest/config";

/** L5 · `yarn workspace @rsvp/i18n check:legal-release`: the release gate of the legal texts, run by the image builds and EAS. */
export default defineConfig({ test: { include: ["release/**/*.check.ts"] } });
