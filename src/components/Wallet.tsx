import { useState } from 'react'
import { useAction } from '../lib/useAction'
import { balanceOf, newestFirst, poolOf, type BalanceRow, type LedgerRow } from '../lib/ledger'
import type { Crawler } from '../lib/types'

export function Wallet({ me, crawlers, ledger, balances }: { me: Crawler; crawlers: Crawler[]; ledger: LedgerRow[]; balances: BalanceRow[] }) {
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [poolAmt, setPoolAmt] = useState('')
  const { busy, msg, run } = useAction()
  const balance = balanceOf(balances, me.id)
  const pool = me.squad_id ? poolOf(balances, me.squad_id) : 0
  const mates = crawlers.filter((c) => c.id !== me.id)
  const history = newestFirst(ledger.filter((r) => r.crawler_id === me.id)).slice(0, 8)

  return (
    <section className="panel wallet">
      <h2>Wallet</h2>
      <div className="wallet-balance">{balance.toLocaleString()} <small>points</small></div>
      <div className="row wrap">
        <select value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">Send to…</option>
          {mates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="number" min={1} inputMode="numeric" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button disabled={busy || !to || !Number(amount)} onClick={() => void run('transfer_points', { p_to: to, p_amount: Number(amount) }, 'Sent.').then((ok) => ok && setAmount(''))}>Send</button>
      </div>
      {me.squad_id && (
        <div className="row wrap">
          <span>Crew pool: <b>{pool.toLocaleString()}</b></span>
          <input type="number" min={1} inputMode="numeric" placeholder="Amount" value={poolAmt} onChange={(e) => setPoolAmt(e.target.value)} />
          <button disabled={busy || !Number(poolAmt)} onClick={() => void run('pool_points', { p_amount: Number(poolAmt) }, 'Paid into the pool.').then((ok) => ok && setPoolAmt(''))}>Pay in</button>
          <button disabled={busy || !Number(poolAmt)} onClick={() => void run('pool_points', { p_amount: -Number(poolAmt) }, 'Drew from the pool.').then((ok) => ok && setPoolAmt(''))}>Draw out</button>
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
