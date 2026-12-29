// First-time setup: name and account type. apps/api reissues the session when the role
// changes (AuthService.completeOnboarding), so this updates the cookies too.
import type { NextRequest } from 'next/server';
import { forwardWithSession } from '@/lib/sessionProxy';

export async function PATCH(request: NextRequest) {
  return forwardWithSession('/auth/onboarding', 'PATCH', await request.text());
}
