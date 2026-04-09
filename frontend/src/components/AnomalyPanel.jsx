import { useState } from 'react'
import { detectAnomaly } from '../api.js'
import AnalysisCard from './AnalysisCard.jsx'
import { AlertTriangle, ShieldAlert, CheckCircle2, Loader, Timer } from 'lucide-react'

const SCENARIOS = [
  { label: '50x Spike',       query: 'SELECT policy_id, premium_amount, state FROM policy_data WHERE status = "ACTIVE"', exec: 50, baseline: 1 },
  { label: 'Slow Bulk Update',query: "UPDATE policy_data SET status = 'EXPIRED' WHERE expiry_date < NOW()", exec: 310, baseline: null },
  { label: 'Audit Log Slow',  query: "SELECT * FROM audit_log WHERE created_at > '2024-01-01'", exec: 120, baseline: null },
  { label: 'Normal Query',    query: "SELECT * FROM config_table WHERE key = ?", exec: 0.002, baseline: null },
]

export default function AnomalyPanel() {
  const [query,    setQuery]    = useState('')
  const [execTime, setExecTime] = useState('')
  const [baseline, setBaseline] = useState('')
  const [result,   setResult]   = useState(null)
  const [loading,  setLoading]  = useState(false)

  const run = async () => {
    if (!query.trim() || !execTime) return
    setLoading(true); setResult(null)
    try {
      const res = await detectAnomaly({
        query,
        execution_time_sec: parseFloat(execTime),
        baseline_sec: baseline ? parseFloat(baseline) : null,
      })
      setResult(res.data)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const loadScenario = (s) => {
    setQuery(s.query)
    setExecTime(String(s.exec))
    setBaseline(s.baseline ? String(s.baseline) : '')
    setResult(null)
  }

  const severity      = result?.anomaly_detection?.severity
  const severityColors = { critical: '#ef4444', high: '#f97316', medium: '#f59e0b', low: '#84cc16', none: '#10b981' }
  const bg = severity ? `${severityColors[severity]}15` : 'transparent'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={18} color="var(--yellow)" />
          Anomaly Detector
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: 8, textTransform: 'uppercase' }}>Pre-built Scenarios</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {SCENARIOS.map(s => (
              <button key={s.label} onClick={() => loadScenario(s)}
                style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', color: 'var(--text2)', fontSize: 11, padding: '5px 12px', borderRadius: 20 }}
                onMouseEnter={e => { e.target.style.borderColor = 'var(--red)'; e.target.style.color = '#ef4444' }}
                onMouseLeave={e => { e.target.style.borderColor = 'var(--border2)'; e.target.style.color = 'var(--text2)' }}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>SQL Query</label>
          <textarea value={query} onChange={e => setQuery(e.target.value)} rows={3}
            placeholder="Enter the SQL query that exhibited slow performance…"
            style={{ width: '100%', padding: '10px 14px', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 13, color: 'var(--text)', fontFamily: 'JetBrains Mono, monospace', resize: 'vertical' }}
          />
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Observed Execution Time (sec)</label>
            <input type="number" value={execTime} onChange={e => setExecTime(e.target.value)} placeholder="e.g. 50"
              style={{ width: '100%', padding: '8px 12px', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 13 }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Baseline (sec) — optional</label>
            <input type="number" value={baseline} onChange={e => setBaseline(e.target.value)} placeholder="e.g. 1"
              style={{ width: '100%', padding: '8px 12px', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 8, fontSize: 13 }}
            />
          </div>
        </div>

        <button onClick={run} disabled={loading || !query.trim() || !execTime}
          style={{
            display: 'flex', alignItems: 'center', gap: 7,
            background: loading ? 'var(--bg3)' : 'linear-gradient(135deg, #dc2626, #9f1239)',
            color: '#fff', padding: '10px 24px', borderRadius: 10,
            fontSize: 14, fontWeight: 600,
            opacity: loading || !query.trim() || !execTime ? 0.5 : 1,
          }}>
          {loading
            ? <><Loader size={15} style={{ animation: 'spin 1s linear infinite' }} /> Detecting…</>
            : <><ShieldAlert size={15} /> Detect Anomaly</>
          }
        </button>
      </div>

      {result && (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: bg, border: `2px solid ${severityColors[severity] || '#64748b'}`, borderRadius: 14, padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 10, flexShrink: 0,
                background: result.anomaly_detection.is_anomaly
                  ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: `1px solid ${result.anomaly_detection.is_anomaly ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
              }}>
                {result.anomaly_detection.is_anomaly
                  ? <ShieldAlert size={22} color="#ef4444" />
                  : <CheckCircle2 size={22} color="#10b981" />
                }
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 18, color: severityColors[severity] }}>
                  {result.anomaly_detection.is_anomaly
                    ? `ANOMALY DETECTED — ${severity?.toUpperCase()} SEVERITY`
                    : 'NO ANOMALY'}
                </div>
                <div style={{ color: 'var(--text2)', fontSize: 13 }}>{result.anomaly_detection.verdict}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <Metric label="Observed"     value={`${result.execution_time_sec}s`} />
              {result.baseline_sec && <Metric label="Baseline" value={`${result.baseline_sec}s`} />}
              {result.anomaly_detection.spike_factor && (
                <Metric label="Spike Factor" value={`${result.anomaly_detection.spike_factor}x`} color={severityColors[severity]} />
              )}
            </div>
          </div>
          <AnalysisCard analysis={result.analysis} />
        </div>
      )}
    </div>
  )
}

function Metric({ label, value, color }) {
  return (
    <div style={{ textAlign: 'center', padding: '8px 16px', background: 'var(--bg2)', borderRadius: 8, border: '1px solid var(--border)' }}>
      <div style={{ fontSize: 20, fontWeight: 700, color: color || 'var(--text)' }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase' }}>{label}</div>
    </div>
  )
}
