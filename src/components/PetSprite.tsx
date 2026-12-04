import { speciesById, type Mood } from '../lib/pets'

export function PetSprite({ species, mood = 'ok', size = 8, onClick }: { species: string; mood?: Mood; size?: number; onClick?: () => void }) {
  const sp = speciesById(species)
  const rects: JSX.Element[] = []
  sp.grid.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const fill = sp.palette[ch]
      if (fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />)
    }),
  )
  return (
    <div className={`pet-sprite mood-${mood}`} onClick={onClick} style={{ width: size * 12, height: size * 12 }}>
      <svg viewBox="0 0 12 12" width="100%" height="100%" shapeRendering="crispEdges" role="img" aria-label={sp.name}>
        {rects}
      </svg>
      {mood === 'happy' && <span className="pet-fx">💖</span>}
      {mood === 'sleepy' && <span className="pet-fx">💤</span>}
      {mood === 'hungry' && <span className="pet-fx">🍖</span>}
      {mood === 'sad' && <span className="pet-fx">💧</span>}
    </div>
  )
}
