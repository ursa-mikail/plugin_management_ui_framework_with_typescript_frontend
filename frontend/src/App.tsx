import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { Plugin, IOSchema, ExecuteResult, Toast } from './types';
import { usePlugins } from './hooks/usePlugins';
import { api } from './utils/api';
import './App.css';

// ─── Toasts ─────────────────────────────────────────────────────────────────
let _tid = 0;
function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const add = useCallback((message: string, kind: Toast['kind'] = 'info') => {
    const id = String(++_tid);
    setToasts(p => [...p, { id, message, kind }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 5000);
  }, []);
  const remove = useCallback((id: string) => setToasts(p => p.filter(t => t.id !== id)), []);
  return { toasts, add, remove };
}

function Toasts({ toasts, remove }: { toasts: Toast[]; remove: (id: string) => void }) {
  return (
    <div className="toasts">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.kind}`} onClick={() => remove(t.id)}>
          <span>{t.kind==='success'?'✅':t.kind==='error'?'❌':t.kind==='warning'?'⚠️':'ℹ️'}</span>
          <span>{t.message}</span>
          <button className="toast-x">✕</button>
        </div>
      ))}
    </div>
  );
}

// ─── Welcome / Empty ─────────────────────────────────────────────────────────
function WelcomeScreen() {
  return (
    <div className="welcome">
      <div className="welcome-hero">
        <div className="welcome-icon">⚡</div>
        <h2>Welcome to ITE Framework</h2>
        <p className="welcome-sub">No plugins loaded yet. Follow these steps to add your first one:</p>
      </div>

      <div className="steps">
        <div className="step">
          <div className="step-num">1</div>
          <div className="step-body">
            <h4>Open the plugins folder on your machine</h4>
            <div className="code-block"><code>📁 ./backend/plugins/</code></div>
            <p>This folder is mounted into the Docker container. Anything you put here is live.</p>
          </div>
        </div>
        <div className="step-arrow">↓</div>
        <div className="step">
          <div className="step-num">2</div>
          <div className="step-body">
            <h4>Copy one of the included plugin folders into it</h4>
            <div className="code-block">
              <code># Quick start — copy the demo plugins:</code>
              <code>cp -r backend/plugins/examples/hello-go backend/plugins/</code>
              <code>cp -r backend/plugins/examples/text-transformer backend/plugins/</code>
              <code></code>
              <code># Or the full 3-step Web Audit pipeline:</code>
              <code>cp -r backend/plugins/real/01-link-crawler backend/plugins/</code>
              <code>cp -r backend/plugins/real/02-seo-auditor  backend/plugins/</code>
              <code>cp -r backend/plugins/real/03-report-builder backend/plugins/</code>
            </div>
          </div>
        </div>
        <div className="step-arrow">↓</div>
        <div className="step">
          <div className="step-num">3</div>
          <div className="step-body">
            <h4>Plugins appear here automatically — no restart needed</h4>
            <p>The backend watches the folder every 2 seconds. Hit <strong>▶ Run</strong> on any card — all fields have sensible defaults pre-filled so you can test immediately.</p>
            <div className="tip-box">
              ⚠️ <strong>Important:</strong> The watcher only looks <em>one level deep</em> inside <code>plugins/</code>.
              Files at <code>plugins/examples/hello-go/</code> are NOT auto-loaded — you must copy them up to <code>plugins/hello-go/</code>.
            </div>
          </div>
        </div>
      </div>

      <div className="manifest-example">
        <h4>📋 Create your own plugin — minimal plugin.json</h4>
        <pre>{`{
  "name": "My Tool",
  "version": "1.0.0",
  "description": "What this tool does",
  "category": "Utility",
  "icon": "🔧",
  "command": "sh run.sh",
  "inputs": [
    {
      "name": "input_text",
      "type": "string",
      "description": "The text to process",
      "required": true,
      "default": "Hello World",
      "placeholder": "Type something here"
    }
  ],
  "outputs": [
    { "name": "result", "type": "string", "description": "Output text" }
  ]
}`}</pre>
        <div className="tip-box">
          🔌 <strong>Input types:</strong> <code>string</code>, <code>number</code>, <code>file</code> (path), <code>select</code> (add <code>"options": [...]</code>).
          Add <code>"default"</code> to any field and it will be pre-filled in the run form.
          Inputs arrive in your script as env vars: <code>ITE_INPUT_TEXT</code>, <code>ITE_MY_PARAM</code>, etc.
        </div>
      </div>
    </div>
  );
}

// ─── Search ──────────────────────────────────────────────────────────────────
function SearchBar({ plugins, onFilter }: { plugins: Plugin[]; onFilter: (q: string) => void }) {
  const [q, setQ]       = useState('');
  const [open, setOpen] = useState(false);
  const ref             = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => {
    if (!q.trim()) return [];
    const lq = q.toLowerCase();
    const hits: { label: string; kind: string }[] = [];
    plugins.forEach(p => {
      if (p.name.toLowerCase().includes(lq))     hits.push({ label: p.name,     kind: 'plugin' });
      if (p.category.toLowerCase().includes(lq)) hits.push({ label: p.category, kind: 'category' });
      p.tags?.forEach(t => { if (t.toLowerCase().includes(lq)) hits.push({ label: t, kind: 'tag' }); });
    });
    const seen = new Set<string>();
    return hits.filter(h => { const k = h.label+h.kind; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 7);
  }, [q, plugins]);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const apply = (val: string) => { setQ(val); onFilter(val); setOpen(false); };
  const clear  = () => { setQ(''); onFilter(''); setOpen(false); };

  return (
    <div className="searchbar" ref={ref}>
      <div className={`search-row ${open && suggestions.length > 0 ? 'search-open' : ''}`}>
        <span className="search-ico">🔍</span>
        <input
          className="search-inp"
          value={q}
          placeholder="Search by name, category, or #tag…"
          onChange={e => { setQ(e.target.value); onFilter(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => {
            if (e.key === 'Escape') clear();
            if (e.key === 'Enter' && suggestions[0]) apply(suggestions[0].label);
          }}
        />
        {q && <button className="search-clear" onClick={clear} title="Clear search">✕</button>}
      </div>

      {open && q && (
        <ul className="suggestions">
          {suggestions.length > 0
            ? suggestions.map((s, i) => (
                <li key={i} className="suggestion" onMouseDown={() => apply(s.label)}>
                  <span className="sug-kind">{s.kind==='plugin'?'🧩':s.kind==='category'?'📂':'🏷'}</span>
                  <span className="sug-label">{s.label}</span>
                  <span className="sug-type">{s.kind}</span>
                </li>
              ))
            : <li className="no-sug">No matches for "<strong>{q}</strong>" — try a category or tag</li>
          }
        </ul>
      )}
    </div>
  );
}

// ─── Plugin Card ─────────────────────────────────────────────────────────────
function PluginCard({ plugin, onRun, onRemove, running }: {
  plugin: Plugin; onRun: (p: Plugin) => void;
  onRemove: (id: string) => void; running: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const statusColor = plugin.status === 'active' ? '#4ade80' : plugin.status === 'error' ? '#f87171' : '#94a3b8';
  const hasDefaults = plugin.inputs?.every(i => !i.required || i.default);

  return (
    <div className={`card ${running ? 'card-running' : ''}`}>
      <div className="card-top">
        <span className="card-icon">{plugin.icon || '⚙️'}</span>
        <div className="card-meta">
          <div className="card-name">{plugin.name}</div>
          <div className="card-badges">
            <span className="badge bdg-ver">v{plugin.version}</span>
            <span className="badge bdg-cat">{plugin.category}</span>
            <span className="badge bdg-status" style={{ color: statusColor }}>● {plugin.status}</span>
            {hasDefaults && <span className="badge bdg-ready" title="All required fields have defaults — click Run to try immediately">⚡ ready to run</span>}
          </div>
        </div>
        <div className="card-btns">
          {!confirm ? (
            <>
              <button className="btn btn-run" onClick={() => onRun(plugin)} disabled={running} title="Run this plugin">
                {running ? <span className="spin"/> : '▶ Run'}
              </button>
              <button className="btn btn-del" onClick={() => setConfirm(true)} title="Remove plugin">🗑</button>
            </>
          ) : (
            <div className="confirm-row">
              <span className="confirm-txt">Remove?</span>
              <button className="btn btn-danger" onClick={() => onRemove(plugin.id)}>Yes</button>
              <button className="btn btn-ghost" onClick={() => setConfirm(false)}>No</button>
            </div>
          )}
        </div>
      </div>

      <p className="card-desc">{plugin.description}</p>

      {(plugin.inputs?.length > 0 || plugin.outputs?.length > 0) && (
        <div className="card-io">
          {plugin.inputs?.length > 0 && (
            <div className="io-row">
              <span className="io-lbl io-in-lbl">⬇ in</span>
              {plugin.inputs.map(i => (
                <span key={i.name} className="io-chip io-in"
                  title={`${i.description}${i.required?' (required)':''}${i.default?' · default: '+i.default:''}`}>
                  {i.name}{i.required ? '*' : ''}
                </span>
              ))}
            </div>
          )}
          {plugin.outputs?.length > 0 && (
            <div className="io-row">
              <span className="io-lbl io-out-lbl">⬆ out</span>
              {plugin.outputs.map(o => (
                <span key={o.name} className="io-chip io-out" title={o.description}>{o.name}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {plugin.tags?.length > 0 && (
        <div className="card-tags">
          {plugin.tags.map(t => <span key={t} className="tag">#{t}</span>)}
        </div>
      )}
    </div>
  );
}

// ─── Field Component ──────────────────────────────────────────────────────────
function Field({ inp, value, onChange }: { inp: IOSchema; value: string; onChange: (v: string) => void }) {
  const isDefault = value === inp.default && inp.default !== undefined;

  const fieldClass = `ctrl ${isDefault ? 'ctrl-default' : value ? 'ctrl-filled' : ''}`;

  if (inp.type === 'select') {
    return (
      <select className={fieldClass} value={value} onChange={e => onChange(e.target.value)}>
        {!inp.default && <option value="">— choose —</option>}
        {inp.options?.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }

  if (inp.type === 'file') {
    return (
      <div className="file-field">
        <input
          className={fieldClass}
          value={value}
          placeholder={inp.placeholder || inp.default || '/path/to/file'}
          onChange={e => onChange(e.target.value)}
        />
        <div className="file-note">
          📁 <strong>Use <code>/output/filename</code> for any file path.</strong> The <code>/output/</code> folder inside the container is mounted to <code>./output/</code> on your machine — so files are instantly accessible on both sides.
        </div>
      </div>
    );
  }

  return (
    <input
      className={fieldClass}
      type={inp.type === 'number' ? 'number' : 'text'}
      value={value}
      placeholder={inp.placeholder || inp.default || inp.description}
      onChange={e => onChange(e.target.value)}
    />
  );
}

// ─── Execute Modal ────────────────────────────────────────────────────────────
function ExecModal({ plugin, onClose, onExec }: {
  plugin: Plugin; onClose: () => void;
  onExec: (inputs: Record<string, string>, outputTo: string) => void;
}) {
  // Pre-fill ALL fields with their defaults on first open
  const initVals = useMemo(() => {
    const v: Record<string, string> = {};
    plugin.inputs?.forEach(inp => {
      if (inp.default !== undefined) v[inp.name] = inp.default;
    });
    return v;
  }, [plugin]);

  const [vals, setVals]       = useState<Record<string, string>>(initVals);
  const [outMode, setOutMode] = useState<'stdout' | 'file'>('stdout');
  const [outPath, setOutPath] = useState('/output/output.txt');

  const set = (k: string, v: string) => setVals(p => ({ ...p, [k]: v }));

  const missing = plugin.inputs?.filter(i => i.required && !vals[i.name]) ?? [];
  const isWebAudit = plugin.tags?.some(t => ['step1','step2','step3'].includes(t));
  const step = plugin.tags?.find(t => ['step1','step2','step3'].includes(t));

  const pipelineHints: Record<string, string> = {
    step1: 'Run this first. Note the output_file path — paste it into the SEO Auditor\'s crawl_file field next.',
    step2: 'Set crawl_file to the output_file you used in the Link Crawler. Note your output_file — paste it into the Report Builder next.',
    step3: 'Set audit_file to the output_file from the SEO Auditor. Your final Markdown report will be written to report_file.',
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <span className="modal-icon">{plugin.icon}</span>
          <div>
            <div className="modal-title">{plugin.name}</div>
            <div className="modal-sub">v{plugin.version} · {plugin.category}</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <p className="modal-desc">{plugin.description}</p>

          {isWebAudit && step && (
            <div className="pipeline-hint">
              🔗 <strong>Pipeline Step {step.replace('step','')} of 3</strong><br/>
              {pipelineHints[step]}<br/><br/>
              <strong>Full chain:</strong> 🕷 Link Crawler → 🔍 SEO Auditor → 📄 Report Builder
            </div>
          )}

          {plugin.inputs?.length > 0 && (
            <div className="form-section">
              <div className="form-section-title">
                ⬇️ Inputs
                <span className="defaults-note">
                  {plugin.inputs.every(i => !i.required || i.default)
                    ? ' · ⚡ All defaults pre-filled — hit Execute to test right now'
                    : ' · * required fields'}
                </span>
              </div>
              {plugin.inputs.map(inp => (
                <div key={inp.name} className="field">
                  <label className="field-label">
                    <div className="field-label-row">
                      <span className="field-name">
                        {inp.name}
                        {inp.required && <span className="req"> required</span>}
                      </span>
                      {inp.default && vals[inp.name] === inp.default && (
                        <span className="default-badge">using default</span>
                      )}
                      {inp.default && vals[inp.name] !== inp.default && (
                        <button className="reset-default" onClick={() => set(inp.name, inp.default!)}>
                          ↩ reset to default
                        </button>
                      )}
                    </div>
                    <span className="field-hint">{inp.description}</span>
                  </label>
                  <Field inp={inp} value={vals[inp.name] || ''} onChange={v => set(inp.name, v)} />
                </div>
              ))}
            </div>
          )}

          <div className="form-section">
            <div className="form-section-title">⬆️ Output destination</div>
            <div className="out-modes">
              <label className={`out-opt ${outMode==='stdout' ? 'out-opt-sel' : ''}`}>
                <input type="radio" checked={outMode==='stdout'} onChange={() => setOutMode('stdout')} />
                <div>
                  <span className="out-opt-title">🖥 Show in UI</span>
                  <span className="out-opt-hint">Results stream into a panel below the cards</span>
                </div>
              </label>
              <label className={`out-opt ${outMode==='file' ? 'out-opt-sel' : ''}`}>
                <input type="radio" checked={outMode==='file'} onChange={() => setOutMode('file')} />
                <div>
                  <span className="out-opt-title">💾 Write to file</span>
                  <span className="out-opt-hint">Save to a path inside the container — use this to chain into the next plugin</span>
                </div>
              </label>
            </div>
            {outMode === 'file' && (
              <div className="file-out-wrap">
                <input className="ctrl" placeholder="/tmp/output.txt"
                  value={outPath} onChange={e => setOutPath(e.target.value)} />
                <div className="file-out-note">
                  💡 Use <code>/output/filename</code> — this folder is shared between the container and <code>./output/</code> on your machine. Files are readable by other plugins AND visible to you immediately. Avoid <code>/tmp/</code> — that is container-only and you cannot see those files.
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-foot">
          {missing.length > 0
            ? <div className="missing-hint">⚠️ Fill required: {missing.map(i => i.name).join(', ')}</div>
            : <div className="ready-hint">✅ Ready — all required fields filled</div>
          }
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-run" disabled={missing.length > 0}
            onClick={() => onExec(vals, outMode === 'file' ? outPath : 'stdout')}>
            ▶ Execute
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Result Panel ─────────────────────────────────────────────────────────────
function ResultPanel({ result, onClose }: { result: ExecuteResult; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(result.output || result.error || '');
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const ms = Math.round((result.duration_ms as any) / 1_000_000);
  return (
    <div className={`result-panel ${result.success ? 'result-ok' : 'result-err'}`}>
      <div className="result-head">
        <span className="result-label">{result.success ? '✅ Success' : '❌ Failed'} — {result.plugin_id}</span>
        <div className="result-acts">
          {ms > 0 && <span className="result-ms">{ms}ms</span>}
          <button className="btn btn-ghost btn-sm" onClick={copy}>{copied ? '✔ Copied' : '📋 Copy'}</button>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕ Close</button>
        </div>
      </div>
      {result.file_path && (
        <div className="result-file">
          💾 Saved to: <code>{result.file_path}</code>
          <span className="file-copy" onClick={() => navigator.clipboard.writeText(result.file_path!)} title="Copy path">📋</span>
          <span className="file-explain">← paste this path as input to the next plugin</span>
        </div>
      )}
      <pre className="result-out">{result.output || result.error || '(no output)'}</pre>
    </div>
  );
}


// ─── Output Files Panel ───────────────────────────────────────────────────────
interface OutputFile { name: string; path: string; size_kb: number; mod_time: string; }

function OutputFilesPanel() {
  const [files, setFiles]       = useState<OutputFile[]>([]);
  const [viewing, setViewing]   = useState<{name:string; content:string}|null>(null);
  const [loading, setLoading]   = useState(false);
  const BASE = process.env.REACT_APP_API_URL || 'http://localhost:8080';

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${BASE}/api/output/files`);
      const data = await res.json();
      setFiles(data || []);
    } catch { setFiles([]); }
  }, [BASE]);

  useEffect(() => { refresh(); }, [refresh]);
  // Poll every 3s so new files appear automatically
  useEffect(() => {
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  const viewFile = async (name: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/api/output/read?name=${encodeURIComponent(name)}`);
      const text = await res.text();
      setViewing({ name, content: text });
    } catch { setViewing({ name, content: 'Error reading file' }); }
    finally { setLoading(false); }
  };

  const copyPath = (path: string) => navigator.clipboard.writeText(path);

  if (files.length === 0) return (
    <div className="output-panel output-empty">
      <div className="output-panel-head">
        <span className="output-title">📁 Output Files <span className="output-path">→ <code>./output/</code> on your machine</span></span>
        <button className="btn btn-ghost btn-sm" onClick={refresh}>↻ Refresh</button>
      </div>
      <div className="output-empty-body">No files yet — run a plugin with output destination set to a file path starting with <code>/output/</code></div>
    </div>
  );

  return (
    <div className="output-panel">
      <div className="output-panel-head">
        <span className="output-title">
          📁 Output Files
          <span className="output-path">→ <code>./output/</code> on your machine</span>
          <span className="output-count">{files.length} file{files.length!==1?'s':''}</span>
        </span>
        <button className="btn btn-ghost btn-sm" onClick={refresh}>↻ Refresh</button>
      </div>

      <div className="output-files-list">
        {files.map(f => (
          <div key={f.name} className="output-file-row">
            <span className="output-file-icon">
              {f.name.endsWith('.json') ? '📋' : f.name.endsWith('.md') ? '📝' : f.name.endsWith('.csv') ? '📊' : '📄'}
            </span>
            <div className="output-file-info">
              <span className="output-file-name">{f.name}</span>
              <span className="output-file-meta">{f.size_kb > 0 ? `${f.size_kb}KB` : '<1KB'} · saved at {f.mod_time}</span>
            </div>
            <div className="output-file-acts">
              <button className="btn btn-ghost btn-sm" onClick={() => copyPath(f.path)} title="Copy container path for use in next plugin">
                📋 Copy path
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => viewFile(f.name)} disabled={loading}>
                👁 View
              </button>
            </div>
          </div>
        ))}
      </div>

      {viewing && (
        <div className="output-viewer">
          <div className="output-viewer-head">
            <span>📄 {viewing.name}</span>
            <div style={{display:'flex',gap:'8px'}}>
              <button className="btn btn-ghost btn-sm"
                onClick={() => navigator.clipboard.writeText(viewing.content)}>📋 Copy all</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setViewing(null)}>✕ Close</button>
            </div>
          </div>
          <pre className="output-viewer-content">{viewing.content}</pre>
        </div>
      )}

      <div className="output-panel-foot">
        💡 Use <code>/output/filename</code> in any plugin's file path field. Files appear here automatically and in <code>./output/</code> on your machine.
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const { plugins, loading, wsStatus, removePlugin, purgeAll } = usePlugins();
  const { toasts, add: addToast, remove: removeToast } = useToasts();
  const [filterQ, setFilterQ]       = useState('');
  const [activeTab, setActiveTab]   = useState('All');
  const [runningId, setRunningId]   = useState<string | null>(null);
  const [execPlugin, setExecPlugin] = useState<Plugin | null>(null);
  const [result, setResult]         = useState<ExecuteResult | null>(null);
  const [purgeConf, setPurgeConf]   = useState(false);
  const [showHelp, setShowHelp]     = useState(false);

  const categories = useMemo(() =>
    ['All', ...Array.from(new Set(plugins.map(p => p.category))).sort()],
  [plugins]);

  const filtered = useMemo(() => {
    const q = filterQ.toLowerCase();
    return plugins.filter(p => {
      const matchQ = !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags?.some(t => t.toLowerCase().includes(q));
      const matchTab = activeTab === 'All' || p.category === activeTab;
      return matchQ && matchTab;
    });
  }, [plugins, filterQ, activeTab]);

  const handleExec = useCallback(async (inputs: Record<string, string>, outputTo: string) => {
    if (!execPlugin) return;
    const p = execPlugin;
    setExecPlugin(null);
    setRunningId(p.id);
    setResult(null);
    try {
      const res = await api.execute({ plugin_id: p.id, inputs, output_to: outputTo });
      setResult(res);
      addToast(res.success ? `✅ ${p.name} finished` : `❌ ${p.name} failed`, res.success ? 'success' : 'error');
    } catch (e) {
      addToast(`Execution error: ${e}`, 'error');
    } finally {
      setRunningId(null);
    }
  }, [execPlugin, addToast]);

  const handleRemove = useCallback(async (id: string) => {
    try { await removePlugin(id); addToast('Plugin removed', 'success'); }
    catch (e) { addToast(`Remove failed: ${e}`, 'error'); }
  }, [removePlugin, addToast]);

  const handlePurge = useCallback(async () => {
    try { await purgeAll(); setPurgeConf(false); addToast('All plugins purged 🧹', 'warning'); }
    catch (e) { addToast(`Purge failed: ${e}`, 'error'); }
  }, [purgeAll, addToast]);

  const wsDot = wsStatus === 'connected' ? '#4ade80' : wsStatus === 'connecting' ? '#facc15' : '#f87171';

  const pipelinePlugins = useMemo(() => ({
    step1: plugins.find(p => p.tags?.includes('step1')),
    step2: plugins.find(p => p.tags?.includes('step2')),
    step3: plugins.find(p => p.tags?.includes('step3')),
  }), [plugins]);
  const hasPipeline = !!(pipelinePlugins.step1 || pipelinePlugins.step2 || pipelinePlugins.step3);

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header-brand">
          <span className="brand-icon">⚡</span>
          <div>
            <div className="brand-name">ITE Framework</div>
            <div className="brand-sub">Integrated Tool Environment</div>
          </div>
        </div>

        <div className="header-search">
          <SearchBar plugins={plugins} onFilter={setFilterQ} />
        </div>

        <div className="header-actions">
          <div className="ws-pill" title={`WebSocket: ${wsStatus}`}>
            <span className="ws-dot" style={{ background: wsDot }}/>
            <span className="ws-txt">{wsStatus}</span>
          </div>

          <button className="btn btn-help" onClick={() => setShowHelp(v => !v)}>
            {showHelp ? '✕ Close Guide' : '❓ How to add plugins'}
          </button>

          {plugins.length > 0 && (
            !purgeConf
              ? <button className="btn btn-purge" onClick={() => setPurgeConf(true)}>🧹 Purge All</button>
              : <div className="purge-conf">
                  <span>Wipe all {plugins.length}?</span>
                  <button className="btn btn-danger" onClick={handlePurge}>Yes, purge</button>
                  <button className="btn btn-ghost" onClick={() => setPurgeConf(false)}>Cancel</button>
                </div>
          )}

          <div className="plugin-pill">
            <span className="pill-n">{plugins.length}</span>
            <span className="pill-lbl">plugin{plugins.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
      </header>

      {/* Help guide */}
      {showHelp && (
        <div className="help-banner">
          <div className="help-row">
            <span className="help-title">📂 How to add plugins</span>
            <div className="help-steps">
              <div className="help-step"><span className="hs-num">1</span><span>Open <code>./backend/plugins/</code></span></div>
              <span className="hs-arr">→</span>
              <div className="help-step"><span className="hs-num">2</span><span>Copy any sub-folder from <code>examples/</code> or <code>real/</code> directly into <code>plugins/</code></span></div>
              <span className="hs-arr">→</span>
              <div className="help-step"><span className="hs-num">3</span><span>Appears here in ~2 seconds automatically</span></div>
              <span className="hs-arr">→</span>
              <div className="help-step"><span className="hs-num">4</span><span>Hit <strong>▶ Run</strong> — defaults are pre-filled, just press Execute</span></div>
            </div>
          </div>
          <div className="help-note">
            ⚠️ <strong>Depth matters:</strong> Only folders directly inside <code>plugins/</code> are loaded — not sub-sub-folders.
            <code>plugins/hello-go/plugin.json</code> ✅ &nbsp;|&nbsp; <code>plugins/examples/hello-go/plugin.json</code> ❌
          </div>
        </div>
      )}

      {/* Pipeline banner */}
      {hasPipeline && (
        <div className="pipeline-banner">
          <span className="pb-label">🔗 Web Audit Pipeline:</span>
          {(['step1','step2','step3'] as const).map((step, i) => {
            const p = pipelinePlugins[step];
            return (
              <React.Fragment key={step}>
                {i > 0 && <span className="pb-arrow">→</span>}
                {p
                  ? <button className="pb-step" onClick={() => setExecPlugin(p)} title={`Click to run: ${p.name}`}>
                      {p.icon} Step {i+1}
                    </button>
                  : <span className="pb-step pb-missing">Step {i+1} missing</span>
                }
              </React.Fragment>
            );
          })}
          <span className="pb-hint">Click a step to run it in order</span>
        </div>
      )}

      {/* Category tabs */}
      {plugins.length > 0 && (
        <div className="tabs">
          {categories.map(cat => (
            <button key={cat} className={`tab ${activeTab===cat?'tab-active':''}`}
              onClick={() => setActiveTab(cat)}>
              {cat}
              <span className="tab-count">
                {cat==='All' ? plugins.length : plugins.filter(p=>p.category===cat).length}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Main */}
      <main className="main">
        {loading ? (
          <div className="loading"><div className="loading-spin"/><p>Connecting to backend…</p></div>
        ) : plugins.length === 0 ? (
          <WelcomeScreen />
        ) : filtered.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">🔎</div>
            <h3>No plugins match "<strong>{filterQ}</strong>"</h3>
            <p>Try a category name, tag, or part of the plugin name.</p>
            <button className="link-btn" onClick={() => { setFilterQ(''); setActiveTab('All'); }}>
              ✕ Clear search
            </button>
          </div>
        ) : (
          <div className="grid">
            {filtered.map(p => (
              <PluginCard key={p.id} plugin={p}
                onRun={setExecPlugin} onRemove={handleRemove} running={runningId===p.id} />
            ))}
          </div>
        )}

        {result && <ResultPanel result={result} onClose={() => setResult(null)} />}

        <OutputFilesPanel />
      </main>

      {execPlugin && (
        <ExecModal plugin={execPlugin} onClose={() => setExecPlugin(null)} onExec={handleExec} />
      )}

      <Toasts toasts={toasts} remove={removeToast} />
    </div>
  );
}
