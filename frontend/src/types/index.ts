export type PluginStatus = 'active' | 'inactive' | 'error';

export interface IOSchema {
  name: string;
  type: 'string' | 'file' | 'number' | 'select';
  description: string;
  required: boolean;
  options?: string[];
  default?: string;
  placeholder?: string;
}

export interface Plugin {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  category: string;
  tags: string[];
  status: PluginStatus;
  inputs: IOSchema[];
  outputs: IOSchema[];
  manifest_path: string;
  added_at: string;
  command: string;
  icon: string;
}

export interface ExecuteRequest {
  plugin_id: string;
  inputs: Record<string, string>;
  output_to: string;
}

export interface ExecuteResult {
  plugin_id: string;
  success: boolean;
  output: string;
  error?: string;
  file_path?: string;
  duration_ms: number;
  timestamp: string;
}

export type WSMessageType =
  | 'plugin_added'
  | 'plugin_removed'
  | 'plugins_purged'
  | 'plugin_error'
  | 'execution_started'
  | 'execution_complete';

export interface WSMessage {
  type: WSMessageType;
  payload: unknown;
}

export interface Toast {
  id: string;
  message: string;
  kind: 'success' | 'error' | 'info' | 'warning';
}
