import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { sfx } from '../lib/audio'
import { MOOD_LINE, WANT_HINT, bondTier, bondTitle, currentStats, moodOf, nextWindowMs, speciesById, statBlock, usableTier, wantOf, BOND_TIERS, GAMES, type Pet, type PetAction } from '../lib/pets'
import type { TrayItem } from '../lib/types'
import { PetSprite } from './PetSprite'
import { MiniGame } from './MiniGame'
import type { GameId } from '../games/engine'

const ACTIONS: { key: PetAction; label: string }[] = [
  { key: 'feed', label: '🍖 Feed' },
  { key: 'rest', label: '🛏 Rest' },
  { key: 'cuddle', label: '🤗 Pet' },
]

function Bar({ label, value }: { label: string; value: number }) {
  const cls = value < 25 ? 'low' : value < 60 ? 'mid' : 'high'
  return (
    <div className="pet-bar">
      <span>{label}</span>
      <div className="track"><div className={`fill ${cls}`} style={{ width: `${value}%` }} /></div>
      <b>{value}</b>
    </div>
  )
}

function PetCard({ pet, now, food }: { pet: Pet; now: number; food: TrayItem[] }) {
  const [foodId, setFoodId] = useState('')
  const [game, setGame] = useState<GameId | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const s = currentStats(pet, now)
  const mood = moodOf(s)
  const sp = speciesById(pet.species)
  const want = wantOf(pet.id, now)
  const tier = bondTier(s.bond)
  const live = usableTier(pet)
  const block = statBlock(pet.species, live)
  const mins = Math.ceil(nextWindowMs(now) / 60_000)
  const chosen = food.find((f) => f.id === foodId) ?? food[0]

  const act = async (a: PetAction) => {
    setBusy(true)
    setErr('')
    const { error } = await supabase.rpc('pet_care', { p_pet: pet.id, p_action: a, p_item: a === 'feed' ? chosen?.id ?? null : null })
    setBusy(false)
    if (error) setErr(error.message)
    else sfx.chime(0)
  }

  return (
    <div className="pet-card">
      <PetSprite species={pet.species} mood={mood} size={10} onClick={() => void act('cuddle')} />
      <div className="pet-info">
        <h3>{pet.name} <span className="muted">the {sp.name}</span></h3>
        <p className="muted">{pet.name} {MOOD_LINE[mood]}</p>
        <Bar label="Fullness" value={s.fullness} />
        <Bar label="Happiness" value={s.happiness} />
        <Bar label="Energy" value={s.energy} />
        <p className="pet-want">💭 {pet.name} {WANT_HINT[want]}</p>
        <p className="muted">Bond: {bondTitle(s.bond)} ({s.bond}{tier < 3 ? ` / ${BOND_TIERS[tier + 1]}` : ''}). Bond only grows when you give {pet.name} what it wants, once every 3 hours (next change in ~{mins} min).</p>
        <div className="row wrap">
          {food.length > 0 && (
            <select value={chosen?.id ?? ''} onChange={(e) => setFoodId(e.target.value)}>
              {food.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.diet})</option>)}
            </select>
          )}
          {ACTIONS.map((a) => <button key={a.key} disabled={busy || (a.key === 'feed' && food.length === 0)} title={a.key === 'feed' && food.length === 0 ? 'Find food in loot boxes' : undefined} onClick={() => void act(a.key)}>{a.label}</button>)}
        </div>
        <div className="row wrap">
          {(Object.keys(GAMES) as GameId[]).map((k) => (
            <button key={k} className="ghost" onClick={() => setGame(k)}>{GAMES[k].label}</button>
          ))}
        </div>
        <p className="muted">Best: {pet.best_catch} treats · {pet.best_run}s in Undermountain</p>
        {game && <MiniGame pet={pet} kind={game} onClose={() => setGame(null)} />}
        {err && <p className="err">{err}</p>}
        <details className="pet-block">
          <summary>Battle stats ({live < tier ? 'awaiting DM approval for the next tier' : `tier ${live}`})</summary>
          <p>AC {block.ac} · HP {block.hp} · Attack +{block.attack} · {block.damage}</p>
          <p className="muted">Likes: {sp.diets.join(', ')}</p>
          <ul>{block.traits.map((tr) => <li key={tr}>{tr}</li>)}</ul>
        </details>
      </div>
    </div>
  )
}

export function PetPanel({ pets, tray }: { pets: Pet[]; tray: TrayItem[] }) {
  const food = tray.filter((t) => !t.archived && t.diet)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(t)
  }, [])
  if (pets.length === 0) return null
  return (
    <section className="panel">
      <h2>Companions</h2>
      {pets.map((p) => <PetCard key={p.id} pet={p} now={now} food={food.filter((f) => speciesById(p.species).diets.includes(f.diet ?? ''))} />)}
    </section>
  )
}
