import { useState, useEffect } from 'react'
import { Wrench, Play, ChevronDown, ChevronRight, CheckCircle, AlertCircle, Clock, Code } from 'lucide-react'
import axios from 'axios'

const api = axios.create({ baseURL: '' })

const CATEGORY_STYLES = {
  RAG:          { bg: 'rgba(59,130,246,0.12)',  border: 'rgba(59,130,246,0.3)',  text: '#60a5fa' },
  Anomaly:      { bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.3)',   text: '#ef4444' },
  Optimization: { bg: 'rgba(16,185,129,0.12)',  border: 'rgba(16,185,129,0.3)',  text: '#10b981' },
  NLP:          { bg: 'rgba(139,92,246,0.12)',  border: 'rgba(139,92,246,0.3)',  text: '#8b5cf6' },
  'Vector Store':{ bg:'rgba(245,158,11,0.12)',  border: 'rgba(245,158,11,0.3)',  text: '#f59e0b' },
  Dataset:      { bg: 'rgba(20,184,166,0.12)',  border: 'rgba(20,184,166,0.3)',  text: '#14b8a6' },
}

const PREFILL = {
  analyze_query: { q: 'SELECT * FROM policy_data WHERE JSON_EXTRACT(data, "$.status") = "ACTIVE"', top_k: 3, execution_time_sec: 45 },
  detect_anomaly: { query: 'SELECT * FROM policy_data', execution_time_sec: 120, baseline_sec: 2 },
  suggest_optimization: { q: 'SELECT * FROM audit_log ORDER BY created_at DESC', execution_time_sec: 90 },
  classify_intent: { query: 'Why is my JSON_EXTRACT query taking 45 seconds?' },
  expand_query: { query: 'slow json field lookup' },
  search_knowledge_base: { query: 'lock contention bulk update', top_k: 3 },
  inspect_embedding: { query: 'SELECT * FROM policy_data', top_features: 12 },
  get_cases: { category: '', anomaly_only: false },
}

function JsonRenderer({ data, depth = 0 }) {
  const [collapsed, setCollapsed] = useState(depth > 1)

  if (data === null || data === undefined) return <span style={{ color: '#64748b' }}>null</span>
  if (typeof data === 'boolean') return <span style={{ color: '#f59e0b' }}>{String(data)}</span>
  if (typeof data === 'number') return <span style={{ color: '#10b981' }}>{data}</span>
  if (typeof data === 'string') return <span style={{ color: '#86efac' }}>"{data}"</span>

  if (Array.isArray(data)) {
    if (data.length === 0) return <span style={{ color: 'var(--text3)' }}>[]</span>
    return (
      <span>
        <button onClick={() => setCollapsed(!collapsed)} style={{ background: 'none', color: 'var(--text3)', fontSize: 11, padding: '0 2px' }}>
          {collapsed ? '▶' : '▼'}
        </button>
        {collapsed ? (
          <span style={{ color: 'var(--text3)', fontSize: 11 }}> [{data.length} items]</span>
        ) : (
          <span>
            {'[\n'}
            {data.map((item, i) => (
              <span key={i}>
                <span style={{ paddingLeft: (depth + 1) * 16 }}><JsonRenderer data={item} depth={depth + 1} /></span>
                {i < data.length - 1 && ','}
                {'\n'}
              </span>
            ))}
            <span style={{ paddingLeft: depth * 16 }}>]</span>
          </span>
        )}
      </span>
    )
  }

  if (typeof data === 'object') {
    const keys = Object.keys(data)
    if (keys.length === 0) return <span style={{ color: 'var(--text3)' }}>{'{}'}</span>
    return (
      <span>
        <button onClick={() => setCollapsed(!collapsed)} style={{ background: 'none', color: 'var(--text3)', fontSize: 11, padding: '0 2px' }}>
          {collapsed ? '▶' : '▼'}
        </button>
        {collapsed ? (
          <span style={{ color: 'var(--text3)', fontSize: 11 }}> {'{'}…{'}'}</span>
        ) : (
          <span>
            {'{\n'}
            {keys.map((k, i) => (
              <span key={k}>
                <span style={{ paddingLeft: (depth + 1) * 16 }}>
                  <span style={{ color: '#93c5fd' }}>"{k}"</span>
                  <span style={{ color: 'var(--text3)' }}>: </span>
                  <JsonRenderer data={data[k]} depth={depth + 1} />
                </span>
                {i < keys.length - 1 && ','}
                {'\n'}
              </span>
            ))}
            <span style={{ paddingLeft: depth * 16 }}>{'}'}</span>
          </span>
        )}
      </span>
    )
  }

  return <span>{String(data)}</span>
}

function ParamField({ name, schema, value, onChange }) {
  const isRequired = schema.required
  const type = schema.type

  if (type === 'boolean') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <input
          type="checkbox"
          checked={!!value}
          onChange={e => onChange(e.target.checked)}
          style={{ width: 16, height: 16, accentColor: 'var(--accent)', cursor: 'pointer' }}
        />
        <label style={{ fontSize: 13, color: 'var(--text2)' }}>{name}</label>
        {isRequired && <span style={{ color: 'var(--red)', fontSize: 11 }}>required</span>}
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)', fontFamily: 'monospace' }}>{name}</label>
        <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 8, background: 'var(--bg)', color: 'var(--text3)', border: '1px solid var(--border)' }}>
          {type}
        </span>
        {isRequired && <span style={{ fontSize: 10, color: 'var(--red)' }}>required</span>}
        {schema.default !== undefined && !isRequired && (
          <span style={{ fontSize: 10, color: 'var(--text3)' }}>default: {String(schema.default)}</span>
        )}
      </div>
      <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>{schema.description}</p>
      {type === 'string' && name === 'q' || name === 'query' || name === 'query_pattern' ? (
        <textarea
          value={value ?? ''}
          onChange={e => onChange(e.target.value)}
          rows={3}
          style={{
            width: '100%', padding: '8px 12px', borderRadius: 8,
            background: 'var(--bg)', border: '1px solid var(--border2)',
            color: 'var(--text)', fontSize: 12, fontFamily: 'monospace', resize: 'vertical',
          }}
        />
      ) : (
        <input
          type={type === 'integer' || type === 'number' ? 'number' : 'text'}
          value={value ?? ''}
          onChange={e => onChange(type === 'integer' ? parseInt(e.target.value) : type === 'number' ? parseFloat(e.target.value) : e.target.value)}
          placeholder={schema.default !== undefined ? String(schema.default) : ''}
          style={{
            width: '100%', padding: '8px 12px', borderRadius: 8,
            background: 'var(--bg)', border: '1px solid var(--border2)',
            color: 'var(--text)', fontSize: 13,
          }}
        />
      )}
    </div>
  )
}

function ToolCard({ tool, isActive, onSelect }) {
  const cs = CATEGORY_STYLES[tool.category] || CATEGORY_STYLES.RAG
  return (
    <div
      onClick={() => onSelect(tool)}
      style={{
        background: isActive ? 'rgba(59,130,246,0.08)' : 'var(--bg2)',
        border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 10, padding: '12px 14px', cursor: 'pointer', transition: 'all 0.18s',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <Wrench size={15} color={cs.text} style={{ marginTop: 2, flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 700, fontFamily: 'monospace', color: 'var(--text)' }}>{tool.name}</span>
            <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 12, fontWeight: 600, background: cs.bg, border: `1px solid ${cs.border}`, color: cs.text }}>
              {tool.category}
            </span>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>{tool.description}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
            {Object.entries(tool.params).map(([k, v]) => (
              <span key={k} style={{
                fontSize: 10, fontFamily: 'monospace', padding: '1px 7px', borderRadius: 8,
                background: v.required ? 'rgba(239,68,68,0.1)' : 'var(--bg3)',
                border: `1px solid ${v.required ? 'rgba(239,68,68,0.25)' : 'var(--border)'}`,
                color: v.required ? '#ef4444' : 'var(--text3)',
              }}>
                {k}{!v.required && '?'}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function MCPToolPanel() {
  const [tools, setTools] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedTool, setSelectedTool] = useState(null)
  const [params, setParams] = useState({})
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState([])
  const [showHistory, setShowHistory] = useState(false)

  useEffect(() => {
    api.get('/mcp/tools').then(res => {
      setTools(res.data.tools)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const handleSelectTool = (tool) => {
    setSelectedTool(tool)
    setResult(null)
    setError(null)
    const prefill = PREFILL[tool.name] || {}
    const defaults = {}
    Object.entries(tool.params).forEach(([k, v]) => {
      defaults[k] = prefill[k] !== undefined ? prefill[k] : (v.default !== undefined ? v.default : (v.type === 'boolean' ? false : v.type === 'integer' || v.type === 'number' ? '' : ''))
    })
    setParams(defaults)
  }

  const handleCall = async () => {
    if (!selectedTool) return
    setRunning(true)
    setResult(null)
    setError(null)
    const cleanParams = {}
    Object.entries(params).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) cleanParams[k] = v
    })
    try {
      const t0 = performance.now()
      const res = await api.post('/mcp/call', { tool: selectedTool.name, params: cleanParams })
      const duration = Math.round(performance.now() - t0)
      const entry = { tool: selectedTool.name, params: cleanParams, result: res.data, duration, ts: new Date().toLocaleTimeString(), ok: true }
      setResult(res.data)
      setHistory(h => [entry, ...h].slice(0, 10))
    } catch (e) {
      const msg = e.response?.data?.detail || e.message
      setError(msg)
      setHistory(h => [{ tool: selectedTool.name, params: cleanParams, error: msg, duration: 0, ts: new Date().toLocaleTimeString(), ok: false }, ...h].slice(0, 10))
    } finally {
      setRunning(false)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 300, gap: 14 }}>
        <div style={{ width: 36, height: 36, border: '3px solid var(--border2)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ color: 'var(--text2)', fontSize: 14 }}>Loading MCP tools...</p>
      </div>
    )
  }

  const grouped = tools.reduce((acc, t) => {
    if (!acc[t.category]) acc[t.category] = []
    acc[t.category].push(t)
    return acc
  }, {})

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wrench size={18} color="var(--accent2)" /> MCP Tool Panel
          </h2>
          <p style={{ fontSize: 12, color: 'var(--text3)', marginTop: 3 }}>{tools.length} callable tools · Click a tool to configure and run it</p>
        </div>
        <button
          onClick={() => setShowHistory(!showHistory)}
          style={{ fontSize: 12, padding: '6px 14px', borderRadius: 8, background: 'var(--bg2)', border: '1px solid var(--border)', color: 'var(--text2)', display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <Clock size={13} /> History ({history.length})
        </button>
      </div>

      {/* Call history */}
      {showHistory && history.length > 0 && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)', marginBottom: 10 }}>Recent calls</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {history.map((h, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)' }}>
                {h.ok ? <CheckCircle size={13} color="#10b981" /> : <AlertCircle size={13} color="#ef4444" />}
                <span style={{ fontSize: 12, fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent2)' }}>{h.tool}</span>
                <span style={{ fontSize: 11, color: 'var(--text3)', flex: 1 }}>
                  {h.ok ? `${h.result?.meta?.latency_ms ?? h.duration}ms` : h.error}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text3)' }}>{h.ts}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 16, alignItems: 'start' }}>
        {/* Tool list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {Object.entries(grouped).map(([cat, catTools]) => {
            const cs = CATEGORY_STYLES[cat] || CATEGORY_STYLES.RAG
            return (
              <div key={cat}>
                <p style={{ fontSize: 10, fontWeight: 700, color: cs.text, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6, paddingLeft: 2 }}>
                  {cat}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {catTools.map(tool => (
                    <ToolCard
                      key={tool.name}
                      tool={tool}
                      isActive={selectedTool?.name === tool.name}
                      onSelect={handleSelectTool}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>

        {/* Tool runner */}
        <div>
          {!selectedTool ? (
            <div style={{ background: 'var(--bg2)', border: '1px dashed var(--border2)', borderRadius: 12, padding: 40, textAlign: 'center' }}>
              <Wrench size={36} color="var(--border2)" style={{ marginBottom: 12 }} />
              <p style={{ color: 'var(--text3)', fontSize: 14 }}>Select a tool on the left to configure and call it</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Tool header */}
              <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '16px 18px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <Code size={15} color="var(--accent2)" />
                  <span style={{ fontSize: 15, fontWeight: 700, fontFamily: 'monospace', color: 'var(--text)' }}>{selectedTool.name}</span>
                  <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 12, fontWeight: 600, ...(() => { const cs = CATEGORY_STYLES[selectedTool.category] || CATEGORY_STYLES.RAG; return { background: cs.bg, border: `1px solid ${cs.border}`, color: cs.text } })() }}>
                    {selectedTool.category}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text2)' }}>{selectedTool.description}</p>
              </div>

              {/* Params */}
              <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '16px 18px' }}>
                <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>Parameters</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {Object.entries(selectedTool.params).map(([k, schema]) => (
                    <ParamField
                      key={k}
                      name={k}
                      schema={schema}
                      value={params[k]}
                      onChange={v => setParams(p => ({ ...p, [k]: v }))}
                    />
                  ))}
                </div>

                <button
                  onClick={handleCall}
                  disabled={running}
                  style={{
                    marginTop: 18, width: '100%', padding: '11px 0', borderRadius: 8,
                    background: running ? 'var(--bg3)' : 'var(--accent)',
                    color: running ? 'var(--text3)' : '#fff',
                    fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    transition: 'all 0.18s',
                  }}
                >
                  {running ? (
                    <>
                      <div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
                      Running...
                    </>
                  ) : (
                    <><Play size={15} /> Call {selectedTool.name}</>
                  )}
                </button>
              </div>

              {/* Error */}
              {error && (
                <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <AlertCircle size={16} color="#ef4444" style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#ef4444', marginBottom: 4 }}>Tool call failed</p>
                    <p style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text2)' }}>{error}</p>
                  </div>
                </div>
              )}

              {/* Result */}
              {result && (
                <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                    <CheckCircle size={15} color="#10b981" />
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#10b981' }}>Result</span>
                    {result.meta?.latency_ms && (
                      <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 'auto', fontFamily: 'monospace' }}>
                        {result.meta.latency_ms}ms
                      </span>
                    )}
                  </div>
                  <pre style={{
                    fontFamily: 'monospace', fontSize: 11.5, lineHeight: 1.65,
                    color: 'var(--text2)', overflow: 'auto', maxHeight: 420,
                    background: 'var(--bg)', borderRadius: 8, padding: '12px 14px',
                    border: '1px solid var(--border)',
                    whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                  }}>
                    <JsonRenderer data={result.result} depth={0} />
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
