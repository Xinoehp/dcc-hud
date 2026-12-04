import type { Rng } from './engine'

export interface RunStats {
  maxHp: number
  hp: number
  damage: number
  cooldown: number // seconds between volleys
  speed: number
  magnet: number // gem pull radius in px
  shots: number // projectiles per volley
}

export interface Upgrade {
  id: string
  name: string
  desc: string
  weight: number
  apply(s: RunStats): void
}

export const UPGRADES: Upgrade[] = [
  { id: 'fangs', name: 'Sharper Fangs', desc: '+1 damage per hit.', weight: 3, apply: (s) => { s.damage += 1 } },
  { id: 'quick', name: 'Quick Strikes', desc: 'Attack 20% faster.', weight: 3, apply: (s) => { s.cooldown *= 0.8 } },
  { id: 'paws', name: 'Fleet Paws', desc: 'Move 15% faster.', weight: 2, apply: (s) => { s.speed *= 1.15 } },
  { id: 'hide', name: 'Tough Hide', desc: '+2 max HP and heal 2.', weight: 3, apply: (s) => { s.maxHp += 2; s.hp = Math.min(s.maxHp, s.hp + 2) } },
  { id: 'magnet', name: 'Treasure Sense', desc: 'Pull XP gems from farther away.', weight: 2, apply: (s) => { s.magnet *= 1.5 } },
  { id: 'twin', name: 'Twin Shots', desc: 'Fire one extra projectile.', weight: 1, apply: (s) => { s.shots += 1 } },
  { id: 'wind', name: 'Second Wind', desc: 'Heal to full.', weight: 1, apply: (s) => { s.hp = s.maxHp } },
]

// Weighted pick of `n` distinct upgrades.
export function offerUpgrades(rng: Rng, n = 3): Upgrade[] {
  const pool = [...UPGRADES]
  const out: Upgrade[] = []
  while (out.length < n && pool.length) {
    const total = pool.reduce((a, u) => a + u.weight, 0)
    let r = rng.next() * total
    const i = pool.findIndex((u) => (r -= u.weight) < 0)
    out.push(pool.splice(i === -1 ? pool.length - 1 : i, 1)[0])
  }
  return out
}
