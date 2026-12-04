// Shared plumbing for the pet mini-games. Games are plain classes with no React or DOM
// dependency, so they can be simulated headlessly. src/components/MiniGame.tsx hosts them.

export const W = 480
export const H = 320

export interface Input {
  dx: number // -1..1 from keyboard
  dy: number
  pointer: { x: number; y: number } | null // canvas coordinates
  down: boolean // pointer/finger held
  click: { x: number; y: number } | null // one-shot, cleared every frame
  digit: number | null // one-shot 1-9 key
}

export interface Game {
  update(dt: number, input: Input): void
  render(ctx: CanvasRenderingContext2D): void
  readonly over: boolean
  /** Number sent to the server: it is checked against elapsed time, so keep it honest. */
  readonly score: number
  /** One line for the results screen. */
  readonly summary: string
}

export type GameId = 'treat_catch' | 'dungeon_run'

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

export interface Rng { next(): number; range(lo: number, hi: number): number; pick<T>(xs: readonly T[]): T }

export function makeRng(seed: number): Rng {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { next, range: (lo, hi) => lo + next() * (hi - lo), pick: (xs) => xs[Math.floor(next() * xs.length)] }
}

export interface Sprite { grid: string[]; palette: Record<string, string> }

// Draws a character-grid sprite. '.' (or any char missing from the palette) is transparent.
export function drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, px: number, flip = false) {
  const w = s.grid[0].length
  s.grid.forEach((row, gy) =>
    [...row].forEach((ch, gx) => {
      const fill = s.palette[ch]
      if (!fill) return
      ctx.fillStyle = fill
      ctx.fillRect(Math.round(x + (flip ? w - 1 - gx : gx) * px), Math.round(y + gy * px), px, px)
    }),
  )
}

export const spriteSize = (s: Sprite, px: number) => ({ w: s.grid[0].length * px, h: s.grid.length * px })

export function hudText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: CanvasTextAlign = 'left', color = '#fff') {
  ctx.font = 'bold 14px monospace'
  ctx.textAlign = align
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#000'
  ctx.fillText(text, x + 1, y + 1)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}
