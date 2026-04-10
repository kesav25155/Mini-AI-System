import { useState } from 'react'
import {
  ArrowDown, ChevronDown, ChevronRight, ClipboardList,
  ShieldAlert, CheckCircle2, Lightbulb, GitMerge, Zap, Search,
} from 'lucide-react'

const CONF_COLOR  = { 'very high': '#10b981', 'high': '#3b82f6', 'medium': '#f59e0b', 'low': '#64748b' }
const SEVERITY_COLOR = { critical: 'red', high: 'red', medium: 'yellow', low: 'yellow', none: 'green' }

const CATEGORY_STYLES = {
  full_table_scan:     { bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.3)',   text: '#ef4444' },
  json_filtering:      { bg: 'rgba(245,158,11,0.12)',  border: 'rgba(245,158,11,0.3)',  text: '#f59e0b' },
  complex_join:        { bg: 'rgba(139,92,246,0.12)',  border: 'rgba(139,92,246,0.3)',  text: '#8b5cf6' },
  high_frequency_query:{ bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)', text: '#10b981' },
  nested_subquery:     { bg: 'rgba(59,130,246,0.12)',  border: 'rgba(59,130,246,0.3)',  text: '#60a5fa' },
  aggregation_query:   { bg: 'rgba(236,72,153,0.12)',  border: 'rgba(236,72,153,0.3)',  text: '#ec4899' },
  logging_query:       { bg: 'rgba(234,179,8,0.12)',   border: 'rgba(234,179,8,0.3)',   text: '#eab308' },
  knowledge_base_query:{ bg: 'rgba(20,184,166,0.12)', border: 'rgba(20,184,166,0.3)', text: '#14b8a6' },
  update_query:        { bg: 'rgba(249,115,22,0.12)',  border: 'rgba(249,115,22,0.3)',  text: '#f97316' },
  anomaly:             { bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.3)',   text: '#ef4444' },
}

function catStyle(cat) {
  return CATEGORY_STYLES[cat] || { bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.25)', text: '#60a5fa' }
}

function StepLabel({ num, label, color = 'var(--accent2)' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <div style={{
        width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
        background: color, display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, fontWeight: 700, color: '#fff',
      }}>
        {num}
      </div>
      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </span>
    </div>
  )
}

function Connector() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '6px 0', gap: 2 }}>
      {[0,1,2].map(i => <div key={i} style={{ width: 2, height: 6, background: 'var(--border2)', borderRadius: 1 }} />)}
      <ArrowDown size={14} color="var(--border2)" />
    </div>
  )
}

function SimilarityBar({ score }) {
  const pct = Math.min(score * 100, 100)
  const color = score > 0.3 ? '#10b981' : score > 0.1 ? '#3b82f6' : score > 0 ? '#f59e0b' : '#64748b'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 5, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 3 }} />
      </div>
      <span style={{ fontSize: 11, fontFamily: 'monospace', color, minWidth: 42, textAlign: 'right' }}>
        {(score * 100).toFixed(1)}%
      </span>
    </div>
  )
}

function Section({ label, children, mono }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 5 }}>
        {label}
      </div>
      <div style={{
        fontSize: 13, color: 'var(--text)', lineHeight: 1.65,
        fontFamily: mono ? 'monospace' : 'inherit',
        background: mono ? 'var(--bg)' : 'none',
        padding: mono ? '8px 12px' : 0,
        borderRadius: mono ? 6 : 0,
        border: mono ? '1px solid var(--border)' : 'none',
        whiteSpace: mono ? 'pre-wrap' : 'normal',
        wordBreak: 'break-all',
      }}>
        {children}
      </div>
    </div>
  )
}

function RankBadge({ rank }) {
  const labels = { 1: 'Primary Match', 2: 'Secondary Match', 3: 'Supporting Reference' }
  const colors = { 1: '#3b82f6', 2: '#8b5cf6', 3: '#64748b' }
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 9px', borderRadius: 12,
      background: `${colors[rank]}22`, border: `1px solid ${colors[rank]}55`,
      color: colors[rank], letterSpacing: '0.04em',
    }}>
      #{rank} {labels[rank]}
    </span>
  )
}

function CaseCard({ pc, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen)
  const cs = catStyle(pc.category)
  const confColor = CONF_COLOR[pc.confidence] || '#64748b'

  return (
    <div style={{
      border: `1px solid ${open ? 'var(--border2)' : 'var(--border)'}`,
      borderRadius: 10, overflow: 'hidden',
      background: open ? 'var(--bg3)' : 'var(--bg2)',
      transition: 'all 0.18s',
    }}>
      {/* Header */}
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: '100%', padding: '12px 16px', display: 'flex', alignItems: 'center',
          gap: 10, background: 'none', textAlign: 'left',
        }}
      >
        {open ? <ChevronDown size={14} color="var(--text3)" /> : <ChevronRight size={14} color="var(--text3)" />}
        <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <RankBadge rank={pc.rank} />
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{pc.title}</span>
          <span style={{
            fontSize: 10, padding: '2px 8px', borderRadius: 12, fontWeight: 600,
            background: cs.bg, border: `1px solid ${cs.border}`, color: cs.text,
          }}>
            {pc.category.replace(/_/g, ' ')}
          </span>
          {pc.is_anomaly && (
            <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 12, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontWeight: 600 }}>
              anomaly case
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <div style={{ width: 80 }}>
            <SimilarityBar score={pc.similarity_score} />
          </div>
          <span style={{ fontSize: 11, fontWeight: 700, color: confColor, minWidth: 56, textAlign: 'right', fontFamily: 'monospace' }}>
            {pc.confidence}
          </span>
        </div>
      </button>

      {/* Body */}
      {open && (
        <div style={{ padding: '0 16px 16px', animation: 'fade-in 0.2s ease-out' }}>
          {/* Why retrieved */}
          <div style={{
            background: 'rgba(59,130,246,0.07)', border: '1px solid rgba(59,130,246,0.2)',
            borderRadius: 8, padding: '9px 13px', marginBottom: 14,
            fontSize: 12.5, color: 'var(--text2)', lineHeight: 1.6, fontStyle: 'italic',
          }}>
            <span style={{ color: 'var(--accent2)', fontStyle: 'normal', fontWeight: 600 }}>Why retrieved: </span>
            {pc.why_retrieved}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 20px' }}>
            <div>
              <Section label="Matched SQL Pattern" mono>{pc.query_preview}</Section>
              <Section label="Problem Identified">{pc.problem}</Section>
              <Section label="Root Cause">{pc.root_cause}</Section>
            </div>
            <div>
              <Section label="Recommendation">{pc.suggestion}</Section>
              {pc.system_design_insight && (
                <Section label="System Design Insight">{pc.system_design_insight}</Section>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                {pc.tags.map(t => (
                  <span key={t} style={{
                    fontSize: 10, fontFamily: 'monospace', padding: '2px 8px', borderRadius: 10,
                    background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', color: 'var(--accent2)',
                  }}>
                    {t}
                  </span>
                ))}
                {pc.execution_time_label && (
                  <span style={{
                    fontSize: 10, padding: '2px 8px', borderRadius: 10,
                    background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)', color: '#f59e0b',
                  }}>
                    exec: {pc.execution_time_label}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function PipelineView({ query, analysis, meta, compact = false }) {
  const cases = analysis?.pipeline_cases || []
  const conf = analysis?.confidence
  const confColor = CONF_COLOR[conf] || 'var(--text3)'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0, animation: 'fade-in 0.3s ease-out' }}>

      {/* ── STEP 1: INPUT ─────────────────────────────────── */}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
        <StepLabel num={1} label="Input Query" color="#3b82f6" />
        <div style={{
          fontFamily: 'monospace', fontSize: 12.5, color: 'var(--text)',
          background: 'var(--bg)', border: '1px solid var(--border2)', borderRadius: 8,
          padding: '10px 14px', lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-all',
        }}>
          {query}
        </div>
        {meta && (
          <div style={{ display: 'flex', gap: 16, marginTop: 10, flexWrap: 'wrap' }}>
            {[
              { label: 'Intent Classified', value: meta.intent?.replace(/_/g, ' ') || analysis?.intent?.replace(/_/g, ' '), color: '#8b5cf6' },
              { label: 'Cases Retrieved', value: meta.retrieved_cases ?? cases.length, color: '#10b981' },
              { label: 'RAG Latency', value: meta.rag_latency_ms ? `${meta.rag_latency_ms}ms` : null, color: '#3b82f6' },
            ].filter(x => x.value).map(({ label, value, color }) => (
              <div key={label} style={{ fontSize: 12 }}>
                <span style={{ color: 'var(--text3)' }}>{label}: </span>
                <span style={{ color, fontWeight: 700 }}>{value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Connector />

      {/* ── STEP 2: VECTOR RETRIEVAL ──────────────────────── */}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
        <StepLabel num={2} label={`Vector Retrieval — ${cases.length} Cases from Knowledge Base`} color="#8b5cf6" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {cases.map(pc => (
            <div key={pc.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <RankBadge rank={pc.rank} />
              <span style={{ fontSize: 12, color: 'var(--text)', flex: 1 }}>{pc.title}</span>
              <div style={{ width: 120 }}><SimilarityBar score={pc.similarity_score} /></div>
            </div>
          ))}
          {cases.length === 0 && (
            <p style={{ fontSize: 12, color: 'var(--text3)' }}>No cases retrieved — using general knowledge base.</p>
          )}
        </div>
      </div>

      <Connector />

      {/* ── STEP 3: RETRIEVED CASES (full explanations) ───── */}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
        <StepLabel num={3} label="Retrieved Cases — Full Explanations" color="#f59e0b" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {cases.map((pc, i) => (
            <CaseCard key={pc.id} pc={pc} defaultOpen={i === 0} />
          ))}
        </div>
      </div>

      <Connector />

      {/* ── STEP 4: SYNTHESIZED RESPONSE ─────────────────── */}
      <div style={{ background: 'var(--bg2)', border: `1px solid ${confColor}44`, borderRadius: 12, padding: '14px 18px' }}>
        <StepLabel num={4} label="Synthesized Response" color="#10b981" />

        {/* Synthesis explanation */}
        {cases.length > 0 && (
          <div style={{
            fontSize: 12, color: 'var(--text3)', marginBottom: 12, padding: '8px 12px',
            background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.15)',
            borderRadius: 8, lineHeight: 1.6,
          }}>
            <span style={{ color: '#10b981', fontWeight: 600 }}>How the answer was synthesized: </span>
            The primary match <em>"{cases[0]?.title}"</em> (similarity {(cases[0]?.similarity_score * 100).toFixed(1)}%) determined the core answer.
            {cases[1] && <> Secondary context from <em>"{cases[1].title}"</em> reinforced the root cause.</>}
            {cases[2] && <> Supporting reference <em>"{cases[2].title}"</em> contributed additional optimisation context.</>}
          </div>
        )}

        {/* Narrative */}
        {analysis?.narrative && (
          <div style={{
            background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)',
            borderRadius: 8, padding: '12px 16px', marginBottom: 16,
            fontSize: 14, color: 'var(--text)', lineHeight: 1.75,
          }}>
            {analysis.narrative}
          </div>
        )}

        {/* Fields */}
        {[
          { label: 'Problem',               value: analysis?.problem },
          { label: 'Root Cause',            value: analysis?.root_cause },
          { label: 'Recommendation',        value: analysis?.suggestion },
          { label: 'System Design Insight', value: !compact && analysis?.system_design_insight },
        ].map(({ label, value }) => value ? (
          <div key={label} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
              {label}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.65 }}>{value}</div>
          </div>
        ) : null)}

        {/* Anomaly */}
        {analysis?.anomaly && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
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
                  <span style={{ fontSize: 12, color: 'var(--text2)' }}>{analysis.anomaly.spike_factor}× spike</span>
                )}
              </div>
              <div style={{ color: 'var(--text2)', lineHeight: 1.6 }}>{analysis.anomaly.verdict}</div>
            </div>
          </div>
        )}

        {/* Confidence footer */}
        <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
          {analysis?.confidence && (
            <span style={{ fontSize: 10, padding: '3px 10px', borderRadius: 12, background: `${confColor}18`, border: `1px solid ${confColor}44`, color: confColor, fontWeight: 700 }}>
              confidence: {analysis.confidence}
            </span>
          )}
          {analysis?.intent && (
            <span className="badge badge-purple">{analysis.intent.replace(/_/g, ' ')}</span>
          )}
          {analysis?.matched_case_id && (
            <span style={{ fontSize: 10, padding: '3px 10px', borderRadius: 12, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text3)' }}>
              primary match: {analysis.matched_case_id}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
