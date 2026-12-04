import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAction } from '../lib/useAction'
import { POINT_PRESETS, balanceOf, newestFirst, type BalanceRow, type Moment } from '../lib/ledger'
import type { Crawler } from '../lib/types'

// The DM's at-the-table remote: pick who, then tap what they did. Built for one-handed phone use mid-session.
export function TableRemote({ crawlers, balances, moments, reloadMoments }: { crawlers: Crawler[]; balances: BalanceRow[]; moments: Moment[]; reloadMoments: () => void }) {
  const [picked, setPicked] = useState<string[]>([])
  const [custom, setCustom] = useState({ amount: '', reason: '' })
  const [note, setNote] = useState('')
  const [markMsg, setMarkMsg] = useState('')
  const { busy, msg, setMsg, run } = useAction()

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const award = (amount: number, reason: string) => {
    if (!picked.length) return setMsg({ ok: false, text: 'Pick at least one crawler first.' })
    void run('award_points', { p_crawlers: picked, p_amount: amount, p_reason: reason }, `${amount > 0 ? '+' : ''}${amount} for ${picked.length} crawler(s): ${reason || 'no reason given'}`)
  }
  const mark = async () => {
    const { error } = await supabase.from('moments').insert({ note: note.trim() })
    if (error) return setMarkMsg(error.message)
    setNote('')
    setMarkMsg('⭐ Marked.')
    reloadMoments()
  }

  return (
    <>
      <section className="panel table-remote">
        <h2>Live points</h2>
        <p className="muted small">Pick players, tap an amount. Tap ⭐ Mark moment whenever something memorable happens; the Recap tab turns it all into a summary afterwards.</p>
        <div className="row wrap chips">
          {crawlers.map((c) => (
            <button key={c.id} className={picked.includes(c.id) ? 'on' : ''} onClick={() => toggle(c.id)}>
              {c.name} <small>{balanceOf(balances, c.id)}</small>
            </button>
          ))}
          <button onClick={() => setPicked(picked.length === crawlers.length ? [] : crawlers.map((c) => c.id))}>All</button>
        </div>
        <div className="row wrap preset-grid">
          {POINT_PRESETS.map((p) => (
            <button key={p.label} disabled={busy} onClick={() => award(p.amount, p.label.replace(/^\S+\s/, ''))}>
              {p.label} <b>{p.amount > 0 ? '+' : ''}{p.amount}</b>
            </button>
          ))}
        </div>
        <div className="row wrap">
          <input type="number" inputMode="numeric" placeholder="Amount (negative to dock)" value={custom.amount} onChange={(e) => setCustom({ ...custom, amount: e.target.value })} />
          <input placeholder="Reason" value={custom.reason} onChange={(e) => setCustom({ ...custom, reason: e.target.value })} />
          <button disabled={busy || !Number(custom.amount)} onClick={() => award(Number(custom.amount), custom.reason)}>Award</button>
        </div>
        {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
      </section>
      <section className="panel table-remote">
        <h2>Moments</h2>
        <p className="muted">Tap during play to mark something worth remembering. Add detail now or later; the Recap tab collects them.</p>
        <div className="row wrap moment-bar">
          <input placeholder="Optional note" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void mark()} />
          <button className="big-btn" onClick={() => void mark()}>⭐ Mark moment</button>
        </div>
        {markMsg && <p className={markMsg.startsWith('⭐') ? 'ok' : 'err'}>{markMsg}</p>}
        <ul className="ledger-list">
          {newestFirst(moments).slice(0, 15).map((m) => (
            <li key={m.id}><span className="muted">{new Date(m.created_at).toLocaleString()}</span> {m.note || <i>(unlabelled)</i>}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
