import { useState } from 'react'
import { useTable } from '../lib/useTable'
import { balanceOf, type BalanceRow } from '../lib/ledger'
import type { Bet, BetOption, Listing, ShopItem, Wager } from '../lib/economy'
import type { Crawler, TrayItem } from '../lib/types'
import { Shop } from './Shop'
import { Market } from './Market'
import { Bets } from './Bets'

const TABS = ['Shop', 'Exchange', 'Bets'] as const

export function Marketplace({ me, crawlers, balances, tray }: { me: Crawler; crawlers: Crawler[]; balances: BalanceRow[]; tray: TrayItem[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Shop')
  const { rows: shop } = useTable<ShopItem>('shop_items')
  const { rows: listings } = useTable<Listing>('listings')
  const { rows: bets } = useTable<Bet>('bets')
  const { rows: options } = useTable<BetOption>('bet_options')
  const { rows: wagers } = useTable<Wager>('bet_wagers')
  const balance = balanceOf(balances, me.id)
  const openBets = bets.filter((b) => b.status === 'open').length

  return (
    <section className="panel">
      <div className="row">
        <h2>Marketplace</h2>
        <b>{balance.toLocaleString()} pts</b>
      </div>
      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t}{t === 'Bets' && openBets > 0 ? ` (${openBets})` : ''}
          </button>
        ))}
      </div>
      {tab === 'Shop' && <Shop items={shop} balance={balance} />}
      {tab === 'Exchange' && <Market me={me} crawlers={crawlers} listings={listings} tray={tray} balance={balance} />}
      {tab === 'Bets' && <Bets me={me} crawlers={crawlers} bets={bets} options={options} wagers={wagers} balance={balance} />}
    </section>
  )
}
