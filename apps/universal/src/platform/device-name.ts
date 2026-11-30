import { Platform } from "react-native";
import * as Device from "expo-device";

/** Identity keeps up to 60 characters of a trusted device's name. */
const MAX_NAME = 60;
/** The suffix that tells the app from a browser on the same phone. A product name: the same in every language. */
const APP = "app DOne";

/**
 * E7: how this device reads in «Dispositivos de confianza» («iPhone 15 Pro · app DOne», «Pixel 8 · app DOne»). Native only: on the web
 * Identity names the browser from the User-Agent («Chrome · Windows»), so nothing is sent. It is a label the owner reads, never an id.
 */
export function trustedDeviceName(): string | undefined {
  if (Platform.OS === "web") return undefined;
  const model = typeof Device.modelName === "string" ? Device.modelName.trim() : "";
  const family = Platform.OS === "ios" ? (Platform.isPad ? "iPad" : "iPhone") : "Android";
  const name = `${model || family} · ${APP}`;
  return name.length > MAX_NAME ? name.slice(0, MAX_NAME) : name;
}
