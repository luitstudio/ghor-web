'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CloudOff,
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import { MAX_SOURCE_BYTES, UploadError, configProblemMessage, uploadImageWithProgress, type UploadErrorKind } from '@/lib/cloudinary';
import { useAppToast } from '@/components/app/toast';
import { InlineAlert } from '@/components/app/states';
import { getUploadSignature } from '../api';
import { useUploadsAvailable } from '../hooks';
import { appButton, cx } from '@/components/app/ui';

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'error';
export type PhotoItem = {
  id: string;
  /** Absent for photos that were already saved on the listing (Edit). */
  file?: File;
  previewUrl: string;
  status: UploadStatus;
  progress: number;
  url?: string;
  error?: string;
  kind?: UploadErrorKind;
};

const CONCURRENCY = 2;

// Mirrors apps/api's signed upload (ALLOWED_FORMATS = jpg,jpeg,png,webp,heic,heif):
// Cloudinary refuses anything else, so it's caught here before any upload starts.
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const ACCEPTED_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif';

export type PhotoRejection = { name: string; reason: 'type' | 'size' | 'limit' | 'duplicate' };

/** Accept by MIME type, or by extension when the browser reports none (HEIC on Windows). */
function isAcceptedFile(f: File) {
  return ACCEPTED_TYPES.includes(f.type.toLowerCase()) || (!f.type && ACCEPTED_EXT.test(f.name)) || (f.type === 'application/octet-stream' && ACCEPTED_EXT.test(f.name));
}

// Owns the photo list for Create and Edit listing. Photos upload as soon as they're added
// (signed direct uploads — see lib/cloudinary.ts) — not all at once at submit, which is
// where "Image upload failed" used to appear with no way to see which photo, why, or to
// retry it. `initial` seeds already-saved photos (Edit), in their saved order.
export function usePhotoUploads(max: number, initial?: { id: string; url: string }[]) {
  const [photos, setPhotos] = useState<PhotoItem[]>(() =>
    (initial ?? []).map((p) => ({ id: p.id, previewUrl: p.url, url: p.url, status: 'done' as const, progress: 1 })),
  );
  const inFlight = useRef(new Set<string>());
  const aborts = useRef(new Map<string, AbortController>());

  const patch = (id: string, p: Partial<PhotoItem>) =>
    setPhotos((prev) => prev.map((x) => (x.id === id ? { ...x, ...p } : x)));

  // Simple queue: whenever the list changes, start queued uploads up to CONCURRENCY.
  useEffect(() => {
    const running = photos.filter((p) => p.status === 'uploading').length;
    const next = photos.filter((p) => p.status === 'queued' && !inFlight.current.has(p.id)).slice(0, Math.max(0, CONCURRENCY - running));
    next.forEach((p) => {
      if (!p.file) return;
      const file = p.file;
      inFlight.current.add(p.id);
      const ctrl = new AbortController();
      aborts.current.set(p.id, ctrl);
      patch(p.id, { status: 'uploading', progress: 0, error: undefined });
      uploadImageWithProgress(file, getUploadSignature, (f) => patch(p.id, { progress: f }), ctrl.signal)
        .then((url) => patch(p.id, { status: 'done', progress: 1, url }))
        .catch((e: unknown) => {
          if (ctrl.signal.aborted) return;
          patch(p.id, {
            status: 'error',
            error: e instanceof Error ? e.message : 'Upload failed',
            kind: e instanceof UploadError ? e.kind : 'network',
          });
        })
        .finally(() => {
          inFlight.current.delete(p.id);
          aborts.current.delete(p.id);
        });
    });
  }, [photos]);

  const latest = useRef(photos);
  latest.current = photos;
  // Preview URLs live until the page goes, so a removed photo can be put back.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const [urls, uploads] = [previews.current, aborts.current];
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      uploads.forEach((c) => c.abort());
    };
  }, []);

  // Files that were not added, and why — reported to the owner instead of silently dropped
  // (phase 1.2 fix: a PDF or a 30 MB photo used to vanish without a word).
  const [rejections, setRejections] = useState<PhotoRejection[]>([]);

  const add = useCallback(
    (list: FileList | File[]) => {
      const all = Array.from(list);
      const rejected: PhotoRejection[] = [];
      const valid = all.filter((f) => {
        if (!isAcceptedFile(f)) return void rejected.push({ name: f.name, reason: 'type' }), false;
        if (f.size > MAX_SOURCE_BYTES) return void rejected.push({ name: f.name, reason: 'size' }), false;
        if (latest.current.some(({ file: x }) => x && x.name === f.name && x.size === f.size && x.lastModified === f.lastModified)) {
          return void rejected.push({ name: f.name, reason: 'duplicate' }), false;
        }
        return true;
      });
      const room = Math.max(0, max - latest.current.length);
      const files = valid.slice(0, room);
      valid.slice(room).forEach((f) => rejected.push({ name: f.name, reason: 'limit' }));
      setRejections(rejected);
      if (files.length) {
        const added = files.map((file) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          status: 'queued' as const,
          progress: 0,
        }));
        added.forEach((p) => previews.current.add(p.previewUrl));
        setPhotos((prev) => [...prev, ...added]);
      }
      return files.length;
    },
    [max],
  );

  /** Removes a photo and returns a function that puts it back where it was. */
  const remove = (id: string) => {
    const at = latest.current.findIndex((p) => p.id === id);
    const item = latest.current[at];
    aborts.current.get(id)?.abort();
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    return () => {
      if (!item) return;
      // A new id: the cancelled upload may still be settling under the old one.
      const back: PhotoItem = item.status === 'done' || item.status === 'error' ? item : { ...item, id: `${item.id}-again`, status: 'queued', progress: 0 };
      setPhotos((prev) => (prev.length >= max || prev.some((p) => p.id === back.id) ? prev : [...prev.slice(0, at), back, ...prev.slice(at)]));
    };
  };
  // Replace the whole list with already-uploaded photos (restoring an autosaved draft).
  const seed = (urls: string[]) =>
    setPhotos(urls.map((url, i) => ({ id: `saved-${i}-${url.slice(-12)}`, previewUrl: url, url, status: 'done' as const, progress: 1 })));
  const retry = (id: string) => patch(id, { status: 'queued', progress: 0, error: undefined });
  const retryAll = () => setPhotos((prev) => prev.map((p) => (p.status === 'error' && p.kind !== 'file' ? { ...p, status: 'queued' as const, progress: 0, error: undefined, kind: undefined } : p)));
  const move = (from: number, to: number) =>
    setPhotos((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item!);
      return next;
    });

  return {
    photos,
    rejections,
    clearRejections: () => setRejections([]),
    add,
    remove,
    retry,
    retryAll,
    seed,
    move,
    makeCover: (i: number) => move(i, 0),
    uploading: photos.filter((p) => p.status === 'queued' || p.status === 'uploading').length,
    failed: photos.filter((p) => p.status === 'error').length,
    configBlocked: photos.some((p) => p.status === 'error' && p.kind === 'config'),
    doneUrls: photos.filter((p) => p.status === 'done' && p.url).map((p) => p.url!),
  };
}

export type PhotoUploads = ReturnType<typeof usePhotoUploads>;

const PHOTO_TIPS = ['Shoot in daylight, with the lights on', 'Stand in a corner so the whole room fits', 'Show the bed, bathroom and kitchen if included', 'Tidy up first, and leave out people and documents'];
const TOOL =
  'inline-flex size-10 items-center justify-center rounded-full text-app-ink outline-none transition-colors hover:bg-app-subtle focus-visible:ring-2 focus-visible:ring-app-ink disabled:pointer-events-none disabled:text-[#C8C8C8]';

export function PhotoUploader({ uploads, min, max, tips = PHOTO_TIPS }: { uploads: PhotoUploads; min: number; max: number; tips?: string[] }) {
  const { photos, add, remove, retry, retryAll, move, makeCover, uploading, failed, rejections, clearRejections } = uploads;
  const toast = useAppToast();
  // One toast when a photo fails for a reason the owner can act on (connection, server),
  // updated in place. Configuration problems have their own notice.
  const retryable = photos.filter((p) => p.status === 'error' && (p.kind === 'network' || p.kind === 'server')).length;
  const lastFailures = useRef(0);
  useEffect(() => {
    if (retryable > lastFailures.current) {
      toast.error(retryable === 1 ? 'A photo didn’t upload' : `${retryable} photos didn’t upload`, {
        id: 'photo-upload',
        description: 'Retry or remove it below. Your other details are safe.',
      });
    }
    lastFailures.current = retryable;
  }, [retryable, toast]);
  const input = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [moved, setMoved] = useState('');
  // Checked before any upload (a signature request uploads nothing), and also inferred
  // from a failed upload. Either way the notice names the service, not the photo.
  const { unavailable, checking, recheck } = useUploadsAvailable();
  const configProblem = unavailable || uploads.configBlocked ? configProblemMessage() : null;
  const done = photos.length - uploading - failed;
  // One copy of each distinct error, under the grid; the tiles themselves stay short.
  const errorMessages = Array.from(new Set(photos.filter((p) => p.status === 'error' && p.error && p.kind !== 'config').map((p) => p.error!)));
  const ready = done >= min;
  const full = photos.length >= max;

  const place = (from: number, to: number) => {
    move(from, to);
    setMoved(to === 0 ? 'Photo is now the cover' : `Photo moved to position ${to + 1}`);
  };
  const removeWithUndo = (id: string) => {
    const undo = remove(id);
    toast.info('Photo removed', { id: `photo-${id}`, action: { label: 'Undo', onClick: undo } });
  };

  return (
    <div className="space-y-6">
      {configProblem && (
        <InlineAlert tone="warning" title="Photos can’t be uploaded right now">
          <p>{configProblem}</p>
          <button
            type="button"
            disabled={checking}
            onClick={async () => {
              if (await recheck()) retryAll();
            }}
            className="mt-2 font-semibold underline underline-offset-4 disabled:opacity-60"
          >
            {checking ? 'Checking…' : 'Check again'}
          </button>
        </InlineAlert>
      )}

      {/* Drop zone: big when empty, a compact bar once photos exist. */}
      <div
        onDragOver={(e) => {
          if (dragIndex != null) return;
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          if (dragIndex != null) return;
          e.preventDefault();
          setDragOver(false);
          add(e.dataTransfer.files);
        }}
        className={cx(
          'rounded-2xl border border-dashed transition-colors',
          photos.length ? 'flex items-center justify-between gap-3 p-4 text-left' : 'px-6 py-12 text-center sm:py-16',
          dragOver ? 'border-app-ink bg-app-subtle' : 'border-[#B0B0B0] bg-white',
        )}
      >
        {photos.length ? (
          <>
            <p className={cx('flex min-w-0 items-start gap-2 text-[15px] font-semibold text-app-ink')} role="status">
              {ready && <Check size={18} strokeWidth={2.5} className="mt-0.5 shrink-0 text-[#067647]" aria-hidden />}
              <span>
                {ready ? `${done} of up to ${max} photos added` : `${done} added, ${min - done} more needed`}
                {(uploading > 0 || failed > 0) && (
                  <span className="block text-sm font-normal text-app-muted">
                    {[uploading ? `${uploading} uploading` : '', failed ? `${failed} not uploaded` : ''].filter(Boolean).join(', ')}
                  </span>
                )}
              </span>
            </p>
            <button type="button" onClick={() => input.current?.click()} disabled={full} className={cx(appButton('outline', 'lg'), '!border-app-ink')}>
              <ImagePlus size={17} aria-hidden /> Add more
            </button>
          </>
        ) : (
          <>
            <Camera size={40} strokeWidth={1.25} className="mx-auto text-app-ink" aria-hidden />
            <p className="mt-4 text-lg font-semibold text-app-ink">Add at least {min} photos</p>
            <p className="mt-1 text-sm text-app-muted">
              <span className="max-sm:hidden">Drag them here, or choose from your computer. </span>JPG, PNG, WebP or HEIC, up to 20 MB each.
            </p>
            <button type="button" onClick={() => input.current?.click()} className={cx(appButton('dark', 'lg'), 'mt-6 !h-12 !px-6')}>
              <ImagePlus size={18} aria-hidden /> Choose photos
            </button>
          </>
        )}
        <input
          ref={input}
          type="file"
          accept={PHOTO_ACCEPT}
          multiple
          hidden
          aria-label="Choose photos"
          onChange={(e) => {
            if (e.target.files) add(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {rejections.length > 0 && <RejectionNotice rejections={rejections} max={max} onDismiss={clearRejections} />}

      {photos.length > 0 && (
        <>
          {retryable > 0 && (
            <button type="button" onClick={retryAll} className="inline-flex items-center gap-2 text-[15px] font-semibold text-app-ink underline underline-offset-4">
              <RotateCcw size={15} aria-hidden /> Retry photos that didn’t upload
            </button>
          )}
          <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-4">
            {photos.map((p, i) => (
              <li
                key={p.id}
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragEnd={() => setDragIndex(null)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragIndex != null && dragIndex !== i) {
                    move(dragIndex, i);
                    setDragIndex(i);
                  }
                }}
                className={cx('min-w-0 sm:cursor-grab', dragIndex === i && 'opacity-60')}
              >
                <div className={cx('relative aspect-[4/3] overflow-hidden rounded-xl bg-app-subtle', dragIndex === i && 'ring-2 ring-app-ink')}>
                  <Preview src={p.previewUrl} n={i + 1} faded={p.status === 'error'} />
                  {i === 0 && <span className="absolute left-2 top-2 rounded-md bg-white px-2 py-1 text-xs font-semibold text-app-ink shadow-sm">Cover photo</span>}
                  {(p.status === 'uploading' || p.status === 'queued') && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 pt-8 text-xs font-semibold text-white">
                      <span className="flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin" aria-hidden />
                        {p.status === 'queued' ? 'Waiting' : p.progress >= 1 ? 'Finishing' : `Uploading ${Math.round(p.progress * 100)}%`}
                      </span>
                      <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/30">
                        <span className="block h-full rounded-full bg-white transition-[width]" style={{ width: `${Math.round(p.progress * 100)}%` }} />
                      </span>
                    </div>
                  )}
                  {p.status === 'error' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                      {p.kind === 'config' ? <CloudOff size={20} className="text-app-ink" aria-hidden /> : <AlertTriangle size={20} className="text-[#C13515]" aria-hidden />}
                      <span className="text-[13px] font-semibold text-app-ink">{p.kind === 'config' ? 'Not uploaded' : p.kind === 'file' ? 'Can’t use this file' : 'Didn’t upload'}</span>
                      {(p.kind === 'network' || p.kind === 'server') && (
                        <button type="button" onClick={() => retry(p.id)} aria-label={`Retry photo ${i + 1}`} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold text-app-ink shadow-sm">
                          <RotateCcw size={12} aria-hidden /> Retry
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {/* Always visible: hover-only controls are easy to miss, and phones have no hover. */}
                <div className="-mx-1 mt-1 flex items-center justify-between">
                  <span className="flex">
                    <button type="button" onClick={() => place(i, i - 1)} disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`} className={TOOL}>
                      <ArrowLeft size={17} aria-hidden />
                    </button>
                    <button type="button" onClick={() => place(i, i + 1)} disabled={i === photos.length - 1} aria-label={`Move photo ${i + 1} later`} className={TOOL}>
                      <ArrowRight size={17} aria-hidden />
                    </button>
                    {i > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          makeCover(i);
                          setMoved('Photo is now the cover');
                        }}
                        aria-label={`Make photo ${i + 1} the cover`}
                        title="Make cover"
                        className={TOOL}
                      >
                        <Star size={17} aria-hidden />
                      </button>
                    )}
                  </span>
                  <button type="button" onClick={() => removeWithUndo(p.id)} aria-label={`Remove photo ${i + 1}`} title="Remove" className={TOOL}>
                    <Trash2 size={17} aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <span role="status" className="sr-only">{moved}</span>
          {errorMessages.map((m) => (
            <InlineAlert key={m} tone="error">{m}</InlineAlert>
          ))}
          <p className="text-sm text-app-muted">The first photo is the cover renters see in search. Use the arrows to change the order, or the star to choose the cover.</p>
        </>
      )}

      <div className="border-t border-app-border-soft pt-6">
        <p className="text-base font-semibold text-app-ink">Tips for good photos</p>
        <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2.5 text-[15px] text-app-muted sm:grid-cols-2">
          {tips.map((t) => (
            <li key={t} className="flex gap-2.5">
              <Check size={17} className="mt-0.5 shrink-0 text-app-ink" aria-hidden /> {t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Some browsers can't draw every accepted format (HEIC); the photo itself is still fine. */
function Preview({ src, n, faded }: { src: string; n: number; faded: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className={cx('flex h-full items-center justify-center px-3 text-center text-[13px] text-app-muted', faded && 'invisible')}>Photo {n}: this browser can’t show a preview</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={`Photo ${n}`} onError={() => setFailed(true)} className={cx('h-full w-full object-cover', faded && 'opacity-30 grayscale')} draggable={false} />;
}

function RejectionNotice({ rejections, max, onDismiss }: { rejections: PhotoRejection[]; max: number; onDismiss: () => void }) {
  const byReason = (r: PhotoRejection['reason']) => rejections.filter((x) => x.reason === r).map((x) => x.name);
  const list = (names: string[]) => (names.length <= 2 ? names.map((n) => `“${n}”`).join(' and ') : `${names.length} files`);
  const type = byReason('type');
  const size = byReason('size');
  const limit = byReason('limit');
  const duplicate = byReason('duplicate');
  return (
    <InlineAlert tone="warning" title={`${rejections.length === 1 ? 'One file wasn’t' : `${rejections.length} files weren’t`} added`} onDismiss={onDismiss}>
      <ul className="space-y-0.5">
        {type.length > 0 && <li>{list(type)}: not a supported photo. Use JPG, PNG, WebP or HEIC.</li>}
        {size.length > 0 && <li>{list(size)}: larger than 20 MB. Choose a smaller photo.</li>}
        {duplicate.length > 0 && <li>{list(duplicate)}: already added.</li>}
        {limit.length > 0 && <li>{list(limit)}: a listing can have up to {max} photos.</li>}
      </ul>
    </InlineAlert>
  );
}
