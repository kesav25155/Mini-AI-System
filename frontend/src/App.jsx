import { useState, useEffect } from 'react'
import { getHealth } from './api.js'
import ChatInterface from './components/ChatInterface.jsx'
import DatasetExplorer from './components/DatasetExplorer.jsx'
import AnalyzePanel from './components/AnalyzePanel.jsx'
import AnomalyPanel from './components/AnomalyPanel.jsx'
import ArchitectureView from './components/ArchitectureView.jsx'
import VectorStorePanel from './components/VectorStorePanel.jsx'
import MCPToolPanel from './components/MCPToolPanel.jsx'
import SystemPanel from './components/SystemPanel.jsx'
import {
  MessageSquare, Search, AlertTriangle, BarChart2,
  Layers, Database, Wrench, Server, Brain, Activity,
  ChevronRight,
} from 'lucide-react'

const TABS = [
  { id: 'chat',         label: 'AI Chat',          Icon: MessageSquare, desc: 'Ask anything' },
  { id: 'analyze',      label: 'Query Analyzer',   Icon: Search,        desc: 'Analyse SQL' },
  { id: 'anomaly',      label: 'Anomaly Detector', Icon: AlertTriangle, desc: 'Detect spikes' },
  { id: 'system',       label: 'System Advisor',   Icon: Server,        desc: 'Architecture tips' },
  { id: 'dataset',      label: 'Dataset Explorer', Icon: BarChart2,     desc: 'Browse cases' },
  { id: 'vectorstore',  label: 'Vector Store',     Icon: Database,      desc: 'TF-IDF debug' },
  { id: 'mcp',          label: 'MCP Tools',        Icon: Wrench,        desc: 'Tool dispatch' },
  { id: 'architecture', label: 'Architecture',     Icon: Layers,        desc: 'System diagram' },
]

const TAB_GROUPS = [
  { label: 'Core', ids: ['chat', 'analyze', 'anomaly'] },
  { label: 'Insights', ids: ['system', 'dataset'] },
  { label: 'Internals', ids: ['vectorstore', 'mcp', 'architecture'] },
]

export default function App() {
  const [tab, setTab] = useState('chat')
  const [healthy, setHealthy] = useState(null)
  const current = TABS.find(t => t.id === tab)

  useEffect(() => {
    const check = () => getHealth().then(() => setHealthy(true)).catch(() => setHealthy(false))
    check()
    const id = setInterval(check, 15000)
    return () => clearInterval(id)
  }, [])

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}>

      <aside style={{
        width: 'var(--sidebar-w)',
        flexShrink: 0,
        background: 'var(--sidebar)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}>
        <div style={{
          padding: '22px 18px 16px',
          borderBottom: '1px solid var(--border)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, var(--accent3), var(--accent))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
              animation: 'glow-pulse 3s ease-in-out infinite',
            }}>
              <Brain size={18} color="#000" />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 13, letterSpacing: '-0.01em', lineHeight: 1.2 }}>
                Solartis AI
              </div>
              <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 500, marginTop: 1 }}>
                Query Analyser
              </div>
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '12px 10px' }}>
          {TAB_GROUPS.map(group => (
            <div key={group.label} style={{ marginBottom: 8 }}>
              <div style={{
                fontSize: 9.5,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: 'var(--text3)',
                padding: '6px 8px 4px',
              }}>
                {group.label}
              </div>
              {group.ids.map(id => {
                const t = TABS.find(x => x.id === id)
                const active = tab === id
                return (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '9px 10px',
                      borderRadius: 8,
                      marginBottom: 2,
                      background: active ? 'var(--accentbg2)' : 'transparent',
                      border: active ? '1px solid rgba(0,229,160,0.2)' : '1px solid transparent',
                      color: active ? 'var(--accent)' : 'var(--text2)',
                      textAlign: 'left',
                      transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => { if (!active) { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = 'var(--text)' } }}
                    onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text2)' } }}
                  >
                    <t.Icon size={15} style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: active ? 700 : 500, lineHeight: 1.2 }}>
                        {t.label}
                      </div>
                      <div style={{ fontSize: 10, color: active ? 'rgba(0,229,160,0.65)' : 'var(--text3)', marginTop: 1 }}>
                        {t.desc}
                      </div>
                    </div>
                    {active && <ChevronRight size={13} style={{ flexShrink: 0, opacity: 0.6 }} />}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div style={{
          padding: '14px 16px',
          borderTop: '1px solid var(--border)',
          background: 'rgba(0,0,0,0.2)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <div style={{
              width: 7, height: 7, borderRadius: '50%',
              background: healthy === null ? 'var(--text3)' : healthy ? 'var(--accent)' : 'var(--red)',
              flexShrink: 0,
              boxShadow: healthy ? '0 0 6px rgba(0,229,160,0.8)' : 'none',
            }} />
            <span style={{ fontSize: 11, color: 'var(--text2)', fontWeight: 500 }}>
              {healthy === null ? 'Connecting…' : healthy ? 'Backend online' : 'Backend offline'}
            </span>
          </div>
          <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 6, lineHeight: 1.5 }}>
            RAG · TF-IDF · FastAPI · React
          </div>
        </div>
      </aside>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <header style={{
          height: 'var(--topbar-h)',
          flexShrink: 0,
          background: 'var(--bg2)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 28px',
          gap: 14,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
            {current && <current.Icon size={16} color="var(--accent)" />}
            <h1 style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em' }}>
              {current?.label}
            </h1>
            <span style={{
              fontSize: 11,
              color: 'var(--text3)',
              paddingLeft: 10,
              borderLeft: '1px solid var(--border2)',
              marginLeft: 4,
            }}>
              {current?.desc}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 500 }}>RAG Engine</span>
              <span className="badge badge-green">Active</span>
            </div>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '5px 12px',
              background: 'var(--bg3)',
              border: '1px solid var(--border2)',
              borderRadius: 6,
            }}>
              <Activity size={12} color={healthy === null ? 'var(--text3)' : healthy ? 'var(--accent)' : 'var(--red)'} />
              <span style={{ fontSize: 11, color: 'var(--text2)', fontWeight: 500 }}>
                {healthy === null ? 'Connecting' : healthy ? 'All Systems Go' : 'Backend Down'}
              </span>
            </div>
          </div>
        </header>

        <main style={{
          flex: 1,
          overflowY: 'auto',
          padding: '28px 32px',
          background: 'var(--bg)',
        }}>
          <div className="fade-in" key={tab} style={{ maxWidth: 980, margin: '0 auto' }}>
            {tab === 'chat'         && <ChatInterface />}
            {tab === 'analyze'      && <AnalyzePanel />}
            {tab === 'anomaly'      && <AnomalyPanel />}
            {tab === 'system'       && <SystemPanel />}
            {tab === 'dataset'      && <DatasetExplorer />}
            {tab === 'vectorstore'  && <VectorStorePanel />}
            {tab === 'mcp'          && <MCPToolPanel />}
            {tab === 'architecture' && <ArchitectureView />}
          </div>
        </main>

        <footer style={{
          flexShrink: 0,
          padding: '10px 32px',
          borderTop: '1px solid var(--border)',
          background: 'var(--bg2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>
            Solartis AI Query Analyser — Insurance PAS SQL Intelligence
          </span>
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>
            10 cases · TF-IDF RAG · MCP ready
          </span>
        </footer>
      </div>
    </div>
  )
}
