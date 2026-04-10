import { useState, useEffect } from 'react'
import { getHealth } from './api.js'
import Header from './components/Header.jsx'
import ChatInterface from './components/ChatInterface.jsx'
import DatasetExplorer from './components/DatasetExplorer.jsx'
import AnalyzePanel from './components/AnalyzePanel.jsx'
import AnomalyPanel from './components/AnomalyPanel.jsx'
import ArchitectureView from './components/ArchitectureView.jsx'
import VectorStorePanel from './components/VectorStorePanel.jsx'
import MCPToolPanel from './components/MCPToolPanel.jsx'
import SystemPanel from './components/SystemPanel.jsx'
import { MessageSquare, Search, AlertTriangle, BarChart2, Layers, Database, Wrench, Server } from 'lucide-react'

const TABS = [
  { id: 'chat',         label: 'AI Chat',          Icon: MessageSquare },
  { id: 'analyze',      label: 'Query Analyzer',   Icon: Search },
  { id: 'anomaly',      label: 'Anomaly Detector', Icon: AlertTriangle },
  { id: 'system',       label: 'System Advisor',   Icon: Server },
  { id: 'dataset',      label: 'Dataset Explorer', Icon: BarChart2 },
  { id: 'vectorstore',  label: 'Vector Store',     Icon: Database },
  { id: 'mcp',          label: 'MCP Tools',        Icon: Wrench },
  { id: 'architecture', label: 'Architecture',     Icon: Layers },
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
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 7,
              padding: '12px 18px',
              background: 'none',
              color: tab === id ? 'var(--accent2)' : 'var(--text2)',
              borderBottom: tab === id ? '2px solid var(--accent)' : '2px solid transparent',
              fontWeight: tab === id ? 600 : 400,
              fontSize: 14,
              whiteSpace: 'nowrap',
              transition: 'all 0.15s',
            }}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </nav>
      <main style={{ flex: 1, padding: '24px', maxWidth: 1200, margin: '0 auto', width: '100%' }}>
        {tab === 'chat'         && <ChatInterface />}
        {tab === 'analyze'      && <AnalyzePanel />}
        {tab === 'anomaly'      && <AnomalyPanel />}
        {tab === 'system'       && <SystemPanel />}
        {tab === 'dataset'      && <DatasetExplorer />}
        {tab === 'vectorstore'  && <VectorStorePanel />}
        {tab === 'mcp'          && <MCPToolPanel />}
        {tab === 'architecture' && <ArchitectureView />}
      </main>
      <footer style={{
        textAlign: 'center', padding: '16px', color: 'var(--text3)',
        fontSize: 12, borderTop: '1px solid var(--border)',
      }}>
        Solartis AI Query Analyser · RAG + TF-IDF · Vector Store · MCP Tools · FastAPI + React
      </footer>
    </div>
  )
}
