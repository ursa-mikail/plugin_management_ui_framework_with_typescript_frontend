import { useState, useEffect, useCallback } from 'react';
import { Plugin, WSMessage } from '../types';
import { api } from '../utils/api';
import { useWebSocket } from './useWebSocket';

export function usePlugins() {
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');

  const load = useCallback(async () => {
    try {
      const data = await api.getPlugins();
      setPlugins(data ?? []);
      setError(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleWS = useCallback((msg: WSMessage) => {
    setWsStatus('connected');
    switch (msg.type) {
      case 'plugin_added':
        if (Array.isArray(msg.payload)) {
          setPlugins(msg.payload as Plugin[]);
        }
        break;
      case 'plugin_removed':
        if (Array.isArray(msg.payload)) {
          setPlugins(msg.payload as Plugin[]);
        } else {
          // fallback: reload
          load();
        }
        break;
      case 'plugins_purged':
        setPlugins([]);
        break;
      default:
        break;
    }
  }, [load]);

  useWebSocket(handleWS);

  const removePlugin = useCallback(async (id: string) => {
    await api.removePlugin(id);
    setPlugins(prev => prev.filter(p => p.id !== id));
  }, []);

  const purgeAll = useCallback(async () => {
    await api.purgeAll();
    setPlugins([]);
  }, []);

  return { plugins, loading, error, wsStatus, removePlugin, purgeAll, reload: load };
}
