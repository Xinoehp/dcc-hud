import { useState } from 'react'
import { callRpc } from '../lib/rpc'
import { MARKET_FEE_PCT, marketFee, type Listing } from '../lib/economy'
import { newestFirst } from '../lib/ledger'
import type { Crawler, TrayItem } from '../lib/types'

// The Syndicate Exchange: crawlers sell tray items to each other. Listed items are held in escrow by the database.
export function Market({ me, crawlers, listings, tray, balance }: { me: Crawler; crawlers: Crawler[]; listings: Listing[]; tray: TrayItem[]; balance: number }) {
  const [trayId, setTrayId] = useState('')
  const [price, setPrice] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const nameOf = (id: string | null) => crawlers.find((c) => c.id === id)?.name ?? 'someone'
  const open = newestFirst(listings.filter((l) => l.status === 'open'))
  const mine = tray.filter((t) => !t.archived)

  const act = async (name: string, args: Record<string, unknown>, ok: string) => {
    const err = await callRpc(name, args)
    setMsg(err ? { ok: false, text: err } : { ok: true, text: ok })
    return !err
  }

  return (
    <>
      <p className="muted">The Syndicate Exchange. Sell items to other crawlers; the Syndicate takes {MARKET_FEE_PCT}%.</p>
      <div className="row wrap">
        <select value={trayId} onChange={(e) => setTrayId(e.target.value)}>
          <option value="">Item to sell…</option>
          {mine.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <input type="number" min={1} placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} />
        <button disabled={!trayId || !Number(price)} onClick={() => void act('list_item', { p_tray: trayId, p_price: Number(price) }, 'Listed on the Exchange.').then((ok) => ok && (setTrayId(''), setPrice('')))}>
          List{Number(price) > 0 && ` (you receive ${Number(price) - marketFee(Number(price))})`}
        </button>
      </div>
      {open.length === 0 && <p className="muted">Nothing is listed right now.</p>}
      <div className="shop-grid">
        {open.map((l) => {
          const own = l.seller_id === me.id
          return (
            <div key={l.id} className="shop-card">
              <div className="row"><b>{l.name}</b><span className="muted">{l.rarity}</span></div>
              <small className="muted">Seller: {nameOf(l.seller_id)}</small>
              <p>{l.mechanics}</p>
              {l.diet && <span className="badge">🍖 pet food: {l.diet}</span>}
              <div className="row">
                <b>{l.price} pts</b>
                {own
                  ? <button onClick={() => void act('cancel_listing', { p_listing: l.id }, 'Listing withdrawn; the item is back in your tray.')}>Withdraw</button>
                  : <button disabled={balance < l.price} onClick={() => void act('buy_listing', { p_listing: l.id }, `Bought ${l.name}.`)}>{balance < l.price ? 'Too pricey' : 'Buy'}</button>}
              </div>
            </div>
          )
        })}
      </div>
      {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
    </>
  )
}
