'use client';

import { useRef, useState } from 'react';
import { completeOnboarding, type Profile } from './api';
import { toAuthError } from './errors';

// First sign-in: name and role — all the API needs (apps/api OnboardingDto). Shared by the
// sign-in modal and the /onboarding page. The API decides what each role can do.
export type OnboardingRole = 'seeker' | 'owner';
export type OnboardingError = { field: 'name' | 'form'; message: string; sessionEnded?: boolean };

/** Same limits as the profile name editor. */
function nameProblem(name: string): string | null {
  const n = name.trim();
  if (!n) return 'Enter your name to continue.';
  if (n.length < 2) return 'Enter your full name — at least 2 letters.';
  if (n.length > 80) return 'That name is too long. Use 80 characters or fewer.';
  return null;
}

export function useOnboarding(initialRole: OnboardingRole = 'seeker') {
  const [name, setNameValue] = useState('');
  const [role, setRole] = useState<OnboardingRole>(initialRole);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<OnboardingError | null>(null);
  const inFlight = useRef(false);

  function setName(value: string) {
    setNameValue(value);
    setError(null);
  }

  function checkName() {
    const message = nameProblem(name);
    setError(message ? { field: 'name', message } : null);
    return !message;
  }

  /** The saved profile, or null when it failed (see `error`). Stays `saving` on success. */
  async function submit(): Promise<Profile | null> {
    if (inFlight.current || !checkName()) return null;
    inFlight.current = true;
    setSaving(true);
    try {
      return await completeOnboarding({ fullName: name.trim(), role });
    } catch (e: unknown) {
      const f = toAuthError(e, 'onboarding');
      setError({ field: 'form', message: f.message, sessionEnded: f.code === 'session' });
      setSaving(false);
      inFlight.current = false;
      return null;
    }
  }

  return { name, setName, role, setRole, saving, error, setError, checkName, submit };
}
