'use client';

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react';
import { ArrowUp } from 'lucide-react';

const MAX = 4000;
const coarse = () => window.matchMedia('(pointer: coarse)').matches;

export type ComposerHandle = { focus: () => void };

/** Grows with the text. Enter sends with a keyboard; on phones it adds a line, as people expect. */
export function Composer({ text, onChange, onSend, suggestions, ref }: { text: string; onChange: (t: string) => void; onSend: (body: string) => void; suggestions?: ReactNode; ref?: Ref<ComposerHandle> }) {
  const box = useRef<HTMLTextAreaElement>(null);
  // What's left to send. Emptied at once, so a double tap or Enter in the same moment
  // can't send the text twice.
  const pending = useRef(text);
  pending.current = text;

  useImperativeHandle(ref, () => ({
    focus: () => {
      const el = box.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    },
  }));
  useEffect(() => {
    if (!coarse()) box.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [text]);

  function send() {
    const body = pending.current.trim();
    if (!body) return;
    pending.current = '';
    onChange('');
    onSend(body);
    box.current?.focus();
  }

  return (
    <div data-bottom-bar className="shrink-0 border-t border-app-border-soft bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:px-6 lg:pb-5">
      <div className="mx-auto max-w-[712px]">
        {suggestions}
        <div className="flex items-end gap-2 rounded-[26px] border border-app-border bg-white p-1 pl-5 transition-colors focus-within:border-app-ink">
          <textarea
            ref={box}
            value={text}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              // isComposing: Enter is choosing a word in an Assamese or Bengali keyboard.
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || coarse()) return;
              e.preventDefault();
              send();
            }}
            placeholder="Write a message"
            aria-label="Message"
            rows={1}
            maxLength={MAX}
            enterKeyHint="enter"
            className="min-w-0 flex-1 resize-none self-center bg-transparent py-2 text-base leading-6 text-app-ink outline-none placeholder:text-app-muted"
          />
          <button
            type="button"
            onClick={send}
            // Keeps the phone's keyboard open.
            onPointerDown={(e) => e.preventDefault()}
            disabled={!text.trim()}
            aria-label="Send message"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-app-accent text-white outline-none transition-colors hover:bg-app-accent-hover focus-visible:ring-2 focus-visible:ring-app-ink focus-visible:ring-offset-2 disabled:bg-app-hover disabled:text-app-muted"
          >
            <ArrowUp size={21} strokeWidth={2.25} aria-hidden />
          </button>
        </div>
        {text.length > MAX - 400 && (
          <p role="status" className="mt-1.5 pr-3 text-right text-xs text-app-muted">
            {MAX - text.length} characters left
          </p>
        )}
      </div>
    </div>
  );
}
