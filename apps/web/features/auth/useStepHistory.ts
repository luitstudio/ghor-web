'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Gives each step of the sign-in modal its own browser-history entry (same URL), so the
// phone's Back button steps back through the modal and then closes it, instead of leaving
// the marketplace. Leaving the modal any other way removes those entries again.
//
// Calling pushState without a URL doesn't involve the Next router: it keeps its own state
// on the entry and treats going back as returning to the same page.
const KEY = 'ghorAuthStep';

export function useStepHistory<S extends string>({
  first,
  locked,
  onExit,
}: {
  first: S;
  /** While a request is in flight, Back is undone: the outcome isn't known yet. */
  locked: boolean;
  /** Backed out of, or closed. The history is already clean when this runs. */
  onExit: () => void;
}) {
  const [step, setStep] = useState<S>(first);
  const [direction, setDirection] = useState<'none' | 'forward' | 'back'>('none');
  // stack[n - 1] is the step shown at entry n; null means "going back this far leaves".
  const stack = useRef<(S | null)[]>([first]);
  const depth = useRef(0);
  const leaving = useRef(false);
  const latest = useRef({ locked, onExit });
  latest.current = { locked, onExit };

  /** Drops the modal's history entries; resolves once the browser is back on the page's own. */
  const unwind = useCallback(async () => {
    leaving.current = true;
    const entries = depth.current;
    depth.current = 0;
    if (!entries) return;
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        window.removeEventListener('popstate', done);
        resolve();
      };
      const timer = setTimeout(done, 500);
      window.addEventListener('popstate', done);
      window.history.go(-entries);
    });
  }, []);

  const exit = useCallback(async () => {
    if (leaving.current || latest.current.locked) return;
    await unwind();
    latest.current.onExit();
  }, [unwind]);

  useEffect(() => {
    if (!depth.current && !leaving.current) {
      // Also clears a leftover marker from a reload while the modal was open.
      window.history.replaceState({ ...window.history.state, [KEY]: 0 }, '');
      window.history.pushState({ [KEY]: 1 }, '');
      depth.current = 1;
    }
    const onPop = (e: PopStateEvent) => {
      if (leaving.current) return;
      const target = Number(e.state?.[KEY] ?? 0);
      const from = depth.current;
      if (target === from) return;
      if (latest.current.locked) {
        window.history.go(from - target);
        return;
      }
      depth.current = target;
      const next = target ? stack.current[target - 1] : null;
      if (next) {
        setDirection(target < from ? 'back' : 'forward');
        setStep(next);
      } else exit();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [exit]);

  const push = useCallback((next: S) => {
    stack.current = [...stack.current.slice(0, depth.current), next];
    depth.current += 1;
    window.history.pushState({ [KEY]: depth.current }, '');
    setDirection('forward');
    setStep(next);
  }, []);

  /** Swaps the current step for `next`; from there, Back leaves (e.g. the code is used up). */
  const restart = useCallback((next: S) => {
    stack.current = [...Array<null>(Math.max(0, depth.current - 1)).fill(null), next];
    setDirection('forward');
    setStep(next);
  }, []);

  const back = useCallback(() => window.history.back(), []);

  return { step, direction, push, restart, back, exit, unwind };
}
