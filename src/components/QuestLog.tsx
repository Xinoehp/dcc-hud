import { useState } from 'react'
import type { Quest } from '../lib/types'

const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'glitched', label: 'Glitched' },
] as const

export function QuestLog({ quests }: { quests: Quest[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('active')
  const list = quests.filter((q) => q.status === tab)
  const glitchCount = quests.filter((q) => q.status === 'glitched').length

  return (
    <section className="panel quest-log">
      <h2>Quest Log</h2>
      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
            {t.label}
            {t.key === 'glitched' && glitchCount > 0 && <span className="count glitchy">{glitchCount}</span>}
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="muted">Nothing here.</p>}
      {list.map((q) =>
        q.status === 'glitched' ? (
          <div key={q.id} className="quest glitched">
            <div className="quest-title">⚠ {q.title}</div>
            <div className="conflict">
              <div className="ai-syndicate"><small>Syndicate System</small><p>{q.syndicate_text || '—'}</p></div>
              <div className="ai-halaster"><small>Halaster Legacy</small><p>{q.halaster_text || '—'}</p></div>
            </div>
          </div>
        ) : (
          <div key={q.id} className={`quest ${q.status}`}>
            <div className="quest-title">{q.status === 'completed' ? '✔ ' : ''}{q.title}</div>
            <p>{q.syndicate_text || q.halaster_text}</p>
          </div>
        ),
      )}
    </section>
  )
}
