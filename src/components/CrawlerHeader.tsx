import { useEffect, useState } from 'react'
import type { Crawler, GlobalState, Squad } from '../lib/types'
import { TIERS, TIER_LABEL, BOSS_TIER_NAME } from '../lib/tiers'

const fmt = (n: number) => Number(n).toLocaleString()

function useCountdown(end: string | null) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!end) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [end])
  if (!end) return null
  const ms = new Date(end).getTime() - now
  const s = Math.max(0, Math.floor(ms / 1000))
  const hh = String(Math.floor(s / 3600)).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return { text: `${hh}:${mm}:${ss}`, expired: ms <= 0 }
}

export function FloorTimer({ global }: { global: GlobalState | null }) {
  const cd = useCountdown(global?.timer_end ?? null)
  if (!cd) return null
  return (
    <div className={`widget timer ${cd.expired ? 'expired' : ''}`}>
      <span className="widget-label">{global?.timer_label}</span>
      <span className="widget-value">{cd.text}</span>
    </div>
  )
}

export function CrawlerHeader({ crawler, squad, global }: { crawler: Crawler; squad?: Squad; global: GlobalState | null }) {
  return (
    <header className="crawler-header panel">
      <div className="ch-main">
        <h1 className="ch-name">
          {crawler.pk && <span className="pk-skull" title="Player Killer">💀 PK</span>} {crawler.name}
        </h1>
        <div className="ch-sub">
          {squad ? `Squad: ${squad.name}` : 'No squad'} · Floor {crawler.floor}
        </div>
        <div className="ch-badges">
          {TIERS.filter((t) => (crawler.boss_kills?.[t] ?? 0) > 0).map((t) => (
            <span key={t} className={`badge star star-${t}`} title={`${BOSS_TIER_NAME[t]} Boss (${TIER_LABEL[t]})`}>
              {'★'.repeat(Math.min(crawler.boss_kills[t] ?? 0, 5))}
              {(crawler.boss_kills[t] ?? 0) > 5 ? `×${crawler.boss_kills[t]}` : ''} {BOSS_TIER_NAME[t]}
            </span>
          ))}
          {(crawler.badges ?? []).map((b) => (
            <span key={b} className="badge">{b}</span>
          ))}
        </div>
      </div>
      <div className="ch-stats">
        <div className="stat"><span>Views</span><b>{fmt(crawler.views)}</b></div>
        <div className="stat"><span>Followers</span><b>{fmt(crawler.followers)}</b></div>
        <div className="stat"><span>Favourites</span><b>{fmt(crawler.favourites)}</b></div>
        <div className="stat"><span>Sponsors</span><b>{fmt(crawler.sponsors)}</b></div>
        <FloorTimer global={global} />
      </div>
    </header>
  )
}
