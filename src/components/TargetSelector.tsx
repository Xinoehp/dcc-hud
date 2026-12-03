import type { Crawler, Squad, Target } from '../lib/types'

export function TargetSelector({ value, onChange, crawlers, squads }: { value: Target; onChange: (t: Target) => void; crawlers: Crawler[]; squads: Squad[] }) {
  const setType = (type: Target['type']) =>
    onChange({ type, id: type === 'crawler' ? crawlers[0]?.id ?? null : type === 'squad' ? squads[0]?.id ?? null : null })
  return (
    <div className="target-sel">
      <span>Target:</span>
      {(['crawler', 'squad', 'all'] as const).map((t) => (
        <label key={t}>
          <input type="radio" checked={value.type === t} onChange={() => setType(t)} /> {t === 'crawler' ? 'Individual' : t === 'squad' ? 'Squad' : 'All'}
        </label>
      ))}
      {value.type === 'crawler' && (
        <select value={value.id ?? ''} onChange={(e) => onChange({ type: 'crawler', id: e.target.value })}>
          {crawlers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
      {value.type === 'squad' && (
        <select value={value.id ?? ''} onChange={(e) => onChange({ type: 'squad', id: e.target.value })}>
          {squads.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      )}
    </div>
  )
}
