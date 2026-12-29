// Seeker → owner, after the member confirmed it. apps/api reissues the session when the
// role changes (AuthService.becomeOwner), so this updates the cookies too.
import { forwardWithSession } from '@/lib/sessionProxy';

export async function POST() {
  return forwardWithSession('/auth/become-owner', 'POST');
}
