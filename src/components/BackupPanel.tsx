import { useState } from 'react'
import { supabase } from '../lib/supabase'

const TABLES = ['squads', 'crawlers', 'allowed_users', 'loot_themes', 'loot_pool_items', 'achievements', 'quests'] as const
const KEYS: Record<string, string> = { allowed_users: 'email' }

export function BackupPanel({ onImported }: { onImported: () => void }) {
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<Record<string, unknown[]> | null>(null)

  const exportAll = async () => {
    const tables: Record<string, unknown[]> = {}
    for (const t of TABLES) {
      const { data, error } = await supabase.from(t).select('*')
      if (error) return setMsg(`Export failed on ${t}: ${error.message}`)
      tables[t] = data ?? []
    }
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), tables }, null, 2)], { type: 'application/json' })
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
      if (!j || j.version !== 1 || typeof j.tables !== 'object') throw new Error('Not a DCC HUD backup (version 1).')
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
      <p className="muted">Exports crawlers, squads, access list, achievements, loot themes and pools, and quests. Import upserts by id and never deletes.</p>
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
