import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { POINT_PRESETS, balanceOf, newestFirst, type LedgerRow, type Moment } from '../lib/ledger'
import type { Crawler } from '../lib/types'

// The DM's at-the-table remote: pick who, then tap what they did. Built for one-handed use mid-session.
export function TableRemote({ crawlers, ledger, moments, reloadMoments }: { crawlers: Crawler[]; ledger: LedgerRow[]; moments: Moment[]; reloadMoments: () => void }) {
  const [picked, setPicked] = useState<string[]>([])
  const [custom, setCustom] = useState({ amount: '', reason: '' })
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const award = async (amount: number, reason: string) => {
    if (!picked.length) return setMsg({ ok: false, text: 'Pick at least one crawler first.' })
    const { error } = await supabase.rpc('award_points', { p_crawlers: picked, p_amount: amount, p_reason: reason })
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: `${amount > 0 ? '+' : ''}${amount} for ${picked.length} crawler(s): ${reason}` })
  }
  const mark = async () => {
    await supabase.from('moments').insert({ note: note.trim() })
    setNote('')
    reloadMoments()
  }

  return (
    <>
      <section className="panel">
        <h2>Live points</h2>
        <div className="row wrap chips">
          {crawlers.map((c) => (
            <button key={c.id} className={picked.includes(c.id) ? 'on' : ''} onClick={() => toggle(c.id)}>
              {c.name} <small>{balanceOf(ledger, c.id)}</small>
            </button>
          ))}
          <button onClick={() => setPicked(picked.length === crawlers.length ? [] : crawlers.map((c) => c.id))}>All</button>
        </div>
        <div className="row wrap preset-grid">
          {POINT_PRESETS.map((p) => (
            <button key={p.label} onClick={() => void award(p.amount, p.label.replace(/^\S+\s/, ''))}>
              {p.label} <b>{p.amount > 0 ? '+' : ''}{p.amount}</b>
            </button>
          ))}
        </div>
        <div className="row wrap">
          <input type="number" placeholder="Amount (negative to dock)" value={custom.amount} onChange={(e) => setCustom({ ...custom, amount: e.target.value })} />
          <input placeholder="Reason" value={custom.reason} onChange={(e) => setCustom({ ...custom, reason: e.target.value })} />
          <button disabled={!Number(custom.amount)} onClick={() => void award(Number(custom.amount), custom.reason)}>Award</button>
        </div>
        {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
      </section>
      <section className="panel">
        <h2>Moments</h2>
        <p className="muted">Tap during play to mark something worth remembering. Add detail now or later.</p>
        <div className="row wrap">
          <input placeholder="Optional note" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void mark()} />
          <button className="big-btn" onClick={() => void mark()}>⭐ Mark moment</button>
        </div>
        <ul className="ledger-list">
          {newestFirst(moments).slice(0, 15).map((m) => (
            <li key={m.id}><span className="muted">{new Date(m.created_at).toLocaleString()}</span> {m.note || <i>(unlabelled)</i>}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
