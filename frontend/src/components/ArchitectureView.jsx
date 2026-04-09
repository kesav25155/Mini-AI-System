export default function ArchitectureView() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 6 }}>🏗️ System Architecture</div>
        <div style={{ color: 'var(--text3)', fontSize: 13 }}>RAG-powered SQL performance intelligence platform</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <Layer title="User Interface" icon="🖥️" color="#3b82f6" items={[
          'React + Vite SPA',
          'AI Chat Interface',
          'Query Analyser Panel',
          'Anomaly Detector',
          'Dataset Explorer',
        ]} />
        <Layer title="API Layer" icon="⚡" color="#8b5cf6" items={[
          'FastAPI (Python)',
          'GET /analyze/query',
          'POST /detect/anomaly',
          'GET /suggest/optimization',
          'POST /api/chat',
        ]} />
        <Layer title="RAG Engine" icon="🧠" color="#10b981" items={[
          'TF-IDF Vectorizer (n-gram 1-2)',
          'Cosine Similarity Retrieval',
          'Intent Classifier',
          'Top-K Case Retrieval',
          'Sklearn + Numpy',
        ]} />
        <Layer title="Dataset" icon="📊" color="#f59e0b" items={[
          '10 Curated Cases',
          'Full Table Scan',
          'JSON Field Filtering',
          'Complex Joins',
          'Anomaly Scenarios',
        ]} />
        <Layer title="Response Generator" icon="✍️" color="#ef4444" items={[
          'Intent-aware Narratives',
          'Structured JSON Output',
          'Multi-case Synthesis',
          'Confidence Scoring',
          'System Design Insights',
        ]} />
        <Layer title="Anomaly Detection" icon="🚨" color="#f97316" items={[
          'Baseline Comparison',
          'Spike Factor Calculation',
          'Severity Classification',
          'Absolute Thresholds',
          'Rule-based Detection',
        ]} />
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14 }}>📐 Data Flow</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 0, flexWrap: 'wrap', rowGap: 8 }}>
          {[
            { step: '1', label: 'User Query' },
            { step: '→', label: null },
            { step: '2', label: 'Intent Classification' },
            { step: '→', label: null },
            { step: '3', label: 'TF-IDF Vectorisation' },
            { step: '→', label: null },
            { step: '4', label: 'Cosine Similarity Retrieval' },
            { step: '→', label: null },
            { step: '5', label: 'Response Generation' },
            { step: '→', label: null },
            { step: '6', label: 'Structured Output' },
          ].map((item, i) => item.label ? (
            <div key={i} style={{ textAlign: 'center', padding: '8px 14px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8 }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>{item.step}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{item.label}</div>
            </div>
          ) : (
            <div key={i} style={{ color: 'var(--text3)', fontSize: 20, padding: '0 4px' }}>→</div>
          ))}
        </div>
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14 }}>🚀 Production Improvements</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          {[
            { title: 'Semantic Embeddings', desc: 'Replace TF-IDF with sentence-transformers (SBERT) or OpenAI embeddings for deeper semantic understanding.', icon: '🔗' },
            { title: 'Vector Database', desc: 'Use pgvector, Pinecone, or Weaviate for ANN search at scale over millions of query patterns.', icon: '🗄️' },
            { title: 'LLM Integration', desc: 'Pass retrieved context to GPT-4 or Claude for natural, contextual explanations with chain-of-thought reasoning.', icon: '🤖' },
            { title: 'Real-time Monitoring', desc: 'Connect to MySQL slow query log or pg_stat_statements for live anomaly detection and alerting.', icon: '📡' },
            { title: 'Feedback Loop', desc: 'Collect user feedback on suggestions to fine-tune retrieval rankings and improve accuracy over time.', icon: '🔄' },
            { title: 'Multi-tenant', desc: 'Isolate knowledge bases per insurance carrier with RBAC for PAS enterprise deployments.', icon: '🏢' },
          ].map(item => (
            <div key={item.title} style={{ padding: '14px', background: 'var(--bg3)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 20, marginBottom: 6 }}>{item.icon}</div>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4, color: 'var(--accent2)' }}>{item.title}</div>
              <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.6 }}>{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Layer({ title, icon, color, items }) {
  return (
    <div style={{ background: 'var(--bg2)', border: `1px solid ${color}30`, borderRadius: 12, padding: 16, borderTop: `3px solid ${color}` }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span>{icon}</span>
        <span style={{ color }}>{title}</span>
      </div>
      {items.map(item => (
        <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontSize: 13, color: 'var(--text2)' }}>
          <div style={{ width: 5, height: 5, borderRadius: '50%', background: color, flexShrink: 0 }} />
          {item}
        </div>
      ))}
    </div>
  )
}
