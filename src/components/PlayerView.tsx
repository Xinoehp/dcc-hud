import { useAuth } from '../lib/auth'
import { useTable } from '../lib/useTable'
import type { Crawler, GlobalState, LootBox, LootTheme, Quest, Squad, TrayItem } from '../lib/types'
import { CrawlerHeader } from './CrawlerHeader'
import { QuestLog } from './QuestLog'
import { LootPanel } from './LootPanel'
import { PetPanel } from './PetPanel'
import { Wallet } from './Wallet'
import { Marketplace } from './Marketplace'
import type { Pet } from '../lib/pets'
import type { LedgerRow } from '../lib/ledger'

export function PlayerView({ global }: { global: GlobalState | null }) {
  const { profile } = useAuth()
  const { rows: crawlers } = useTable<Crawler>('crawlers')
  const { rows: squads } = useTable<Squad>('squads')
  const { rows: quests } = useTable<Quest>('quests')
  const { rows: boxes } = useTable<LootBox>('loot_boxes')
  const { rows: tray } = useTable<TrayItem>('tray_items')
  const { rows: pets } = useTable<Pet>('pets')
  const { rows: ledger } = useTable<LedgerRow>('ledger')
  const { rows: themes } = useTable<LootTheme>('loot_themes')

  const me = crawlers.find((c) => c.id === profile?.crawler_id)
  const mates = crawlers.filter((c) => c.squad_id && c.squad_id === me?.squad_id && c.id !== me?.id)

  if (!me) return <p className="panel">No crawler is linked to your account yet. Ask the DM.</p>

  return (
    <div className="player-view">
      <CrawlerHeader crawler={me} squad={squads.find((s) => s.id === me.squad_id)} global={global} />
      {mates.length > 0 && (
        <section className="panel squad-strip">
          <h2>Your Squad</h2>
          <div className="row wrap">
            {mates.map((m) => (
              <div key={m.id} className="mate">
                {m.pk && '💀 '}<b>{m.name}</b> <span className="muted">Floor {m.floor}</span>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="grid-2">
        <div>
          <QuestLog quests={quests} />
          <PetPanel pets={pets} tray={tray} />
        </div>
        <div>
          <Wallet me={me} crawlers={crawlers} ledger={ledger} />
          <Marketplace me={me} crawlers={crawlers} ledger={ledger} tray={tray} />
          <LootPanel boxes={boxes} tray={tray} themes={themes} />
        </div>
      </div>
    </div>
  )
}
