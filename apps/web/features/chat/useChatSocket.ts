'use client';

// Live connection for the messages pages (web UI phase 1.2, 2026-12-22): the conversation
// list, and the open thread when there is one (`conversationId`).
//
//  - joins the conversation room and forwards `message:new`;
//  - forwards `conversation:activity` (any of this person's threads got a message);
//  - on a dropped or failed connection, retries with backoff (1s → 15s), each time through
//    connectSocket() so the handshake token is fresh;
//  - while the browser is offline it waits for the `online` event instead of retrying;
//  - after any reconnect it calls onReconnected() so the thread can refetch what it missed.
//
// Sending never depends on this: the page falls back to REST when status isn't 'live'.
import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { connectSocket } from '@/lib/socket';
import type { Message } from './api';

export type ChatConnection = 'connecting' | 'live' | 'reconnecting' | 'offline';

const BACKOFF_MS = [1000, 2000, 5000, 10000, 15000];
const JOIN_TIMEOUT_MS = 8000;

export type ChatSocket = ReturnType<typeof useChatSocket>;

export function useChatSocket(
  conversationId: string | undefined,
  onMessage: (m: Message) => void,
  onReconnected: () => void,
  onActivity: (conversationId: string) => void,
) {
  const [status, setStatus] = useState<ChatConnection>('connecting');
  const socketRef = useRef<Socket | null>(null);
  const onMessageRef = useRef(onMessage);
  const onReconnectedRef = useRef(onReconnected);
  onMessageRef.current = onMessage;
  onReconnectedRef.current = onReconnected;
  const onActivityRef = useRef(onActivity);
  onActivityRef.current = onActivity;

  useEffect(() => {
    let cancelled = false;
    let attempt = 0;
    let everLive = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: Socket | null = null;

    const handleMessage = (m: Message) => {
      if (m.conversationId === conversationId) onMessageRef.current(m);
    };
    const handleActivity = (a: { conversationId?: string }) => {
      if (a?.conversationId) onActivityRef.current(a.conversationId);
    };
    const onDisconnect = (reason: string) => {
      if (cancelled || reason === 'io client disconnect') return;
      socketRef.current = null;
      retryLater();
    };

    function retryLater() {
      clearTimeout(timer);
      if (!navigator.onLine) {
        setStatus('offline');
        return; // the 'online' listener resumes
      }
      setStatus('reconnecting');
      timer = setTimeout(() => void open(), BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]);
      attempt += 1;
    }

    async function open() {
      if (cancelled) return;
      if (!navigator.onLine) return setStatus('offline');
      try {
        const socket = await connectSocket();
        if (cancelled) return;
        current = socket;
        socket.off('message:new', handleMessage).on('message:new', handleMessage);
        socket.off('disconnect', onDisconnect).on('disconnect', onDisconnect);
        socket.off('conversation:activity', handleActivity).on('conversation:activity', handleActivity);
        if (conversationId) await new Promise<void>((resolve, reject) => {
          socket.timeout(JOIN_TIMEOUT_MS).emit('conversation:join', { conversationId }, (err: Error | null, ack?: { joined?: string }) =>
            !err && ack?.joined ? resolve() : reject(err ?? new Error('join refused')),
          );
        });
        if (cancelled) return;
        socketRef.current = socket;
        attempt = 0;
        setStatus('live');
        if (everLive) onReconnectedRef.current();
        everLive = true;
      } catch {
        if (cancelled) return;
        socketRef.current = null;
        retryLater();
      }
    }

    const onOnline = () => {
      clearTimeout(timer);
      attempt = 0;
      setStatus('reconnecting');
      // Anything sent or received while offline is fetched again once we're back.
      everLive = true;
      void open();
    };
    const onOffline = () => {
      clearTimeout(timer);
      setStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    void open();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (conversationId) current?.emit('conversation:leave', { conversationId });
      current?.off('message:new', handleMessage);
      current?.off('conversation:activity', handleActivity);
      current?.off('disconnect', onDisconnect);
      socketRef.current = null;
    };
  }, [conversationId]);

  return { status, socketRef };
}
