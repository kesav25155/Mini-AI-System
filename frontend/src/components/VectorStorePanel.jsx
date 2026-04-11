import { useState, useEffect } from 'react'
import { Database, Search, Zap, BarChart3, ChevronDown, ChevronRight, ArrowRight } from 'lucide-react'
import axios from 'axios'

const api = axios.create({ baseURL: '' })

const CATEGORY_COLORS = {
  full_table_scan:    { bg: 'rgba(239,68,68,0.12)',    border: 'rgba(239,68,68,0.3)',    text: '#ef4444' },
  json_filtering:     { bg: 'rgba(245,158,11,0.12)',   border: 'rgba(245,158,11,0.3)',   text: '#f59e0b' },
  complex_join:       { bg: 'rgba(139,92,246,0.12)',   border: 'rgba(139,92,246,0.3)',   text: '#8b5cf6' },
  high_frequency_query:{ bg:'rgba(16,185,129,0.12)',   border: 'rgba(16,185,129,0.3)',   text: '#10b981' },
  nested_subquery:    { bg: 'rgba(59,130,246,0.12)',   border: 'rgba(59,130,246,0.3)',   text: '#60a5fa' },
  aggregation_query:  { bg: 'rgba(236,72,153,0.12)',   border: 'rgba(236,72,153,0.3)',   text: '#ec4899' },
  logging_query:      { bg: 'rgba(234,179,8,0.12)',    border: 'rgba(234,179,8,0.3)',    text: '#eab308' },
  knowledge_base_query:{ bg:'rgba(20,184,166,0.12)',   border: 'rgba(20,184,166,0.3)',   text: '#14b8a6' },
  update_query:       { bg: 'rgba(249,115,22,0.12)',   border: 'rgba(249,115,22,0.3)',   text: '#f97316' },
  anomaly:            { bg: 'rgba(239,68,68,0.12)',    border: 'rgba(239,68,68,0.3)',    text: '#ef4444' },
}

function catColor(cat) {
  return CATEGORY_COLORS[cat] || { bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.25)', text: '#60a5fa' }
}

function WeightBar({ weight, maxWeight }) {
  const pct = maxWeight > 0 ? (weight / maxWeight) * 100 : 0
  const color = pct > 60 ? '#10b981' : pct > 30 ? '#3b82f6' : '#64748b'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
      <div style={{ flex: 1, height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 3, transition: 'width 0.4s ease' }} />
      </div>
      <span style={{ fontSize: 10, color: 'var(--text3)', fontFamily: 'monospace', minWidth: 48, textAlign: 'right' }}>
        {weight.toFixed(4)}
      </span>
    </div>
  )
}

function DocEmbeddingCard({ doc, isSelected, onClick }) {
  const cc = catColor(doc.category)
  const maxW = doc.top_features[0]?.weight || 1
  return (
    <div
      onClick={onClick}
      style={{
        background: isSelected ? 'var(--bg3)' : 'var(--bg2)',
        border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 10,
        padding: '14px 16px',
        cursor: 'pointer',
        transition: 'all 0.18s',
        marginBottom: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: isSelected ? 14 : 0 }}>
        {isSelected ? <ChevronDown size={14} color="var(--accent2)" /> : <ChevronRight size={14} color="var(--text3)" />}
        <span style={{ fontSize: 13, fontWeight: 600, flex: 1, color: 'var(--text)' }}>{doc.title}</span>
        <span style={{
          fontSize: 10, padding: '2px 8px', borderRadius: 12, fontWeight: 600,
          background: cc.bg, border: `1px solid ${cc.border}`, color: cc.text,
        }}>
          {doc.category.replace(/_/g, ' ')}
        </span>
        <span style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'monospace' }}>
          {doc.top_features.length} features
        </span>
      </div>
      {isSelected && (
        <div style={{ marginTop: 4 }}>
          {doc.top_features.map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5 }}>
              <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--accent2)', minWidth: 160, flexShrink: 0 }}>
                {f.feature}
              </span>
              <WeightBar weight={f.weight} maxWeight={maxW} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function SimilarityRow({ doc, queryFeatures, rank }) {
  const sim = doc.similarity
  const pct = Math.min(sim * 100, 100)
  const color = sim > 0.3 ? '#10b981' : sim > 0.1 ? '#3b82f6' : sim > 0 ? '#f59e0b' : '#64748b'
  const cc = catColor(doc.category)

  const overlap = queryFeatures
    .map(qf => {
      const docF = doc.top_features?.find(df => df.feature === qf.feature)
      return docF ? { feature: qf.feature, qw: qf.weight, dw: docF.weight } : null
    })
    .filter(Boolean)
    .slice(0, 5)

  return (
    <div style={{
      background: rank === 0 ? 'rgba(59,130,246,0.07)' : 'var(--bg2)',
      border: `1px solid ${rank === 0 ? 'rgba(59,130,246,0.35)' : 'var(--border)'}`,
      borderRadius: 8, padding: '12px 14px', marginBottom: 6,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 20, textAlign: 'right' }}>#{rank + 1}</span>
        <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>{doc.title}</span>
        <span style={{
          fontSize: 10, padding: '2px 8px', borderRadius: 12, fontWeight: 600,
          background: cc.bg, border: `1px solid ${cc.border}`, color: cc.text,
        }}>
          {doc.category.replace(/_/g, ' ')}
        </span>
        <span style={{ fontSize: 13, fontWeight: 700, color, fontFamily: 'monospace', minWidth: 48, textAlign: 'right' }}>
          {(sim * 100).toFixed(1)}%
        </span>
      </div>
      <div style={{ height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden', marginBottom: 8 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 3, transition: 'width 0.5s ease' }} />
      </div>
      {overlap.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {overlap.map((o, i) => (
            <span key={i} style={{
              fontSize: 10, fontFamily: 'monospace', padding: '2px 7px', borderRadius: 10,
              background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)', color: 'var(--accent2)',
            }}>
              {o.feature}
            </span>
          ))}
          {overlap.length > 0 && (
            <span style={{ fontSize: 10, color: 'var(--text3)', alignSelf: 'center' }}>shared features</span>
          )}
        </div>
      )}
    </div>
  )
}

export default function VectorStorePanel() {
  const [info, setInfo] = useState(null)
  const [embeddings, setEmbeddings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedDoc, setSelectedDoc] = useState(null)
  const [query, setQuery] = useState('')
  const [inspecting, setInspecting] = useState(false)
  const [inspectResult, setInspectResult] = useState(null)
  const [topN, setTopN] = useState(12)
  const [activeSection, setActiveSection] = useState('embeddings')

  useEffect(() => {
    Promise.all([
      api.get('/api/vectorstore/info'),
      api.get('/api/vectorstore/embeddings', { params: { top_n: topN } }),
    ]).then(([infoRes, embRes]) => {
      setInfo(infoRes.data)
      setEmbeddings(embRes.data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [topN])

  const handleInspect = async () => {
    if (!query.trim()) return
    setInspecting(true)
    setInspectResult(null)
    try {
      const res = await api.post('/api/vectorstore/inspect', { query: query.trim(), top_features: topN })
      setInspectResult(res.data)
      setActiveSection('inspect')
    } catch (e) {
      console.error(e)
    } finally {
      setInspecting(false)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 300, gap: 14 }}>
        <div style={{ width: 36, height: 36, border: '3px solid var(--border2)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ color: 'var(--text2)', fontSize: 14 }}>Loading vector store...</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header + Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        {[
          { label: 'Vocabulary Size', value: info?.vocabulary_size?.toLocaleString(), icon: <Database size={18} color="var(--accent2)" /> },
          { label: 'Documents Indexed', value: info?.num_documents, icon: <BarChart3 size={18} color="#10b981" /> },
          { label: 'Embedding Dims', value: info?.embedding_dims?.toLocaleString(), icon: <Zap size={18} color="#8b5cf6" /> },
          { label: 'Sparsity', value: `${info?.sparsity_pct}%`, icon: <Search size={18} color="#f59e0b" /> },
        ].map(({ label, value, icon }) => (
          <div key={label} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>{icon}<span style={{ fontSize: 12, color: 'var(--text2)' }}>{label}</span></div>
            <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'monospace', color: 'var(--text)' }}>{value ?? '—'}</div>
          </div>
        ))}
      </div>

      {/* Vectorizer config */}
      {info?.vectorizer && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 18px' }}>
          <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Vectorizer Config</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              ['Type', 'TF-IDF (sklearn)'],
              ['n-gram range', `(${info.vectorizer.ngram_range.join(', ')})`],
              ['Max features', info.vectorizer.max_features?.toLocaleString()],
              ['Sublinear TF', info.vectorizer.sublinear_tf ? 'yes' : 'no'],
              ['Stop words', info.vectorizer.stop_words],
            ].map(([k, v]) => (
              <span key={k} style={{ fontSize: 12, fontFamily: 'monospace', padding: '4px 10px', borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text2)' }}>
                <span style={{ color: 'var(--text3)' }}>{k}: </span>
                <span style={{ color: 'var(--accent2)' }}>{v}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Query inspector */}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 12, padding: 18 }}>
        <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Search size={15} color="var(--accent2)" /> Embedding Inspector
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleInspect()}
            placeholder="Enter a query to embed and inspect similarity scores..."
            style={{
              flex: 1, padding: '10px 14px', borderRadius: 8,
              background: 'var(--bg)', border: '1px solid var(--border2)',
              color: 'var(--text)', fontSize: 13,
            }}
          />
          <select
            value={topN}
            onChange={e => setTopN(Number(e.target.value))}
            style={{ padding: '10px 10px', borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--border2)', color: 'var(--text2)', fontSize: 13 }}
          >
            {[8, 12, 15, 20].map(n => <option key={n} value={n}>Top {n}</option>)}
          </select>
          <button
            onClick={handleInspect}
            disabled={inspecting || !query.trim()}
            style={{
              padding: '10px 20px', borderRadius: 8,
              background: inspecting || !query.trim() ? 'var(--bg3)' : 'var(--accent)',
              color: inspecting || !query.trim() ? 'var(--text3)' : '#000',
              fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            {inspecting ? 'Embedding...' : <><ArrowRight size={14} /> Inspect</>}
          </button>
        </div>

        {/* Quick example queries */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {['SELECT * FROM policy_data', 'JSON_EXTRACT slow query', 'bulk update lock contention', 'aggregation report slow'].map(ex => (
            <button
              key={ex}
              onClick={() => { setQuery(ex); }}
              style={{
                fontSize: 11, padding: '3px 10px', borderRadius: 20, fontFamily: 'monospace',
                background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text3)',
              }}
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {/* Section toggle */}
      <div style={{ display: 'flex', gap: 4, background: 'var(--bg2)', borderRadius: 10, padding: 4, border: '1px solid var(--border)' }}>
        {[
          { id: 'embeddings', label: 'Document Embeddings' },
          { id: 'inspect', label: 'Query Inspection', disabled: !inspectResult },
        ].map(({ id, label, disabled }) => (
          <button
            key={id}
            onClick={() => !disabled && setActiveSection(id)}
            style={{
              flex: 1, padding: '8px 0', borderRadius: 8, fontSize: 13, fontWeight: 500,
              background: activeSection === id ? 'var(--accentbg2)' : 'none',
              color: activeSection === id ? 'var(--accent)' : disabled ? 'var(--text3)' : 'var(--text2)',
              border: activeSection === id ? '1px solid rgba(0,229,160,0.3)' : '1px solid transparent',
              cursor: disabled ? 'not-allowed' : 'pointer',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Document Embeddings section */}
      {activeSection === 'embeddings' && embeddings && (
        <div>
          <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 12 }}>
            Click any document to expand its top TF-IDF feature weights. Higher weight = stronger signal in the embedding space.
          </p>
          {embeddings.documents.map(doc => (
            <DocEmbeddingCard
              key={doc.id}
              doc={doc}
              isSelected={selectedDoc === doc.id}
              onClick={() => setSelectedDoc(selectedDoc === doc.id ? null : doc.id)}
            />
          ))}
        </div>
      )}

      {/* Inspect section */}
      {activeSection === 'inspect' && inspectResult && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Expanded query */}
          {inspectResult.expanded_query !== inspectResult.query && (
            <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 16px' }}>
              <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Synonym-expanded query</p>
              <p style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text2)', lineHeight: 1.6 }}>{inspectResult.expanded_query}</p>
            </div>
          )}

          {/* Query features */}
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px' }}>
            <p style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Query Embedding — Top Features
            </p>
            {inspectResult.query_top_features.length === 0 ? (
              <p style={{ color: 'var(--text3)', fontSize: 13 }}>No significant features found. Try a more specific query.</p>
            ) : (
              inspectResult.query_top_features.map((f, i) => {
                const maxW = inspectResult.query_top_features[0]?.weight || 1
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5 }}>
                    <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--accent2)', minWidth: 180, flexShrink: 0 }}>{f.feature}</span>
                    <WeightBar weight={f.weight} maxWeight={maxW} />
                  </div>
                )
              })
            )}
          </div>

          {/* Similarity ranking */}
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 10 }}>
              Cosine Similarity Ranking
            </p>
            {inspectResult.similarities.map((doc, i) => (
              <SimilarityRow key={doc.id} doc={doc} queryFeatures={inspectResult.query_top_features} rank={i} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
