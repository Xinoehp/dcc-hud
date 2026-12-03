import { useEffect, useRef, useState } from 'react'
import { AuthProvider, useAuth } from './lib/auth'
import { configured } from './lib/supabase'
import { useTable } from './lib/useTable'
import { isMuted, setMuted, sfx, unlockAudio } from './lib/audio'
import type { GlobalState } from './lib/types'
import { Login } from './components/Login'
import { PlayerView } from './components/PlayerView'
import { DmPanel } from './components/DmPanel'
import { BroadcastOverlay } from './components/BroadcastOverlay'

function Shell() {
  const { session, profile, loading, signOut } = useAuth()
  const { rows } = useTable<GlobalState>('global_state', Boolean(profile))
  const global = rows[0] ?? null
  const [muted, setM] = useState(isMuted())
  const last = useRef<string | null>(null)

  useEffect(() => {
    const t = global?.theme ?? 'syndicate'
    document.documentElement.dataset.theme = t
    if (last.current && last.current !== t) sfx.theme()
    last.current = t
  }, [global?.theme])

  useEffect(() => {
    const h = () => unlockAudio()
    window.addEventListener('pointerdown', h)
    return () => window.removeEventListener('pointerdown', h)
  }, [])

  if (!configured) {
    return <div className="panel login"><h1>Not configured</h1><p>Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see README).</p></div>
  }
  if (loading) return <div className="panel login">Loading…</div>
  if (!session) return <Login />
  if (!profile) {
    return (
      <div className="panel login">
        <h1>Not on the guest list</h1>
        <p>{session.user.email} has not been approved. Ask the DM to add you.</p>
        <button onClick={signOut}>Sign out</button>
      </div>
    )
  }

  return (
    <>
      <nav className="topbar">
        <span className="brand">{global?.theme === 'halaster' ? 'HALASTER//LEGACY' : 'SYNDICATE SYSTEM'}</span>
        <span className="spacer" />
        <button
          className="ghost"
          onClick={() => {
            setMuted(!muted)
            setM(!muted)
            if (muted) {
              unlockAudio()
              sfx.chime(0)
            }
          }}
        >
          {muted ? '🔇 Sound off' : '🔊 Sound on'}
        </button>
        <button className="ghost" onClick={signOut}>Sign out</button>
      </nav>
      <main>{profile.role === 'dm' ? <DmPanel global={global} /> : <PlayerView global={global} />}</main>
      <BroadcastOverlay />
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  )
}
