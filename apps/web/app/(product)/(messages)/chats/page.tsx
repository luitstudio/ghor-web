import { MessageCircle } from 'lucide-react';

// Desktop, before a conversation is chosen. On phones the layout shows only the list.
export default function ChatsPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-10 text-center">
      <MessageCircle size={36} strokeWidth={1.4} className="text-app-ink" aria-hidden />
      <p className="mt-5 text-[22px] font-semibold tracking-[-0.01em] text-app-ink">Your messages</p>
      <p className="mt-2 max-w-sm text-[15px] leading-6 text-app-muted">Choose a conversation to read it. Each one stays with the property it’s about.</p>
    </div>
  );
}
