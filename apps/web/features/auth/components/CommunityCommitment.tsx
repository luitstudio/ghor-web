import { HeartHandshake, House, ShieldCheck, type LucideIcon } from 'lucide-react';

// GHOR's community commitment: what we ask of everyone, shown for information only. There
// is deliberately no checkbox, no "I agree" and nothing stored. Asking for agreement needs
// saved consent (who, when, which version) and an approved policy first. Keep the wording
// free of promises: GHOR doesn't verify every detail or guarantee anyone's safety.
const COMMITMENTS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: House, title: 'Genuine homes', body: 'List only places you can really rent out, with current photos and the actual rent and deposit.' },
  { icon: HeartHandshake, title: 'Respectful conversations', body: 'Be honest, reply politely, and treat everyone fairly, whatever their background.' },
  { icon: ShieldCheck, title: 'Safe renting', body: 'See the place before you pay anything, never share a login code, and report anything that feels wrong.' },
];

export function CommunityCommitment() {
  return (
    <>
      <ul className="mt-7 space-y-6">
        {COMMITMENTS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-4">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-app-accent-soft text-app-accent" aria-hidden>
              <Icon size={21} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-semibold leading-6 text-app-ink">{title}</h3>
              <p className="mt-0.5 text-sm leading-[22px] text-app-muted">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-7 border-t border-app-border-soft pt-5 text-[13px] leading-5 text-app-muted">
        GHOR can’t check every detail or person, so please use your own judgement too.
      </p>
    </>
  );
}
