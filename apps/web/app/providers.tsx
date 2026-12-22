'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { ToastProvider } from '@/components/ui/overlay';
import { AppToastProvider } from '@/components/app/toast';

// Two toast systems on purpose: the legacy ToastProvider still serves the admin pages
// (app/admin imports useToast from components/ui/overlay); the marketplace and auth
// screens use AppToastProvider (components/app/toast.tsx, phase 1.2).
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AppToastProvider>{children}</AppToastProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
