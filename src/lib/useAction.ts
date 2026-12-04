import { useRef, useState } from 'react'
import { callRpc } from './rpc'

export interface Notice { ok: boolean; text: string }

// Runs RPCs one at a time per component. The ref guards against a fast double-tap
// firing twice before React re-renders with busy = true (which would double-spend).
export function useAction() {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<Notice | null>(null)

  const run = async (name: string, args: Record<string, unknown>, okText: string): Promise<boolean> => {
    if (lock.current) return false
    lock.current = true
    setBusy(true)
    setMsg(null)
    const err = await callRpc(name, args)
    lock.current = false
    setBusy(false)
    setMsg(err ? { ok: false, text: err } : { ok: true, text: okText })
    return !err
  }

  return { busy, msg, setMsg, run }
}
