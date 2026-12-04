export interface Pet {
  id: string
  crawler_id: string
  species: string
  name: string
  fullness: number
  happiness: number
  energy: number
  bond: number
  best_catch: number
  best_run: number
  bond_slot: number
  approved_tier: number
  updated_at: string
  created_at: string
}

export type PetAction = 'feed' | 'play' | 'rest' | 'cuddle'
type Stats = Pick<Pet, 'fullness' | 'happiness' | 'energy' | 'bond'>

// Keep in sync with pet_care() in supabase/pets_food.sql.
export const DECAY_PER_HOUR = { fullness: 4, happiness: 3, energy: 2 }
export const SLOT_MS = 3 * 3_600_000
export const DIETS = ['meat', 'plants', 'metal', 'treasure', 'arcane'] as const
export const BOND_TIERS = [0, 10, 40, 100]

const clamp = (n: number) => Math.max(0, Math.min(100, n))

export function currentStats(p: Pet, at = Date.now()): Stats {
  const h = Math.max((at - new Date(p.updated_at).getTime()) / 3_600_000, 0)
  return {
    fullness: clamp(Math.floor(p.fullness - DECAY_PER_HOUR.fullness * h)),
    happiness: clamp(Math.floor(p.happiness - DECAY_PER_HOUR.happiness * h)),
    energy: clamp(Math.floor(p.energy - DECAY_PER_HOUR.energy * h)),
    bond: p.bond,
  }
}

// What the pet wants during the current 3 hour window. Bond is only earned (once per window)
// by giving it exactly that, so the player has to read the pet instead of mashing buttons.
const WANTS: PetAction[] = ['feed', 'play', 'rest', 'cuddle']
export const slotOf = (at = Date.now()) => Math.floor(at / SLOT_MS)

export function wantOf(petId: string, at = Date.now()): PetAction {
  const hex = petId.replace(/-/g, '')
  let x = parseInt(hex.slice(0, 2), 16) * 256 + parseInt(hex.slice(2, 4), 16) + slotOf(at)
  x = (x * 1103515245 + 12345) % 2147483648
  return WANTS[Math.floor(x / 65536) % 4]
}

export const WANT_HINT: Record<PetAction, string> = {
  feed: 'is staring at your snack pouch.',
  play: 'is bouncing around, looking for trouble.',
  rest: 'keeps yawning and circling in place.',
  cuddle: 'nudges against your leg for attention.',
}

export function nextWindowMs(at = Date.now()) {
  return (slotOf(at) + 1) * SLOT_MS - at
}

export function applyAction(s: Stats, action: PetAction): Stats {
  const n = { ...s }
  if (action === 'feed') { n.fullness = clamp(n.fullness + 30); n.happiness = clamp(n.happiness + 5) }
  else if (action === 'play') { n.happiness = clamp(n.happiness + 25); n.energy = clamp(n.energy - 15); n.fullness = clamp(n.fullness - 8) }
  else if (action === 'rest') { n.energy = clamp(n.energy + 35) }
  else { n.happiness = clamp(n.happiness + 10) }
  return n
}

export const bondTier = (bond: number) => BOND_TIERS.filter((t) => bond >= t).length - 1
export type Mood = 'happy' | 'ok' | 'hungry' | 'sad' | 'sleepy'

export function moodOf(s: Stats): Mood {
  if (s.fullness < 25) return 'hungry'
  if (s.energy < 25) return 'sleepy'
  if (s.happiness < 25) return 'sad'
  return Math.min(s.fullness, s.happiness, s.energy) >= 65 ? 'happy' : 'ok'
}

export const MOOD_LINE: Record<Mood, string> = {
  happy: 'is thriving. The audience approves.',
  ok: 'is doing fine.',
  hungry: 'is starving and judging you.',
  sad: 'is sulking. Do something.',
  sleepy: 'can barely keep its eyes open.',
}

export const TIER_NAMES = ['Stranger', 'Friend', 'Trusted Companion', 'Soulbound']
export const bondTitle = (bond: number) => TIER_NAMES[bondTier(bond)]

export interface StatBlock { ac: number; hp: number; attack: number; damage: string; traits: string[] }
// Pixel art: 12x12 grids, one character per pixel. '.' is transparent.
// To add a species, add a grid + palette here and an entry in SPECIES.
export interface Species {
  id: string; name: string; blurb: string; diets: string[]; base: { ac: number; hp: number; attack: number; damage: string }; tricks: [string, string, string]; grid: string[]; palette: Record<string, string> }

export const SPECIES: Species[] = [
  {
    id: 'mimic',
    diets: ['treasure', 'meat'],
    base: { ac: 12, hp: 14, attack: 3, damage: '1d6+1 bludgeoning' },
    tricks: ['Adhesive: a creature hit is grappled (escape DC 11).', 'False Appearance: can pass as a chest until it moves.', 'Greedy Gulp: once per day, swallows a held item to hide it.'],
    name: 'Baby Mimic',
    blurb: 'Looks like a treasure chest. Bites like one too.',
    palette: { k: '#1a1022', b: '#8a5a2b', y: '#ffd23d', w: '#ffffff', r: '#8c2140', t: '#ff7a9a' },
    grid: [
      '............',
      '..kkkkkkkk..',
      '.kbbbbbbbbk.',
      '.kbyybbyybk.',
      '.kbbbbbbbbk.',
      '.kkkkkkkkkk.',
      '.kwkwkwkwkk.',
      '.krrrtrrrrk.',
      '.kbrrrrrrbk.',
      '.kbbbbbbbbk.',
      '.kkkkkkkkkk.',
      '............',
    ],
  },
  {
    id: 'cube',
    diets: ['arcane', 'plants', 'meat'],
    base: { ac: 8, hp: 16, attack: 2, damage: '1d6 acid' },
    tricks: ['Transparent: advantage on Stealth while still.', 'Engulf: pulls a Tiny item or creature inside (DC 11 Str to resist).', 'Pocket: stores one item for you, safe from acid.'],
    name: 'Gelatinous Cube',
    blurb: 'Translucent, wobbly, and full of snacks it is "saving".',
    palette: { k: '#14301f', g: '#5be37d', d: '#2fa855', e: '#0b3d1f', w: '#e9f5e0' },
    grid: [
      '............',
      '............',
      '.kkkkkkkkkk.',
      '.kggggggggk.',
      '.kggeggeggk.',
      '.kggeggeggk.',
      '.kgggggggwk.',
      '.kgwgggggdk.',
      '.kgggggwgdk.',
      '.kdddddddgk.',
      '.kkkkkkkkkk.',
      '............',
    ],
  },
  {
    id: 'owlbear',
    diets: ['meat', 'plants'],
    base: { ac: 11, hp: 18, attack: 3, damage: '1d6+1 slashing' },
    tricks: ['Keen Sight and Smell: advantage on Perception checks.', 'Bear Hug: grapples on a hit with both claws.', 'Territorial Screech: enemies within 10 ft make a DC 12 Wis save or are frightened.'],
    name: 'Owlbear Cub',
    blurb: 'Half owl, half bear, fully a menace.',
    palette: { k: '#1a1022', b: '#8a5a2b', w: '#ffffff', p: '#111111', y: '#ffc83d' },
    grid: [
      '............',
      '.kk......kk.',
      '.kbk....kbk.',
      '.kbbkkkkbbk.',
      '.kbwwbbwwbk.',
      '.kbwpbbpwbk.',
      '.kbbbyybbbk.',
      '.kbbbbbbbbk.',
      '..kbbbbbbk..',
      '..kbkbbkbk..',
      '..kkk..kkk..',
      '............',
    ],
  },
  {
    id: 'pseudodragon',
    diets: ['meat', 'arcane'],
    base: { ac: 13, hp: 7, attack: 4, damage: '1d4+2 piercing' },
    tricks: ['Magic Resistance: advantage on saves vs spells.', 'Limited Telepathy: shares emotions within 100 ft.', 'Sting: poison, DC 11 Con save or poisoned for 1 hour.'],
    name: 'Pseudodragon',
    blurb: 'Tiny, clever, and smug about it.',
    palette: { k: '#1a1022', g: '#d9483b', l: '#ffd9a0', e: '#ffe14d', b: '#7a2a8c' },
    grid: [
      '............',
      '....k..k....',
      '...kgkkgk...',
      '..kggggggk..',
      '.kkgegggegk.',
      'kbkgggggggkk',
      'kbbkgllllgk.',
      '.kbkgllllgk.',
      '..kkgllllgk.',
      '...kgggggkkk',
      '...kkk.kkk..',
      '............',
    ],
  },
  {
    id: 'rustmonster',
    diets: ['metal', 'treasure'],
    base: { ac: 14, hp: 27, attack: 3, damage: '1d8+1 bludgeoning' },
    tricks: ['Iron Scent: senses metal within 30 ft.', 'Rust Metal: a weapon that hits it corrodes (-1 damage, permanent).', 'Antennae Touch: corrodes a nonmagical metal item you point at.'],
    name: 'Rust Monster',
    blurb: 'Eats metal. Keep it away from your armor.',
    palette: { k: '#1a1022', o: '#d9772b', e: '#111111', d: '#5b2a10' },
    grid: [
      '............',
      '..k......k..',
      '..k......k..',
      '..kk....kk..',
      '.kooooooook.',
      '.koeooooeok.',
      '.kooooooook.',
      '.kooddddook.',
      '..kooooook..',
      '..kokkkkok..',
      '..kk....kk..',
      '............',
    ],
  },
]

export const speciesById = (id: string) => SPECIES.find((s) => s.id === id) ?? SPECIES[0]


// Stats improve with bond tier; the DM approves each tier (pets.approved_tier) before it counts.
export function statBlock(speciesId: string, tier: number): StatBlock {
  const sp = speciesById(speciesId)
  return {
    ac: sp.base.ac + Math.floor(tier / 2),
    hp: sp.base.hp + 5 * tier,
    attack: sp.base.attack + (tier >= 1 ? 1 : 0) + (tier >= 3 ? 1 : 0),
    damage: tier >= 2 ? `${sp.base.damage} (+${tier - 1} damage)` : sp.base.damage,
    traits: sp.tricks.slice(0, tier),
  }
}

export const usableTier = (p: Pick<Pet, 'bond' | 'approved_tier'>) => Math.min(bondTier(p.bond), p.approved_tier)

// Mini-game rules. Keep in sync with pet_game_start / pet_game_finish in supabase/pets_games.sql.
export type GameKind = 'treat_catch' | 'dungeon_run'
export interface GameRules {
  label: string
  blurb: string
  minEnergy: number // needed to start
  energyCost: number
  bonusScore: number // reaching this earns +1 bond (when the pet wants to play)
  maxScorePerSec: number // anti-cheat: server rejects scores above elapsed * this + slack
  slack: number
  maxScore: number
  happinessDivisor: number // happiness gain = 10 + min(10, score / divisor)
}
export const GAMES: Record<GameKind, GameRules> = {
  treat_catch: { label: '🎯 Treat Catch', blurb: 'Catch treats, dodge rocks. Arrow keys, mouse or touch.', minEnergy: 20, energyCost: 15, bonusScore: 20, maxScorePerSec: 8, slack: 5, maxScore: 400, happinessDivisor: 2 },
  dungeon_run: { label: '⚔ Dungeon Run', blurb: 'Survive Undermountain for 3 minutes. Your pet fights on its own; you steer and pick upgrades.', minEnergy: 40, energyCost: 30, bonusScore: 90, maxScorePerSec: 1, slack: 3, maxScore: 180, happinessDivisor: 9 },
}