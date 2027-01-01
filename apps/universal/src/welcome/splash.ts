/**
 * The grounds of the native splash (`splash.backgroundColor` and `splash.dark.backgroundColor` of app.config.ts), so the launch
 * curtain starts on the very colour the splash leaves on screen. They are the splash's own values, not new tokens:
 * `test/welcome.test.tsx` fails if they drift from app.config.ts. The mark on them is the logo in ink or in the dark scheme's text colour.
 */
export const SPLASH_GROUND = { light: "#F7F6F3", dark: "#151514" } as const;
