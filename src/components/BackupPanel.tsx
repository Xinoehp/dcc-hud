import { useState } from 'react'
import { supabase } from '../lib/supabase'

// Order matters on import: parents before the tables that reference them.
const TABLES = [
  'squads', 'crawlers', 'allowed_users', 'loot_themes', 'loot_pool_items', 'achievements', 'quests',
  'pets', 'ledger', 'moments', 'shop_items', 'listings', 'bets', 'bet_options', 'bet_wagers',
] as const
const KEYS: Record<string, string> = { allowed_users: 'email' }
const PAGE = 1000  // Supabase returns at most 1000 rows per request

// Reads a whole table page by page; a plain select would silently stop at 1000 rows.
async function fetchAll(table: string) {
  const out: unknown[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*').order(KEYS[table] ?? 'id').range(from, from + PAGE - 1)
    if (error) return { data: null, error }
    out.push(...(data ?? []))
    if (!data || data.length < PAGE) return { data: out, error: null }
  }
}

export function BackupPanel({ onImported }: { onImported: () => void }) {
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<Record<string, unknown[]> | null>(null)

  const exportAll = async () => {
    const tables: Record<string, unknown[]> = {}
    for (const t of TABLES) {
      const { data, error } = await fetchAll(t)
      if (error) return setMsg(`Export failed on ${t}: ${error.message}`)
      tables[t] = data ?? []
    }
    const blob = new Blob([JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), tables }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `dcc-hud-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setMsg('Exported.')
  }

  const pick = async (file: File | undefined) => {
    if (!file) return
    try {
      const j = JSON.parse(await file.text())
      if (!j || ![1, 2].includes(j.version) || typeof j.tables !== 'object') throw new Error('Not a DCC HUD backup (version 1 or 2).')
      const t: Record<string, unknown[]> = {}
      for (const name of TABLES) if (Array.isArray(j.tables[name])) t[name] = j.tables[name]
      setPending(t)
      setMsg('')
    } catch (e) {
      setPending(null)
      setMsg((e as Error).message)
    }
  }

  const apply = async () => {
    if (!pending) return
    // order matters for foreign keys
    for (const t of TABLES) {
      const rows = pending[t]
      if (!rows?.length) continue
      const { error } = await supabase.from(t).upsert(rows, { onConflict: KEYS[t] ?? 'id' })
      if (error) return setMsg(`Import stopped at ${t}: ${error.message}`)
    }
    setPending(null)
    setMsg('Import complete.')
    onImported()
  }

  return (
    <div className="panel">
      <h3>Backup</h3>
      <p className="muted">Exports crawlers, squads, access list, achievements, loot themes and pools, quests, pets, the points ledger, moments, the shop, Exchange listings and bets. Loot boxes and tray items are not included. Import upserts by id and never deletes.</p>
      <div className="row">
        <button onClick={exportAll}>Export JSON</button>
        <input type="file" accept="application/json" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {pending && (
        <div className="preview">
          <p>Ready to import:</p>
          <ul>{Object.entries(pending).map(([k, v]) => <li key={k}>{k}: {v.length} rows</li>)}</ul>
          <button onClick={apply}>Confirm import</button> <button className="ghost" onClick={() => setPending(null)}>Cancel</button>
        </div>
      )}
      {msg && <p className={msg.includes('fail') || msg.includes('stopped') || msg.includes('Not a') ? 'err' : 'ok'}>{msg}</p>}
    </div>
  )
}
