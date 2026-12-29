'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Check, MapPin, Plus, ShieldCheck, X } from 'lucide-react';
import { listingsKeys, useGeocodePreview, usePopularLocalities } from '@/features/listings/hooks';
import { createListing, getListing, getMyListings, updateListing, type Listing, type ListingStatus, type PropertyType } from '@/features/listings/api';
import { useInstitutions } from '@/features/institutions/hooks';
import { useProfile } from '@/features/auth/hooks';
import type { Profile } from '@/features/auth/api';
import { suggestLocalities } from '@/features/listings/localities';
import { today } from '@/features/listings/browseState';
import { kindDescription, rentUnit } from '@/features/listings/propertyTypes';
import { PhotoUploader, usePhotoUploads } from '@/features/listings/components/PhotoUploader';
import { PropertyCard } from '@/features/listings/components/PropertyCard';
import { AmenityPicker, Field, InstitutionPicker, PgDetailsFields, RupeeInput, TypePicker, choiceClass, describedBy, errorId, inputClass } from '@/features/listings/components/ListingFormFields';
import { ListingPreview } from '@/features/listings/create/ListingPreview';
import { ListingOutcome } from '@/features/listings/create/ListingOutcome';
import {
  EMPTY_DRAFT,
  FIELD_IDS,
  MAX_PHOTOS,
  MIN_PHOTOS,
  RENT_MAX,
  RENT_MIN,
  SHARERS,
  STEPS,
  STEP_FIELDS,
  clearDraft,
  isBlank,
  pgStatesBathroom,
  readDraft,
  stepIndex,
  suggestedTitle,
  toListingInput,
  toPreviewListing,
  validate,
  writeDraft,
  type FieldKey,
  type ListingDraft,
  type SavedDraft,
  type StepId,
} from '@/features/listings/create/draft';
import { classifyError, friendlyError } from '@/lib/errors';
import { useAppToast } from '@/components/app/toast';
import { ConfirmationDialog, InlineAlert, LoadingButton } from '@/components/app/states';
import { ListingFormSkeleton } from '@/components/app/skeletons';
import { appButton, cx } from '@/components/app/ui';
import { formatRent } from '@/components/ui';

const LocationMap = dynamic(() => import('@/features/listings/components/LocationMap'), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-none" />,
});

// Create listing. Creating always makes a draft; submitting is a separate transition
// (draft → pending), and only GHOR's review publishes it. One short step at a time, each
// checked before moving on (root CLAUDE.md §11: under 3 minutes).
//
// The step lives in the URL (?step=photos), so the phone's Back button goes back a step.
// Everything typed is kept on this device as it's typed (features/listings/create/draft.ts).

const PROMPTS: Record<PropertyType, { label: string; start: string }[]> = {
  room: [
    { label: 'Who it suits', start: 'Suits: ' },
    { label: 'What’s shared', start: 'Shared: ' },
    { label: 'What’s nearby', start: 'Nearby: ' },
    { label: 'House rules', start: 'House rules: ' },
  ],
  flat: [
    { label: 'Rooms and size', start: 'Rooms: ' },
    { label: 'Floor', start: 'Floor: ' },
    { label: 'What’s nearby', start: 'Nearby: ' },
    { label: 'House rules', start: 'House rules: ' },
  ],
  pg: [
    { label: 'Who it suits', start: 'Suits: ' },
    { label: 'Meals', start: 'Meals: ' },
    { label: 'Gate timing', start: 'Gate timing: ' },
    { label: 'What’s nearby', start: 'Nearby: ' },
  ],
};
const TITLE_EXAMPLE: Record<PropertyType, string> = {
  room: 'e.g. Furnished single room with attached bath',
  flat: 'e.g. Sunny 2BHK flat on the second floor',
  pg: 'e.g. Women’s PG near Cotton University',
};
const PHOTO_TIPS: Record<PropertyType, string[]> = {
  room: ['Shoot in daylight, with the lights on', 'Stand in a corner so the whole room fits', 'Show the bathroom and any shared kitchen', 'Tidy up first, and leave out people and documents'],
  flat: ['Shoot in daylight, with the lights on', 'Show every room, the kitchen and bathrooms', 'Add the balcony, entrance and parking', 'Tidy up first, and leave out people and documents'],
  pg: ['Shoot in daylight, with the lights on', 'Show the beds as they are really shared', 'Add the bathroom, dining area and study space', 'Tidy up first, and leave out residents and documents'],
};

export default function NewListingPage() {
  const { data: profile } = useProfile();
  // The layout has loaded the profile before this renders.
  if (!profile) return <ListingFormSkeleton wizard />;
  return (
    <Suspense fallback={<ListingFormSkeleton wizard />}>
      <Wizard key={profile.id} profile={profile} />
    </Suspense>
  );
}

function Wizard({ profile }: { profile: Profile }) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useAppToast();
  const params = useSearchParams();

  const [saved] = useState(() => readDraft(profile.id));
  const [draft, setDraft] = useState<ListingDraft>(saved?.draft ?? EMPTY_DRAFT);
  const uploads = usePhotoUploads(MAX_PHOTOS, saved?.photos.map((url, i) => ({ id: `saved-${i}`, url })));
  const [restored, setRestored] = useState(!!saved);
  const [kept, setKept] = useState<boolean | null>(saved ? true : null);

  // The draft on GHOR, once there is one. Creating isn't idempotent, so every later save
  // updates it instead of making a second copy.
  const listingId = useRef(saved?.listingId);
  const unconfirmed = useRef(saved?.unconfirmed);
  const [checking, setChecking] = useState(!!saved?.listingId);

  const [saving, setSaving] = useState<null | 'draft' | 'submit'>(null);
  const busy = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState<FieldKey[]>([]);
  const [outcome, setOutcome] = useState<null | { id: string; status: ListingStatus }>(null);
  const [rentCleared, setRentCleared] = useState(false);
  const [ask, setAsk] = useState<null | 'exit' | 'restart' | 'draft'>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLTextAreaElement>(null);

  const set = (patch: Partial<ListingDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const touch = (f: FieldKey) => () => setTouched((t) => (t.includes(f) ? t : [...t, f]));

  // ---------------------------------------------------------------- steps
  const errors = useMemo(() => validate(draft), [draft]);
  const blocked = (id: StepId) => STEP_FIELDS[id].some((f) => errors[f]);
  const firstBlocked = STEPS.findIndex((s) => blocked(s.id));
  const reachable = firstBlocked === -1 ? STEPS.length - 1 : firstBlocked;
  const asked = stepIndex(params.get('step') ?? saved?.step ?? 'type');
  // A link or Back can't skip past a step that still needs an answer.
  const step = Math.min(Math.max(asked, 0), reachable);
  const current = STEPS[step]!.id;
  // Set when a step was opened from the preview, so one tap returns there.
  const [fromPreview, setFromPreview] = useState(false);
  const show = (f: FieldKey) => (touched.includes(f) ? (errors[f] ?? null) : null);

  const url = (id: StepId) => `${window.location.pathname}?step=${id}`;
  useEffect(() => {
    if (params.get('step') !== current) window.history.replaceState(null, '', url(current));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, to name the first entry
  }, []);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, [current]);

  function goTo(id: StepId) {
    setError(null);
    // Compared with the address, not `current`: a double tap must not add a second entry.
    if (id !== new URLSearchParams(window.location.search).get('step')) window.history.pushState({ ghorFrom: current }, '', url(id));
  }
  function back() {
    const previous = STEPS[step - 1]!.id;
    setError(null);
    setFromPreview(false);
    // Reuse the browser's own entry when it is the previous step, so its Back stays in line.
    if (window.history.state?.ghorFrom === previous) window.history.back();
    else window.history.replaceState(null, '', url(previous));
  }
  /** Shows what's missing on a step and puts the cursor there. */
  function flag(id: StepId) {
    setTouched((t) => [...new Set([...t, ...STEP_FIELDS[id]])]);
    const bad = STEP_FIELDS[id].find((f) => errors[f]);
    if (bad) setTimeout(() => document.getElementById(FIELD_IDS[bad])?.focus(), 50);
  }
  function next() {
    if (blocked(current)) return flag(current);
    if (fromPreview && firstBlocked === -1) {
      setFromPreview(false);
      return goTo('preview');
    }
    goTo(STEPS[step + 1]!.id);
  }
  function editFromPreview(id: StepId) {
    setFromPreview(true);
    goTo(id);
  }

  // ---------------------------------------------------------------- kept on this device
  const pendingPhotos = uploads.uploading + uploads.failed;
  const photoKey = uploads.doneUrls.join('|');
  const latest = useRef<{ on: boolean; saved: SavedDraft }>({ on: false, saved: { draft, photos: [], step: current } });
  latest.current = {
    on: !outcome && !isBlank(draft, uploads.doneUrls.length),
    saved: { draft, photos: uploads.doneUrls, step: current, listingId: listingId.current, unconfirmed: unconfirmed.current },
  };
  const keep = useCallback(() => {
    if (latest.current.on) setKept(writeDraft(profile.id, latest.current.saved));
  }, [profile.id]);
  useEffect(() => {
    const t = setTimeout(keep, 500);
    return () => clearTimeout(t);
  }, [keep, draft, photoKey, current]);
  // Leaving by any route (a link, a closed tab, a phone putting the browser away) keeps the
  // last few keystrokes too. Only photos still on their way can be lost, so only they warn.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && keep();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', keep);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', keep);
      keep();
    };
  }, [keep]);
  const atRisk = !outcome && (pendingPhotos > 0 || kept === false || saving != null);
  useEffect(() => {
    if (!atRisk) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [atRisk]);

  function reset() {
    clearDraft(profile.id);
    listingId.current = undefined;
    unconfirmed.current = undefined;
    latest.current.on = false;
    setDraft(EMPTY_DRAFT);
    uploads.seed([]);
    setTouched([]);
    setRestored(false);
    setKept(null);
    setError(null);
    setOutcome(null);
    setRentCleared(false);
    setFromPreview(false);
    window.history.replaceState(null, '', url('type'));
  }

  // The kept copy may be behind GHOR: submitted or deleted from another tab or device.
  useEffect(() => {
    const id = listingId.current;
    if (!id) return;
    let stale = false;
    getListing(id)
      .then((l) => {
        if (!stale && l.status !== 'draft' && l.status !== 'rejected') reset();
      })
      .catch((e: unknown) => {
        // Deleted there: what was typed is still here, and saves as a new draft.
        if (!stale && classifyError(e) === 'notFound') listingId.current = undefined;
      })
      .finally(() => !stale && setChecking(false));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the restored draft
  }, []);

  // ---------------------------------------------------------------- saving
  function fail(message: string) {
    setError(message);
    setTimeout(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }

  async function save(submit: boolean, withoutPending = false) {
    if (busy.current || checking) return;
    setError(null);
    if (firstBlocked !== -1) {
      const id = STEPS[firstBlocked]!.id;
      goTo(id);
      return flag(id);
    }
    if (submit && (pendingPhotos > 0 || uploads.doneUrls.length < MIN_PHOTOS)) {
      goTo('photos');
      return fail(
        uploads.uploading
          ? 'Some photos are still uploading. Wait a moment, then submit.'
          : uploads.configBlocked
            ? 'Your photos haven’t uploaded, so this can’t be submitted yet. You can save it as a draft.'
            : uploads.failed
              ? 'Some photos didn’t upload. Retry or remove them, then submit.'
              : `Add at least ${MIN_PHOTOS} photos to submit. You can save a draft with fewer.`,
      );
    }
    if (!submit && pendingPhotos > 0 && !withoutPending) return setAsk('draft');
    setAsk(null);
    busy.current = true;
    setSaving(submit ? 'submit' : 'draft');
    const input = toListingInput(draft, uploads.doneUrls);
    const done = (l: Pick<Listing, 'id' | 'status'>) => {
      clearDraft(profile.id);
      latest.current.on = false;
      listingId.current = l.id;
      setRestored(false);
      setOutcome({ id: l.id, status: l.status });
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    try {
      if (!listingId.current && unconfirmed.current) {
        // An earlier attempt got no answer. If it did reach GHOR, carry on with that draft.
        const mine = await getMyListings();
        listingId.current = mine.find((l) => l.status === 'draft' && l.title === input.title && l.rent === input.rent && l.locality === input.locality && l.propertyType === input.propertyType)?.id;
        unconfirmed.current = undefined;
      }
      if (listingId.current) {
        done(await updateListing(listingId.current, { ...input, ...(submit ? { status: 'pending' as const } : {}) }));
      } else {
        const created = await createListing(input).catch((e: unknown) => {
          if (['timeout', 'network', 'unavailable', 'server'].includes(classifyError(e))) unconfirmed.current = true;
          throw e;
        });
        listingId.current = created.id;
        latest.current.saved.listingId = created.id;
        keep();
        done(submit ? await updateListing(created.id, { status: 'pending' }) : created);
      }
    } catch (e: unknown) {
      const kind = classifyError(e);
      const id = listingId.current;
      // The answer may have been lost, or another tab got there first: ask GHOR.
      const now = id && submit ? await getListing(id).catch(() => null) : null;
      if (now?.status === 'pending') done(now);
      else if (id && kind === 'notFound') {
        listingId.current = undefined;
        fail('This draft was deleted somewhere else. Your details are still here. Try again to save them as a new listing.');
      } else {
        latest.current.saved = { ...latest.current.saved, listingId: id, unconfirmed: unconfirmed.current };
        keep();
        fail(
          id && submit
            ? `It’s saved as a draft, but wasn’t submitted. ${friendlyError(e, 'Please try again.')}`
            : friendlyError(e, 'We couldn’t save your listing. Your details are still here, so please try again.'),
        );
      }
    } finally {
      busy.current = false;
      setSaving(null);
      qc.invalidateQueries({ queryKey: listingsKeys.mine });
      if (listingId.current) qc.invalidateQueries({ queryKey: listingsKeys.detail(listingId.current) });
    }
  }

  function exit() {
    if (pendingPhotos > 0 || (kept === false && !isBlank(draft))) return setAsk('exit');
    leave();
  }
  function leave() {
    keep();
    if (latest.current.on && kept !== false) toast.info('Saved on this device', { description: 'Choose “List a property” here to carry on.' });
    router.push('/my-listings');
  }

  function addPrompt(start: string) {
    set({ description: draft.description.trim() ? `${draft.description.replace(/\s+$/, '')}\n${start}` : start });
    setTimeout(() => {
      const el = descRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });
  }

  function chooseType(propertyType: PropertyType) {
    // The same number means something else once rent is per person.
    if (draft.rent && draft.propertyType && (draft.propertyType === 'pg') !== (propertyType === 'pg')) {
      set({ propertyType, rent: '', deposit: '' });
      setTouched((t) => t.filter((f) => f !== 'rent' && f !== 'deposit'));
      setRentCleared(true);
    } else set({ propertyType });
  }

  // ---------------------------------------------------------------- view
  const { data: institutions } = useInstitutions('');
  const type = draft.propertyType ?? 'room';
  const isPg = draft.propertyType === 'pg';
  const rent = Number(draft.rent);
  const suggestion = suggestedTitle(draft);
  const canSave = firstBlocked === -1;
  const preview = toPreviewListing(
    draft,
    uploads.photos.map((p) => ({ id: p.id, url: p.url ?? p.previewUrl })),
    { id: profile.id, fullName: profile.fullName, phoneVerified: profile.phoneVerified, lastActiveAt: null, idVerificationStatus: profile.idVerificationStatus },
    (institutions ?? []).filter((i) => draft.institutionIds.includes(i.id)).map((institution) => ({ institution })),
  );
  const amenityCount = draft.amenities.filter((a) => !(pgStatesBathroom(draft) && a === 'attached_bath')).length;
  const photosNeeded = Math.max(0, MIN_PHOTOS - uploads.doneUrls.length);

  if (outcome) {
    return <ListingOutcome id={outcome.id} status={outcome.status} title={draft.title.trim()} photosNeeded={photosNeeded} onEdit={() => setOutcome(null)} onAnother={reset} />;
  }

  const shell = (title: string, lead: ReactNode, children: ReactNode) => (
    <div>
      <h1 ref={heading} tabIndex={-1} className="text-[26px] font-semibold leading-[1.2] tracking-[-0.02em] text-app-ink !outline-none sm:text-[30px]">
        {title}
      </h1>
      <p className="mt-2 text-base leading-6 text-app-muted">{lead}</p>
      <div className="mt-8 space-y-8">{children}</div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-36 pt-4 sm:px-6 md:px-10 md:pt-6">
      <div className="flex h-11 items-center justify-between gap-3">
        <button type="button" onClick={exit} disabled={!!saving} className="-ml-3 inline-flex h-11 items-center gap-2 rounded-full px-3 text-[15px] font-semibold text-app-ink outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink disabled:opacity-50">
          <X size={18} aria-hidden /> Exit
        </button>
        <p className={cx('flex items-center gap-1.5 text-sm', kept === false ? 'text-[#C13515]' : 'text-app-muted')}>
          {kept === true && (
            <>
              <Check size={15} aria-hidden /> Saved on this device
            </>
          )}
          {kept === false && 'This browser can’t keep your draft'}
        </p>
      </div>

      {/* Progress (phones and tablets; desktop has the list) */}
      <div className="mt-3 lg:hidden">
        <p className="text-sm text-app-muted">
          Step {step + 1} of {STEPS.length} · <span className="font-semibold text-app-ink">{STEPS[step]!.name}</span>
        </p>
        <div aria-hidden className="mt-2.5 flex gap-1.5">
          {STEPS.map((s, i) => (
            <span key={s.id} className={cx('h-1 flex-1 rounded-full transition-colors', i <= step ? 'bg-app-ink' : 'bg-app-border')} />
          ))}
        </div>
      </div>

      {restored && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl bg-app-subtle px-4 py-3 text-[15px] text-app-ink">
          <p>
            <strong className="font-semibold">Welcome back.</strong> We kept your unfinished listing
            {uploads.doneUrls.length ? ` and ${uploads.doneUrls.length} uploaded ${uploads.doneUrls.length === 1 ? 'photo' : 'photos'}` : ''}.
          </p>
          <span className="flex gap-5">
            <button type="button" onClick={() => setAsk('restart')} className="font-semibold underline underline-offset-4">
              Start over
            </button>
            <button type="button" onClick={() => setRestored(false)} aria-label="Dismiss" className="-m-1 p-1 text-app-muted hover:text-app-ink">
              <X size={18} aria-hidden />
            </button>
          </span>
        </div>
      )}

      <div className={cx('mt-8 lg:mt-10', current !== 'preview' && 'grid grid-cols-1 gap-12 lg:grid-cols-[200px_minmax(0,600px)] xl:grid-cols-[200px_minmax(0,600px)_minmax(0,220px)] xl:gap-14')}>
        {current !== 'preview' && (
          <nav aria-label="Listing steps" className="hidden lg:block">
            <ol className="sticky top-28 space-y-1">
              {STEPS.map((s, i) => {
                const open = i <= reachable;
                const answered = i < step || (open && i !== step && i < reachable && (s.id !== 'photos' || !photosNeeded));
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => goTo(s.id)}
                      disabled={!open}
                      aria-current={i === step ? 'step' : undefined}
                      className={cx(
                        'flex h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-ink',
                        i === step ? 'font-semibold text-app-ink' : open ? 'text-app-ink hover:bg-app-subtle' : 'text-app-muted',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cx(
                          'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                          i === step ? 'bg-app-ink text-white' : answered ? 'bg-app-subtle text-app-ink' : 'border border-app-border text-app-muted',
                        )}
                      >
                        {answered && i !== step ? <Check size={13} strokeWidth={3} /> : i + 1}
                      </span>
                      {s.name}
                      {answered && i !== step && <span className="sr-only"> (done)</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}

        <div className="min-w-0">
          <div ref={errorRef}>{error && <InlineAlert tone="error" className="mb-7">{error}</InlineAlert>}</div>

          {current === 'type' &&
            shell(
              'What are you renting out?',
              'We’ll ask only what fits. It takes about three minutes.',
              <div>
                <TypePicker value={draft.propertyType} onChange={chooseType} invalid={!!show('type')} />
                {show('type') && (
                  <p id={errorId('type')} role="alert" className="mt-3 text-sm text-[#C13515]">
                    {show('type')}
                  </p>
                )}
              </div>,
            )}

          {current === 'location' &&
            shell(
              isPg ? 'Where is the PG?' : `Where is the ${type}?`,
              'Renters search by locality. They see an approximate area, never your exact address.',
              <>
                <LocalityInput value={draft.locality} onChange={(locality) => set({ locality })} error={show('locality')} onDone={touch('locality')} />
                <AreaPreview locality={draft.locality} />
                <InstitutionPicker institutions={institutions} value={draft.institutionIds} onToggle={(id) => set({ institutionIds: flip(draft.institutionIds, id) })} />
              </>,
            )}

          {current === 'details' &&
            shell(
              isPg ? 'Tell renters about the PG' : `Tell renters about the ${type}`,
              isPg ? 'The basics renters compare, then a title.' : 'A clear title helps the right people find it.',
              <>
                {isPg && <PgDetailsFields value={draft.pg} onChange={(pg) => set({ pg })} bedsError={errors.beds} />}
                <Field label="Title" htmlFor="title" error={show('title')} hint={type === 'flat' ? 'Mention the size, like 1BHK or 2BHK.' : 'Say what it is and one thing renters care about.'}>
                  <input
                    id="title"
                    value={draft.title}
                    maxLength={120}
                    autoComplete="off"
                    onChange={(e) => set({ title: e.target.value })}
                    onBlur={() => draft.title && touch('title')()}
                    placeholder={TITLE_EXAMPLE[type]}
                    aria-invalid={!!show('title') || undefined}
                    aria-describedby={describedBy('title')}
                    className={inputClass}
                  />
                  {suggestion && !draft.title.trim() && (
                    <button type="button" onClick={() => set({ title: suggestion })} className="mt-3 text-left text-[15px] text-app-muted">
                      Or use <span className="font-semibold text-app-ink underline underline-offset-4">“{suggestion}”</span>
                    </button>
                  )}
                  {draft.title.length > 90 && <p className="mt-2 text-right text-xs text-app-muted">{draft.title.length}/120</p>}
                </Field>
                <Field label="Available from" htmlFor="available" optional error={show('availableFrom')} hint="Leave it empty if you’re not sure yet.">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button type="button" aria-pressed={draft.availableFrom === today()} onClick={() => set({ availableFrom: draft.availableFrom === today() ? '' : today() })} className={choiceClass(draft.availableFrom === today())}>
                      Today
                    </button>
                    <input
                      id="available"
                      type="date"
                      value={draft.availableFrom}
                      min={today()}
                      onChange={(e) => set({ availableFrom: e.target.value })}
                      onBlur={touch('availableFrom')}
                      aria-invalid={!!show('availableFrom') || undefined}
                      aria-describedby={describedBy('available')}
                      className={cx(inputClass, '!w-auto min-w-[180px] !py-2.5')}
                    />
                  </div>
                </Field>
                <Field label="Description" htmlFor="desc" optional hint="A few honest lines. Tap a prompt to start one.">
                  <div className="mb-3 flex flex-wrap gap-2">
                    {PROMPTS[type]
                      .filter((p) => !draft.description.includes(p.start.trim()))
                      .map((p) => (
                        <button key={p.label} type="button" onClick={() => addPrompt(p.start)} className={cx(choiceClass(false), '!h-10 !gap-1.5 !px-3.5 !text-sm')}>
                          <Plus size={15} aria-hidden /> {p.label}
                        </button>
                      ))}
                  </div>
                  <textarea ref={descRef} id="desc" rows={6} maxLength={4000} value={draft.description} onChange={(e) => set({ description: e.target.value })} aria-describedby={describedBy('desc')} className={cx(inputClass, 'resize-y leading-6')} />
                  {draft.description.length > 3500 && <p className="mt-2 text-right text-xs text-app-muted">{draft.description.length}/4000</p>}
                </Field>
              </>,
            )}

          {current === 'price' &&
            shell(
              isPg ? 'What does one person pay?' : 'Set your rent',
              isPg ? 'PG rent on GHOR is always per person, per month.' : `The monthly rent for the whole ${type}. GHOR takes no commission.`,
              <>
                {rentCleared && !draft.rent && (
                  <InlineAlert tone="info" title="Enter the rent again">
                    {isPg ? 'You changed this to a PG, so rent is now for one person.' : `You changed this to a ${type}, so rent is now for the whole ${type}.`}
                  </InlineAlert>
                )}
                <Field label={isPg ? 'Monthly rent per person' : 'Monthly rent'} htmlFor="rent" error={show('rent')} hint={`Between ${formatRent(RENT_MIN)} and ${formatRent(RENT_MAX)}`}>
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <RupeeInput id="rent" value={draft.rent} onChange={(v) => set({ rent: v })} onBlur={() => draft.rent && touch('rent')()} placeholder={isPg ? '5,500' : type === 'flat' ? '15,000' : '7,000'} invalid={!!show('rent')} />
                    </div>
                    <span className="shrink-0 text-[15px] text-app-muted">{rentUnit(type)}</span>
                  </div>
                  {isPg && draft.pg.sharing && draft.pg.sharing !== 'single' && !errors.rent && (
                    <p className="mt-3 text-sm text-app-muted">
                      {draft.pg.sharing === 'double' ? 'Two' : 'Three'} people sharing pay {formatRent(rent * SHARERS[draft.pg.sharing])} between them. If you typed the rent for the whole room, enter one person’s share instead.
                    </p>
                  )}
                </Field>
                <Field label="Security deposit" htmlFor="deposit" optional error={show('deposit')} hint={isPg ? 'The refundable amount one person pays before moving in.' : 'The refundable amount paid before moving in.'}>
                  {!errors.rent && (
                    <div className="mb-3 flex flex-wrap gap-2">
                      {[1, 2].map((m) => {
                        const on = draft.deposit === String(rent * m);
                        return (
                          <button key={m} type="button" aria-pressed={on} onClick={() => set({ deposit: on ? '' : String(rent * m) })} className={choiceClass(on)}>
                            {m === 1 ? '1 month' : `${m} months`} · {formatRent(rent * m)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <RupeeInput id="deposit" value={draft.deposit} onChange={(v) => set({ deposit: v })} onBlur={touch('deposit')} placeholder="No deposit stated" invalid={!!show('deposit')} />
                </Field>
              </>,
            )}

          {current === 'amenities' &&
            shell(
              isPg ? 'What do residents get?' : 'What’s included?',
              'Choose only what’s really there. Renters filter by these.',
              <>
                <AmenityPicker value={draft.amenities} onToggle={(k) => set({ amenities: flip(draft.amenities, k) })} hidden={pgStatesBathroom(draft) ? ['attached_bath'] : []} />
                <p className="text-sm text-app-muted">None of these? Just continue.{pgStatesBathroom(draft) && ' You’ve already answered for the bathroom.'}</p>
              </>,
            )}

          {current === 'photos' &&
            shell(
              'Add photos',
              `You need at least ${MIN_PHOTOS} to submit. You can come back and add them later.`,
              <PhotoUploader uploads={uploads} min={MIN_PHOTOS} max={MAX_PHOTOS} tips={PHOTO_TIPS[type]} />,
            )}

          {current === 'preview' && (
            <div>
              <h1 ref={heading} tabIndex={-1} className="text-[26px] font-semibold leading-[1.2] tracking-[-0.02em] text-app-ink !outline-none sm:text-[30px]">
                Check your listing
              </h1>
              <p className="mt-2 max-w-2xl text-base leading-6 text-app-muted">It isn’t published yet. When you submit it, GHOR reviews it before renters can see it.</p>

              <dl className="mt-7 divide-y divide-app-border-soft rounded-2xl border border-app-border px-5 sm:grid sm:grid-cols-2 sm:gap-x-12 sm:divide-y-0 sm:py-2">
                <Row label="Property" value={kindDescription(type)} onEdit={() => editFromPreview('type')} />
                <Row label="Location" value={`${draft.locality.trim()}, Guwahati`} onEdit={() => editFromPreview('location')} />
                <Row label="Details" value={draft.description.trim() ? 'Title and description' : 'Title only, no description'} onEdit={() => editFromPreview('details')} />
                <Row label="Rent and deposit" value={`${formatRent(rent)} ${rentUnit(type)}${draft.deposit ? `, deposit ${formatRent(Number(draft.deposit))}` : ''}`} onEdit={() => editFromPreview('price')} />
                <Row label="Amenities" value={amenityCount ? `${amenityCount} selected` : 'None selected'} onEdit={() => editFromPreview('amenities')} />
                <Row
                  label="Photos"
                  warn={photosNeeded > 0 || pendingPhotos > 0}
                  value={
                    uploads.uploading
                      ? `${uploads.uploading} still uploading`
                      : uploads.failed
                        ? `${uploads.failed} not uploaded`
                        : photosNeeded
                          ? `Add ${photosNeeded} more to submit`
                          : `${uploads.doneUrls.length} added`
                  }
                  onEdit={() => editFromPreview('photos')}
                />
              </dl>

              <div className="mt-10 border-t border-app-border-soft pt-8">
                <p className="mb-6 text-sm text-app-muted">
                  <strong className="font-semibold text-app-ink">Renter’s view.</strong> Reviews, your profile and safety tips appear below this on the real page.
                </p>
                <ListingPreview listing={preview} />
              </div>
            </div>
          )}

        </div>

        {/* The card renters will see in search, once there's enough to draw it. */}
        {(current === 'price' || current === 'amenities' || current === 'photos') && !errors.title && (
          <aside aria-label="How it looks in search" className="hidden xl:block">
            <div className="sticky top-28">
              <p className="mb-3 text-sm font-semibold text-app-ink">In search</p>
              <div inert>
                <PropertyCard listing={preview} sizes="220px" />
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* ------------------------------------------------ Action bar */}
      <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-40 border-t border-app-border-soft bg-white">
        <div className="mx-auto flex max-w-[1180px] items-center gap-3 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 md:px-10">
          {step > 0 && (
            <button type="button" onClick={back} disabled={!!saving} className="-ml-2 inline-flex h-12 items-center gap-2 rounded-lg px-2 text-[15px] font-semibold text-app-ink outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink disabled:opacity-50">
              <ArrowLeft size={18} aria-hidden /> Back
            </button>
          )}
          <div className="ml-auto flex items-center gap-2.5">
            {canSave && step >= stepIndex('amenities') && (
              <LoadingButton variant="outline" size="lg" onClick={() => save(false)} loading={saving === 'draft'} loadingText="Saving…" disabled={!!saving || checking} className="!h-12 !px-4 max-[359px]:!px-3 sm:!px-5">
                Save draft
              </LoadingButton>
            )}
            {current === 'preview' ? (
              <LoadingButton variant="primary" size="lg" onClick={() => save(true)} loading={saving === 'submit'} loadingText="Submitting…" disabled={!!saving || checking} className="!h-12 !px-4 sm:!px-6">
                <span>
                  Submit<span className="max-[359px]:hidden"> for review</span>
                </span>
              </LoadingButton>
            ) : (
              <button type="button" onClick={next} disabled={!!saving} className={cx(appButton('dark', 'lg'), '!h-12 !px-6 max-[359px]:!px-4')}>
                {fromPreview ? 'Done' : 'Continue'}
              </button>
            )}
          </div>
        </div>
      </div>

      <ConfirmationDialog
        open={ask === 'exit'}
        onClose={() => setAsk(null)}
        onConfirm={leave}
        tone="destructive"
        title={kept === false ? 'Leave without saving?' : 'Leave without your new photos?'}
        description={
          kept === false
            ? 'This browser can’t keep your draft, so what you’ve entered will be lost.'
            : `${pendingPhotos === 1 ? 'One photo hasn’t' : `${pendingPhotos} photos haven’t`} uploaded and won’t be kept. Everything else is saved on this device.`
        }
        cancelLabel="Stay here"
        confirmLabel="Leave"
      />
      <ConfirmationDialog
        open={ask === 'draft'}
        onClose={() => setAsk(null)}
        onConfirm={() => save(false, true)}
        title={`Save without ${pendingPhotos === 1 ? 'one photo' : `${pendingPhotos} photos`}?`}
        description={`${pendingPhotos === 1 ? 'It hasn’t' : 'They haven’t'} uploaded, so ${pendingPhotos === 1 ? 'it' : 'they'} can’t be saved with the draft. You can add ${pendingPhotos === 1 ? 'it' : 'them'} again later.`}
        cancelLabel="Not yet"
        confirmLabel="Save draft"
      />
      <ConfirmationDialog
        open={ask === 'restart'}
        onClose={() => setAsk(null)}
        onConfirm={() => {
          reset();
          setAsk(null);
        }}
        tone="destructive"
        title="Start over?"
        description={listingId.current ? 'This clears the form. The draft in My listings stays as it was last saved.' : 'This clears everything you’ve entered here.'}
        cancelLabel="Keep it"
        confirmLabel="Start over"
      />
    </div>
  );
}

function Row({ label, value, warn = false, onEdit }: { label: string; value: string; warn?: boolean; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-4 py-3.5">
      <div className="min-w-0 flex-1">
        <dt className="text-sm text-app-muted">{label}</dt>
        <dd className={cx('flex items-center gap-1.5 truncate text-[15px] font-semibold', warn ? 'text-[#B54708]' : 'text-app-ink')}>
          {warn && <AlertTriangle size={15} className="shrink-0" aria-hidden />} <span className="truncate">{value}</span>
        </dd>
      </div>
      <button type="button" onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`} className="-mr-2 h-10 shrink-0 rounded-lg px-2 text-[15px] font-semibold text-app-ink underline underline-offset-4 outline-none hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink">
        Edit
      </button>
    </div>
  );
}

function LocalityInput({ value, onChange, error, onDone }: { value: string; onChange: (v: string) => void; error: string | null; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const { data: popular } = usePopularLocalities();
  const options = useMemo(() => {
    const typed = value.trim().toLowerCase();
    // Nothing typed yet: the areas with homes are a good start.
    if (!typed) return (popular ?? []).slice(0, 6).map((p) => p.locality);
    const live = (popular ?? []).map((p) => p.locality).filter((l) => l.toLowerCase().includes(typed));
    const all = Array.from(new Set([...suggestLocalities(value), ...live])).slice(0, 6);
    return all.length === 1 && all[0]!.toLowerCase() === typed ? [] : all;
  }, [value, popular]);
  const showing = open && options.length > 0;
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setCursor(-1);
  };

  return (
    <Field label="Locality" htmlFor="locality" error={error} hint="The area name people use, in Guwahati. Leave out your house number.">
      <div className="relative">
        <MapPin size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-app-ink" aria-hidden />
        <input
          id="locality"
          value={value}
          maxLength={100}
          autoComplete="off"
          role="combobox"
          aria-expanded={showing}
          aria-controls="locality-list"
          aria-autocomplete="list"
          aria-activedescendant={showing && cursor >= 0 ? `locality-${cursor}` : undefined}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setCursor(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            if (value) onDone();
          }}
          onKeyDown={(e) => {
            if (!showing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setCursor((c) => (e.key === 'ArrowDown' ? (c + 1) % options.length : c <= 0 ? options.length - 1 : c - 1));
            } else if (e.key === 'Enter' && cursor >= 0) {
              e.preventDefault();
              pick(options[cursor]!);
            } else if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="Start typing, e.g. Six Mile"
          aria-invalid={!!error || undefined}
          aria-describedby={describedBy('locality')}
          className={cx(inputClass, '!pl-11')}
        />
        {showing && (
          <ul id="locality-list" role="listbox" aria-label="Localities" className="absolute inset-x-0 top-[calc(100%+8px)] z-20 overflow-hidden rounded-2xl bg-white py-2 shadow-pop ring-1 ring-black/[0.04]">
            {options.map((s, i) => (
              <li
                key={s}
                id={`locality-${i}`}
                role="option"
                aria-selected={cursor === i}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setCursor(i)}
                onClick={() => pick(s)}
                className={cx('flex cursor-pointer items-center gap-3 px-4 py-3 text-[15px] text-app-ink', cursor === i && 'bg-app-subtle')}
              >
                <MapPin size={16} className="shrink-0 text-app-muted" aria-hidden /> {s}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Field>
  );
}

// Asks apps/api's geocoder (the same one saving uses) where this locality lands, and
// shows the ~400m area renters will see. Debounced so it doesn't fire per keystroke.
function AreaPreview({ locality }: { locality: string }) {
  const [settled, setSettled] = useState(locality);
  useEffect(() => {
    const t = setTimeout(() => setSettled(locality), 700);
    return () => clearTimeout(t);
  }, [locality]);
  const { data: point, isFetching, isError } = useGeocodePreview(settled);
  const ready = settled.trim().length >= 3;

  return (
    <div>
      <div className="relative isolate h-52 overflow-hidden rounded-2xl bg-app-subtle sm:h-60">
        {ready && point ? (
          <LocationMap key={`${point.latitude},${point.longitude}`} lat={point.latitude} lng={point.longitude} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-app-muted">
            <MapPin size={24} strokeWidth={1.5} aria-hidden />
            {!ready
              ? 'The area renters will see appears here.'
              : isFetching
                ? 'Finding the area…'
                : isError
                  ? 'We couldn’t check the map just now. You can carry on; this is only a preview.'
                  : `We couldn’t place “${settled.trim()}” on the map.`}
          </div>
        )}
      </div>
      <p className="mt-3 flex items-start gap-2 text-sm text-app-muted">
        <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden />
        {ready && !isFetching && point === null
          ? 'Your listing still appears in search. A more common spelling may put it on the map too.'
          : 'An approximate area, not your address. Share the address in chat when you arrange a visit.'}
      </p>
    </div>
  );
}
