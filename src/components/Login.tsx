import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function Login() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [msg, setMsg] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setState('sending')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    })
    if (error) {
      setMsg(error.message)
      setState('error')
    } else setState('sent')
  }

  return (
    <div className="login panel">
      <h1>CRAWLER ACCESS</h1>
      <p className="muted">Enter your email and we will send you a one-time sign-in link.</p>
      <form onSubmit={submit}>
        <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button disabled={state === 'sending' || state === 'sent'}>{state === 'sending' ? 'Sending…' : 'Email me a link'}</button>
      </form>
      {state === 'sent' && <p className="ok">Check your inbox. Open the link on this device.</p>}
      {state === 'error' && <p className="err">{msg}</p>}
    </div>
  )
}
