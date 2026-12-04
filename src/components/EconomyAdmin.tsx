import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { callRpc } from '../lib/rpc'
import { oddsFor, type Bet, type BetOption, type ShopItem, type Wager } from '../lib/economy'
import { newestFirst } from '../lib/ledger'
import { DIETS } from '../lib/pets'
import type { Crawler } from '../lib/types'
import { CrudTable } from './CrudTable'

function BetsAdmin({ crawlers, bets, options, wagers, reload }: { crawlers: Crawler[]; bets: Bet[]; options: BetOption[]; wagers: Wager[]; reload: () => void }) {
  const [question, setQuestion] = useState('')
  const [opts, setOpts] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const run = async (name: string, args: Record<string, unknown>, ok: string) => {
    const err = await callRpc(name, args)
    setMsg(err ? { ok: false, text: err } : { ok: true, text: ok })
    reload()
    return !err
  }
  const create = async () => {
    const list = opts.split('\n').map((o) => o.trim()).filter(Boolean)
    if (await run('create_bet', { p_question: question.trim(), p_options: list }, 'Bet opened.')) {
      setQuestion('')
      setOpts('')
    }
  }
  const setStatus = async (id: string, status: Bet['status']) => {
    await supabase.from('bets').update({ status }).eq('id', id)
    reload()
  }

  return (
    <section className="panel">
      <h2>Bets</h2>
      <div className="item-form">
        <label className="wide"><small>Question</small><input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Who drops first on Floor 2?" /></label>
        <label className="wide"><small>Options (one per line)</small><textarea rows={3} value={opts} onChange={(e) => setOpts(e.target.value)} /></label>
      </div>
      <button disabled={!question.trim() || opts.split('\n').filter((o) => o.trim()).length < 2} onClick={() => void create()}>Open bet</button>
      {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
      {newestFirst(bets).slice(0, 12).map((b) => {
        const os = options.filter((o) => o.bet_id === b.id)
        const ws = wagers.filter((w) => w.bet_id === b.id)
        const settled = b.status === 'resolved' || b.status === 'void'
        return (
          <div key={b.id} className="shop-card">
            <div className="row"><b>{b.question}</b><span className="badge">{b.status}</span></div>
            {oddsFor(os, ws).map(({ option, staked, backers }) => (
              <div key={option.id} className="row">
                <span>{option.label} <small className="muted">{staked} pts · {backers} backer(s){ws.filter((w) => w.option_id === option.id).length ? ': ' + [...new Set(ws.filter((w) => w.option_id === option.id).map((w) => crawlers.find((c) => c.id === w.crawler_id)?.name))].join(', ') : ''}</small></span>
                {!settled && <button onClick={() => void run('resolve_bet', { p_bet: b.id, p_option: option.id }, `Paid out: ${option.label} wins.`)}>🏆 Winner</button>}
              </div>
            ))}
            {!settled && (
              <div className="row wrap">
                {b.status === 'open' ? <button onClick={() => void setStatus(b.id, 'locked')}>Lock betting</button> : <button onClick={() => void setStatus(b.id, 'open')}>Reopen</button>}
                <button onClick={() => void run('void_bet', { p_bet: b.id }, 'Bet voided and stakes returned.')}>Void & refund</button>
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}

export function EconomyAdmin({ crawlers, shop, bets, options, wagers, reloadShop, reloadBets }: {
  crawlers: Crawler[]; shop: ShopItem[]; bets: Bet[]; options: BetOption[]; wagers: Wager[]; reloadShop: () => void; reloadBets: () => void
}) {
  return (
    <>
      <section className="panel">
        <CrudTable
          title="Shop stock"
          table="shop_items"
          rows={shop}
          reload={reloadShop}
          defaults={{ active: true, price: 100, rarity: 'Common' }}
          fields={[
            { key: 'name', label: 'Item', type: 'text' },
            { key: 'sponsor', label: 'Sponsor', type: 'text' },
            { key: 'rarity', label: 'Rarity', type: 'text' },
            { key: 'price', label: 'Price (pts)', type: 'number' },
            { key: 'stock', label: 'Stock (blank = unlimited)', type: 'number', nullable: true },
            { key: 'uses', label: 'Uses', type: 'number', nullable: true },
            { key: 'diet', label: 'Pet food type', type: 'select', options: DIETS.map((d) => ({ value: d, label: d })), nullable: true },
            { key: 'mechanics', label: 'Mechanics', type: 'textarea' },
            { key: 'flavor', label: 'Flavor', type: 'textarea' },
            { key: 'active', label: 'On sale', type: 'bool' },
          ]}
        />
      </section>
      <BetsAdmin crawlers={crawlers} bets={bets} options={options} wagers={wagers} reload={reloadBets} />
    </>
  )
}
