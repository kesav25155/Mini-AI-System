import { useState } from 'react'
import { analyzeQuery, suggestOptimization } from '../api.js'
import PipelineView from './PipelineView.jsx'
import { Search, Zap, Loader, ListChecks, ChevronRight } from 'lucide-react'

const EXAMPLE_QUERIES = [
  { label: 'Full Table Scan',  q: 'SELECT * FROM policy_data', time: 2469 },
  { label: 'JSON Filter',      q: "SELECT * FROM policy_data WHERE JSON_EXTRACT(data, '$.policy.state') = 'CA'", time: 25 },
  { label: 'Complex Join',     q: 'SELECT p.policy_id, c.claim_amount FROM policy_data p JOIN claims_data c ON p.policy_id = c.policy_id WHERE p.status = "ACTIVE"', time: 38 },
  { label: 'Nested Subquery',  q: 'SELECT * FROM claims_data WHERE policy_id IN (SELECT policy_id FROM policy_data WHERE premium_amount > 1000)', time: 18 },
  { label: 'Audit Log',        q: "SELECT * FROM audit_log WHERE created_at > '2024-01-01' ORDER BY created_at DESC", time: 120 },
]

const MODES = [
  { id: 'analyze',  label: 'Analyse (RAG)',          Icon: Search },
  { id: 'optimize', label: 'Suggest Optimisations',  Icon: Zap },
]

export default function AnalyzePanel() {
  const [query,     setQuery]     = useState('')
  const [execTime,  setExecTime]  = useState('')
  const [topK,      setTopK]      = useState(3)
  const [result,    setResult]    = useState(null)
  const [optResult, setOptResult] = useState(null)
  const [loading,   setLoading]   = useState(false)
  const [mode,      setMode]      = useState('analyze')

  const run = async () => {
    if (!query.trim()) return
    setLoading(true); setResult(null); setOptResult(null)
    try {
      if (mode === 'optimize') {
        const res = await suggestOptimization(query, execTime ? parseFloat(execTime) : null)
        setOptResult(res.data)
      } else {
        const res = await analyzeQuery(query, topK, execTime ? parseFloat(execTime) : null)
        setResult(res.data)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      <div className="card">
        <div className="section-title">
          <div style={{
            width: 30, height: 30, borderRadius: 7,
            background: 'var(--accentbg2)',
            border: '1px solid rgba(0,229,160,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Search size={14} color="var(--accent)" />
          </div>
          Query Analyser
        </div>

        <div style={{ marginBottom: 16 }}>
          <div className="panel-label">Quick examples</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {EXAMPLE_QUERIES.map(ex => (
              <button
                key={ex.label}
                onClick={() => { setQuery(ex.q); setExecTime(String(ex.time)) }}
                className="chip"
              >
                {ex.label}
                <ChevronRight size={10} style={{ marginLeft: 2, opacity: 0.5 }} />
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label className="panel-label">SQL query or natural language description</label>
          <textarea
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Enter a SQL query or describe the performance problem…"
            rows={4}
            className="textarea-field"
          />
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label className="panel-label">Execution time (sec)</label>
            <input
              type="number" value={execTime} onChange={e => setExecTime(e.target.value)}
              placeholder="e.g. 25.5"
              className="input-field"
            />
          </div>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label className="panel-label">Top-K results</label>
            <input
              type="number" value={topK} onChange={e => setTopK(Number(e.target.value))} min={1} max={5}
              className="input-field"
            />
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <label className="panel-label">Analysis mode</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {MODES.map(m => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                    padding: '8px 10px', borderRadius: 7, fontSize: 12, fontWeight: 600,
                    background: mode === m.id ? 'var(--accentbg2)' : 'var(--bg3)',
                    border: `1px solid ${mode === m.id ? 'rgba(0,229,160,0.3)' : 'var(--border2)'}`,
                    color: mode === m.id ? 'var(--accent)' : 'var(--text2)',
                  }}
                >
                  <m.Icon size={12} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={run}
          disabled={loading || !query.trim()}
          className="btn-primary"
        >
          {loading
            ? <><Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> Analysing…</>
            : mode === 'optimize'
              ? <><Zap size={14} /> Suggest Optimisations</>
              : <><Search size={14} /> Analyse Query</>
          }
        </button>
      </div>

      {result && (
        <div className="fade-in">
          <PipelineView
            query={query}
            analysis={result.analysis}
            meta={{ ...result.meta, intent: result.intent }}
          />
        </div>
      )}

      {optResult && (
        <div className="fade-in card">
          <div className="section-title">
            <ListChecks size={16} color="var(--accent)" />
            Optimisation Steps
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {optResult.optimisation_steps?.map(step => (
              <div key={step.step} style={{
                display: 'flex', gap: 12, padding: '12px 14px',
                background: 'var(--bg3)', borderRadius: 8,
                border: '1px solid var(--border)',
                borderLeft: '3px solid var(--accent)',
              }}>
                <div style={{
                  width: 22, height: 22, borderRadius: 6,
                  background: 'var(--accentbg2)', border: '1px solid rgba(0,229,160,0.3)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 800, flexShrink: 0, color: 'var(--accent)',
                }}>
                  {step.step}
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.6, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text)' }}>
                  {step.action}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
