// Root CLAUDE.md §16.6: fixed suggestions. Tapping one puts it in the message box to edit or
// send; it never sends by itself. For renters only: owners aren't the ones asking.
const QUESTIONS = ['Is this property still available?', 'Can I arrange a visit?', 'Is the deposit negotiable?', 'Are there any additional charges?'];

export function QuickReplies({ asked, onSelect }: { asked: Set<string>; onSelect: (text: string) => void }) {
  const left = QUESTIONS.filter((q) => !asked.has(q));
  if (!left.length) return null;
  return (
    <div role="group" aria-label="Suggested questions" className="no-scrollbar -mx-4 mb-2.5 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
      {left.map((text) => (
        <button
          key={text}
          type="button"
          onClick={() => onSelect(text)}
          className="h-10 shrink-0 rounded-full border border-app-border bg-white px-4 text-sm text-app-ink outline-none transition-colors hover:border-app-ink focus-visible:ring-2 focus-visible:ring-app-ink"
        >
          {text}
        </button>
      ))}
    </div>
  );
}
