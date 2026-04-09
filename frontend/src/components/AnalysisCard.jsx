import { ClipboardList, ShieldAlert, CheckCircle2 } from 'lucide-react'

const CONF_COLOR  = { 'very high': 'green', 'high': 'green', 'medium': 'yellow', 'low': 'yellow' }
const SEVERITY_COLOR = { critical: 'red', high: 'red', medium: 'yellow', low: 'yellow', none: 'green' }

function Field({ label, value, mono }) {
  if (!value) return null
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{
        fontSize: 11, fontWeight: 600, color: 'var(--text3)',
        textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4,
      }}>
        {label}
      </div>
      <div style={{
        fontSize: 13, color: 'var(--text)', lineHeight: 1.6,
        fontFamily: mono ? 'JetBrains Mono, monospace' : 'inherit',
        background: mono ? 'var(--bg3)' : 'none',
        padding: mono ? '8px 12px' : 0,
        borderRadius: mono ? 6 : 0,
        border: mono ? '1px solid var(--border)' : 'none',
      }}>
        {value}
      </div>
    </div>
  )
}

export default function AnalysisCard({ analysis, compact }) {
  if (!analysis) return null
  const confColor = CONF_COLOR[analysis.confidence] || 'blue'

  return (
    <div style={{
      background: 'var(--bg3)', border: '1px solid var(--border2)',
      borderRadius: 12, padding: compact ? 14 : 20,
      animation: 'fade-in 0.3s ease-out',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 14, flexWrap: 'wrap', gap: 8,
      }}>
        <div style={{
          fontWeight: 600, fontSize: 13, color: 'var(--accent2)',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <ClipboardList size={14} />
          {analysis.matched_case_title || 'AI Analysis'}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {analysis.confidence && (
            <span className={`badge badge-${confColor}`}>Confidence: {analysis.confidence}</span>
          )}
          {analysis.intent && (
            <span className="badge badge-purple">{analysis.intent.replace('_', ' ')}</span>
          )}
        </div>
      </div>

      {!compact && analysis.narrative && (
        <div style={{
          background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)',
          borderRadius: 8, padding: '10px 14px', marginBottom: 14,
          fontSize: 13, color: 'var(--text)', lineHeight: 1.7,
        }}>
          {analysis.narrative}
        </div>
      )}

      <Field label="Problem"             value={analysis.problem} />
      <Field label="Root Cause"          value={analysis.root_cause} />
      <Field label="Suggestion"          value={analysis.suggestion} />
      {!compact && <Field label="System Design Insight" value={analysis.system_design_insight} />}

      {analysis.anomaly && (
        <div style={{ marginBottom: 10 }}>
          <div style={{
            fontSize: 11, fontWeight: 600, color: 'var(--text3)',
            textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4,
          }}>
            Anomaly Detection
          </div>
          <div style={{
            background: analysis.anomaly.is_anomaly ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)',
            border: `1px solid ${analysis.anomaly.is_anomaly ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
            borderRadius: 8, padding: '10px 14px', fontSize: 13,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              {analysis.anomaly.is_anomaly
                ? <ShieldAlert size={16} color="#ef4444" />
                : <CheckCircle2 size={16} color="#10b981" />
              }
              <span className={`badge badge-${SEVERITY_COLOR[analysis.anomaly.severity] || 'blue'}`}>
                {analysis.anomaly.severity} severity
              </span>
              {analysis.anomaly.spike_factor && (
                <span style={{ fontSize: 12, color: 'var(--text2)' }}>
                  {analysis.anomaly.spike_factor}× spike
                </span>
              )}
            </div>
            <div style={{ color: 'var(--text2)', lineHeight: 1.6 }}>{analysis.anomaly.verdict}</div>
          </div>
        </div>
      )}

      {!compact && analysis.related_cases && analysis.related_cases.length > 0 && (
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <div style={{
            fontSize: 11, fontWeight: 600, color: 'var(--text3)',
            textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8,
          }}>
            Related Cases
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {analysis.related_cases.map(c => (
              <div key={c.id} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '6px 10px', background: 'var(--bg2)', borderRadius: 6, fontSize: 12,
              }}>
                <div>
                  <span style={{ color: 'var(--text2)', fontWeight: 500 }}>{c.title}</span>
                  <span style={{ color: 'var(--text3)', marginLeft: 8 }}>({c.category})</span>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--text3)' }}>sim: {c.similarity_score}</span>
                  {c.tags.slice(0, 2).map(tag => (
                    <span key={tag} className="badge badge-blue">{tag}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
