import { useState, useEffect } from 'react'
import { getSystemSuggestions, getSLMStatus } from '../api.js'
import { Server, Cpu, Zap, RefreshCw, Loader, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react'

const CATEGORIES = [
  { value: 'full_table_scan',    label: 'Full Table Scan' },
  { value: 'json_filtering',     label: 'JSON Filtering' },
  { value: 'complex_join',       label: 'Complex Join' },
  { value: 'high_frequency_query', label: 'High-Frequency Query' },
  { value: 'nested_subquery',    label: 'Nested Subquery' },
  { value: 'aggregation_query',  label: 'Aggregation Query' },
  { value: 'logging_query',      label: 'Logging / Audit' },
  { value: 'update_query',       label: 'Bulk UPDATE' },
  { value: 'anomaly',            label: 'Latency Anomaly' },
  { value: 'general',            label: 'General' },
]

const AREA_COLORS = {
  'Table Partitioning':      '#3b82f6',
  'Index Strategy':          '#8b5cf6',
  'Query Gateway':           '#f59e0b',
  'Read Replica':            '#10b981',
  'Schema Design':           '#3b82f6',
  'Generated Columns':       '#8b5cf6',
  'Hybrid Schema':           '#10b981',
  'Schema Normalization':    '#3b82f6',
  'Pre-computation':         '#f59e0b',
  'CTE Filtering':           '#10b981',
  'Application Cache':       '#3b82f6',
  'Cache Invalidation':      '#8b5cf6',
  'Connection Pooling':      '#10b981',
  'Query Rewrite':           '#3b82f6',
  'Composite Indexes':       '#8b5cf6',
  'Query Review Process':    '#f59e0b',
  'Materialized Views':      '#3b82f6',
  'OLAP Separation':         '#ef4444',
  'Incremental Aggregation': '#10b981',
  'Archival Policy':         '#f59e0b',
  'Mandatory Pagination':    '#8b5cf6',
  'Vector Search':           '#3b82f6',
  'RAG Pipeline':            '#8b5cf6',
  'Embedding Cache':         '#10b981',
  'Micro-batching':          '#3b82f6',
  'Event-driven Updates':    '#8b5cf6',
  'Off-peak Scheduling':     '#f59e0b',
  'P99 Latency Monitoring':  '#ef4444',
  'Automated Runbook':       '#f59e0b',
  'Batch Job Isolation':     '#10b981',
  'Query Timeout':           '#8b5cf6',
  'Observability Stack':     '#3b82f6',
  'Read/Write Splitting':    '#8b5cf6',
  'Slow Query Log Review':   '#f59e0b',
}

function getColor(area) {
  return AREA_COLORS[area] || '#64748b'
}

export default function SystemPanel() {
  const [mode,       setMode]       = useState('category')
  const [category,   setCategory]   = useState('general')
  const [query,      setQuery]      = useState('')
  const [result,     setResult]     = useState(null)
  const [loading,    setLoading]    = useState(false)
  const [slmStatus,  setSLMStatus]  = useState(null)

  useEffect(() => {
    getSLMStatus()
      .then(r => setSLMStatus(r.data))
      .catch(() => setSLMStatus({ available: false }))
  }, [])

  const run = async () => {
    setLoading(true); setResult(null)
    try {
      const cat = mode === 'category' ? category : null
      const q   = mode === 'query'    ? query    : null
      const res = await getSystemSuggestions(cat, q)
      setResult(res.data)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Server size={18} color="var(--purple)" />
          System-Level Improvements
        </div>
        <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 16 }}>
          Architectural recommendations beyond individual query fixes — infrastructure, schema design, caching, and observability.
        </div>

        <SLMBadge status={slmStatus} />

        <div style={{ display: 'flex', gap: 8, marginBottom: 16, marginTop: 12 }}>
          {['category', 'query'].map(m => (
            <button key={m} onClick={() => setMode(m)}
              style={{
                padding: '7px 18px', borderRadius: 20, fontSize: 13, fontWeight: 600,
                background: mode === m ? 'rgba(139,92,246,0.15)' : 'var(--bg3)',
                color: mode === m ? 'var(--purple)' : 'var(--text2)',
                border: `1px solid ${mode === m ? 'rgba(139,92,246,0.4)' : 'var(--border2)'}`,
              }}>{m === 'category' ? 'Browse by Category' : 'Query-Driven'}</button>
          ))}
        </div>

        {mode === 'category' ? (
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 8 }}>
              Performance Category
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {CATEGORIES.map(c => (
                <button key={c.value} onClick={() => setCategory(c.value)}
                  style={{
                    padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 500,
                    background: category === c.value ? 'rgba(139,92,246,0.15)' : 'var(--bg3)',
                    color: category === c.value ? 'var(--purple)' : 'var(--text2)',
                    border: `1px solid ${category === c.value ? 'rgba(139,92,246,0.4)' : 'var(--border2)'}`,
                  }}>{c.label}</button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              Describe the Problem
            </label>
            <textarea value={query} onChange={e => setQuery(e.target.value)} rows={3}
              placeholder="e.g. Our audit log queries are taking 2 minutes and the table has 80M rows…"
              style={{ width: '100%', padding: '10px 14px', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 13, color: 'var(--text)', resize: 'vertical' }}
            />
          </div>
        )}

        <button onClick={run} disabled={loading || (mode === 'query' && !query.trim())}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7,
            background: loading || (mode === 'query' && !query.trim()) ? 'var(--bg4)' : 'var(--purple)',
            color: loading || (mode === 'query' && !query.trim()) ? 'var(--text3)' : '#fff',
            padding: '9px 20px', borderRadius: 8,
            fontSize: 13, fontWeight: 700,
            boxShadow: loading ? 'none' : '0 0 18px rgba(181,123,238,0.25)',
          }}>
          {loading
            ? <><Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> Generating…</>
            : <><Server size={14} /> Get System Improvements</>
          }
        </button>
      </div>

      {result && (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {result.matched_case_title && (
            <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 10, padding: '10px 16px', fontSize: 13, color: 'var(--text2)' }}>
              <span style={{ color: 'var(--purple)', fontWeight: 600 }}>Matched Case: </span>
              {result.matched_case_title}
              <span style={{ marginLeft: 8, color: 'var(--text3)' }}>({result.matched_case_id})</span>
            </div>
          )}

          {result.slm_suggestion && (
            <div style={{ background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 12, padding: '14px 18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Sparkles size={15} color="var(--purple)" />
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--purple)', textTransform: 'uppercase' }}>
                  SLM-Generated Insight (google/flan-t5-small)
                </span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.6 }}>{result.slm_suggestion}</div>
            </div>
          )}

          <div className="card">
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={16} color="var(--purple)" />
              System-Level Recommendations
              <span className="badge badge-purple" style={{ marginLeft: 4 }}>
                {result.improvements?.length} actions
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {result.improvements?.map((imp, i) => (
                <ImprovementCard key={i} index={i + 1} area={imp.area} action={imp.action} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ImprovementCard({ index, area, action }) {
  const color = getColor(area)
  return (
    <div style={{
      display: 'flex', gap: 14, padding: '14px 16px',
      background: 'var(--bg3)', borderRadius: 10,
      border: `1px solid ${color}30`,
      borderLeft: `3px solid ${color}`,
    }}>
      <div style={{
        width: 28, height: 28, borderRadius: 8, flexShrink: 0,
        background: `${color}20`, border: `1px solid ${color}40`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, fontWeight: 700, color,
      }}>{index}</div>
      <div>
        <div style={{ fontSize: 13, fontWeight: 700, color, marginBottom: 5 }}>{area}</div>
        <div style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.65 }}>{action}</div>
      </div>
    </div>
  )
}

function SLMBadge({ status }) {
  if (!status) return null
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 8,
      padding: '6px 14px', borderRadius: 20,
      background: status.available ? 'rgba(16,185,129,0.1)' : 'rgba(100,116,139,0.1)',
      border: `1px solid ${status.available ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.25)'}`,
      fontSize: 12,
    }}>
      <Cpu size={13} color={status.available ? 'var(--green)' : 'var(--text3)'} />
      <span style={{ fontWeight: 600, color: status.available ? 'var(--green)' : 'var(--text3)' }}>
        SLM: {status.available ? 'Online' : 'Offline (template fallback)'}
      </span>
      <span style={{ color: 'var(--text3)' }}>{status.model}</span>
    </div>
  )
}
