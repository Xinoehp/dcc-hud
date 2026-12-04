import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createDemoClient, demoEnabled } from './demo'

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

// Keep only the origin so a pasted "/rest/v1/" or trailing slash can't break auth calls.
let url: string | undefined
try {
  url = rawUrl ? new URL(rawUrl).origin : undefined
} catch {
  url = undefined
}

export const configured = demoEnabled || Boolean(url && key)
export const supabase = demoEnabled ? (createDemoClient() as SupabaseClient) : createClient(url ?? 'http://localhost', key ?? 'missing')
