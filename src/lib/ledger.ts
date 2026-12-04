export interface LedgerRow {
  id: string
  crawler_id: string | null
  squad_id: string | null
  amount: number
  kind: 'award' | 'transfer' | 'pool' | 'spend' | 'adjust'
  reason: string
  created_at: string
}
// One row per wallet (crawler_id set) or crew pool (squad_id set), from the ledger_balances view.
export interface BalanceRow { crawler_id: string | null; squad_id: string | null; balance: number }
export interface Moment { id: string; note: string; created_at: string }

// One-tap awards for the DM's live remote. Amounts are a starting point; tweak freely.
export const POINT_PRESETS: { label: string; amount: number }[] = [
  { label: '😏 Pun / witty joke', amount: 50 },
  { label: '🧠 Cunning plan', amount: 100 },
  { label: '⚔ Critical hit', amount: 50 },
  { label: '🛡 Feat of daring', amount: 100 },
  { label: '💀 Death save success', amount: 150 },
  { label: '🎤 Interrupted a monologue', amount: -50 },
  { label: '🗑 Littered the dungeon', amount: -25 },
]

export const newestFirst = <T extends { created_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))

// The ledger is fetched newest-first and capped for history lists; balances come from the view and are never truncated.
export const LEDGER_FETCH = { newestFirst: true, limit: 300, listen: 'ledger' } as const
export const BALANCE_FETCH = { listen: 'ledger' } as const

export const balanceOf = (rows: BalanceRow[], crawlerId: string) =>
  rows.find((r) => r.crawler_id === crawlerId)?.balance ?? 0

export const poolOf = (rows: BalanceRow[], squadId: string) =>
  rows.find((r) => r.squad_id === squadId)?.balance ?? 0
