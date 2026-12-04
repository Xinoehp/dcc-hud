import { useState } from 'react'
import { useAction } from '../lib/useAction'
import { MARKET_FEE_PCT, marketFee, type Listing } from '../lib/economy'
import { newestFirst } from '../lib/ledger'
import type { Crawler, TrayItem } from '../lib/types'

// The Syndicate Exchange: crawlers sell tray items to each other. Listed items are held in escrow by the database.
export function Market({ me, crawlers, listings, tray, balance }: { me: Crawler; crawlers: Crawler[]; listings: Listing[]; tray: TrayItem[]; balance: number }) {
  const [trayId, setTrayId] = useState('')
  const [price, setPrice] = useState('')
  const { busy, msg, run } = useAction()
  const nameOf = (id: string | null) => crawlers.find((c) => c.id === id)?.name ?? 'someone'
  const open = newestFirst(listings.filter((l) => l.status === 'open'))
  const mine = tray.filter((t) => !t.archived)

  return (
    <>
      <p className="muted">The Syndicate Exchange. Sell items to other crawlers; the Syndicate takes {MARKET_FEE_PCT}%.</p>
      <div className="row wrap">
        <select value={trayId} onChange={(e) => setTrayId(e.target.value)}>
          <option value="">Item to sell…</option>
          {mine.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <input type="number" min={1} inputMode="numeric" placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} />
        <button disabled={busy || !trayId || !Number(price)} onClick={() => void run('list_item', { p_tray: trayId, p_price: Number(price) }, 'Listed on the Exchange.').then((ok) => { if (ok) { setTrayId(''); setPrice('') } })}>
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
                  ? <button disabled={busy} onClick={() => void run('cancel_listing', { p_listing: l.id }, 'Listing withdrawn; the item is back in your tray.')}>Withdraw</button>
                  : <button disabled={busy || balance < l.price} onClick={() => void run('buy_listing', { p_listing: l.id }, `Bought ${l.name}.`)}>{balance < l.price ? 'Too pricey' : 'Buy'}</button>}
              </div>
            </div>
          )
        })}
      </div>
      {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
    </>
  )
}
