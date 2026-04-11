import { useState, useEffect } from 'react'
import { getCases } from '../api.js'
import { BarChart2, Loader } from 'lucide-react'

const CATS = [
  'all', 'full_table_scan', 'json_filtering', 'complex_join',
  'high_frequency_query', 'nested_subquery', 'aggregation_query',
  'logging_query', 'knowledge_base_query', 'update_query', 'anomaly',
]
const TIME_COLOR = {
  'very high':   '#ef4444',
  'high':        '#f97316',
  'medium-high': '#f59e0b',
  'medium':      '#eab308',
  'low':         '#10b981',
  'very low':    '#34d399',
  'anomaly':     '#8b5cf6',
}

export default function DatasetExplorer() {
  const [cases,    setCases]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [cat,      setCat]      = useState('all')
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    setLoading(true)
    getCases(cat === 'all' ? null : cat)
      .then(r => { setCases(r.data.cases); setSelected(null) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [cat])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ padding: '12px 16px' }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <BarChart2 size={16} color="var(--accent2)" />
          Dataset Explorer — {cases.length} cases
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {CATS.map(c => (
            <button key={c} onClick={() => setCat(c)}
              style={{
                background: cat === c ? 'var(--accentbg2)' : 'var(--bg3)',
                border: `1px solid ${cat === c ? 'rgba(0,229,160,0.35)' : 'var(--border2)'}`,
                color: cat === c ? 'var(--accent)' : 'var(--text2)',
                fontSize: 11, padding: '4px 12px', borderRadius: 6, fontWeight: cat === c ? 700 : 400,
              }}>
              {c.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} />
          Loading dataset…
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1fr' : '1fr', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {cases.map(c => (
              <div key={c.id}
                onClick={() => setSelected(selected?.id === c.id ? null : c)}
                className="card fade-in"
                style={{
                  cursor: 'pointer', transition: 'all 0.15s',
                  borderColor: selected?.id === c.id ? 'rgba(0,229,160,0.4)' : 'var(--border)',
                  background: selected?.id === c.id ? 'var(--accentbg)' : 'var(--bg2)',
                }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{c.title}</div>
                  <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    <span className="badge" style={{
                      background: `${TIME_COLOR[c.execution_time_label] || '#64748b'}20`,
                      color: TIME_COLOR[c.execution_time_label] || '#64748b',
                      border: `1px solid ${TIME_COLOR[c.execution_time_label] || '#64748b'}40`,
                    }}>
                      {c.execution_time_label}
                    </span>
                    {c.is_anomaly && <span className="badge badge-red">anomaly</span>}
                  </div>
                </div>
                <code style={{ fontSize: 11, color: 'var(--text3)', display: 'block', marginBottom: 8, padding: '6px 8px', background: 'var(--bg3)', borderRadius: 6 }}>
                  {c.query_preview}
                </code>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {c.tags.map(t => (
                    <span key={t} className="badge badge-blue">{t}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {selected && (
            <div className="card fade-in" style={{ position: 'sticky', top: 20, alignSelf: 'flex-start', borderColor: 'var(--accent)' }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, color: 'var(--accent2)' }}>{selected.title}</div>
              <Section label="Category"       value={selected.category} />
              <Section label="Execution Time" value={selected.execution_time_label} />
              <Section label="Query"          value={selected.query_preview} mono />
              <div style={{ marginTop: 14, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {selected.tags.map(t => <span key={t} className="badge badge-blue">{t}</span>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Section({ label, value, mono }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 4 }}>{label}</div>
      <div style={{
        fontSize: 13,
        fontFamily: mono ? 'JetBrains Mono, monospace' : 'inherit',
        background: mono ? 'var(--bg3)' : 'none',
        padding: mono ? '8px 10px' : 0,
        borderRadius: mono ? 6 : 0,
      }}>
        {value}
      </div>
    </div>
  )
}
