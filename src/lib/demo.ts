// In-memory stand-in for the Supabase client so the HUD can be tested without a backend.
// Enabled with VITE_DEMO=true or by opening the app with ?demo=dm (or ?demo=player).
import type { Profile } from './types'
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
}

const listeners = new Set<Listener>()
const emit = (table: string, event: string, row: Row) =>
  listeners.forEach((l) => l.table === table && (l.event === '*' || l.event === event) && l.cb({ new: row }))

const myCrawler = () => (demoRole === 'player' ? CARL : null)

// Mimics the row-level security the real database applies to players.
function visible(table: string, rows: Row[]) {
  if (demoRole === 'dm') return rows
  if (table === 'loot_boxes' || table === 'tray_items' || table === 'pets') return rows.filter((r) => r.crawler_id === CARL)
  if (table === 'allowed_users') return []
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

const rpcs: Record<string, (a: Row) => any> = {
  my_profile: () => ({ email: demoRole === 'dm' ? 'dm@demo.test' : 'carl@demo.test', role: demoRole, crawler_id: myCrawler() }),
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
  private conflict = 'id'

  constructor(private table: string) {}

  select() { return this }
  order(col: string) { this.orderCol = col; return this }
  insert(p: any) { this.op = 'insert'; this.payload = p; return this }
  update(p: any) { this.op = 'update'; this.payload = p; return this }
  upsert(p: any, o?: { onConflict?: string }) { this.op = 'upsert'; this.payload = p; this.conflict = o?.onConflict ?? 'id'; return this }
  delete() { this.op = 'delete'; return this }
  eq(c: string, v: unknown) { this.filters.push([c, v]); return this }

  private run() {
    const rows = tables[this.table]
    if (!rows) return { data: null, error: { message: `Unknown table ${this.table}` } }
    const match = (r: Row) => this.filters.every(([c, v]) => r[c] === v)
    switch (this.op) {
      case 'select': {
        let out = visible(this.table, rows).filter(match)
        const o = this.orderCol
        if (o) out = [...out].sort((a, b) => String(a[o]).localeCompare(String(b[o])))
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
