'use client';

import { useCallback, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cx } from '@/components/ui';
import { useFocusTrap, useOverlayBehaviour } from '@/components/ui/overlay';

// Marketplace UI kit (web UI phase 1.1, 2026-12-22).
//
// Scoped to the signed-in marketplace and the auth screens. The legacy admin pages import
// `@/components/ui` and `@/components/ui/overlay`, so those stay untouched; this module
// only *reuses* their behaviour hooks (focus trap, Escape/scroll lock) and `cx`.
//
// Conventions (see the Phase 1.1 report for the references these were checked against):
//  - controls: 8px radius, 40px desktop height (44px where a phone tap target matters);
//  - cards and panels: 12px radius, 1px border, no resting shadow;
//  - type: 13–14px / 500 for controls, 14px / 400 body, 12–13px supporting text;
//  - focus: a 2px accent ring with a 2px offset on every interactive element;
//  - icons: Lucide at 16px in controls, 18–20px in navigation.

export { cx };

// ---------------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------------

const BUTTON_BASE =
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold outline-none transition-colors ' +
  'focus-visible:ring-2 focus-visible:ring-app-accent focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0';

const BUTTON_VARIANTS = {
  primary: 'bg-app-accent text-white hover:bg-app-accent-hover',
  secondary: 'bg-app-subtle text-app-ink hover:bg-[#E4E7EB]',
  outline: 'border border-app-border bg-white text-app-ink hover:border-[#D3D8DE] hover:bg-[#F8F9FA]',
  ghost: 'text-app-ink hover:bg-app-subtle',
  destructive: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] focus-visible:ring-[#DC2626]',
  'destructive-ghost': 'text-[#B42318] hover:bg-[#FEF3F2] focus-visible:ring-[#DC2626]',
  dark: 'bg-app-ink text-white hover:bg-black',
} as const;

const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-4 text-[15px]',
  lg: 'h-11 px-5 text-[15px]',
  icon: 'size-10',
  'icon-sm': 'size-8',
} as const;

export type AppButtonVariant = keyof typeof BUTTON_VARIANTS;
export type AppButtonSize = keyof typeof BUTTON_SIZES;

export function appButton(variant: AppButtonVariant = 'primary', size: AppButtonSize = 'md', block = false) {
  return cx(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], block && 'w-full');
}

export const AUTH_BUTTON = cx(BUTTON_BASE, BUTTON_VARIANTS.primary, 'h-12 w-full px-5 text-[15px]');

export function AppButton({
  variant = 'primary',
  size = 'md',
  block = false,
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: AppButtonVariant; size?: AppButtonSize; block?: boolean }) {
  return <button type={type} className={cx(appButton(variant, size, block), className)} {...rest} />;
}

// ---------------------------------------------------------------------------------
// Form controls
// ---------------------------------------------------------------------------------

/** 16px text on phones (prevents iOS zoom-on-focus), 14px from sm up. */
export const appInput =
  'h-10 w-full min-w-0 rounded-lg border border-app-border bg-white px-3 text-base text-app-ink outline-none transition-[border-color,box-shadow] sm:text-sm ' +
  'placeholder:text-[#6B7280] hover:border-[#D3D8DE] focus:border-app-accent focus:ring-[3px] focus:ring-app-accent/15 ' +
  'aria-[invalid=true]:border-[#DC2626] aria-[invalid=true]:ring-[#DC2626]/15 disabled:cursor-not-allowed disabled:opacity-60';

export const appLabel = 'block text-[13px] font-medium text-app-ink';

/** Auth screens follow the approved reference: 14px labels and a 48px primary button. */
export const AUTH_LABEL = 'block text-sm font-medium text-app-ink';
export const appHint = 'text-[13px] leading-5 text-app-muted';
export const appError = 'text-[13px] leading-5 text-[#B42318]';

// ---------------------------------------------------------------------------------
// Surfaces, badges, avatars, skeletons
// ---------------------------------------------------------------------------------

export const appCard = 'rounded-xl border border-app-border bg-white';

const BADGE_TONES = {
  neutral: 'bg-app-subtle text-app-muted',
  accent: 'bg-app-accent-soft text-app-accent-hover',
  success: 'bg-[#ECFDF3] text-[#067647]',
  warning: 'bg-[#FFFAEB] text-[#B54708]',
  danger: 'bg-[#FEF3F2] text-[#B42318]',
} as const;

export function AppBadge({ tone = 'neutral', children, className }: { tone?: keyof typeof BADGE_TONES; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex h-6 items-center gap-1 rounded-md px-2 text-xs font-medium [&_svg]:shrink-0', BADGE_TONES[tone], className)}>
      {children}
    </span>
  );
}

export function initialsOf(name: string | null | undefined) {
  const label = (name ?? '').trim();
  if (!label) return 'G';
  return label
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

const AVATAR_SIZES = { xs: 'size-7 text-[11px]', sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg', xl: 'size-16 text-xl' } as const;

/** One calm tone for every member: the initials carry identity, not a random colour. */
export function AppAvatar({ name, size = 'sm', className }: { name: string | null | undefined; size?: keyof typeof AVATAR_SIZES; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full bg-app-accent-soft font-semibold text-app-accent-hover ring-1 ring-inset ring-app-accent/10',
        AVATAR_SIZES[size],
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

export function AppSkeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cx('block animate-pulse rounded-md bg-app-subtle motion-reduce:animate-none', className)} />;
}

/** A small count bubble (unread messages/notifications). Hidden from AT: pair it with text. */
export function CountBadge({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-app-accent px-1 text-[10px] font-semibold tabular-nums leading-none text-white',
        className,
      )}
    >
      {n > 9 ? '9+' : n}
    </span>
  );
}

/** Visual tooltip for icon-only controls. The control itself carries the accessible name. */
export function Tooltip({ children, side = 'right' }: { children: ReactNode; side?: 'right' | 'bottom' }) {
  return (
    <span
      aria-hidden
      className={cx(
        'pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-app-ink px-2 py-1 text-xs font-medium text-white opacity-0 shadow-[0_4px_12px_-4px_rgba(17,24,39,0.35)] transition-opacity duration-150',
        'group-hover:opacity-100 group-hover:delay-150 group-focus-visible:opacity-100',
        side === 'right' ? 'left-full top-1/2 ml-2.5 -translate-y-1/2' : 'left-1/2 top-full mt-2 -translate-x-1/2',
      )}
    >
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------------
// Dialog: same behaviour as the shared Dialog (focus trap, Escape, scroll lock), restyled.
// ---------------------------------------------------------------------------------

export function AppDialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** false while an irreversible action is in flight. */
  dismissible?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const safeClose = useCallback(() => {
    if (dismissible) onClose();
  }, [dismissible, onClose]);
  useOverlayBehaviour(open, safeClose);
  useFocusTrap(panel, open);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#111827]/40 animate-[ghor-fade_140ms_ease-out] motion-reduce:animate-none sm:items-center sm:px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) safeClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className="ghor-app flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-app-border bg-white shadow-[0_24px_48px_-16px_rgba(17,24,39,0.28)] outline-none animate-[ghor-pop-in_160ms_ease-out] motion-reduce:animate-none sm:max-w-md sm:rounded-xl"
      >
        <div className="flex items-start gap-4 px-5 pb-1 pt-5 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[17px] font-semibold text-app-ink">
              {title}
            </h2>
            {description && (
              <div id={descId} className="mt-1 text-sm leading-6 text-app-muted">
                {description}
              </div>
            )}
          </div>
          {dismissible && (
            <button type="button" onClick={onClose} aria-label="Close" className={cx(appButton('ghost', 'icon-sm'), '-mr-1.5 -mt-1 text-app-muted')}>
              <X size={18} aria-hidden />
            </button>
          )}
        </div>
        {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3 sm:px-6">{children}</div>}
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-app-border px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
