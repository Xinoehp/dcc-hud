import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { balanceOf, newestFirst, poolOf, type LedgerRow } from '../lib/ledger'
import type { Crawler } from '../lib/types'

export function Wallet({ me, crawlers, ledger }: { me: Crawler; crawlers: Crawler[]; ledger: LedgerRow[] }) {
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [poolAmt, setPoolAmt] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const balance = balanceOf(ledger, me.id)
  const pool = me.squad_id ? poolOf(ledger, me.squad_id) : 0
  const mates = crawlers.filter((c) => c.id !== me.id)
  const history = newestFirst(ledger.filter((r) => r.crawler_id === me.id)).slice(0, 8)

  const run = async (name: string, args: Record<string, unknown>, done: string, reset: () => void) => {
    const { error } = await supabase.rpc(name, args)
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: done })
    if (!error) reset()
  }

  return (
    <section className="panel wallet">
      <h2>Wallet</h2>
      <div className="wallet-balance">{balance.toLocaleString()} <small>points</small></div>
      <div className="row wrap">
        <select value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">Send to…</option>
          {mates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="number" min={1} placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button disabled={!to || !Number(amount)} onClick={() => void run('transfer_points', { p_to: to, p_amount: Number(amount) }, 'Sent.', () => setAmount(''))}>Send</button>
      </div>
      {me.squad_id && (
        <div className="row wrap">
          <span>Crew pool: <b>{pool.toLocaleString()}</b></span>
          <input type="number" min={1} placeholder="Amount" value={poolAmt} onChange={(e) => setPoolAmt(e.target.value)} />
          <button disabled={!Number(poolAmt)} onClick={() => void run('pool_points', { p_amount: Number(poolAmt) }, 'Paid into the pool.', () => setPoolAmt(''))}>Pay in</button>
          <button disabled={!Number(poolAmt)} onClick={() => void run('pool_points', { p_amount: -Number(poolAmt) }, 'Drew from the pool.', () => setPoolAmt(''))}>Draw out</button>
        </div>
      )}
      {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
      {history.length > 0 && (
        <ul className="ledger-list">
          {history.map((r) => (
            <li key={r.id}><b className={r.amount > 0 ? 'ok' : 'err'}>{r.amount > 0 ? '+' : ''}{r.amount}</b> {r.reason}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
