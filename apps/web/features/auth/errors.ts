// Maps phone-OTP, onboarding and owner-activation failures to copy a renter or owner can act on. The API's
// own messages (apps/api src/auth/otp.service.ts) are matched by meaning and replaced —
// never shown verbatim — so exception names, provider errors and hosts can't leak.
import { ApiError } from '@/lib/apiClient';
import { classifyError } from '@/lib/errors';

export type AuthErrorCode =
  | 'invalidPhone'
  | 'incorrect'
  | 'expired'
  | 'noCode'
  | 'used'
  | 'tooManyAttempts'
  | 'cooldown'
  | 'dailyLimit'
  | 'rateLimited'
  | 'offline'
  | 'timeout'
  | 'network'
  | 'smsUnavailable'
  | 'unavailable'
  | 'invalidOnboarding'
  | 'session'
  | 'unknown';

export type AuthError = { code: AuthErrorCode; message: string; /** The code entered can't work any more — offer a new one. */ needsNewCode?: boolean };

const COPY: Record<AuthErrorCode, string> = {
  invalidPhone: 'Enter a valid 10-digit Indian mobile number.',
  incorrect: 'That code is incorrect. Check the SMS and try again.',
  expired: 'This code has expired. Request a new code to continue.',
  noCode: 'We couldn’t find a code for this number. Request a new code to continue.',
  used: 'This code has already been used. Request a new code to continue.',
  tooManyAttempts: 'Too many incorrect attempts. Request a new code to try again.',
  cooldown: 'A code was sent a moment ago. Please wait before requesting another.',
  dailyLimit: 'Too many codes have been requested for this number today. Try again tomorrow.',
  rateLimited: 'Too many attempts in a short time. Wait a few minutes and try again.',
  offline: 'You’re offline. Check your connection and try again.',
  timeout: 'This is taking longer than expected. Check your connection and try again.',
  network: 'Can’t reach GHOR right now. Check your internet connection and try again.',
  smsUnavailable: 'We couldn’t send the SMS right now. Please try again in a few minutes.',
  unavailable: 'GHOR is temporarily unavailable. Please try again in a few minutes.',
  invalidOnboarding: 'We couldn’t save those details. Check your name and try again.',
  session: 'Your sign-in has expired. Start again with your mobile number.',
  unknown: 'Something went wrong. Please try again.',
};

export function authError(code: AuthErrorCode): AuthError {
  return {
    code,
    message: COPY[code],
    needsNewCode: code === 'expired' || code === 'noCode' || code === 'used' || code === 'tooManyAttempts',
  };
}

export function toAuthError(e: unknown, step: 'send' | 'verify' | 'onboarding' | 'activation'): AuthError {
  const kind = classifyError(e);
  if (kind === 'offline') return authError('offline');
  if (kind === 'timeout') return authError('timeout');
  if (kind === 'network') return authError('network');
  if (kind === 'rateLimited') return authError('rateLimited');

  const msg = e instanceof ApiError ? e.message : '';
  if (step === 'send') {
    if (/wait before requesting/i.test(msg)) return authError('cooldown');
    if (/too many codes|today/i.test(msg)) return authError('dailyLimit');
    if (/phone|mobile|number/i.test(msg) && e instanceof ApiError && e.status === 400) return authError('invalidPhone');
    // apps/api answers 503 when the SMS provider can't deliver (sms-sender.ts) and 500 on
    // an unexpected send failure; the BFF itself answers 502/504 when the API is down.
    const status = e instanceof ApiError ? e.status : 0;
    if (status === 503 || status === 500) return authError('smsUnavailable');
    if (kind === 'unavailable' || kind === 'server') return authError('unavailable');
  }
  if (step === 'verify') {
    if (/too many incorrect/i.test(msg)) return authError('tooManyAttempts');
    if (/expired/i.test(msg)) return authError('expired');
    if (/no code was requested/i.test(msg)) return authError('noCode');
    if (/already been used/i.test(msg)) return authError('used');
    if (/incorrect|invalid code|wrong/i.test(msg)) return authError('incorrect');
    if (kind === 'invalid') return authError('incorrect');
    if (kind === 'unavailable' || kind === 'server') return authError('unavailable');
  }
  if (step === 'onboarding') {
    if (kind === 'session') return authError('session');
    if (kind === 'invalid') return authError('invalidOnboarding');
    if (kind === 'unavailable' || kind === 'server') return authError('unavailable');
  }
  if (step === 'activation') {
    if (kind === 'session') return authError('session');
    if (kind === 'unavailable' || kind === 'server') return authError('unavailable');
  }
  return authError('unknown');
}
