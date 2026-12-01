import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@rsvp/api-client";
import { cachePolicy } from "../policy.js";
import { queryKeys } from "../keys.js";

/**
 * The signed-in account (identity.openapi.json 2.1.0+): GET/PATCH/DELETE /users/me and the trusted devices
 * (GET/DELETE /auth/devices). Kong routes them under /identity. The password change lives in `@rsvp/auth`
 * because it answers a new session.
 */

export type AccountLocale = "es-BO" | "en-US";
export interface AccountProfile {
  readonly givenName: string | null; readonly familyName: string | null; readonly phone: string | null;
  readonly country: string; readonly city: string | null; readonly locale: AccountLocale; readonly timeZone: string; readonly marketingOptIn: boolean;
}
export interface Me {
  readonly id: string; readonly email: string; readonly roles: readonly string[]; readonly emailVerified: boolean;
  readonly profile: AccountProfile; readonly createdAt: string; readonly updatedAt: string;
}
/** Partial update: only the keys sent change; `null` clears a name, the phone or the city. `country` is ISO 3166-1 alpha-2 and cannot be cleared. */
export interface ProfilePatch {
  readonly givenName?: string | null; readonly familyName?: string | null; readonly phone?: string | null; readonly city?: string | null; readonly country?: string;
}
export const PROFILE_NAME_MAX = 80;
export const PROFILE_PHONE_MAX = 32;

export interface TrustedDevice { readonly id: string; readonly label: string | null; readonly createdAt: string; readonly lastUsedAt: string; readonly expiresAt: string; readonly current: boolean }

/** GET /users/me: e-mail, verification and profile of the signed-in account. */
export function useMe(client: ApiClient, enabled = true) {
  return useQuery({ queryKey: queryKeys.identity.me, queryFn: () => client.request<Me>("/identity/users/me"), ...cachePolicy.identity, enabled, retry: false });
}

/** PATCH /users/me. 422 names the invalid field and never echoes its value. The answer is the account as stored. */
export function useUpdateMe(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) => client.request<Me, ProfilePatch>("/identity/users/me", { method: "PATCH", body: patch }),
    onSuccess: (me) => { queryClient.setQueryData(queryKeys.identity.me, me); }
  });
}

/**
 * DELETE /users/me with the current password: the account and everything it owns are erased in every service and every
 * session ends (D-5). 422: wrong password; 409: the last ADMIN. The caller ends the local session afterwards.
 */
export function useDeleteAccount(client: ApiClient) {
  return useMutation({ mutationFn: (input: { readonly password: string }) => client.request<void, { readonly password: string }>("/identity/users/me", { method: "DELETE", body: input }) });
}

/**
 * How the list knows which device is asking. The web needs nothing (the `rsvp_device` cookie travels by itself); a native app passes the
 * token it keeps in the keychain, sent as `X-Device-Token` (E7: without it no row was ever «Este dispositivo» in the app). It is a secret:
 * it goes in the header only, never in the query key.
 */
export interface TrustedDevicesOptions { readonly enabled?: boolean; readonly deviceToken?: string | null }

/** GET /auth/devices: devices that skip the sign-in code. `current` is the one making the request. */
export function useTrustedDevices(client: ApiClient, options: TrustedDevicesOptions | boolean = true) {
  const { enabled = true, deviceToken = null } = typeof options === "boolean" ? { enabled: options } : options;
  return useQuery({
    queryKey: queryKeys.identity.devices,
    queryFn: () => client.request<{ readonly items: readonly TrustedDevice[] }>("/identity/auth/devices", deviceToken ? { headers: { "x-device-token": deviceToken } } : {}),
    ...cachePolicy.identity, enabled, retry: false
  });
}

/** DELETE /auth/devices/{id} (one) or DELETE /auth/devices (all): that device asks for the code at its next sign-in. */
export function useRevokeTrustedDevice(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deviceId: string | "all") => client.request<void>(deviceId === "all" ? "/identity/auth/devices" : `/identity/auth/devices/${encodeURIComponent(deviceId)}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.identity.devices })
  });
}
