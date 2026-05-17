import { useEffect, useRef, useCallback } from 'react';
import { WSMessage } from '../types';
import { WS_URL } from '../utils/api';

type Handler = (msg: WSMessage) => void;

export function useWebSocket(onMessage: Handler) {
  const wsRef = useRef<WebSocket | null>(null);
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage;

  const connect = useCallback(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => console.log('🔌 WS connected');

    ws.onmessage = (e) => {
      try {
        const msg: WSMessage = JSON.parse(e.data);
        handlerRef.current(msg);
      } catch {
        console.warn('bad ws message', e.data);
      }
    };

    ws.onclose = () => {
      console.log('🔌 WS disconnected, retrying in 2s...');
      setTimeout(connect, 2000);
    };

    ws.onerror = () => ws.close();
  }, []);

  useEffect(() => {
    connect();
    return () => wsRef.current?.close();
  }, [connect]);

  return wsRef;
}
