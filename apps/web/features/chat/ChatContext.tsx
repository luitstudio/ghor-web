'use client';

import { createContext, useContext } from 'react';
import type { ChatSocket } from './useChatSocket';

/** The one live connection of the messages pages, owned by their layout. */
export const ChatContext = createContext<ChatSocket | null>(null);

export function useChat(): ChatSocket {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error('useChat outside the messages layout');
  return chat;
}
