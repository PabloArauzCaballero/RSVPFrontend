/**
 * Build-time switch of the four-step sign-up with the e-mail code (MV-D2, MV-D3). A literal `process.env.EXPO_PUBLIC_*` read on
 * purpose: Expo inlines it only when written out in full. Read at call time, so a test can stub the variable.
 */

/**
 * Off unless EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF is "true" or "1": the single-form sign-up stays in force. Turn it on only
 * together with the backend (Identity 2.3.x endpoints deployed; its own switch IDENTITY_REGISTER_REQUIRES_EMAIL_PROOF makes the
 * proof mandatory). To switch it off again, unset the variable (or set it to "false") and rebuild: no code change.
 */
export function registrationEmailProofEnabled(): boolean {
  const raw = process.env.EXPO_PUBLIC_REGISTRATION_EMAIL_PROOF?.trim().toLowerCase();
  return raw === "true" || raw === "1";
}
