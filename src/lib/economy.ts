export interface ShopItem {
  id: string
  name: string
  sponsor: string
  rarity: string
  mechanics: string
  flavor: string
  uses: number | null
  diet: string | null
  price: number
  stock: number | null
  active: boolean
}

export interface Listing {
  id: string
  seller_id: string
  buyer_id: string | null
  name: string
  rarity: string
  mechanics: string
  flavor: string
  uses: number | null
  diet: string | null
  price: number
  status: 'open' | 'sold' | 'cancelled'
  created_at: string
  closed_at: string | null
}

export interface Bet {
  id: string
  question: string
  status: 'open' | 'locked' | 'resolved' | 'void'
  winner_option: string | null
  created_at: string
  resolved_at: string | null
}
export interface BetOption { id: string; bet_id: string; label: string }
export interface Wager { id: string; bet_id: string; option_id: string; crawler_id: string; amount: number; created_at: string }

// Must match market_fee_pct() in supabase/economy.sql.
export const MARKET_FEE_PCT = 10

export const marketFee = (price: number) => Math.floor((price * MARKET_FEE_PCT) / 100)

export interface OptionOdds { option: BetOption; staked: number; backers: number; multiplier: number | null }

// Parimutuel: winners split the whole pool pro rata, so the multiplier is pool / stake on that option.
export function oddsFor(options: BetOption[], wagers: Wager[]): OptionOdds[] {
  const total = wagers.reduce((s, w) => s + w.amount, 0)
  return options.map((option) => {
    const mine = wagers.filter((w) => w.option_id === option.id)
    const staked = mine.reduce((s, w) => s + w.amount, 0)
    return { option, staked, backers: new Set(mine.map((w) => w.crawler_id)).size, multiplier: staked > 0 ? total / staked : null }
  })
}
