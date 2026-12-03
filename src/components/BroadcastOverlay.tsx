import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { sfx } from '../lib/audio'
import type { Broadcast } from '../lib/types'
import { TIER_LABEL } from '../lib/tiers'

const GLITCH_CHARS = '▓▒░█#@%&$?!/\\<>'
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

// Types Syndicate text, glitches partway through, then Halaster overwrites it.
function HijackText({ syndicate, halaster, onAi }: { syndicate: string; halaster: string; onAi: (a: 'syndicate' | 'halaster') => void }) {
  const [text, setText] = useState('')
  const [glitching, setGlitching] = useState(false)

  useEffect(() => {
    let dead = false
    const run = async () => {
      const cut = Math.max(6, Math.floor(syndicate.length * 0.55))
      for (let i = 1; i <= cut && !dead; i++) {
        setText(syndicate.slice(0, i))
        sfx.tick()
        await sleep(45)
      }
      if (dead) return
      setGlitching(true)
      sfx.glitch()
      for (let i = 0; i < 14 && !dead; i++) {
        const junk = Array.from({ length: 4 + (i % 6) }, () => GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)]).join('')
        setText(syndicate.slice(0, cut) + junk)
        await sleep(55)
      }
      for (let i = cut; i >= 0 && !dead; i -= 2) {
        setText(syndicate.slice(0, Math.max(0, i)))
        await sleep(18)
      }
      if (dead) return
      onAi('halaster')
      setGlitching(false)
      for (let i = 1; i <= halaster.length && !dead; i++) {
        setText(halaster.slice(0, i))
        sfx.tick()
        await sleep(40)
      }
    }
    void run()
    return () => {
      dead = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syndicate, halaster])

  return <span className={glitching ? 'glitching' : ''}>{text}<span className="caret">▌</span></span>
}

function Banner({ b, onDone }: { b: Broadcast; onDone: () => void }) {
  const theme = document.documentElement.dataset.theme === 'halaster' ? 'halaster' : 'syndicate'
  const [ai, setAi] = useState<'syndicate' | 'halaster'>(b.kind === 'hijack' ? 'syndicate' : theme)
  const done = useRef(onDone)
  done.current = onDone

  useEffect(() => {
    if (b.kind === 'achievement') sfx.achievement()
    else if (b.kind === 'broadcast') sfx.broadcast()
    else sfx.broadcast()
    const ms = b.kind === 'hijack' ? 11000 : b.kind === 'achievement' ? 8000 : 7000
    const t = setTimeout(() => done.current(), ms)
    return () => clearTimeout(t)
  }, [b])

  const [title, desc] = b.syndicate_text.split('|')
  const pick = (a: string, c: string) => (theme === 'halaster' ? c || a : a || c)

  return (
    <div className={`banner ai-${ai} kind-${b.kind}`} onClick={() => done.current()} role="alert">
      <div className="banner-tag">
        {b.kind === 'achievement' ? 'ACHIEVEMENT UNLOCKED' : b.kind === 'hijack' ? (ai === 'halaster' ? '⚠ SIGNAL OVERRIDDEN' : 'SYSTEM BROADCAST') : 'SYSTEM BROADCAST'}
      </div>
      {b.kind === 'hijack' ? (
        <div className="banner-body"><HijackText syndicate={b.syndicate_text} halaster={b.halaster_text} onAi={setAi} /></div>
      ) : b.kind === 'achievement' ? (
        <>
          <div className="banner-title">{title}</div>
          {desc && <div className="banner-desc">{desc}</div>}
          <div className="banner-flavor">{b.halaster_text}</div>
          {b.tier && <div className="banner-reward">Reward: {TIER_LABEL[b.tier]} loot box</div>}
        </>
      ) : (
        <div className="banner-body">{pick(b.syndicate_text, b.halaster_text)}</div>
      )}
    </div>
  )
}

export function BroadcastOverlay() {
  const [queue, setQueue] = useState<Broadcast[]>([])

  useEffect(() => {
    const ch = supabase
      .channel('rt-broadcasts-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'broadcasts' }, (p) => {
        setQueue((q) => [...q, p.new as Broadcast])
      })
      .subscribe()
    return () => {
      void supabase.removeChannel(ch)
    }
  }, [])

  const current = queue[0]
  if (!current) return null
  return (
    <div className="banner-layer">
      <Banner key={current.id} b={current} onDone={() => setQueue((q) => q.slice(1))} />
    </div>
  )
}
