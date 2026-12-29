'use client';

import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { ChatConnection } from '../useChatSocket';
import { LoadingSpinner } from '@/components/app/states';

/**
 * The live connection dropped while the device is online: messages still send over HTTP.
 * Being offline is announced app-wide (see toast.tsx), so it isn't repeated here.
 */
export function ConnectionNotice({ status }: { status: ChatConnection }) {
  const [shown, setShown] = useState<'reconnecting' | 'back' | null>(null);
  const told = useRef(false);
  useEffect(() => {
    if (status === 'reconnecting') {
      // Not for blips shorter than a second.
      const t = setTimeout(() => {
        told.current = true;
        setShown('reconnecting');
      }, 1000);
      return () => clearTimeout(t);
    }
    if (status === 'offline') setShown(null);
    if (status !== 'live' || !told.current) return;
    told.current = false;
    setShown('back');
    const t = setTimeout(() => setShown(null), 2500);
    return () => clearTimeout(t);
  }, [status]);

  return (
    <div role="status" className={shown ? 'shrink-0 border-b border-app-border-soft bg-app-subtle px-5 py-2' : 'sr-only'}>
      {shown && (
        <p className="flex items-center justify-center gap-2 text-center text-sm text-app-ink">
          {shown === 'reconnecting' ? <LoadingSpinner size="xs" /> : <Check size={15} className="shrink-0 text-[#067647]" aria-hidden />}
          {shown === 'reconnecting' ? 'Reconnecting. You can still send messages.' : 'Connected again'}
        </p>
      )}
    </div>
  );
}
