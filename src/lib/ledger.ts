export interface LedgerRow {
  id: string
  crawler_id: string | null
  squad_id: string | null
  amount: number
  kind: 'award' | 'transfer' | 'pool' | 'spend' | 'adjust'
  reason: string
  created_at: string
}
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

export const balanceOf = (rows: LedgerRow[], crawlerId: string) =>
  rows.filter((r) => r.crawler_id === crawlerId).reduce((s, r) => s + r.amount, 0)

export const poolOf = (rows: LedgerRow[], squadId: string) =>
  rows.filter((r) => r.squad_id === squadId).reduce((s, r) => s + r.amount, 0)
