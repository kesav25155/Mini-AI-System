import { useState, useRef, useEffect } from 'react'
import { chat } from '../api.js'
import PipelineView from './PipelineView.jsx'
import { User, Brain, Send, AlertCircle, GitMerge, ChevronDown, ChevronRight, Sparkles } from 'lucide-react'

function ChatPipeline({ content, analysis }) {
  const [open, setOpen] = useState(false)
  const cases = analysis?.pipeline_cases || []
  if (cases.length === 0) return null

  return (
    <div style={{ marginTop: 6 }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 11,
          padding: '4px 12px', borderRadius: 20, fontWeight: 600,
          background: open ? 'rgba(59,130,246,0.12)' : 'var(--bg3)',
          border: `1px solid ${open ? 'rgba(59,130,246,0.3)' : 'var(--border)'}`,
          color: open ? 'var(--accent2)' : 'var(--text3)',
        }}
      >
        <GitMerge size={12} />
        {open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
        {open ? 'Hide pipeline' : `Show pipeline · ${cases.length} cases used`}
      </button>
      {open && (
        <div style={{ marginTop: 10, animation: 'fade-in 0.2s ease-out' }}>
          <PipelineView
            query={content}
            analysis={analysis}
            meta={{ intent: analysis.intent, retrieved_cases: cases.length }}
            compact
          />
        </div>
      )}
    </div>
  )
}

const STARTERS = [
  'Why is SELECT * FROM policy_data so slow?',
  'How can I optimize a JSON_EXTRACT query?',
  'Is a 50-second latency spike from 1 second normal?',
  'What would you change for production scale design?',
  'Why does the audit log query take 120 seconds?',
  'How to fix a bulk UPDATE locking the table?',
]

export default function ChatInterface() {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hello! I'm the Solartis AI Query Analyser. Ask me anything about SQL query performance, anomalies, or optimisations for insurance PAS platforms.",
      analysis: null,
    }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async (overrideText) => {
    // Always resolve text from override (starter buttons) or live input state
    const text = overrideText !== undefined ? String(overrideText) : input
    if (!text.trim() || loading) return
    const userMsg = { role: 'user', content: text, analysis: null }
    setMessages(m => [...m, userMsg])
    setInput('')
    setLoading(true)
    try {
      const res = await chat(text)
      const { reply, structured_analysis, slm_used } = res.data
      setMessages(m => [...m, { role: 'assistant', content: reply, analysis: structured_analysis, slm_used }])
    } catch (e) {
      setMessages(m => [...m, {
        role: 'assistant',
        content: 'Could not reach the backend. Make sure it is running.',
        analysis: null,
        isError: true,
      }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 180px)' }}>
      <div style={{
        flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16,
        paddingBottom: 8,
      }}>
        {messages.map((msg, i) => (
          <div key={i} className="fade-in" style={{
            display: 'flex',
            flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
            gap: 10, alignItems: 'flex-start',
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
              background: msg.role === 'user'
                ? 'linear-gradient(135deg, #3b82f6, #1d4ed8)'
                : msg.isError
                  ? 'linear-gradient(135deg, #dc2626, #9f1239)'
                  : 'linear-gradient(135deg, #7c3aed, #4f46e5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {msg.role === 'user'
                ? <User size={15} color="#fff" />
                : msg.isError
                  ? <AlertCircle size={15} color="#fff" />
                  : <Brain size={15} color="#fff" />
              }
            </div>
            <div style={{ maxWidth: '80%', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{
                background: msg.role === 'user' ? 'rgba(59,130,246,0.15)' : 'var(--bg2)',
                border: `1px solid ${msg.role === 'user' ? 'rgba(59,130,246,0.3)' : 'var(--border)'}`,
                borderRadius: msg.role === 'user' ? '14px 4px 14px 14px' : '4px 14px 14px 14px',
                padding: '12px 16px',
                fontSize: 14,
                lineHeight: 1.6,
              }}>
                {msg.content}
              </div>
              {msg.slm_used && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 20, background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.25)', fontSize: 11 }}>
                  <Sparkles size={11} color="var(--purple)" />
                  <span style={{ color: 'var(--purple)', fontWeight: 600 }}>SLM-enhanced · flan-t5-small</span>
                </div>
              )}
              {msg.analysis && <ChatPipeline content={msg.content} analysis={msg.analysis} />}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Brain size={15} color="#fff" />
            </div>
            <div style={{
              background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: '4px 14px 14px 14px', padding: '14px 18px',
            }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2].map(j => (
                  <div key={j} style={{
                    width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)',
                    animation: `pulse-dot 1.2s ease-in-out ${j * 0.2}s infinite`,
                  }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 14, padding: 8, marginTop: 12,
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '4px 6px 8px' }}>
          {STARTERS.map((s, i) => (
            <button key={i} onClick={() => sendMessage(s)} style={{
              background: 'var(--bg3)', border: '1px solid var(--border2)',
              color: 'var(--text2)', fontSize: 11, padding: '4px 10px', borderRadius: 20,
              transition: 'all 0.15s',
            }}
              onMouseEnter={e => { e.target.style.borderColor = 'var(--accent)'; e.target.style.color = 'var(--accent2)' }}
              onMouseLeave={e => { e.target.style.borderColor = 'var(--border2)'; e.target.style.color = 'var(--text2)' }}
            >
              {s}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, padding: '0 6px 4px' }}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Ask about query performance, anomalies, optimisations…"
            style={{
              flex: 1, padding: '10px 14px',
              background: 'var(--bg3)', border: '1px solid var(--border2)',
              borderRadius: 10, fontSize: 14, color: 'var(--text)',
            }}
          />
          <button onClick={() => sendMessage()} disabled={loading} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: loading ? 'var(--bg3)' : 'var(--accent)',
            color: '#fff', padding: '10px 18px', borderRadius: 10,
            fontSize: 14, fontWeight: 600, opacity: loading ? 0.5 : 1,
          }}>
            <Send size={15} />
            Send
          </button>
        </div>
      </div>
    </div>
  )
}
