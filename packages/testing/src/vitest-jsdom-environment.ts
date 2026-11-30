import { builtinEnvironments, type Environment } from "vitest/environments";

/**
 * jsdom for components, with the runtime's own `AbortController`/`AbortSignal` kept.
 *
 * jsdom has no `fetch`, so tests that reach the network (MSW, the contract server) use Node's. Vitest's jsdom environment replaces
 * `AbortController`/`AbortSignal` with jsdom's, and from Node 24 (the version in `.nvmrc`) Node's `fetch` refuses a signal of another
 * realm: «RequestInit: Expected signal to be an instance of AbortSignal». A browser and React Native have one realm, so every signal
 * the app passes to `fetch` (React Query's cancellation, the api-client deadline) is accepted there; this keeps the test realm equal.
 */
const jsdom = builtinEnvironments.jsdom;

const environment: Environment = {
  name: "rsvp-jsdom",
  transformMode: "web",
  async setup(global: Record<string, unknown>, options) {
    const runtime = { AbortController: global["AbortController"], AbortSignal: global["AbortSignal"] };
    const env = await jsdom.setup(global, options);
    Object.assign(global, runtime);
    return env;
  }
};

export default environment;
