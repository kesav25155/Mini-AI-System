import { useState, useRef, useEffect } from 'react'
import { chat } from '../api.js'
import PipelineView from './PipelineView.jsx'
import { User, Brain, Send, AlertCircle, GitMerge, ChevronDown, ChevronRight, Sparkles, Zap } from 'lucide-react'

function ChatPipeline({ content, analysis }) {
  const [open, setOpen] = useState(false)
  const cases = analysis?.pipeline_cases || []
  if (cases.length === 0) return null

  return (
    <div style={{ marginTop: 8 }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 11,
          padding: '4px 12px', borderRadius: 6, fontWeight: 600,
          background: open ? 'var(--accentbg2)' : 'var(--bg4)',
          border: `1px solid ${open ? 'rgba(0,229,160,0.3)' : 'var(--border2)'}`,
          color: open ? 'var(--accent)' : 'var(--text3)',
        }}
      >
        <GitMerge size={12} />
        {open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
        {open ? 'Hide pipeline' : `View pipeline · ${cases.length} cases matched`}
      </button>
      {open && (
        <div style={{ marginTop: 10 }} className="fade-in">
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
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 165px)' }}>

      <div style={{
        flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14,
        paddingBottom: 10, paddingRight: 4,
      }}>
        {messages.map((msg, i) => (
          <div key={i} className="fade-in" style={{
            display: 'flex',
            flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
            gap: 10, alignItems: 'flex-start',
          }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8, flexShrink: 0,
              background: msg.role === 'user'
                ? 'linear-gradient(135deg, var(--blue), #2a6fd4)'
                : msg.isError
                  ? 'linear-gradient(135deg, var(--red), #c0182a)'
                  : 'linear-gradient(135deg, var(--accent3), var(--accent))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {msg.role === 'user'
                ? <User size={14} color="#fff" />
                : msg.isError
                  ? <AlertCircle size={14} color="#fff" />
                  : <Brain size={14} color="#000" />
              }
            </div>
            <div style={{ maxWidth: '78%', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{
                background: msg.role === 'user'
                  ? 'rgba(77,142,240,0.1)'
                  : msg.isError
                    ? 'rgba(255,75,110,0.08)'
                    : 'var(--bg2)',
                border: msg.role === 'user'
                  ? '1px solid rgba(77,142,240,0.2)'
                  : msg.isError
                    ? '1px solid rgba(255,75,110,0.2)'
                    : '1px solid var(--border)',
                borderRadius: msg.role === 'user' ? '12px 3px 12px 12px' : '3px 12px 12px 12px',
                padding: '11px 15px',
                fontSize: 13.5,
                lineHeight: 1.65,
                color: 'var(--text)',
              }}>
                {msg.content}
              </div>
              {msg.slm_used && (
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '3px 10px', borderRadius: 6,
                  background: 'var(--purplebg)',
                  border: '1px solid rgba(181,123,238,0.2)',
                  fontSize: 10, width: 'fit-content',
                }}>
                  <Sparkles size={10} color="var(--purple)" />
                  <span style={{ color: 'var(--purple)', fontWeight: 700 }}>SLM enhanced · flan-t5-small</span>
                </div>
              )}
              {msg.analysis && <ChatPipeline content={msg.content} analysis={msg.analysis} />}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: 'linear-gradient(135deg, var(--accent3), var(--accent))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Brain size={14} color="#000" />
            </div>
            <div style={{
              background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: '3px 12px 12px 12px', padding: '14px 18px',
            }}>
              <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                {[0, 1, 2].map(j => (
                  <div key={j} style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: 'var(--accent)',
                    animation: `pulse-dot 1.2s ease-in-out ${j * 0.22}s infinite`,
                  }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={{
        marginTop: 14,
        background: 'var(--bg2)',
        border: '1px solid var(--border2)',
        borderRadius: 12,
        overflow: 'hidden',
      }}>
        <div style={{
          padding: '10px 12px 8px',
          borderBottom: '1px solid var(--border)',
          display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center',
        }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginRight: 4 }}>
            Quick ask
          </span>
          {STARTERS.map((s, i) => (
            <button key={i} onClick={() => sendMessage(s)} className="chip" style={{ fontSize: 10.5 }}>
              {s}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 0 }}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Ask about query performance, anomalies, or optimisations…"
            style={{
              flex: 1, padding: '13px 16px',
              background: 'transparent',
              border: 'none',
              fontSize: 13.5, color: 'var(--text)',
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              margin: '8px 10px',
              background: loading || !input.trim() ? 'var(--bg4)' : 'var(--accent)',
              color: loading || !input.trim() ? 'var(--text3)' : '#000',
              padding: '9px 18px', borderRadius: 8,
              fontSize: 13, fontWeight: 700,
              transition: 'all 0.18s',
            }}
          >
            <Send size={14} />
            Send
          </button>
        </div>
      </div>
    </div>
  )
}
