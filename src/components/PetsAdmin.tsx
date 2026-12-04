import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { SPECIES, bondTier, bondTitle, speciesById, type Pet } from '../lib/pets'
import type { Crawler, Squad, Target } from '../lib/types'
import { CrudTable } from './CrudTable'
import { TargetSelector } from './TargetSelector'
import { PetSprite } from './PetSprite'

export function PetsAdmin({ pets, crawlers, squads, reload }: { pets: Pet[]; crawlers: Crawler[]; squads: Squad[]; reload: () => void }) {
  const [species, setSpecies] = useState(SPECIES[0].id)
  const [name, setName] = useState('')
  const [target, setTarget] = useState<Target>({ type: 'crawler', id: crawlers[0]?.id ?? null })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const pending = pets.filter((p) => bondTier(p.bond) > p.approved_tier)
  const approve = async (p: Pet) => {
    await supabase.from('pets').update({ approved_tier: bondTier(p.bond) }).eq('id', p.id)
    reload()
  }

  const give = async () => {
    const { data, error } = await supabase.rpc('give_pet', {
      p_species: species,
      p_name: name.trim() || speciesById(species).name,
      p_type: target.type,
      p_target: target.id,
    })
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: `Gifted to ${data} crawler(s).` })
    if (!error) {
      setName('')
      reload()
    }
  }

  return (
    <>
      <section className="panel">
        <h2>Gift a pet</h2>
        <div className="pet-picker">
          {SPECIES.map((s) => (
            <button key={s.id} className={`pet-pick ${species === s.id ? 'on' : ''}`} onClick={() => setSpecies(s.id)} title={s.blurb}>
              <PetSprite species={s.id} size={4} />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
        <p className="muted">{speciesById(species).blurb}</p>
        <div className="row wrap">
          <input placeholder="Pet name (optional)" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <TargetSelector crawlers={crawlers} squads={squads} value={target} onChange={setTarget} />
        <button onClick={() => void give()}>Gift pet</button>
        {msg && <p className={msg.ok ? 'ok' : 'err'}>{msg.text}</p>}
      </section>
      {pending.length > 0 && (
        <section className="panel">
          <h2>Bond tiers awaiting approval</h2>
          {pending.map((p) => (
            <div key={p.id} className="row">
              <span>{p.name} ({speciesById(p.species).name}, {crawlers.find((c) => c.id === p.crawler_id)?.name}) reached <b>{bondTitle(p.bond)}</b></span>
              <button onClick={() => void approve(p)}>Approve tier {bondTier(p.bond)}</button>
            </div>
          ))}
        </section>
      )}
      <section className="panel">
        <CrudTable
          title="Pets"
          table="pets"
          rows={pets}
          reload={reload}
          fields={[
            { key: 'name', label: 'Name', type: 'text' },
            { key: 'species', label: 'Species', type: 'select', options: SPECIES.map((s) => ({ value: s.id, label: s.name })) },
            { key: 'crawler_id', label: 'Owner', type: 'select', options: crawlers.map((c) => ({ value: c.id, label: c.name })) },
            { key: 'fullness', label: 'Fullness', type: 'number' },
            { key: 'happiness', label: 'Happiness', type: 'number' },
            { key: 'energy', label: 'Energy', type: 'number' },
            { key: 'bond', label: 'Bond', type: 'number' },
            { key: 'approved_tier', label: 'Approved tier (0-3)', type: 'number' },
          ]}
        />
      </section>
    </>
  )
}
