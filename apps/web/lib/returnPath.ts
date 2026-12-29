// Validated internal return path for ?next= (sign-in → verify-otp → onboarding → back to
// the page or action the visitor started from). Only same-origin paths survive: absolute
// URLs, protocol-relative "//host", backslash tricks ("/\host" — browsers read "\" as "/"),
// control characters and the auth pages themselves all fall back to `fallback`.
export const DEFAULT_RETURN_PATH = '/';

export function safeReturnPath(raw: string | null | undefined, fallback = DEFAULT_RETURN_PATH): string {
  if (!raw || raw.length > 2048) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  let url: URL;
  try {
    url = new URL(raw, 'http://ghor.local');
  } catch {
    return fallback;
  }
  if (url.origin !== 'http://ghor.local') return fallback;
  if (/^\/(sign-in|verify-otp|onboarding)(\/|$)/.test(url.pathname)) return fallback;
  return url.pathname + url.search + url.hash;
}

export function signInHref(next: string) {
  const safe = safeReturnPath(next, '');
  return safe ? `/sign-in?next=${encodeURIComponent(safe)}` : '/sign-in';
}

/** First sign-in: name and role, then back to `next`. */
export function onboardingHref(next: string) {
  const safe = safeReturnPath(next);
  return safe === DEFAULT_RETURN_PATH ? '/onboarding' : `/onboarding?next=${encodeURIComponent(safe)}`;
}
