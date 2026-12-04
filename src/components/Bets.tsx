import { useState } from 'react'
import { callRpc } from '../lib/rpc'
import { oddsFor, type Bet, type BetOption, type Wager } from '../lib/economy'
import { newestFirst } from '../lib/ledger'
import type { Crawler } from '../lib/types'

function BetCard({ bet, options, wagers, me, crawlers, balance }: { bet: Bet; options: BetOption[]; wagers: Wager[]; me: Crawler; crawlers: Crawler[]; balance: number }) {
  const [stake, setStake] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const odds = oddsFor(options, wagers)
  const pool = wagers.reduce((s, w) => s + w.amount, 0)
  const myStake = wagers.filter((w) => w.crawler_id === me.id).reduce((s, w) => s + w.amount, 0)
  const myOption = wagers.find((w) => w.crawler_id === me.id)?.option_id
  const open = bet.status === 'open'

  const place = async (optionId: string) => {
    const err = await callRpc('place_bet', { p_option: optionId, p_amount: Number(stake) })
    setMsg(err ? { ok: false, text: err } : { ok: true, text: 'Wager placed.' })
    if (!err) setStake('')
  }

  return (
    <div className="shop-card">
      <div className="row"><b>{bet.question}</b><span className="badge">{bet.status}</span></div>
      <small className="muted">Pool: {pool} pts{myStake > 0 && ` · your stake: ${myStake}`}</small>
      {odds.map(({ option, staked, backers, multiplier }) => {
        const names = wagers.filter((w) => w.option_id === option.id).map((w) => crawlers.find((c) => c.id === w.crawler_id)?.name ?? '?')
        return (
          <div key={option.id} className={`bet-option ${bet.winner_option === option.id ? 'won' : ''} ${myOption === option.id ? 'mine' : ''}`}>
            <div>
              <b>{option.label}</b>{bet.winner_option === option.id && ' 🏆'}
              <small className="muted"> {staked} pts · {backers} backer(s){multiplier ? ` · pays ×${multiplier.toFixed(2)}` : ''}</small>
              {names.length > 0 && <div><small className="muted">{[...new Set(names)].join(', ')}</small></div>}
            </div>
            {open && (!myOption || myOption === option.id) && (
              <button disabled={!Number(stake) || Number(stake) > balance} onClick={() => void place(option.id)}>Back this</button>
            )}
          </div>
        )
      })}
      {open && <input type="number" min={1} placeholder="Stake (points)" value={stake} onChange={(e) => setStake(e.target.value)} />}
      {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
    </div>
  )
}

export function Bets({ me, crawlers, bets, options, wagers, balance }: { me: Crawler; crawlers: Crawler[]; bets: Bet[]; options: BetOption[]; wagers: Wager[]; balance: number }) {
  const sorted = newestFirst(bets)
  const live = sorted.filter((b) => b.status === 'open' || b.status === 'locked')
  const done = sorted.filter((b) => b.status === 'resolved' || b.status === 'void').slice(0, 5)
  const card = (b: Bet) => (
    <BetCard key={b.id} bet={b} me={me} crawlers={crawlers} balance={balance} options={options.filter((o) => o.bet_id === b.id)} wagers={wagers.filter((w) => w.bet_id === b.id)} />
  )
  return (
    <>
      <p className="muted">The audience is betting. Winners split the whole pool in proportion to their stake.</p>
      {live.length === 0 && <p className="muted">No open bets. The bookies are asleep.</p>}
      <div className="shop-grid">{live.map(card)}</div>
      {done.length > 0 && <><h3>Recently settled</h3><div className="shop-grid">{done.map(card)}</div></>}
    </>
  )
}
