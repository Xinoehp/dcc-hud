import { supabase } from './supabase'

// Calls an RPC and returns an error message, or null on success.
export async function callRpc(name: string, args: Record<string, unknown> = {}): Promise<string | null> {
  const { error } = await supabase.rpc(name, args)
  return error ? error.message : null
}
