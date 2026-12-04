// In-memory stand-in for the Supabase client so the HUD can be tested without a backend.
// Enabled with VITE_DEMO=true or by opening the app with ?demo=dm (or ?demo=player).
import type { Profile } from './types'
import { MARKET_FEE_PCT } from './economy'
import { GAMES, applyAction, currentStats, slotOf, speciesById, wantOf, type GameKind, type Pet, type PetAction } from './pets'

type Row = Record<string, any>
type Listener = { table: string; event: string; cb: (p: { new: Row }) => void }

const uid = () => crypto.randomUUID()
const now = () => new Date().toISOString()

const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)
const demoParam = params.get('demo')

export const demoEnabled = import.meta.env.VITE_DEMO === 'true' || demoParam !== null
export const demoRole: Profile['role'] = demoParam === 'player' ? 'player' : 'dm'

const CARL = uid()
const DONUT = uid()
const SQUAD = uid()
const THEME = uid()

const tables: Record<string, Row[]> = {
  squads: [{ id: SQUAD, name: 'Party Alpha' }],
  crawlers: [
    { id: CARL, name: 'Carl', squad_id: SQUAD, floor: 3, views: 120000, followers: 5400, favourites: 900, sponsors: 2, pk: false, boss_kills: { bronze: 2, silver: 1 }, badges: ['Zoo Keeper'] },
    { id: DONUT, name: 'Princess Donut', squad_id: SQUAD, floor: 3, views: 340000, followers: 21000, favourites: 4000, sponsors: 5, pk: true, boss_kills: { bronze: 1 }, badges: [] },
  ],
  allowed_users: [
    { email: 'dm@demo.test', role: 'dm', crawler_id: null },
    { email: 'carl@demo.test', role: 'player', crawler_id: CARL },
  ],
  global_state: [{ id: 1, theme: 'syndicate', timer_label: 'Floor collapse', timer_end: new Date(Date.now() + 3600_000).toISOString() }],
  loot_themes: [{ id: THEME, name: 'Dungeon' }],
  loot_pool_items: [
    { id: uid(), theme_id: THEME, tier: 'bronze', name: 'Rusty Dagger', rarity: 'Common', mechanics: '+1 to hit', flavor: 'Smells of regret.', weight: 1 },
    { id: uid(), theme_id: THEME, tier: 'silver', name: 'Goblin Charm', rarity: 'Uncommon', mechanics: 'Advantage on one save', flavor: 'Still warm.', weight: 1 },
  ],
  achievements: [
    { id: uid(), title: 'Who Needs Stairs?', description: 'Skip a staircase.', ai_flavor: 'Reckless. Entertaining.', loot_tier: 'bronze', loot_theme_id: THEME },
    { id: uid(), title: 'Crowd Favourite', description: 'Win the audience.', ai_flavor: 'The people adore you.', loot_tier: 'gold', loot_theme_id: THEME },
    { id: uid(), title: 'Participation', description: 'Show up.', ai_flavor: 'Barely.', loot_tier: null, loot_theme_id: null },
  ],
  awarded_achievements: [],
  loot_boxes: [{ id: uid(), crawler_id: CARL, tier: 'bronze', theme_id: THEME, status: 'unopened', created_at: now() }],
  loot_box_presets: [],
  tray_items: [{ id: uid(), crawler_id: CARL, name: 'Mystery Jerky', rarity: 'Common', mechanics: 'Pet food', flavor: 'Chewy.', uses: 2, diet: 'meat', archived: false, created_at: now() }],
  pets: [{ id: uid(), crawler_id: CARL, species: 'mimic', name: 'Biscuit', fullness: 70, happiness: 60, energy: 80, bond: 9, bond_slot: 0, best_catch: 0, best_run: 0, game_kind: null, game_started_at: null, approved_tier: 0, updated_at: now(), created_at: now() }],
  quests: [
    { id: uid(), title: 'Find the stairwell', status: 'active', scope: 'all', target_id: null, syndicate_text: 'Locate the exit.', halaster_text: 'Wander, little rat.' },
    { id: uid(), title: 'Glitched objective', status: 'glitched', scope: 'crawler', target_id: CARL, syndicate_text: 'ERR_QUEST_NULL', halaster_text: 'Even I am confused.' },
  ],
  broadcasts: [],
  ledger: [{ id: uid(), crawler_id: CARL, squad_id: null, amount: 300, kind: 'award', reason: 'Starting stipend', created_at: now() }, { id: uid(), crawler_id: DONUT, squad_id: null, amount: 300, kind: 'award', reason: 'Starting stipend', created_at: now() }],
  moments: [],
  shop_items: [
    { id: uid(), name: 'Gloop Cola (Family Size)', sponsor: 'Gloop Cola', rarity: 'Common', mechanics: 'Heals 2d4+2 HP.', flavor: 'Now with 40% fewer lawsuits.', uses: 1, diet: null, price: 100, stock: null, active: true, created_at: now() },
    { id: uid(), name: 'Mighty Oats Trail Mix', sponsor: 'Mighty Oats', rarity: 'Common', mechanics: 'Pet food. Advantage on your next Athletics check.', flavor: 'Performance, in a bag.', uses: 3, diet: 'grain', price: 150, stock: 3, active: true, created_at: now() },
    { id: uid(), name: '9 Lives Dental Voucher', sponsor: '9 Lives Dental', rarity: 'Uncommon', mechanics: 'Revive at 1 HP once.', flavor: 'We will get you back up. Mostly.', uses: 1, diet: null, price: 500, stock: 1, active: true, created_at: now() },
  ],
  listings: [],
  bets: [],
  bet_options: [],
  bet_wagers: [],
}

const listeners = new Set<Listener>()
const emit = (table: string, event: string, row: Row) =>
  listeners.forEach((l) => l.table === table && (l.event === '*' || l.event === event) && l.cb({ new: row }))

const myCrawler = () => (demoRole === 'player' ? CARL : null)

// Mirrors the ledger_balances view; RLS is applied afterwards by visible().
function balanceRows(): Row[] {
  const sums = new Map<string, Row>()
  for (const r of tables.ledger) {
    const key = `${r.crawler_id}|${r.squad_id}`
    const s = sums.get(key) ?? { crawler_id: r.crawler_id, squad_id: r.squad_id, balance: 0 }
    s.balance += r.amount
    sums.set(key, s)
  }
  return [...sums.values()]
}

// Mimics the row-level security the real database applies to players.
function visible(table: string, rows: Row[]) {
  if (demoRole === 'dm') return rows
  if (table === 'ledger_balances') return rows.filter((r) => r.crawler_id === CARL || r.squad_id === SQUAD)
  if (table === 'loot_boxes' || table === 'tray_items' || table === 'pets') return rows.filter((r) => r.crawler_id === CARL)
  if (table === 'allowed_users' || table === 'moments') return []
  if (table === 'listings') return rows.filter((r) => r.status === 'open' || r.seller_id === CARL || r.buyer_id === CARL)
  if (table === 'shop_items') return rows.filter((r) => r.active)
  if (table === 'ledger') return rows.filter((r) => r.crawler_id === CARL || r.squad_id === SQUAD)
  return rows
}

function targets(type: string, id: string | null): string[] {
  const all = tables.crawlers
  if (type === 'all') return all.map((c) => c.id)
  if (type === 'squad') return all.filter((c) => c.squad_id === id).map((c) => c.id)
  return all.filter((c) => c.id === id).map((c) => c.id)
}

function pushBox(crawlerId: string, tier: string, theme: string | null) {
  const row = { id: uid(), crawler_id: crawlerId, tier, theme_id: theme, status: 'unopened', created_at: now() }
  tables.loot_boxes.push(row)
  emit('loot_boxes', 'INSERT', row)
}

const sumLedger = (key: 'crawler_id' | 'squad_id', id: string) =>
  tables.ledger.filter((r) => r[key] === id).reduce((s, r) => s + r.amount, 0)

function addLedger(row: Row) {
  const full = { id: uid(), crawler_id: null, squad_id: null, created_at: now(), ...row }
  tables.ledger.push(full)
  emit('ledger', 'INSERT', full)
}

const requireCrawler = () => {
  const c = tables.crawlers.find((x) => x.id === myCrawler())
  if (!c) throw new Error('No crawler linked')
  return c
}

function giveTray(crawlerId: string, src: Row) {
  const row = { id: uid(), crawler_id: crawlerId, name: src.name, rarity: src.rarity, mechanics: src.mechanics, flavor: src.flavor, uses: src.uses ?? null, diet: src.diet ?? null, archived: false, created_at: now() }
  tables.tray_items.push(row)
  emit('tray_items', 'INSERT', row)
  return row
}

// optionId null = void: everyone gets their stake back. Otherwise winners split the pool pro rata.
function settleBet(betId: string, optionId: string | null) {
  if (demoRole !== 'dm') throw new Error('DM only')
  const bet = tables.bets.find((b) => b.id === betId)
  if (!bet || bet.status === 'resolved' || bet.status === 'void') throw new Error('Bet is already settled')
  const ws = tables.bet_wagers.filter((w) => w.bet_id === bet.id)
  const total = ws.reduce((s, w) => s + w.amount, 0)
  const win = ws.filter((w) => w.option_id === optionId).reduce((s, w) => s + w.amount, 0)
  const refund = optionId === null || win === 0
  const stakes = new Map<string, number>()
  ws.filter((w) => refund || w.option_id === optionId).forEach((w) => stakes.set(w.crawler_id, (stakes.get(w.crawler_id) ?? 0) + w.amount))
  stakes.forEach((amt, id) =>
    addLedger({ crawler_id: id, amount: refund ? amt : Math.floor((amt * total) / win), kind: 'award', reason: `${optionId === null ? 'Bet voided, stake returned' : refund ? 'Bet refunded (no winners)' : 'Won the bet'}: ${bet.question}` }))
  Object.assign(bet, { status: optionId === null ? 'void' : 'resolved', winner_option: optionId, resolved_at: now() })
  emit('bets', 'UPDATE', bet)
  return refund ? 0 : stakes.size
}

const rpcs: Record<string, (a: Row) => any> = {
  my_profile: () => ({ email: demoRole === 'dm' ? 'dm@demo.test' : 'carl@demo.test', role: demoRole, crawler_id: myCrawler() }),
  buy_item: (a) => {
    const me = requireCrawler()
    const s = tables.shop_items.find((x) => x.id === a.p_item)
    if (!s || !s.active) throw new Error('That item is not for sale')
    if (s.stock !== null && s.stock <= 0) throw new Error('Sold out')
    if (sumLedger('crawler_id', me.id) < s.price) throw new Error('Not enough points')
    addLedger({ crawler_id: me.id, amount: -s.price, kind: 'spend', reason: `Bought ${s.name}` })
    if (s.stock !== null) s.stock -= 1
    emit('shop_items', 'UPDATE', s)
    return giveTray(me.id, s)
  },
  list_item: (a) => {
    const me = requireCrawler()
    if (!(a.p_price > 0)) throw new Error('Price must be positive')
    const t = tables.tray_items.find((x) => x.id === a.p_tray && x.crawler_id === me.id && !x.archived)
    if (!t) throw new Error('Item not found')
    const { name, rarity, mechanics, flavor, uses, diet } = t
    const row = { id: uid(), seller_id: me.id, buyer_id: null, name, rarity, mechanics, flavor, uses, diet, price: a.p_price, status: 'open', created_at: now(), closed_at: null }
    tables.listings.push(row)
    tables.tray_items = tables.tray_items.filter((x) => x.id !== t.id)
    emit('listings', 'INSERT', row)
    emit('tray_items', 'DELETE', {})
    return row
  },
  cancel_listing: (a) => {
    const l = tables.listings.find((x) => x.id === a.p_listing)
    if (!l || l.status !== 'open') throw new Error('Listing is not open')
    if (demoRole !== 'dm' && l.seller_id !== CARL) throw new Error('Not your listing')
    giveTray(l.seller_id, l)
    Object.assign(l, { status: 'cancelled', closed_at: now() })
    emit('listings', 'UPDATE', l)
    return null
  },
  buy_listing: (a) => {
    const me = requireCrawler()
    const l = tables.listings.find((x) => x.id === a.p_listing)
    if (!l || l.status !== 'open') throw new Error('Listing is not open')
    if (l.seller_id === me.id) throw new Error('You cannot buy your own listing')
    if (sumLedger('crawler_id', me.id) < l.price) throw new Error('Not enough points')
    const fee = Math.floor((l.price * MARKET_FEE_PCT) / 100)
    addLedger({ crawler_id: me.id, amount: -l.price, kind: 'spend', reason: `Bought ${l.name} on the Exchange` })
    if (l.price - fee > 0) addLedger({ crawler_id: l.seller_id, amount: l.price - fee, kind: 'transfer', reason: `Sold ${l.name} (Syndicate fee ${fee})` })
    giveTray(me.id, l)
    Object.assign(l, { status: 'sold', buyer_id: me.id, closed_at: now() })
    emit('listings', 'UPDATE', l)
    return null
  },
  create_bet: (a) => {
    if (demoRole !== 'dm') throw new Error('DM only')
    const labels = (a.p_options as string[]).map((o) => o.trim()).filter(Boolean)
    if (labels.length < 2) throw new Error('A bet needs at least two options')
    const bet = { id: uid(), question: a.p_question, status: 'open', winner_option: null, created_at: now(), resolved_at: null }
    tables.bets.push(bet)
    emit('bets', 'INSERT', bet)
    labels.forEach((label) => {
      const o = { id: uid(), bet_id: bet.id, label }
      tables.bet_options.push(o)
      emit('bet_options', 'INSERT', o)
    })
    return bet.id
  },
  place_bet: (a) => {
    const me = requireCrawler()
    const o = tables.bet_options.find((x) => x.id === a.p_option)
    const bet = tables.bets.find((x) => x.id === o?.bet_id)
    if (!o || !bet || bet.status !== 'open') throw new Error('Betting is closed')
    if (!(a.p_amount > 0)) throw new Error('Wager must be positive')
    if (tables.bet_wagers.some((w) => w.bet_id === bet.id && w.crawler_id === me.id && w.option_id !== o.id)) throw new Error('You already backed a different outcome')
    if (sumLedger('crawler_id', me.id) < a.p_amount) throw new Error('Not enough points')
    addLedger({ crawler_id: me.id, amount: -a.p_amount, kind: 'spend', reason: `Bet: ${bet.question}` })
    const w = { id: uid(), bet_id: bet.id, option_id: o.id, crawler_id: me.id, amount: a.p_amount, created_at: now() }
    tables.bet_wagers.push(w)
    emit('bet_wagers', 'INSERT', w)
    return null
  },
  resolve_bet: (a) => settleBet(a.p_bet, a.p_option),
  void_bet: (a) => settleBet(a.p_bet, null),
  award_points: (a) => {
    if (demoRole !== 'dm') throw new Error('DM only')
    const label = String(a.p_reason ?? '').trim() || (a.p_amount > 0 ? 'Points awarded' : 'Points docked')
    const text = `${a.p_amount > 0 ? '+' : ''}${a.p_amount} points: ${label}`
    for (const id of a.p_crawlers as string[]) {
      addLedger({ crawler_id: id, amount: a.p_amount, kind: 'award', reason: label })
      const b = { id: uid(), kind: 'broadcast', target_type: 'crawler', target_id: id, syndicate_text: text, halaster_text: text, tier: null }
      tables.broadcasts.push(b)
      emit('broadcasts', 'INSERT', b)
    }
    return a.p_crawlers.length
  },
  transfer_points: (a) => {
    const me = demoRole === 'player' ? CARL : null
    const to = tables.crawlers.find((c) => c.id === a.p_to)
    const from = tables.crawlers.find((c) => c.id === me)
    if (!from || !to || to.id === from.id) throw new Error('Crawler not found')
    if (!(a.p_amount > 0)) throw new Error('Amount must be positive')
    if (sumLedger('crawler_id', from.id) < a.p_amount) throw new Error('Not enough points')
    addLedger({ crawler_id: from.id, amount: -a.p_amount, kind: 'transfer', reason: `Sent to ${to.name}` })
    addLedger({ crawler_id: to.id, amount: a.p_amount, kind: 'transfer', reason: `From ${from.name}` })
    return null
  },
  pool_points: (a) => {
    const me = demoRole === 'player' ? CARL : null
    const from = tables.crawlers.find((c) => c.id === me)
    if (!from?.squad_id) throw new Error('You are not in a crew')
    if (!a.p_amount) throw new Error('Amount must not be zero')
    if (a.p_amount > 0 && sumLedger('crawler_id', from.id) < a.p_amount) throw new Error('Not enough points')
    if (a.p_amount < 0 && sumLedger('squad_id', from.squad_id) < -a.p_amount) throw new Error('The crew pool does not have enough')
    addLedger({ crawler_id: from.id, amount: -a.p_amount, kind: 'pool', reason: a.p_amount > 0 ? 'Paid into crew pool' : 'Drew from crew pool' })
    addLedger({ squad_id: from.squad_id, amount: a.p_amount, kind: 'pool', reason: `${from.name} ${a.p_amount > 0 ? 'paid in' : 'drew out'}` })
    return null
  },
  push_loot_box: (a) => {
    const ids = targets(a.p_type, a.p_target)
    ids.forEach((id) => pushBox(id, a.p_tier, a.p_theme))
    return ids.length
  },
  award_achievement: (a) => {
    const ach = tables.achievements.find((x) => x.id === a.p_achievement)
    const ids = targets(a.p_type, a.p_target)
    if (ach) {
      const b = { id: uid(), kind: 'achievement', target_type: a.p_type, target_id: a.p_target, syndicate_text: `${ach.title}: ${ach.description}`, halaster_text: ach.ai_flavor, tier: ach.loot_tier }
      tables.broadcasts.push(b)
      emit('broadcasts', 'INSERT', b)
      if (ach.loot_tier) ids.forEach((id) => pushBox(id, ach.loot_tier, ach.loot_theme_id))
    }
    return ids.length
  },
  open_box: (a) => {
    const box = tables.loot_boxes.find((b) => b.id === a.p_box)
    if (!box || box.status !== 'unopened') throw new Error('Box not available')
    box.status = 'opened'
    const pool = tables.loot_pool_items.filter((p) => p.tier === box.tier)
    const pick = pool[Math.floor(Math.random() * pool.length)]
    const item = {
      id: uid(), crawler_id: box.crawler_id, archived: false, created_at: now(), uses: null,
      name: pick?.name ?? `${box.tier} Mystery Item`, rarity: pick?.rarity ?? box.tier,
      mechanics: pick?.mechanics ?? 'Demo effect', flavor: pick?.flavor ?? 'Demo flavor',
    }
    tables.tray_items.push(item)
    emit('loot_boxes', 'UPDATE', box)
    emit('tray_items', 'INSERT', item)
    return item
  },
  pet_care: (a) => {
    const p = tables.pets.find((x) => x.id === a.p_pet && (demoRole === 'dm' || x.crawler_id === CARL))
    if (!p) throw new Error('Pet not found')
    const action = a.p_action as PetAction
    if (action === 'play') throw new Error('Play with a mini-game instead')
    const sp = speciesById(p.species)
    let bonus = 0
    if (action === 'feed') {
      const food = tables.tray_items.find((x) => x.id === a.p_item && !x.archived && x.diet)
      if (!food) throw new Error('Pick some food from your tray first')
      if (!sp.diets.includes(food.diet)) throw new Error(`${p.name} sniffs the ${food.name} and refuses.`)
      if (food.diet === sp.diets[0]) bonus = 1
      if (food.uses == null || food.uses <= 1) food.archived = true
      else food.uses -= 1
      emit('tray_items', 'UPDATE', food)
    }
    const next = applyAction(currentStats(p as Pet), action)
    if (action === wantOf(p.id) && p.bond_slot !== slotOf()) {
      next.bond += 2 + bonus
      p.bond_slot = slotOf()
    }
    Object.assign(p, next, { updated_at: now() })
    emit('pets', 'UPDATE', p)
    return p
  },  pet_game_start: (a) => {
    const p = tables.pets.find((x) => x.id === a.p_pet && (demoRole === 'dm' || x.crawler_id === CARL))
    const rules = GAMES[a.p_game as GameKind]
    if (!p || !rules) throw new Error('Pet not found')
    if (currentStats(p as Pet).energy < rules.minEnergy) throw new Error(`${p.name} is too tired to play right now.`)
    p.game_kind = a.p_game
    p.game_started_at = Date.now()
    return null
  },
  pet_game_finish: (a) => {
    const p = tables.pets.find((x) => x.id === a.p_pet && (demoRole === 'dm' || x.crawler_id === CARL))
    if (!p?.game_started_at) throw new Error('No game in progress')
    const rules = GAMES[p.game_kind as GameKind]
    const elapsed = (Date.now() - p.game_started_at) / 1000
    const score = Math.max(0, Math.min(a.p_score, rules.maxScore, Math.floor(elapsed * rules.maxScorePerSec + rules.slack)))
    const s = currentStats(p as Pet)
    s.happiness = Math.min(100, s.happiness + 10 + Math.min(10, Math.floor(score / rules.happinessDivisor)))
    s.energy = Math.max(0, s.energy - rules.energyCost)
    s.fullness = Math.max(0, s.fullness - 8)
    let gained = 0
    if (wantOf(p.id) === 'play' && p.bond_slot !== slotOf()) {
      gained = 2 + (score >= rules.bonusScore ? 1 : 0)
      s.bond += gained
      p.bond_slot = slotOf()
    }
    const key = p.game_kind === 'treat_catch' ? 'best_catch' : 'best_run'
    p[key] = Math.max(p[key], score)
    Object.assign(p, s, { game_kind: null, game_started_at: null, updated_at: now() })
    emit('pets', 'UPDATE', p)
    return { score, bond_gained: gained }
  },
  give_pet: (a) => {
    const ids = targets(a.p_type, a.p_target)
    ids.forEach((id) => {
      const row = { id: uid(), crawler_id: id, species: a.p_species, name: a.p_name, fullness: 80, happiness: 80, energy: 80, bond: 0, bond_slot: 0, best_catch: 0, best_run: 0, game_kind: null, game_started_at: null, approved_tier: 0, updated_at: now(), created_at: now() }
      tables.pets.push(row)
      emit('pets', 'INSERT', row)
    })
    return ids.length
  },
  archive_tray_item: (a) => {
    const it = tables.tray_items.find((t) => t.id === a.p_id)
    if (it) {
      it.archived = true
      emit('tray_items', 'UPDATE', it)
    }
    return null
  },
}

class Query {
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
  private payload: any
  private filters: [string, unknown][] = []
  private orderCol: string | null = null
  private desc = false
  private max: number | null = null
  private from = 0
  private conflict = 'id'

  constructor(private table: string) {}

  select() { return this }
  range(a: number, b: number) { this.from = a; this.max = b - a + 1; return this }
  order(col: string, o?: { ascending?: boolean }) { this.orderCol = col; this.desc = o?.ascending === false; return this }
  limit(n: number) { this.max = n; return this }
  insert(p: any) { this.op = 'insert'; this.payload = p; return this }
  update(p: any) { this.op = 'update'; this.payload = p; return this }
  upsert(p: any, o?: { onConflict?: string }) { this.op = 'upsert'; this.payload = p; this.conflict = o?.onConflict ?? 'id'; return this }
  delete() { this.op = 'delete'; return this }
  eq(c: string, v: unknown) { this.filters.push([c, v]); return this }

  private run() {
    const rows = this.table === 'ledger_balances' ? balanceRows() : tables[this.table]
    if (!rows) return { data: null, error: { message: `Unknown table ${this.table}` } }
    const match = (r: Row) => this.filters.every(([c, v]) => r[c] === v)
    switch (this.op) {
      case 'select': {
        let out = visible(this.table, rows).filter(match)
        const o = this.orderCol
        if (o) out = [...out].sort((a, b) => (this.desc ? -1 : 1) * String(a[o]).localeCompare(String(b[o])))
        if (this.max) out = out.slice(this.from, this.from + this.max)
        return { data: out.map((r) => ({ ...r })), error: null }
      }
      case 'insert':
      case 'upsert': {
        for (const p of [].concat(this.payload)) {
          const existing = this.op === 'upsert' ? rows.find((r) => r[this.conflict] === (p as Row)[this.conflict]) : undefined
          if (existing) {
            Object.assign(existing, p)
            emit(this.table, 'UPDATE', existing)
          } else {
            const row = { id: uid(), ...(this.table === 'broadcasts' ? {} : { created_at: now() }), ...(p as Row) }
            rows.push(row)
            emit(this.table, 'INSERT', row)
          }
        }
        return { data: null, error: null }
      }
      case 'update':
        rows.filter(match).forEach((r) => {
          Object.assign(r, this.payload)
          emit(this.table, 'UPDATE', r)
        })
        return { data: null, error: null }
      case 'delete':
        tables[this.table] = rows.filter((r) => !match(r))
        emit(this.table, 'DELETE', {})
        return { data: null, error: null }
    }
  }

  then(res: (v: any) => any, rej?: (e: any) => any) {
    return Promise.resolve(this.run()).then(res, rej)
  }
}

export function createDemoClient(): any {
  const session = { user: { email: demoRole === 'dm' ? 'dm@demo.test' : 'carl@demo.test' } }
  return {
    from: (t: string) => new Query(t),
    rpc: async (name: string, args: Row = {}) => {
      try {
        return { data: rpcs[name](args), error: null }
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } }
      }
    },
    channel: () => {
      const mine: Listener[] = []
      const ch: any = {
        on: (_t: string, f: { event: string; table: string }, cb: Listener['cb']) => {
          mine.push({ table: f.table, event: f.event, cb })
          return ch
        },
        subscribe: () => {
          mine.forEach((l) => listeners.add(l))
          ch._mine = mine
          return ch
        },
      }
      return ch
    },
    removeChannel: async (ch: any) => (ch._mine ?? []).forEach((l: Listener) => listeners.delete(l)),
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithOtp: async () => ({ error: null }),
      signOut: async () => {},
    },
  }
}
