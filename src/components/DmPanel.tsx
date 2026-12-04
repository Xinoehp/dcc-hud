import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useTable } from '../lib/useTable'
import { TIERS, TIER_LABEL, isRandomTier, type Tier } from '../lib/tiers'
import type { Achievement, Crawler, CustomItem, GlobalState, LootBox, LootTheme, PoolItem, Quest, Squad, Target, TrayItem } from '../lib/types'
import { CrudTable, type Field } from './CrudTable'
import { TargetSelector } from './TargetSelector'
import { BackupPanel } from './BackupPanel'
import { FloorTimer } from './CrawlerHeader'
import { PetsAdmin } from './PetsAdmin'
import { TableRemote } from './TableRemote'
import { EconomyAdmin } from './EconomyAdmin'
import { Recap } from './Recap'
import type { Bet, BetOption, Listing, ShopItem, Wager } from '../lib/economy'
import type { BalanceRow, LedgerRow, Moment } from '../lib/ledger'
import { BALANCE_FETCH, LEDGER_FETCH } from '../lib/ledger'
import { DIETS, type Pet } from '../lib/pets'

const TABS = ['Table', 'Live', 'Crawlers', 'Achievements', 'Loot Pools', 'Quests', 'Boxes & Tray', 'Pets', 'Economy', 'Recap', 'Access', 'Backup'] as const
const blankItem: CustomItem = { name: '', rarity: 'Rare', mechanics: '', flavor: '' }
const tierOpts = TIERS.map((t) => ({ value: t, label: TIER_LABEL[t] }))

function ItemForm({ value, onChange }: { value: CustomItem; onChange: (i: CustomItem) => void }) {
  const set = (k: keyof CustomItem, v: string) => onChange({ ...value, [k]: k === 'uses' ? (v === '' ? undefined : Number(v)) : k === 'diet' && v === '' ? undefined : v })
  return (
    <div className="item-form">
      <label><small>Item name</small><input value={value.name} onChange={(e) => set('name', e.target.value)} /></label>
      <label><small>Rarity</small><input value={value.rarity} onChange={(e) => set('rarity', e.target.value)} /></label>
      <label><small>Uses (optional)</small><input type="number" value={value.uses ?? ''} onChange={(e) => set('uses', e.target.value)} /></label>
      <label><small>Pet food type</small><select value={value.diet ?? ''} onChange={(e) => set('diet', e.target.value)}><option value="">Not food</option>{DIETS.map((d) => <option key={d} value={d}>{d}</option>)}</select></label>
      <label className="wide"><small>Mechanical effect</small><textarea rows={2} value={value.mechanics} onChange={(e) => set('mechanics', e.target.value)} /></label>
      <label className="wide"><small>Sarcastic AI flavor</small><textarea rows={2} value={value.flavor} onChange={(e) => set('flavor', e.target.value)} /></label>
    </div>
  )
}

function Live({ global, crawlers, squads, achievements, themes }: { global: GlobalState | null; crawlers: Crawler[]; squads: Squad[]; achievements: Achievement[]; themes: LootTheme[] }) {
  const [target, setTarget] = useState<Target>({ type: 'all', id: null })
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [achId, setAchId] = useState('')
  const [achItem, setAchItem] = useState<CustomItem>(blankItem)
  const [tier, setTier] = useState<Tier>('gold')
  const [theme, setTheme] = useState('')
  const [boxItem, setBoxItem] = useState<CustomItem>(blankItem)
  const [kind, setKind] = useState<'broadcast' | 'hijack'>('broadcast')
  const [syn, setSyn] = useState('')
  const [hal, setHal] = useState('')
  const [mins, setMins] = useState(60)
  const [label, setLabel] = useState(global?.timer_label ?? 'Floor timer')

  const say = (ok: boolean, text: string) => setStatus({ ok, text })
  const tgt = { p_type: target.type, p_target: target.id }
  const needTarget = target.type !== 'all' && !target.id

  const ach = achievements.find((a) => a.id === (achId || achievements[0]?.id))
  const achNeedsItem = ach?.loot_tier && !isRandomTier(ach.loot_tier)

  const setGlobal = async (patch: Partial<GlobalState>) => {
    const { error } = await supabase.from('global_state').update(patch).eq('id', 1)
    if (error) say(false, error.message)
  }

  const award = async () => {
    if (!ach) return
    const { data, error } = await supabase.rpc('award_achievement', { p_achievement: ach.id, p_preset: achNeedsItem ? achItem : null, ...tgt })
    if (error) say(false, error.message)
    else {
      say(true, `Awarded "${ach.title}" to ${data} crawler(s).`)
      setAchItem(blankItem)
    }
  }

  const pushBox = async () => {
    const { data, error } = await supabase.rpc('push_loot_box', {
      p_tier: tier,
      p_theme: theme || themes[0]?.id || null,
      p_preset: isRandomTier(tier) ? null : boxItem,
      ...tgt,
    })
    if (error) say(false, error.message)
    else {
      say(true, `Queued ${TIER_LABEL[tier]} box for ${data} crawler(s).`)
      setBoxItem(blankItem)
    }
  }

  const broadcast = async () => {
    const { error } = await supabase.from('broadcasts').insert({
      kind,
      target_type: target.type,
      target_id: target.id,
      syndicate_text: syn,
      halaster_text: hal,
    })
    if (error) say(false, error.message)
    else say(true, 'Broadcast sent.')
  }

  return (
    <div className="dm-live">
      <div className="panel sticky">
        <TargetSelector value={target} onChange={setTarget} crawlers={crawlers} squads={squads} />
        {status && <div className={status.ok ? 'ok' : 'err'}>{status.text}</div>}
        {needTarget && <div className="err">Pick a target (add crawlers or squads first).</div>}
      </div>

      <section className="panel">
        <h3>Global AI theme</h3>
        <div className="row">
          <button className={global?.theme === 'syndicate' ? 'on' : ''} onClick={() => setGlobal({ theme: 'syndicate' })}>Syndicate System AI</button>
          <button className={global?.theme === 'halaster' ? 'on' : ''} onClick={() => setGlobal({ theme: 'halaster' })}>Halaster Legacy AI</button>
        </div>
        <h4>Floor timer</h4>
        <div className="row wrap">
          <input value={label} onChange={(e) => setLabel(e.target.value)} />
          <input type="number" value={mins} onChange={(e) => setMins(Number(e.target.value))} style={{ width: 80 }} /> min
          <button onClick={() => setGlobal({ timer_label: label, timer_end: new Date(Date.now() + mins * 60000).toISOString() })}>Start</button>
          <button className="ghost" onClick={() => setGlobal({ timer_end: null })}>Clear</button>
          <FloorTimer global={global} />
        </div>
      </section>

      <section className="panel">
        <h3>Award achievement</h3>
        <select value={achId || achievements[0]?.id || ''} onChange={(e) => setAchId(e.target.value)}>
          {achievements.map((a) => <option key={a.id} value={a.id}>{a.title} {a.loot_tier ? `(${TIER_LABEL[a.loot_tier]} box)` : '(no box)'}</option>)}
        </select>
        {achNeedsItem && (
          <>
            <p className="muted">This pays a {TIER_LABEL[ach!.loot_tier!]} box. Attach the item (same item goes to each recipient).</p>
            <ItemForm value={achItem} onChange={setAchItem} />
          </>
        )}
        <button disabled={!ach || needTarget} onClick={award}>Award</button>
      </section>

      <section className="panel">
        <h3>Queue loot box</h3>
        <div className="row wrap">
          <select value={tier} onChange={(e) => setTier(e.target.value as Tier)}>{tierOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          <select value={theme || themes[0]?.id || ''} onChange={(e) => setTheme(e.target.value)}>{themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </div>
        {isRandomTier(tier) ? <p className="muted">Auto-rolls from the {TIER_LABEL[tier]} pool when opened.</p> : <ItemForm value={boxItem} onChange={setBoxItem} />}
        <button disabled={needTarget} onClick={pushBox}>Push box</button>
      </section>

      <section className="panel">
        <h3>System broadcast</h3>
        <div className="row">
          <label><input type="radio" checked={kind === 'broadcast'} onChange={() => setKind('broadcast')} /> Broadcast</label>
          <label><input type="radio" checked={kind === 'hijack'} onChange={() => setKind('hijack')} /> Hijack (Syndicate then Halaster)</label>
        </div>
        <label className="block"><small>Syndicate text</small><textarea rows={2} value={syn} onChange={(e) => setSyn(e.target.value)} /></label>
        <label className="block"><small>Halaster text{kind === 'broadcast' ? ' (shown instead if Halaster theme is active)' : ''}</small><textarea rows={2} value={hal} onChange={(e) => setHal(e.target.value)} /></label>
        <button disabled={needTarget || (!syn && !hal) || (kind === 'hijack' && (!syn || !hal))} onClick={broadcast}>Fire</button>
      </section>
    </div>
  )
}

export function DmPanel({ global }: { global: GlobalState | null }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Live')
  const squads = useTable<Squad>('squads', true, 'name')
  const crawlers = useTable<Crawler>('crawlers', true, 'name')
  const achievements = useTable<Achievement>('achievements', true, 'title')
  const themes = useTable<LootTheme>('loot_themes', true, 'name')
  const pool = useTable<PoolItem>('loot_pool_items', true, 'name')
  const quests = useTable<Quest>('quests', true, 'title')
  const boxes = useTable<LootBox>('loot_boxes')
  const tray = useTable<TrayItem>('tray_items')
  const pets = useTable<Pet>('pets')
  const ledger = useTable<LedgerRow>('ledger', true, undefined, LEDGER_FETCH)
  const balances = useTable<BalanceRow>('ledger_balances', true, undefined, BALANCE_FETCH)
  const moments = useTable<Moment>('moments')
  const shop = useTable<ShopItem>('shop_items')
  const listings = useTable<Listing>('listings')
  const bets = useTable<Bet>('bets')
  const betOptions = useTable<BetOption>('bet_options')
  const wagers = useTable<Wager>('bet_wagers')
  const access = useTable<{ email: string; role: string; crawler_id: string | null }>('allowed_users', true, 'email')

  const crawlerOpts = crawlers.rows.map((c) => ({ value: c.id, label: c.name }))
  const squadOpts = squads.rows.map((s) => ({ value: s.id, label: s.name }))
  const dietOpts = DIETS.map((d) => ({ value: d, label: d }))
  const themeOpts = themes.rows.map((t) => ({ value: t.id, label: t.name }))
  const targetOpts = [
    ...crawlers.rows.map((c) => ({ value: c.id, label: `Crawler: ${c.name}` })),
    ...squads.rows.map((s) => ({ value: s.id, label: `Squad: ${s.name}` })),
  ]

  const crawlerFields: Field[] = [
    { key: 'name', label: 'Name', type: 'text' },
    { key: 'squad_id', label: 'Squad', type: 'select', options: squadOpts, nullable: true },
    { key: 'floor', label: 'Floor', type: 'number' },
    { key: 'views', label: 'Views', type: 'number' },
    { key: 'followers', label: 'Followers', type: 'number' },
    { key: 'favourites', label: 'Favourites', type: 'number' },
    { key: 'sponsors', label: 'Sponsors', type: 'number' },
    { key: 'pk', label: 'PK skull', type: 'bool' },
    { key: 'boss_kills', label: 'Boss stars (JSON by tier)', type: 'json' },
    { key: 'badges', label: 'Badges (comma list)', type: 'tags' },
  ]
  const achFields: Field[] = [
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'description', label: 'Description', type: 'textarea' },
    { key: 'ai_flavor', label: 'AI flavor', type: 'textarea' },
    { key: 'loot_tier', label: 'Box tier', type: 'select', options: tierOpts, nullable: true },
    { key: 'loot_theme_id', label: 'Box theme', type: 'select', options: themeOpts, nullable: true },
  ]
  const poolFields: Field[] = [
    { key: 'theme_id', label: 'Theme', type: 'select', options: themeOpts },
    { key: 'tier', label: 'Tier', type: 'select', options: tierOpts.slice(0, 2) },
    { key: 'name', label: 'Item', type: 'text' },
    { key: 'rarity', label: 'Rarity', type: 'text' },
    { key: 'mechanics', label: 'Mechanics', type: 'textarea' },
    { key: 'flavor', label: 'Flavor', type: 'textarea' },
    { key: 'diet', label: 'Pet food type', type: 'select', options: dietOpts, nullable: true },
    { key: 'weight', label: 'Weight', type: 'number' },
  ]
  const questFields: Field[] = [
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'status', label: 'Status', type: 'select', options: ['active', 'completed', 'glitched'].map((v) => ({ value: v, label: v })) },
    { key: 'scope', label: 'Scope', type: 'select', options: ['all', 'squad', 'crawler'].map((v) => ({ value: v, label: v })) },
    { key: 'target_id', label: 'Target', type: 'select', options: targetOpts, nullable: true },
    { key: 'syndicate_text', label: 'Syndicate objective', type: 'textarea' },
    { key: 'halaster_text', label: 'Halaster objective', type: 'textarea' },
  ]

  const reloadAll = () => [squads, crawlers, achievements, themes, pool, quests, access].forEach((t) => void t.reload())

  return (
    <div className="dm">
      <div className="tabs big">
        {TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {tab === 'Table' && <TableRemote crawlers={crawlers.rows} balances={balances.rows} moments={moments.rows} reloadMoments={moments.reload} />}

      {tab === 'Live' && <Live global={global} crawlers={crawlers.rows} squads={squads.rows} achievements={achievements.rows} themes={themes.rows} />}

      {tab === 'Crawlers' && (
        <>
          <section className="panel">
            <CrudTable title="Squads" table="squads" rows={squads.rows} reload={squads.reload} fields={[{ key: 'name', label: 'Name', type: 'text' }]} />
          </section>
          <section className="panel">
            <CrudTable title="Crawlers" table="crawlers" rows={crawlers.rows} reload={crawlers.reload} fields={crawlerFields} defaults={{ boss_kills: {}, badges: [] }} />
          </section>
        </>
      )}

      {tab === 'Achievements' && (
        <section className="panel">
          <CrudTable title="Achievements" table="achievements" rows={achievements.rows} reload={achievements.reload} fields={achFields} />
        </section>
      )}

      {tab === 'Loot Pools' && (
        <>
          <section className="panel">
            <CrudTable title="Box themes" table="loot_themes" rows={themes.rows} reload={themes.reload} fields={[{ key: 'name', label: 'Theme', type: 'text' }]} />
          </section>
          <section className="panel">
            <CrudTable title="Bronze / Silver pools" table="loot_pool_items" rows={pool.rows} reload={pool.reload} fields={poolFields} defaults={{ rarity: 'Common', weight: 1 }} />
          </section>
        </>
      )}

      {tab === 'Quests' && (
        <section className="panel">
          <CrudTable title="Quests" table="quests" rows={quests.rows} reload={quests.reload} fields={questFields} />
        </section>
      )}

      {tab === 'Boxes & Tray' && (
        <>
          <section className="panel">
            <CrudTable
              title="Loot boxes (queue)"
              table="loot_boxes"
              rows={boxes.rows}
              reload={boxes.reload}
              canAdd={false}
              fields={[
                { key: 'crawler_id', label: 'Crawler', type: 'select', options: crawlerOpts },
                { key: 'tier', label: 'Tier', type: 'select', options: tierOpts },
                { key: 'theme_id', label: 'Theme', type: 'select', options: themeOpts, nullable: true },
                { key: 'status', label: 'Status', type: 'select', options: ['unopened', 'opened'].map((v) => ({ value: v, label: v })) },
              ]}
            />
          </section>
          <section className="panel">
            <CrudTable
              title="Consumable tray items"
              table="tray_items"
              rows={tray.rows}
              reload={tray.reload}
              fields={[
                { key: 'crawler_id', label: 'Crawler', type: 'select', options: crawlerOpts },
                { key: 'name', label: 'Item', type: 'text' },
                { key: 'rarity', label: 'Rarity', type: 'text' },
                { key: 'mechanics', label: 'Mechanics', type: 'textarea' },
                { key: 'flavor', label: 'Flavor', type: 'textarea' },
                { key: 'uses', label: 'Uses left', type: 'number', nullable: true },
                { key: 'diet', label: 'Pet food type', type: 'select', options: dietOpts, nullable: true },
                { key: 'archived', label: 'Archived', type: 'bool' },
              ]}
            />
          </section>
        </>
      )}

      {tab === 'Economy' && (
        <EconomyAdmin crawlers={crawlers.rows} shop={shop.rows} bets={bets.rows} options={betOptions.rows} wagers={wagers.rows} reloadShop={shop.reload} reloadBets={() => { void bets.reload(); void betOptions.reload(); void wagers.reload() }} />
      )}

      {tab === 'Recap' && (
        <Recap crawlers={crawlers.rows} ledger={ledger.rows} moments={moments.rows} bets={bets.rows} options={betOptions.rows} wagers={wagers.rows} listings={listings.rows} />
      )}

      {tab === 'Pets' && <PetsAdmin pets={pets.rows} crawlers={crawlers.rows} squads={squads.rows} reload={pets.reload} />}

      {tab === 'Access' && (
        <section className="panel">
          <p className="muted">Players can sign in only if their email is listed here. Link each to a crawler.</p>
          <CrudTable
            title="Guest list"
            table="allowed_users"
            pk="email"
            rows={access.rows}
            reload={access.reload}
            defaults={{ role: 'player' }}
            fields={[
              { key: 'email', label: 'Email', type: 'text' },
              { key: 'role', label: 'Role', type: 'select', options: [{ value: 'player', label: 'player' }, { value: 'dm', label: 'dm' }] },
              { key: 'crawler_id', label: 'Crawler', type: 'select', options: crawlerOpts, nullable: true },
            ]}
          />
        </section>
      )}

      {tab === 'Backup' && <BackupPanel onImported={reloadAll} />}
    </div>
  )
}
