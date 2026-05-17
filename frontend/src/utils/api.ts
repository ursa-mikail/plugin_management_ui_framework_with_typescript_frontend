import { ExecuteRequest, ExecuteResult, Plugin } from '../types';

const BASE = process.env.REACT_APP_API_URL || 'http://localhost:8080';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getPlugins: () => request<Plugin[]>('/api/plugins'),

  searchPlugins: (q: string) =>
    request<Plugin[]>(`/api/search?q=${encodeURIComponent(q)}`),

  removePlugin: (id: string) =>
    request<{ message: string }>(`/api/plugins/${id}`, { method: 'DELETE' }),

  purgeAll: () =>
    request<{ message: string }>('/api/plugins/purge', { method: 'DELETE' }),

  execute: (req: ExecuteRequest) =>
    request<ExecuteResult>('/api/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    }),
};

export const WS_URL =
  (process.env.REACT_APP_WS_URL || 'ws://localhost:8080') + '/ws';
