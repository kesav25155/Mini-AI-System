import { useState } from 'react'
import { detectAnomaly, scanAnomalies } from '../api.js'
import AnalysisCard from './AnalysisCard.jsx'
import { AlertTriangle, ShieldAlert, CheckCircle2, Loader, ScanSearch, Radio } from 'lucide-react'

const SCENARIOS = [
  { label: '50x Spike',       query: 'SELECT policy_id, premium_amount, state FROM policy_data WHERE status = "ACTIVE"', exec: 50,  baseline: 1 },
  { label: 'Slow Bulk Update',query: "UPDATE policy_data SET status = 'EXPIRED' WHERE expiry_date < NOW()",              exec: 310, baseline: null },
  { label: 'Audit Log Slow',  query: "SELECT * FROM audit_log WHERE created_at > '2024-01-01'",                          exec: 120, baseline: null },
  { label: 'Normal Query',    query: "SELECT * FROM config_table WHERE key = ?",                                          exec: 0.002, baseline: null },
]

const SEV_COLORS = { critical: '#ef4444', high: '#f97316', medium: '#f59e0b', low: '#84cc16', none: '#10b981' }

export default function AnomalyPanel() {
  const [mode,     setMode]     = useState('manual')
  const [query,    setQuery]    = useState('')
  const [execTime, setExecTime] = useState('')
  const [baseline, setBaseline] = useState('')
  const [result,   setResult]   = useState(null)
  const [scanData, setScanData] = useState(null)
  const [loading,  setLoading]  = useState(false)

  const runManual = async () => {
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

  const runScan = async () => {
    setLoading(true); setScanData(null)
    try {
      const res = await scanAnomalies()
      setScanData(res.data)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const loadScenario = (s) => {
    setQuery(s.query)
    setExecTime(String(s.exec))
    setBaseline(s.baseline ? String(s.baseline) : '')
    setResult(null)
  }

  const severity = result?.anomaly_detection?.severity

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={18} color="var(--yellow)" />
          Anomaly Detector
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {[
            { id: 'manual', label: 'Manual Input',  icon: <ShieldAlert size={14} /> },
            { id: 'auto',   label: 'Auto Scan All', icon: <Radio size={14} /> },
          ].map(({ id, label, icon }) => (
            <button key={id} onClick={() => { setMode(id); setResult(null); setScanData(null) }}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '7px 18px', borderRadius: 20, fontSize: 13, fontWeight: 600,
                background: mode === id ? 'rgba(239,68,68,0.12)' : 'var(--bg3)',
                color: mode === id ? '#ef4444' : 'var(--text2)',
                border: `1px solid ${mode === id ? 'rgba(239,68,68,0.3)' : 'var(--border2)'}`,
              }}>
              {icon}{label}
            </button>
          ))}
        </div>

        {mode === 'manual' ? (
          <>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: 8, textTransform: 'uppercase' }}>Pre-built Scenarios</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SCENARIOS.map(s => (
                  <button key={s.label} onClick={() => loadScenario(s)}
                    style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', color: 'var(--text2)', fontSize: 11, padding: '5px 12px', borderRadius: 20 }}
                    onMouseEnter={e => { e.target.style.borderColor = 'var(--red)'; e.target.style.color = '#ef4444' }}
                    onMouseLeave={e => { e.target.style.borderColor = 'var(--border2)'; e.target.style.color = 'var(--text2)' }}
                  >{s.label}</button>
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
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', display: 'block', marginBottom: 6 }}>Observed Time (sec)</label>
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

            <button onClick={runManual} disabled={loading || !query.trim() || !execTime}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                background: loading ? 'var(--bg3)' : 'linear-gradient(135deg, #dc2626, #9f1239)',
                color: '#fff', padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600,
                opacity: loading || !query.trim() || !execTime ? 0.5 : 1,
              }}>
              {loading ? <><Loader size={15} style={{ animation: 'spin 1s linear infinite' }} /> Detecting…</> : <><ShieldAlert size={15} /> Detect Anomaly</>}
            </button>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 16, lineHeight: 1.6 }}>
              Automatically scan all 10 dataset cases. Each case's execution time is evaluated against its threshold and baseline (if available). No input required.
            </div>
            <button onClick={runScan} disabled={loading}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                background: loading ? 'var(--bg3)' : 'linear-gradient(135deg, #dc2626, #9f1239)',
                color: '#fff', padding: '10px 24px', borderRadius: 10, fontSize: 14, fontWeight: 600,
                opacity: loading ? 0.5 : 1,
              }}>
              {loading ? <><Loader size={15} style={{ animation: 'spin 1s linear infinite' }} /> Scanning…</> : <><ScanSearch size={15} /> Auto Scan All Cases</>}
            </button>
          </>
        )}
      </div>

      {result && (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AnomalyBanner ad={result.anomaly_detection} execTime={result.execution_time_sec} baseline={result.baseline_sec} />
          <AnalysisCard analysis={result.analysis} />
        </div>
      )}

      {scanData && (
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <ScanSummary data={scanData} />
          {scanData.all_results.map(r => (
            <ScanResultCard key={r.case_id} item={r} />
          ))}
        </div>
      )}
    </div>
  )
}

function AnomalyBanner({ ad, execTime, baseline }) {
  const color = SEV_COLORS[ad?.severity] || '#64748b'
  return (
    <div style={{ background: `${color}10`, border: `2px solid ${color}`, borderRadius: 14, padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 10, flexShrink: 0,
          background: ad.is_anomaly ? 'rgba(239,68,68,0.15)' : 'rgba(16,185,129,0.15)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: `1px solid ${ad.is_anomaly ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
        }}>
          {ad.is_anomaly ? <ShieldAlert size={22} color="#ef4444" /> : <CheckCircle2 size={22} color="#10b981" />}
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 18, color }}>
            {ad.is_anomaly ? `ANOMALY DETECTED — ${ad.severity?.toUpperCase()} SEVERITY` : 'NO ANOMALY'}
          </div>
          <div style={{ color: 'var(--text2)', fontSize: 13 }}>{ad.verdict}</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Metric label="Observed" value={`${execTime}s`} />
        {baseline && <Metric label="Baseline" value={`${baseline}s`} />}
        {ad.spike_factor && <Metric label="Spike Factor" value={`${ad.spike_factor}x`} color={color} />}
      </div>
    </div>
  )
}

function ScanSummary({ data }) {
  const anomalyCount = data.anomalies_found
  const totalCount   = data.total_cases_scanned
  return (
    <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, padding: 20 }}>
      <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
        <ScanSearch size={16} color="var(--yellow)" />
        Auto Scan Complete
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Metric label="Cases Scanned"    value={totalCount} />
        <Metric label="Anomalies Found"  value={anomalyCount} color={anomalyCount > 0 ? '#ef4444' : '#10b981'} />
        <Metric label="Healthy"          value={totalCount - anomalyCount} color="#10b981" />
      </div>
    </div>
  )
}

function ScanResultCard({ item }) {
  const ad    = item.anomaly
  const color = SEV_COLORS[ad.severity] || '#64748b'
  const isAn  = ad.is_anomaly
  return (
    <div style={{
      background: 'var(--bg2)',
      border: `1px solid ${isAn ? color + '50' : 'var(--border)'}`,
      borderLeft: `4px solid ${isAn ? color : 'var(--border)'}`,
      borderRadius: 12, padding: '14px 18px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: isAn ? color : 'var(--text)' }}>
            {isAn ? <ShieldAlert size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} /> : <CheckCircle2 size={13} color="#10b981" style={{ marginRight: 6, verticalAlign: 'middle' }} />}
            {item.title}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{item.case_id} · {item.category}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className={`badge badge-${isAn ? 'red' : 'green'}`}>
            {isAn ? ad.severity?.toUpperCase() : 'HEALTHY'}
          </span>
          {ad.spike_factor && <span className="badge badge-yellow">{ad.spike_factor}x spike</span>}
        </div>
      </div>
      <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6 }}>{ad.verdict}</div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Metric label="Exec Time" value={`${item.execution_time_sec}s`} small />
        {item.baseline_latency_sec && <Metric label="Baseline" value={`${item.baseline_latency_sec}s`} small />}
        <Metric label="Label" value={item.execution_time_label} small />
      </div>
      {isAn && item.system_design_insight && (
        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text2)', padding: '8px 12px', background: 'var(--bg3)', borderRadius: 7, borderLeft: `3px solid ${color}` }}>
          <span style={{ fontWeight: 600, color }}>Insight: </span>{item.system_design_insight}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value, color, small }) {
  return (
    <div style={{ textAlign: 'center', padding: small ? '5px 12px' : '8px 16px', background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
      <div style={{ fontSize: small ? 15 : 20, fontWeight: 700, color: color || 'var(--text)' }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase' }}>{label}</div>
    </div>
  )
}
