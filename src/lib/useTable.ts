import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

interface Options {
  listen?: string  // refetch when this table changes instead (views have no Realtime)
  limit?: number
  newestFirst?: boolean  // order by created_at descending; pair with limit to keep long logs small
}

// Loads a table and refetches whenever Realtime reports a change.
// RLS applies to both the query and the Realtime stream, so players only ever see their own rows.
export function useTable<T>(table: string, enabled = true, orderBy?: string, opts: Options = {}) {
  const [rows, setRows] = useState<T[]>([])
  const [loaded, setLoaded] = useState(false)
  const { listen = table, limit, newestFirst } = opts

  const reload = useCallback(async () => {
    let q = supabase.from(table).select('*')
    if (newestFirst) q = q.order('created_at', { ascending: false })
    else if (orderBy) q = q.order(orderBy)
    if (limit) q = q.limit(limit)
    const { data, error } = await q
    if (!error && data) setRows(data as T[])
    setLoaded(true)
  }, [table, orderBy, limit, newestFirst])

  useEffect(() => {
    if (!enabled) return
    void reload()
    const ch = supabase
      .channel(`rt-${listen}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: listen }, () => void reload())
      .subscribe()
    return () => {
      void supabase.removeChannel(ch)
    }
  }, [listen, enabled, reload])

  return { rows, loaded, reload }
}
