import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { sfx } from '../lib/audio'
import { TIERS, TIER_LABEL, type Tier } from '../lib/tiers'
import type { LootBox, LootTheme, TrayItem } from '../lib/types'

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function rollTemplate(i: Pick<TrayItem, 'name' | 'rarity' | 'mechanics' | 'flavor'>) {
  const clean = (s: string) => s.replace(/\r?\n/g, ' ').replace(/\}\}/g, '} }').trim()
  return `&{template:default} {{name=${clean(i.name)}}} {{Rarity=${clean(i.rarity)}}} {{Effect=${clean(i.mechanics)}}} {{Flavor=${clean(i.flavor)}}}`
}

function OpenModal({ box, themeName, onClose }: { box: LootBox; themeName: string; onClose: () => void }) {
  const [phase, setPhase] = useState<'shake' | 'burst' | 'reveal' | 'error'>('shake')
  const [item, setItem] = useState<TrayItem | null>(null)
  const [err, setErr] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const level = TIERS.indexOf(box.tier)
    void (async () => {
      sfx.boxShake()
      const [res] = await Promise.all([supabase.rpc('open_box', { p_box: box.id }), sleep(1400)])
      if (res.error) {
        setErr(res.error.message)
        setPhase('error')
        return
      }
      setItem(res.data as TrayItem)
      setPhase('burst')
      sfx.boxOpen(level)
      await sleep(600)
      setPhase('reveal')
    })()
  }, [box])

  return (
    <div className="modal-back" onClick={phase === 'reveal' || phase === 'error' ? onClose : undefined}>
      <div className={`modal open-modal tier-${box.tier} phase-${phase}`} onClick={(e) => e.stopPropagation()}>
        {(phase === 'shake' || phase === 'burst') && (
          <div className="box-anim">
            <div className="box-icon">🎁</div>
            <div className="box-label">{TIER_LABEL[box.tier]} {themeName} Box</div>
          </div>
        )}
        {phase === 'reveal' && item && (
          <div className="reveal">
            <small>{TIER_LABEL[box.tier]} {themeName} Box contained</small>
            <h2>{item.name}</h2>
            <div className="rarity">{item.rarity}</div>
            <p>{item.mechanics}</p>
            <p className="flavor">“{item.flavor}”</p>
            <button onClick={onClose}>Send to tray</button>
          </div>
        )}
        {phase === 'error' && (
          <div className="reveal">
            <p>{err}</p>
            <button onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  )
}

export function LootPanel({ boxes, tray, themes }: { boxes: LootBox[]; tray: TrayItem[]; themes: LootTheme[] }) {
  const [opening, setOpening] = useState<LootBox | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const unopened = boxes.filter((b) => b.status === 'unopened')
  const seen = useRef<number | null>(null)

  useEffect(() => {
    if (seen.current !== null && unopened.length > seen.current) sfx.chime(2)
    seen.current = unopened.length
  }, [unopened.length])

  const themeName = (id: string | null) => themes.find((t) => t.id === id)?.name ?? 'Mystery'
  const active = tray.filter((t) => !t.archived)

  const copy = async (t: TrayItem) => {
    await navigator.clipboard.writeText(rollTemplate(t))
    setCopied(t.id)
    setTimeout(() => setCopied((c) => (c === t.id ? null : c)), 1500)
  }
  const archive = async (t: TrayItem) => {
    await supabase.rpc('archive_tray_item', { p_id: t.id })
  }

  return (
    <>
      <section className="panel loot">
        <h2>
          Unopened Boxes <span className={`count ${unopened.length ? 'pulse' : ''}`}>{unopened.length}</span>
        </h2>
        {unopened.length === 0 && <p className="muted">No boxes waiting.</p>}
        <div className="box-grid">
          {unopened.map((b) => (
            <button key={b.id} className={`box-card tier-${b.tier as Tier}`} onClick={() => setOpening(b)}>
              <span className="box-icon">🎁</span>
              <span>{TIER_LABEL[b.tier]} {themeName(b.theme_id)} Box</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel tray">
        <h2>Loot Tray</h2>
        {active.length === 0 && <p className="muted">Tray is empty. Open a box.</p>}
        {active.map((t) => (
          <div key={t.id} className="tray-item">
            <div className="tray-head">
              <b>{t.name}</b> <span className="rarity">{t.rarity}</span>
              {t.uses !== null && <span className="uses">Uses: {t.uses}</span>}
              {t.diet && <span className="uses">🍖 Pet food: {t.diet}</span>}
            </div>
            <p>{t.mechanics}</p>
            <p className="flavor">“{t.flavor}”</p>
            <div className="row">
              <button onClick={() => copy(t)}>{copied === t.id ? 'Copied!' : 'Copy for Roll20'}</button>
              <button className="ghost" onClick={() => archive(t)}>Consume / Archive</button>
            </div>
          </div>
        ))}
      </section>

      {opening && <OpenModal box={opening} themeName={themeName(opening.theme_id)} onClose={() => setOpening(null)} />}
    </>
  )
}
