'use client';

// Marketplace UI kit — states and feedback (web UI phase 1.2, 2026-12-22).
//
// Loading, empty, error, offline and confirmation building blocks for the signed-in
// marketplace and auth screens. Built on the phase 1.1 kit in ./ui (buttons, dialog,
// skeleton) — no new dependencies. Patterns checked against shadcn/ui (Skeleton, Alert,
// AlertDialog, Empty), Vercel/Geist (Empty State, Error, Loading Dots) and Linear's quiet
// inline states: one small Lucide icon, a short title, one sentence, one clear action.
//
// Rules these components enforce:
//  - skeletons are aria-hidden; the region announces "Loading …" once via role=status;
//  - skeletons fade in after a short delay, so fast responses never flash a placeholder;
//  - errors are classified (lib/errors.ts) and never show server text that looks technical;
//  - Retry calls the caller's real refetch/mutate and shows progress while it runs;
//  - all motion stops under prefers-reduced-motion.

import Image, { type ImageProps } from 'next/image';
import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudOff,
  Home,
  Info,
  Loader2,
  Lock,
  LogIn,
  RotateCcw,
  SearchX,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import { AppDialog, AppSkeleton, appButton, cx, type AppButtonSize, type AppButtonVariant } from './ui';
import { ERROR_COPY, classifyError, isRetryableKind, type ErrorKind } from '@/lib/errors';

// ---------------------------------------------------------------------------------
// Connectivity
// ---------------------------------------------------------------------------------

function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

/** navigator.onLine, live. `true` during SSR so nothing renders as offline before hydration. */
export function useOnlineStatus() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

// ---------------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------------

export const Skeleton = AppSkeleton;

/**
 * Wraps a layout-matched skeleton. Announces `label` once to assistive tech, hides the
 * placeholder shapes from it, and fades the shapes in after `delay` ms so requests that
 * finish quickly never flash a skeleton.
 */
export function LoadingRegion({
  label,
  children,
  className,
  delay = 150,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      <div
        aria-hidden
        className="animate-[ghor-fade_220ms_ease-out_both] motion-reduce:animate-none"
        style={{ animationDelay: `${delay}ms` }}
      >
        {children}
      </div>
    </div>
  );
}

const SPINNER_SIZES = { xs: 14, sm: 16, md: 20, lg: 24 } as const;

/** Inline spinner for buttons and small in-place refreshes — never a full-screen loader. */
export function LoadingSpinner({
  size = 'sm',
  label,
  className,
}: {
  size?: keyof typeof SPINNER_SIZES;
  /** When set, the spinner is announced (role=status); otherwise it's decorative. */
  label?: string;
  className?: string;
}) {
  const icon = (
    <Loader2
      size={SPINNER_SIZES[size]}
      aria-hidden
      className={cx('animate-spin motion-reduce:animate-[spin_1.6s_linear_infinite]', className)}
    />
  );
  if (!label) return icon;
  return (
    <span role="status" className="inline-flex items-center">
      {icon}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * A kit button with a loading state: disabled (so it can't be double-submitted) and
 * aria-busy while `loading`, showing `loadingText` — e.g. "Sending code…".
 */
export function LoadingButton({
  loading = false,
  loadingText,
  children,
  variant = 'primary',
  size = 'md',
  block = false,
  className,
  disabled,
  type = 'button',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: ReactNode;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  block?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-disabled={disabled || loading || undefined}
      className={cx(appButton(variant, size, block), className)}
      {...rest}
    >
      {loading && <LoadingSpinner size="sm" />}
      {loading ? (loadingText ?? children) : children}
    </button>
  );
}

/** A slim "Updating…" note shown while previous results stay on screen during a refetch. */
export function RefreshIndicator({ active, label = 'Updating…', className }: { active: boolean; label?: string; className?: string }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cx(
        'inline-flex items-center gap-1.5 text-[13px] font-medium text-app-muted transition-opacity duration-150',
        active ? 'opacity-100' : 'pointer-events-none opacity-0',
        className,
      )}
    >
      {active && (
        <>
          <LoadingSpinner size="xs" /> {label}
        </>
      )}
    </span>
  );
}

// ---------------------------------------------------------------------------------
// Empty, error and offline states
// ---------------------------------------------------------------------------------

function StateIcon({ icon: Icon, tone = 'neutral' }: { icon: LucideIcon; tone?: 'neutral' | 'danger' | 'accent' }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex size-11 items-center justify-center rounded-xl border',
        tone === 'danger' && 'border-[#FEE4E2] bg-[#FEF3F2] text-[#B42318]',
        tone === 'accent' && 'border-[#DBE6FE] bg-app-accent-soft text-app-accent',
        tone === 'neutral' && 'border-app-border bg-white text-app-muted',
      )}
    >
      <Icon size={20} strokeWidth={1.75} />
    </span>
  );
}

/**
 * Contextual empty state: what's empty, why, and the next thing to do. Only render it
 * once data has loaded successfully — never while loading or after an error.
 */
export function EmptyState({
  icon = SearchX,
  title,
  description,
  action,
  secondaryAction,
  compact = false,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col items-center text-center', compact ? 'px-4 py-8' : 'px-6 py-14 sm:py-16', className)}>
      <StateIcon icon={icon} />
      <h2 className={cx('font-semibold text-app-ink', compact ? 'mt-3 text-[15px]' : 'mt-4 text-base')}>{title}</h2>
      {description && <p className="mt-1 max-w-sm text-sm leading-6 text-app-muted">{description}</p>}
      {(action || secondaryAction) && (
        <div className={cx('flex flex-wrap items-center justify-center gap-2', compact ? 'mt-4' : 'mt-5')}>
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

const KIND_ICON: Record<ErrorKind, LucideIcon> = {
  offline: WifiOff,
  timeout: Clock,
  network: CloudOff,
  unavailable: CloudOff,
  server: AlertCircle,
  session: LogIn,
  forbidden: Lock,
  notFound: SearchX,
  rateLimited: Clock,
  invalid: AlertCircle,
  unknown: AlertCircle,
};

function currentPath() {
  return typeof window === 'undefined' ? '/' : window.location.pathname + window.location.search;
}

/**
 * Error state for a failed load. Classifies the error and offers the recovery that fits:
 * Retry (which calls `onRetry` — a real refetch) for transient failures, Sign in for an
 * ended session, and a way out for 403/404. Override the 404/403 copy per page.
 */
export function ErrorState({
  error,
  onRetry,
  retrying = false,
  title,
  description,
  notFound,
  forbidden,
  exit = { href: '/', label: 'Browse homes' },
  compact = false,
  headingLevel = 2,
  className,
}: {
  error: unknown;
  onRetry?: () => unknown;
  retrying?: boolean;
  /** Overrides the title for transient failures, e.g. "Couldn’t load your chats". */
  title?: string;
  description?: string;
  notFound?: { title: string; description?: string };
  forbidden?: { title: string; description?: string };
  exit?: { href: string; label: string } | null;
  compact?: boolean;
  /** Use 1 when the error replaces the page's own content (and so its h1). */
  headingLevel?: 1 | 2;
  className?: string;
}) {
  const online = useOnlineStatus();
  let kind = classifyError(error);
  // A failed request while the browser reports no connection is an offline failure.
  if (!online && kind !== 'notFound' && kind !== 'forbidden') kind = 'offline';

  const copy = ERROR_COPY[kind];
  let heading = copy.title;
  let body = copy.body;
  if (kind === 'notFound' && notFound) {
    heading = notFound.title;
    body = notFound.description ?? body;
  } else if (kind === 'forbidden' && forbidden) {
    heading = forbidden.title;
    body = forbidden.description ?? body;
  } else if (kind !== 'offline' && kind !== 'session' && kind !== 'notFound' && kind !== 'forbidden') {
    if (title) heading = title;
    if (description) body = description;
  }

  const canRetry = !!onRetry && isRetryableKind(kind);
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  const tone = kind === 'notFound' || kind === 'forbidden' || kind === 'offline' ? 'neutral' : 'danger';

  return (
    <div
      role={kind === 'notFound' || kind === 'forbidden' ? undefined : 'alert'}
      className={cx('flex flex-col items-center text-center', compact ? 'px-4 py-8' : 'px-6 py-14 sm:py-16', className)}
    >
      <StateIcon icon={KIND_ICON[kind]} tone={tone} />
      <Heading className={cx('font-semibold text-app-ink', compact ? 'mt-3 text-[15px]' : 'mt-4 text-base')}>{heading}</Heading>
      <p className="mt-1 max-w-sm text-sm leading-6 text-app-muted">{body}</p>
      <div className={cx('flex flex-wrap items-center justify-center gap-2', compact ? 'mt-4' : 'mt-5')}>
        {kind === 'session' ? (
          <a href={`/sign-in?next=${encodeURIComponent(currentPath())}`} className={appButton('primary', compact ? 'sm' : 'md')}>
            Sign in again
          </a>
        ) : canRetry ? (
          <LoadingButton
            variant={kind === 'offline' ? 'outline' : 'primary'}
            size={compact ? 'sm' : 'md'}
            loading={retrying}
            loadingText="Trying again…"
            onClick={() => onRetry?.()}
          >
            <RotateCcw size={15} aria-hidden /> Try again
          </LoadingButton>
        ) : null}
        {exit && (kind === 'notFound' || kind === 'forbidden' || !canRetry) && kind !== 'session' && (
          <Link href={exit.href} className={appButton(canRetry ? 'outline' : 'primary', compact ? 'sm' : 'md')}>
            {exit.label}
          </Link>
        )}
      </div>
    </div>
  );
}

/** Confirmed-offline state: the browser reports no connection. Retries on reconnect. */
export function OfflineState({ onRetry, retrying, compact, className }: { onRetry?: () => unknown; retrying?: boolean; compact?: boolean; className?: string }) {
  const online = useOnlineStatus();
  useEffect(() => {
    if (online) onRetry?.();
    // Only on the offline → online transition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);
  return (
    <div role="status" className={cx('flex flex-col items-center text-center', compact ? 'px-4 py-8' : 'px-6 py-14', className)}>
      <StateIcon icon={WifiOff} />
      <h2 className="mt-4 text-base font-semibold text-app-ink">{ERROR_COPY.offline.title}</h2>
      <p className="mt-1 max-w-sm text-sm leading-6 text-app-muted">{ERROR_COPY.offline.body}</p>
      {onRetry && (
        <LoadingButton variant="outline" className="mt-5" loading={retrying} loadingText="Trying again…" onClick={() => onRetry()}>
          <RotateCcw size={15} aria-hidden /> Try again
        </LoadingButton>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------
// Inline alert (shadcn Alert analogue)
// ---------------------------------------------------------------------------------

const ALERT_TONES = {
  error: { box: 'border-[#FECDCA] bg-[#FEF3F2] text-[#912018]', icon: AlertCircle, iconCls: 'text-[#D92D20]' },
  warning: { box: 'border-[#FEDF89] bg-[#FFFAEB] text-[#93370D]', icon: AlertTriangle, iconCls: 'text-[#DC6803]' },
  info: { box: 'border-[#D1E0FF] bg-app-accent-soft text-[#1E3A8A]', icon: Info, iconCls: 'text-app-accent' },
  success: { box: 'border-[#ABEFC6] bg-[#ECFDF3] text-[#085D3A]', icon: CheckCircle2, iconCls: 'text-[#079455]' },
} as const;

export function InlineAlert({
  tone = 'error',
  title,
  children,
  action,
  onDismiss,
  className,
  id,
}: {
  tone?: keyof typeof ALERT_TONES;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
  id?: string;
}) {
  const t = ALERT_TONES[tone];
  const Icon = t.icon;
  return (
    <div
      id={id}
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('flex items-start gap-3 rounded-lg border px-3.5 py-3 text-sm leading-5', t.box, className)}
    >
      <Icon size={17} aria-hidden className={cx('mt-px shrink-0', t.iconCls)} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className={cx(!!title && 'mt-0.5', 'opacity-95')}>{children}</div>}
        {action && <div className="mt-2.5 flex flex-wrap gap-2">{action}</div>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-m-1 rounded-md p-1 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current">
          <X size={15} aria-hidden />
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------------

/** Neutral placeholder for a missing or failed property photo. Fills its (sized) parent. */
export function ImageFallback({ label, className, size = 'md' }: { label?: string; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx('absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-app-subtle text-[#98A2B3]', className)}
    >
      <Home size={size === 'sm' ? 16 : size === 'lg' ? 28 : 22} strokeWidth={1.6} aria-hidden />
      {label && size !== 'sm' && <span className="text-xs font-medium text-app-muted">{label}</span>}
    </span>
  );
}

/**
 * next/image with a fallback: if the photo fails to load (removed upload, CDN error,
 * offline), the neutral placeholder takes its place at the same size — no broken-image
 * icon, no layout shift. Use with `fill` inside an aspect-ratio box.
 */
export function SafeImage({ fallbackLabel, fallbackSize, ...props }: ImageProps & { fallbackLabel?: string; fallbackSize?: 'sm' | 'md' | 'lg' }) {
  const [failed, setFailed] = useState(false);
  const src = typeof props.src === 'string' ? props.src : '';
  useEffect(() => setFailed(false), [src]);
  if (failed || !props.src) return <ImageFallback label={fallbackLabel} size={fallbackSize} />;
  // eslint-disable-next-line jsx-a11y/alt-text
  return <Image {...props} onError={() => setFailed(true)} />;
}

// ---------------------------------------------------------------------------------
// Confirmation dialog (AlertDialog analogue) on the kit's AppDialog
// ---------------------------------------------------------------------------------

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  pending = false,
  error,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => unknown;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'destructive';
  pending?: boolean;
  /** A failure message; the dialog stays open so the action can be retried. */
  error?: string | null;
  children?: ReactNode;
}) {
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      dismissible={!pending}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={pending} className={appButton('outline')}>
            {cancelLabel}
          </button>
          <LoadingButton variant={tone === 'destructive' ? 'destructive' : 'primary'} loading={pending} loadingText={pendingLabel} onClick={() => onConfirm()}>
            {confirmLabel}
          </LoadingButton>
        </>
      }
    >
      {(children || error) && (
        <div className="space-y-3">
          {children}
          {error && <InlineAlert tone="error">{error}</InlineAlert>}
        </div>
      )}
    </AppDialog>
  );
}

// ---------------------------------------------------------------------------------
// Full-page states: 404, unexpected error, unavailable, access denied
// ---------------------------------------------------------------------------------

export function StatusPage({
  icon = SearchX,
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  icon?: LucideIcon;
  eyebrow?: string;
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex min-h-[60dvh] items-center justify-center px-6 py-16', className)}>
      <div className="flex max-w-md flex-col items-center text-center">
        <StateIcon icon={icon} />
        {eyebrow && <p className="mt-5 text-[13px] font-medium tabular-nums text-app-muted">{eyebrow}</p>}
        <h1 className={cx('text-balance text-2xl font-semibold tracking-[-0.02em] text-app-ink', eyebrow ? 'mt-1' : 'mt-5')}>{title}</h1>
        <p className="mt-2 text-[15px] leading-6 text-app-muted">{description}</p>
        {actions && <div className="mt-7 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
