import type { OfflineVault } from "./vault";

/** A browser may be shared: nothing of the account is kept in it. The notice of the connection does work there. */
export const offlineVault: OfflineVault | null = null;
