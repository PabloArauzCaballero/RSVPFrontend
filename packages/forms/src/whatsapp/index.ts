/**
 * `@rsvp/forms/whatsapp` (plan WhatsApp 04-12 §2.4, W1-4): el mismo núcleo de WhatsApp que el BE (`@rsvp/platform-whatsapp` @ 15bffa1e),
 * en TS puro y sin React, para `apps/universal` y `apps/seo-web`. Se exporta solo por este subpath: `src/index.ts` no lo reexporta.
 * La paridad con el BE la prueba `parity.test.ts` contra `packages/contracts/fixtures/platform-whatsapp.parity.v1.json` (fijado por sha256).
 */
export * from './cases.js';
export * from './message.js';
export * from './link.js';
export * from './library.js';
export * from './template.js';
export * from './phone.js';
