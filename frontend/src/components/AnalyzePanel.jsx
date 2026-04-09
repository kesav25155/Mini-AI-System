import { useState } from 'react'
import { analyzeQuery, suggestOptimization } from '../api.js'
import AnalysisCard from './AnalysisCard.jsx'
import { Search, Zap, Loader, ListChecks } from 'lucide-react'

const EXAMPLE_QUERIES = [
  { label: 'Full Table Scan',  q: 'SELECT * FROM policy_data', time: 2469 },
  { label: 'JSON Filter',      q: "SELECT * FROM policy_data WHERE JSON_EXTRACT(data, '$.policy.state') = 'CA'", time: 25 },
  { label: 'Complex Join',     q: 'SELECT p.policy_id, c.claim_amount FROM policy_data p JOIN claims_data c ON p.policy_id = c.policy_id WHERE p.status = "ACTIVE"', time: 38 },
  { label: 'Nested Subquery',  q: 'SELECT * FROM claims_data WHERE policy_id IN (SELECT policy_id FROM policy_data WHERE premium_amount > 1000)', time: 18 },
  { label: 'Audit Log',        q: "SELECT * FROM audit_log WHERE created_at > '2024-01-01' ORDER BY created_at DESC", time: 120 },
]

export default function AnalyzePanel() {
  const [query,    setQuery]    = useState('')
  const [execTime, setExecTime] = useState('')
  const [topK,     setTopK]     = useState(3)
  const [result,   setResult]   = useState(null)
  const [optResult,setOptResult]= useState(null)
  const [loading,  setLoading]  = useState(false)
  const [mode,     setMode]     = useState('analyze')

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
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Search size={18} color="var(--accent2)" />
          Query Analyser
        </div>

        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: 8, textTransform: 'uppercase' }}>Quick Examples</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {EXAMPLE_QUERIES.map(ex => (
              <button key={ex.label}
                onClick={() => { setQuery(ex.q); setExecTime(String(ex.time)) }}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', color: 'var(--text2)', fontSize: 11, padding: '4px 10px', borderRadius: 20 }}
                onMouseEnter={e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.color = 'var(--accent2)' }}
                onMouseLeave={e => { e.target.style.borderColor = 'var(--border2)'; e.target.style.color = 'var(--text2)' }}
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
            SQL Query or Natural Language
          </label>
          <textarea
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Enter a SQL query or describe the performance problem…"
            rows={4}
            style={{
              width: '100%', padding: '10px 14px',
              background: 'var(--bg3)', border: '1px solid var(--border2)',
              borderRadius: 8, fontSize: 13, color: 'var(--text)',
              fontFamily: 'JetBrains Mono, monospace', resize: 'vertical',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              Execution Time (sec)
            </label>
            <input
              type="number" value={execTime} onChange={e => setExecTime(e.target.value)}
              placeholder="e.g. 25.5"
              style={{ width: '100%', padding: '8px 12px', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 13 }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              Results (top-K)
            </label>
            <input
              type="number" value={topK} onChange={e => setTopK(Number(e.target.value))} min={1} max={5}
              style={{ width: '100%', padding: '8px 12px', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 13 }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 160 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>
              Mode
            </label>
            <select value={mode} onChange={e => setMode(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 13, color: 'var(--text)' }}>
              <option value="analyze">Analyse (RAG)</option>
              <option value="optimize">Suggest Optimisations</option>
            </select>
          </div>
        </div>

        <button onClick={run} disabled={loading || !query.trim()}
          style={{
            display: 'flex', alignItems: 'center', gap: 7,
            background: loading ? 'var(--bg3)' : 'linear-gradient(135deg, var(--accent), var(--accent3))',
            color: '#fff', padding: '10px 24px', borderRadius: 10,
            fontSize: 14, fontWeight: 600,
            opacity: loading || !query.trim() ? 0.5 : 1,
            boxShadow: loading ? 'none' : '0 0 20px rgba(59,130,246,0.3)',
          }}>
          {loading
            ? <><Loader size={15} style={{ animation: 'spin 1s linear infinite' }} /> Analysing…</>
            : mode === 'optimize'
              ? <><Zap size={15} /> Suggest Optimisations</>
              : <><Search size={15} /> Analyse Query</>
          }
        </button>
      </div>

      {result && (
        <div className="fade-in">
          <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
            <div className="card" style={{ flex: 1, minWidth: 120, textAlign: 'center' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent2)' }}>{result.meta?.retrieved_cases}</div>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>Cases Retrieved</div>
            </div>
            <div className="card" style={{ flex: 1, minWidth: 120, textAlign: 'center' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--green)' }}>{result.meta?.rag_latency_ms}ms</div>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>RAG Latency</div>
            </div>
            <div className="card" style={{ flex: 1, minWidth: 120, textAlign: 'center' }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--purple)' }}>{result.intent?.replace('_', ' ')}</div>
              <div style={{ fontSize: 12, color: 'var(--text3)' }}>Intent</div>
            </div>
          </div>
          <AnalysisCard analysis={result.analysis} />
        </div>
      )}

      {optResult && (
        <div className="fade-in card">
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ListChecks size={17} color="var(--accent2)" />
            Optimisation Steps
          </div>
          {optResult.optimisation_steps?.map(step => (
            <div key={step.step} style={{ display: 'flex', gap: 12, marginBottom: 12, padding: '10px 14px', background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--accent3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0, color: '#fff' }}>
                {step.step}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.6, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text)' }}>
                {step.action}
              </div>
            </div>
          ))}
          {optResult.analysis && <AnalysisCard analysis={optResult.analysis} compact />}
        </div>
      )}
    </div>
  )
}
