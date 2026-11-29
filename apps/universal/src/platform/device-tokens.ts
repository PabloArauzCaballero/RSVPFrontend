import { createCookieDeviceTokenStore, createNativeDeviceTokenStore, type DeviceTokenStore } from "@rsvp/auth";
import { secureStorage } from "./secure-storage";

/**
 * Tokens of the devices verified with an e-mailed code. Native keeps them in the keychain/keystore next to the session; the web has
 * none in JavaScript (Identity sets the `rsvp_device` httpOnly cookie and the browser sends it).
 */
export const deviceTokens: DeviceTokenStore = secureStorage ? createNativeDeviceTokenStore(secureStorage) : createCookieDeviceTokenStore();
