import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import { sfx } from '../lib/audio'
import { GAMES, type Pet } from '../lib/pets'
import { createGame } from '../games'
import { H, W, type Game, type GameId } from '../games/engine'
import { attachInput } from '../games/input'

type Phase = 'starting' | 'ready' | 'playing' | 'finishing' | 'done' | 'error'
interface Outcome { score: number; bond_gained: number }

export function MiniGame({ pet, kind, onClose }: { pet: Pet; kind: GameId; onClose: () => void }) {
  const rules = GAMES[kind]
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<Game | null>(null)
  const [phase, setPhase] = useState<Phase>('starting')
  const [error, setError] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [summary, setSummary] = useState('')

  useEffect(() => {
    let cancelled = false
    void supabase.rpc('pet_game_start', { p_pet: pet.id, p_game: kind }).then(({ error: err }) => {
      if (cancelled) return
      if (err) { setError(err.message); setPhase('error') } else setPhase('ready')
    })
    return () => { cancelled = true }
  }, [pet.id, kind])

  useEffect(() => {
    if (phase !== 'playing') return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const game = createGame(kind, pet)
    gameRef.current = game
    const input = attachInput(canvas)
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      game.update(Math.min((now - last) / 1000, 0.05), input.read())
      last = now
      game.render(ctx)
      if (game.over) setPhase('finishing')
      else raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      input.dispose()
    }
    // pet is read once at start; later realtime updates must not restart the run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === 'playing', kind])

  useEffect(() => {
    if (phase !== 'finishing' || !gameRef.current) return
    const game = gameRef.current
    setSummary(game.summary)
    void supabase.rpc('pet_game_finish', { p_pet: pet.id, p_score: game.score }).then(({ data, error: err }) => {
      if (err) { setError(err.message); setPhase('error'); return }
      setOutcome(data as Outcome)
      sfx.chime(2)
      setPhase('done')
    })
  }, [phase, pet.id])

  return createPortal(
    <div className="modal-back">
      <div className="minigame">
        <h2>{rules.label}</h2>
        <div className="mg-stage">
          <canvas ref={canvasRef} width={W} height={H} />
          {phase !== 'playing' && (
            <div className="mg-overlay">
              {phase === 'starting' && <p>Warming up…</p>}
              {phase === 'ready' && (
                <>
                  <p>{rules.blurb}</p>
                  <p className="muted">Costs {rules.energyCost} energy. Needs {rules.minEnergy}.</p>
                  <button onClick={() => setPhase('playing')}>Start</button>
                </>
              )}
              {phase === 'finishing' && <p>Tallying score…</p>}
              {phase === 'done' && outcome && (
                <>
                  <h3>Score {outcome.score}</h3>
                  <p>{summary}</p>
                  <p className={outcome.bond_gained ? 'ok' : 'muted'}>
                    {outcome.bond_gained
                      ? `${pet.name} loved it! Bond +${outcome.bond_gained}.`
                      : `${pet.name} had fun, but did not want to play right now, so no bond gained.`}
                  </p>
                </>
              )}
              {phase === 'error' && <p className="err">{error}</p>}
            </div>
          )}
        </div>
        <button className="ghost" onClick={onClose}>{phase === 'done' || phase === 'error' ? 'Close' : 'Quit'}</button>
      </div>
    </div>,
    document.body,
  )
}
