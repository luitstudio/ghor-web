// When a code was last sent, kept in memory for this tab only (never persisted). Lets the
// sign-in modal be closed and reopened — or "Change number" and Continue — without asking
// the API for a second code it would refuse, and keeps the visible resend timer honest.
// The API's own cooldown, expiry and daily limits stay authoritative.

/** Matches apps/api's OTP_RESEND_COOLDOWN_MS. */
export const RESEND_SECONDS = 60;

let last: { phone: string; at: number } | null = null;

export function markCodeSent(phone: string) {
  last = { phone, at: Date.now() };
}

/** Seconds until another code can be requested; null when this tab hasn't sent one to `phone`. */
export function secondsUntilResend(phone: string): number | null {
  if (last?.phone !== phone) return null;
  return Math.max(0, Math.ceil(RESEND_SECONDS - (Date.now() - last.at) / 1000));
}

/** The code was used, so a later sign-in needs a new one. */
export function clearCodeSent() {
  last = null;
}
