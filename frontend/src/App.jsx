import { useState, useEffect } from 'react'
import { getHealth } from './api.js'
import Header from './components/Header.jsx'
import ChatInterface from './components/ChatInterface.jsx'
import DatasetExplorer from './components/DatasetExplorer.jsx'
import AnalyzePanel from './components/AnalyzePanel.jsx'
import AnomalyPanel from './components/AnomalyPanel.jsx'
import ArchitectureView from './components/ArchitectureView.jsx'

const TABS = [
  { id: 'chat', label: 'AI Chat', icon: '💬' },
  { id: 'analyze', label: 'Query Analyzer', icon: '🔍' },
  { id: 'anomaly', label: 'Anomaly Detector', icon: '⚠️' },
  { id: 'dataset', label: 'Dataset Explorer', icon: '📊' },
  { id: 'architecture', label: 'Architecture', icon: '🏗️' },
]

export default function App() {
  const [tab, setTab] = useState('chat')
  const [healthy, setHealthy] = useState(null)

  useEffect(() => {
    getHealth()
      .then(() => setHealthy(true))
      .catch(() => setHealthy(false))
  }, [])

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header healthy={healthy} />
      <nav style={{
        display: 'flex', gap: 4, padding: '0 24px',
        background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
        overflowX: 'auto',
      }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: '12px 18px',
              background: 'none',
              color: tab === t.id ? 'var(--accent2)' : 'var(--text2)',
              borderBottom: tab === t.id ? '2px solid var(--accent)' : '2px solid transparent',
              fontWeight: tab === t.id ? 600 : 400,
              fontSize: 14,
              whiteSpace: 'nowrap',
              transition: 'all 0.15s',
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </nav>
      <main style={{ flex: 1, padding: '24px', maxWidth: 1100, margin: '0 auto', width: '100%' }}>
        {tab === 'chat'         && <ChatInterface />}
        {tab === 'analyze'      && <AnalyzePanel />}
        {tab === 'anomaly'      && <AnomalyPanel />}
        {tab === 'dataset'      && <DatasetExplorer />}
        {tab === 'architecture' && <ArchitectureView />}
      </main>
      <footer style={{
        textAlign: 'center', padding: '16px', color: 'var(--text3)',
        fontSize: 12, borderTop: '1px solid var(--border)',
      }}>
        Solartis AI Query Analyser · RAG + TF-IDF · 10 Dataset Cases · FastAPI + React
      </footer>
    </div>
  )
}
