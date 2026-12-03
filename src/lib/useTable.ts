import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

// Loads a table and refetches whenever Realtime reports a change.
// RLS applies to both the query and the Realtime stream, so players only ever see their own rows.
export function useTable<T>(table: string, enabled = true, orderBy?: string) {
  const [rows, setRows] = useState<T[]>([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    let q = supabase.from(table).select('*')
    if (orderBy) q = q.order(orderBy)
    const { data, error } = await q
    if (!error && data) setRows(data as T[])
    setLoaded(true)
  }, [table, orderBy])

  useEffect(() => {
    if (!enabled) return
    void reload()
    const ch = supabase
      .channel(`rt-${table}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => void reload())
      .subscribe()
    return () => {
      void supabase.removeChannel(ch)
    }
  }, [table, enabled, reload])

  return { rows, loaded, reload }
}
