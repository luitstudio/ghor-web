import { cookies } from 'next/headers';
import { AppShell } from '@/components/AppShell';
import { SessionProvider } from '@/features/auth/session';

// Browse, listing detail and owner profiles are public (2026-12-22); everything else in
// this group is gated by middleware.ts. The refresh cookie is httpOnly, so whether this
// visitor is signed in is decided here, on the server, and handed to client code.
export default async function ProductLayout({ children }: { children: React.ReactNode }) {
  const signedIn = (await cookies()).has('ghor_rt');
  return (
    <SessionProvider signedIn={signedIn}>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
