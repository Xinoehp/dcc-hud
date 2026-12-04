import { useAction } from '../lib/useAction'
import type { ShopItem } from '../lib/economy'

export function Shop({ items, balance }: { items: ShopItem[]; balance: number }) {
  const { busy, msg, run } = useAction()
  const live = items.filter((i) => i.active)
  return (
    <>
      <p className="muted">Sponsor-funded gear, stocked by the System. Prices are in points.</p>
      {live.length === 0 && <p className="muted">The shelves are empty. The sponsors are "restocking".</p>}
      <div className="shop-grid">
        {live.map((i) => {
          const soldOut = i.stock !== null && i.stock <= 0
          return (
            <div key={i.id} className="shop-card">
              <div className="row"><b>{i.name}</b><span className="muted">{i.rarity}</span></div>
              {i.sponsor && <small className="muted">Brought to you by {i.sponsor}</small>}
              <p>{i.mechanics}</p>
              <p className="muted"><i>{i.flavor}</i></p>
              {i.diet && <span className="badge">🍖 pet food: {i.diet}</span>}
              <div className="row">
                <b>{i.price} pts{i.stock !== null && <small className="muted"> · {i.stock} left</small>}</b>
                <button disabled={busy || soldOut || balance < i.price} onClick={() => void run('buy_item', { p_item: i.id }, `Purchased ${i.name}. Check your tray.`)}>{soldOut ? 'Sold out' : balance < i.price ? 'Too pricey' : 'Buy'}</button>
              </div>
            </div>
          )
        })}
      </div>
      {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
    </>
  )
}
