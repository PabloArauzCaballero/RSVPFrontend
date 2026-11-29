import { warnOnProductionFallback } from "./api-url";

const LOCAL_APP_URL = "http://localhost:8100";

/** Public routes of the universal app (AUTH_ROUTES in apps/universal/src/auth/routes.ts): «Crear mi celebración» opens sign-up, «Ingresar» sign-in. */
export const REGISTER_PATH = "/registro";
export const LOGIN_PATH = "/login";

/** Entry to the universal app (host sign-in and sign-up). Set NEXT_PUBLIC_APP_URL per environment. */
export function appUrl(path = ""): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) warnOnProductionFallback("NEXT_PUBLIC_APP_URL", LOCAL_APP_URL);
  const base = (configured || LOCAL_APP_URL).replace(/\/$/, "");
  return `${base}${path}`;
}
