export default function Header({ healthy }) {
  return (
    <header style={{
      background: 'linear-gradient(135deg, #0b0f1a 0%, #111827 100%)',
      borderBottom: '1px solid var(--border)',
      padding: '16px 24px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10,
          background: 'linear-gradient(135deg, #1d4ed8, #7c3aed)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 20, boxShadow: '0 0 20px rgba(59,130,246,0.3)',
        }}>
          🧠
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: '-0.02em' }}>
            Solartis AI Query Analyser
          </div>
          <div style={{ color: 'var(--text3)', fontSize: 12 }}>
            RAG-powered SQL performance intelligence for insurance PAS platforms
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          width: 8, height: 8, borderRadius: '50%',
          background: healthy === null ? '#94a3b8' : healthy ? '#10b981' : '#ef4444',
          animation: healthy ? 'pulse-dot 2s ease-in-out infinite' : 'none',
        }} />
        <span style={{ fontSize: 12, color: 'var(--text2)' }}>
          {healthy === null ? 'Connecting…' : healthy ? 'Backend Online' : 'Backend Offline'}
        </span>
      </div>
    </header>
  )
}
