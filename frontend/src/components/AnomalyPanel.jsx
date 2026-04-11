import { useState } from 'react'
import { detectAnomaly, scanAnomalies } from '../api.js'
import AnalysisCard from './AnalysisCard.jsx'
import { AlertTriangle, ShieldAlert, CheckCircle2, Loader, ScanSearch, Radio } from 'lucide-react'

const SCENARIOS = [
  { label: '50x Spike',       query: 'SELECT policy_id, premium_amount, state FROM policy_data WHERE status = "ACTIVE"', exec: 50,    baseline: 1 },
  { label: 'Slow Bulk Update',query: "UPDATE policy_data SET status = 'EXPIRED' WHERE expiry_date < NOW()",              exec: 310,   baseline: null },
  { label: 'Audit Log Slow',  query: "SELECT * FROM audit_log WHERE created_at > '2024-01-01'",                          exec: 120,   baseline: null },
  { label: 'Normal Query',    query: "SELECT * FROM config_table WHERE key = ?",                                          exec: 0.002, baseline: null },
]

const SEV_COLORS = {
  critical: '#ff4b6e',
  high:     '#ff7b3b',
  medium:   '#ffbc3b',
  low:      '#a3e635',
  none:     '#00e5a0',
}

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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <div className="section-title">
          <div style={{
            width: 30, height: 30, borderRadius: 7,
            background: 'var(--redbg)', border: '1px solid rgba(255,75,110,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <AlertTriangle size={14} color="var(--red)" />
          </div>
          Anomaly Detector
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 22 }}>
          {[
            { id: 'manual', label: 'Manual Input',  Icon: ShieldAlert },
            { id: 'auto',   label: 'Auto Scan All', Icon: Radio },
          ].map(({ id, label, Icon }) => (
            <button key={id}
              onClick={() => { setMode(id); setResult(null); setScanData(null) }}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '7px 16px', borderRadius: 7, fontSize: 12.5, fontWeight: 600,
                background: mode === id ? 'var(--redbg)' : 'var(--bg3)',
                color: mode === id ? 'var(--red)' : 'var(--text2)',
                border: `1px solid ${mode === id ? 'rgba(255,75,110,0.3)' : 'var(--border2)'}`,
              }}
            >
              <Icon size={13} />{label}
            </button>
          ))}
        </div>

        {mode === 'manual' ? (
          <>
            <div style={{ marginBottom: 16 }}>
              <div className="panel-label">Pre-built scenarios</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SCENARIOS.map(s => (
                  <button key={s.label} onClick={() => loadScenario(s)}
                    style={{
                      padding: '4px 12px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                      background: 'var(--bg3)', border: '1px solid var(--border2)',
                      color: 'var(--text2)', cursor: 'pointer', transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,75,110,0.4)'; e.currentTarget.style.color = 'var(--red)'; e.currentTarget.style.background = 'var(--redbg)' }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border2)'; e.currentTarget.style.color = 'var(--text2)'; e.currentTarget.style.background = 'var(--bg3)' }}
                  >{s.label}</button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="panel-label">SQL query</label>
              <textarea value={query} onChange={e => setQuery(e.target.value)} rows={3}
                placeholder="Enter the SQL query that exhibited slow performance…"
                className="textarea-field"
              />
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: 18 }}>
              <div style={{ flex: 1 }}>
                <label className="panel-label">Observed time (sec)</label>
                <input type="number" value={execTime} onChange={e => setExecTime(e.target.value)} placeholder="e.g. 50"
                  className="input-field"
                />
              </div>
              <div style={{ flex: 1 }}>
                <label className="panel-label">Baseline (sec) — optional</label>
                <input type="number" value={baseline} onChange={e => setBaseline(e.target.value)} placeholder="e.g. 1"
                  className="input-field"
                />
              </div>
            </div>

            <button onClick={runManual} disabled={loading || !query.trim() || !execTime}
              className="btn-danger">
              {loading
                ? <><Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> Detecting…</>
                : <><ShieldAlert size={14} /> Detect Anomaly</>
              }
            </button>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 18, lineHeight: 1.7,
              padding: '12px 14px', background: 'var(--bg3)', borderRadius: 8, border: '1px solid var(--border)' }}>
              Automatically scan all 10 dataset cases. Each case's execution time is evaluated against its threshold and baseline (if available). No input required.
            </div>
            <button onClick={runScan} disabled={loading} className="btn-danger">
              {loading
                ? <><Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> Scanning…</>
                : <><ScanSearch size={14} /> Auto Scan All Cases</>
              }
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
        <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
  const color = SEV_COLORS[ad?.severity] || '#555873'
  return (
    <div style={{
      background: `${color}0d`,
      border: `1px solid ${color}40`,
      borderLeft: `4px solid ${color}`,
      borderRadius: 12, padding: '20px 22px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
        <div style={{
          width: 42, height: 42, borderRadius: 10, flexShrink: 0,
          background: ad.is_anomaly ? 'var(--redbg)' : 'rgba(0,229,160,0.1)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: `1px solid ${ad.is_anomaly ? 'rgba(255,75,110,0.3)' : 'rgba(0,229,160,0.3)'}`,
        }}>
          {ad.is_anomaly ? <ShieldAlert size={20} color="var(--red)" /> : <CheckCircle2 size={20} color="var(--accent)" />}
        </div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 16, color, letterSpacing: '-0.01em' }}>
            {ad.is_anomaly ? `ANOMALY DETECTED — ${ad.severity?.toUpperCase()} SEVERITY` : 'NO ANOMALY DETECTED'}
          </div>
          <div style={{ color: 'var(--text2)', fontSize: 13, marginTop: 2 }}>{ad.verdict}</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <StatBox label="Observed" value={`${execTime}s`} />
        {baseline && <StatBox label="Baseline" value={`${baseline}s`} />}
        {ad.spike_factor && <StatBox label="Spike Factor" value={`${ad.spike_factor}x`} color={color} />}
      </div>
    </div>
  )
}

function ScanSummary({ data }) {
  const anomalyCount = data.anomalies_found
  const totalCount   = data.total_cases_scanned
  return (
    <div className="card">
      <div className="section-title">
        <ScanSearch size={16} color="var(--yellow)" />
        Auto Scan Complete
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <StatBox label="Cases Scanned"   value={totalCount} />
        <StatBox label="Anomalies Found" value={anomalyCount} color={anomalyCount > 0 ? 'var(--red)' : 'var(--accent)'} />
        <StatBox label="Healthy"         value={totalCount - anomalyCount} color="var(--accent)" />
      </div>
    </div>
  )
}

function ScanResultCard({ item }) {
  const ad    = item.anomaly
  const color = SEV_COLORS[ad.severity] || '#555873'
  const isAn  = ad.is_anomaly
  return (
    <div style={{
      background: 'var(--bg2)',
      border: `1px solid ${isAn ? color + '35' : 'var(--border)'}`,
      borderLeft: `4px solid ${isAn ? color : 'var(--border2)'}`,
      borderRadius: 10, padding: '14px 18px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13.5, color: isAn ? color : 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>
            {isAn ? <ShieldAlert size={13} /> : <CheckCircle2 size={13} color="var(--accent)" />}
            {item.title}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 3 }}>{item.case_id} · {item.category}</div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className={`badge badge-${isAn ? 'red' : 'green'}`}>
            {isAn ? ad.severity?.toUpperCase() : 'HEALTHY'}
          </span>
          {ad.spike_factor && <span className="badge badge-yellow">{ad.spike_factor}x spike</span>}
        </div>
      </div>
      <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10 }}>{ad.verdict}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <StatBox label="Exec Time" value={`${item.execution_time_sec}s`} small />
        {item.baseline_latency_sec && <StatBox label="Baseline" value={`${item.baseline_latency_sec}s`} small />}
        <StatBox label="Label" value={item.execution_time_label} small />
      </div>
      {isAn && item.system_design_insight && (
        <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text2)', padding: '10px 13px', background: 'var(--bg3)', borderRadius: 7, borderLeft: `3px solid ${color}` }}>
          <span style={{ fontWeight: 700, color }}>Insight: </span>{item.system_design_insight}
        </div>
      )}
    </div>
  )
}

function StatBox({ label, value, color, small }) {
  return (
    <div className="stat-box" style={{ padding: small ? '8px 14px' : undefined }}>
      <div className="val" style={{ fontSize: small ? 16 : undefined, color: color || 'var(--text)' }}>{value}</div>
      <div className="lbl">{label}</div>
    </div>
  )
}
