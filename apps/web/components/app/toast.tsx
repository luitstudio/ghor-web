'use client';

// Marketplace toasts (web UI phase 1.2, 2026-12-22) — a small Sonner-style system with no
// dependency. Replaces the legacy navy pill (components/ui/overlay.tsx) for the
// marketplace and auth screens; the legacy one stays mounted for the admin pages.
//
// Use only for an outcome the server has confirmed (or a confirmed failure) — never an
// optimistic "Saved!". Tones: success, error, warning, info, pending. A toast with the same
// id (or the same tone and message) updates in place instead of stacking a duplicate.
//
// Placement: top-centre on phones (clear of the bottom tab bar, the chat composer and the
// home indicator), bottom-right from md up. Timers pause on hover and keyboard focus;
// Escape dismisses the focused toast; F6-style region landmark labelled "Notifications".

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cx } from './ui';
import { LoadingSpinner, useOnlineStatus } from './states';

export type ToastTone = 'success' | 'error' | 'warning' | 'info' | 'pending';

export type ToastOptions = {
  /** Stable id: a later toast with the same id replaces this one (e.g. pending → success). */
  id?: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  /** ms; 0 = stays until dismissed. Defaults by tone. */
  duration?: number;
};

type ToastItem = { id: string; tone: ToastTone; message: string; description?: string; action?: ToastOptions['action']; duration: number; version: number };

const DEFAULT_DURATION: Record<ToastTone, number> = { success: 4000, info: 4500, warning: 6000, error: 7000, pending: 0 };
const MAX_VISIBLE = 3;

type ToastApi = {
  show: (tone: ToastTone, message: string, opts?: ToastOptions) => string;
  success: (message: string, opts?: ToastOptions) => string;
  error: (message: string, opts?: ToastOptions) => string;
  warning: (message: string, opts?: ToastOptions) => string;
  info: (message: string, opts?: ToastOptions) => string;
  pending: (message: string, opts?: ToastOptions) => string;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function useAppToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useAppToast must be used inside <AppToastProvider>');
  return ctx;
}

export function AppToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => setItems((prev) => prev.filter((t) => t.id !== id)), []);

  const show = useCallback((tone: ToastTone, message: string, opts: ToastOptions = {}) => {
    const id = opts.id ?? `${tone}:${message}`;
    setItems((prev) => {
      const existing = prev.find((t) => t.id === id);
      const next: ToastItem = {
        id,
        tone,
        message,
        description: opts.description,
        action: opts.action,
        duration: opts.duration ?? DEFAULT_DURATION[tone],
        version: (existing?.version ?? 0) + 1,
      };
      // Same toast again: update in place (and restart its timer) — never a duplicate.
      if (existing) return prev.map((t) => (t.id === id ? next : t));
      return [...prev, next].slice(-MAX_VISIBLE);
    });
    return id;
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (m, o) => show('success', m, o),
      error: (m, o) => show('error', m, o),
      warning: (m, o) => show('warning', m, o),
      info: (m, o) => show('info', m, o),
      pending: (m, o) => show('pending', m, o),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ConnectionWatcher api={api} />
      <section
        aria-label="Notifications"
        className={cx(
          'ghor-app pointer-events-none fixed inset-x-0 z-[90] flex flex-col items-center gap-2 px-3',
          'top-[calc(env(safe-area-inset-top)+76px)]',
          'md:inset-x-auto md:bottom-[max(1.5rem,env(safe-area-inset-bottom),var(--app-bottom-bar,0px))] md:right-6 md:top-auto md:items-end md:px-0',
        )}
      >
        {/* A polite live region that is always in the DOM, so additions are announced. */}
        <ol aria-live="polite" aria-relevant="additions text" className="flex w-full flex-col items-center gap-2 md:w-auto md:items-end">
          {items.map((t) => (
            <ToastRow key={t.id} item={t} dismiss={dismiss} />
          ))}
        </ol>
      </section>
    </ToastContext.Provider>
  );
}

const TONE_ICON = {
  success: <CheckCircle2 size={18} aria-hidden className="text-[#079455]" />,
  error: <AlertCircle size={18} aria-hidden className="text-[#D92D20]" />,
  warning: <AlertTriangle size={18} aria-hidden className="text-[#DC6803]" />,
  info: <Info size={18} aria-hidden className="text-app-accent" />,
  pending: <LoadingSpinner size="sm" className="text-app-muted" />,
} as const;

function ToastRow({ item, dismiss }: { item: ToastItem; dismiss: (id: string) => void }) {
  const { id } = item;
  const onDismiss = useCallback(() => dismiss(id), [dismiss, id]);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(item.duration);
  const startedAt = useRef(0);

  // Restart the countdown whenever the toast is updated in place.
  useEffect(() => {
    remaining.current = item.duration;
  }, [item.version, item.duration]);

  useEffect(() => {
    if (!item.duration || paused) return;
    startedAt.current = Date.now();
    const t = setTimeout(onDismiss, remaining.current);
    return () => {
      clearTimeout(t);
      remaining.current = Math.max(800, remaining.current - (Date.now() - startedAt.current));
    };
  }, [paused, item.duration, item.version, onDismiss]);

  return (
    <li
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onDismiss();
        }
      }}
      className="pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-xl border border-app-border bg-white py-3 pl-3.5 pr-2.5 text-sm text-app-ink shadow-[0_12px_32px_-12px_rgba(17,24,39,0.28)] animate-[ghor-toast-in_180ms_ease-out] motion-reduce:animate-none md:w-[380px]"
    >
      <span className="mt-px shrink-0">{TONE_ICON[item.tone]}</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium leading-5">{item.message}</p>
        {item.description && <p className="mt-0.5 text-[13px] leading-5 text-app-muted">{item.description}</p>}
      </div>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            item.action!.onClick();
            onDismiss();
          }}
          className="shrink-0 rounded-md px-2 py-1 text-[13px] font-semibold text-app-accent hover:bg-app-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
        >
          {item.action.label}
        </button>
      )}
      {item.tone !== 'pending' && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="-my-0.5 shrink-0 rounded-md p-1 text-app-muted hover:bg-app-subtle hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
        >
          <X size={15} aria-hidden />
        </button>
      )}
    </li>
  );
}

// Confirmed connectivity changes, as one persistent toast that updates in place: "You're
// offline" while navigator.onLine is false (after a 1s grace period, so blips don't flash),
// then "Back online" once it returns. Screens still show their own offline states.
function ConnectionWatcher({ api }: { api: ToastApi }) {
  const online = useOnlineStatus();
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!online) {
      const t = setTimeout(() => {
        wasOffline.current = true;
        api.warning('You’re offline', { id: 'connection', duration: 0, description: 'Check your connection. Anything you’ve typed stays here.' });
      }, 1000);
      return () => clearTimeout(t);
    }
    if (wasOffline.current) {
      wasOffline.current = false;
      api.success('Back online', { id: 'connection' });
    }
  }, [online, api]);
  return null;
}
