import type { Tier } from './tiers'

export type Target = { type: 'crawler' | 'squad' | 'all'; id: string | null }

export interface Squad { id: string; name: string }
export interface Crawler {
  id: string
  name: string
  squad_id: string | null
  floor: number
  views: number
  followers: number
  favourites: number
  sponsors: number
  pk: boolean
  boss_kills: Partial<Record<Tier, number>>
  badges: string[]
}
export interface Profile { email: string; role: 'dm' | 'player'; crawler_id: string | null }
export interface GlobalState {
  id: number
  theme: 'syndicate' | 'halaster'
  timer_label: string
  timer_end: string | null
}
export interface LootTheme { id: string; name: string }
export interface PoolItem {
  id: string
  theme_id: string
  tier: 'bronze' | 'silver'
  name: string
  rarity: string
  mechanics: string
  flavor: string
  weight: number
}
export interface Achievement {
  id: string
  title: string
  description: string
  ai_flavor: string
  loot_tier: Tier | null
  loot_theme_id: string | null
}
export interface LootBox {
  id: string
  crawler_id: string
  tier: Tier
  theme_id: string | null
  status: 'unopened' | 'opened'
  created_at: string
}
export interface TrayItem {
  id: string
  crawler_id: string
  name: string
  rarity: string
  mechanics: string
  flavor: string
  uses: number | null
  diet?: string | null
  archived: boolean
  created_at: string
}
export interface Quest {
  id: string
  title: string
  status: 'active' | 'completed' | 'glitched'
  scope: 'crawler' | 'squad' | 'all'
  target_id: string | null
  syndicate_text: string
  halaster_text: string
}
export interface Broadcast {
  id: string
  kind: 'achievement' | 'broadcast' | 'hijack'
  target_type: 'crawler' | 'squad' | 'all'
  target_id: string | null
  syndicate_text: string
  halaster_text: string
  tier: Tier | null
}
export interface CustomItem { name: string; rarity: string; mechanics: string; flavor: string; uses?: number; diet?: string }
