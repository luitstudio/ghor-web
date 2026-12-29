'use client';

import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useProfile } from '@/features/auth/hooks';
import { notificationsKey } from '@/features/notifications/hooks';
import { chatKeys } from '@/features/chat/hooks';
import { useChatSocket } from '@/features/chat/useChatSocket';
import { ChatContext } from '@/features/chat/ChatContext';
import { addMessage } from '@/features/chat/cache';
import type { Message } from '@/features/chat/api';
import { ConversationList } from '@/features/chat/components/ConversationList';
import { disconnectSocket } from '@/lib/socket';
import { cx } from '@/components/app/ui';

// The frame of /chats and /chat/[id]: the conversation list and one live connection, which
// stay in place while threads open beside them. On phones it's one or the other.
export default function MessagesLayout({ children }: { children: ReactNode }) {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const { data: profile } = useProfile();
  const qc = useQueryClient();

  const refreshCounts = useCallback(() => {
    void qc.invalidateQueries({ queryKey: chatKeys.conversations, exact: true });
    void qc.invalidateQueries({ queryKey: notificationsKey });
  }, [qc]);

  const onMessage = useCallback((m: Message) => addMessage(qc, m), [qc]);
  const onActivity = useCallback(
    (id: string) => {
      // The open thread marks itself read first, then refreshes (see its page).
      if (id === conversationId && document.visibilityState === 'visible') return;
      refreshCounts();
    },
    [conversationId, refreshCounts],
  );
  // What was missed while disconnected. Fetching a thread marks it read, so in a hidden tab
  // it waits until someone is looking.
  const missed = useRef(false);
  const catchUp = useCallback(() => {
    if (document.visibilityState === 'hidden') {
      missed.current = true;
      return;
    }
    missed.current = false;
    refreshCounts();
    if (conversationId) void qc.invalidateQueries({ queryKey: chatKeys.messages(conversationId) });
  }, [qc, conversationId, refreshCounts]);
  useEffect(() => {
    const onVisible = () => missed.current && catchUp();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [catchUp]);

  const chat = useChatSocket(conversationId, onMessage, catchUp, onActivity);
  useEffect(
    () => () => {
      disconnectSocket();
      refreshCounts();
    },
    [refreshCounts],
  );

  return (
    <ChatContext.Provider value={chat}>
      <div className="mx-auto max-w-[1440px] bg-white lg:grid lg:h-[calc(100dvh-81px)] lg:grid-cols-[380px_minmax(0,1fr)] min-[1441px]:border-x min-[1441px]:border-app-border-soft">
        <section aria-label="Conversations" className={cx('min-h-0 flex-col lg:flex lg:border-r lg:border-app-border-soft', conversationId ? 'hidden' : 'flex')}>
          <ConversationList myId={profile?.id} activeId={conversationId} isOwner={profile?.role === 'owner'} />
        </section>
        <section aria-label="Conversation" className={cx('min-h-0 min-w-0 flex-col lg:flex', conversationId ? 'flex h-[calc(100dvh-65px)] md:h-[calc(100dvh-81px)] lg:h-auto' : 'hidden')}>
          {children}
        </section>
      </div>
    </ChatContext.Provider>
  );
}
