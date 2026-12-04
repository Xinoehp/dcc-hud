import { HAZARDS, TREATS } from './art'
import { H, W, clamp, drawSprite, hudText, makeRng, spriteSize, type Game, type Input, type Rng, type Sprite } from './engine'
import { speciesById } from '../lib/pets'

type FallerKind = 'meat' | 'gem' | 'coin' | 'rock'
interface Faller { kind: FallerKind; x: number; y: number; vy: number }

const DURATION = 45
const START_LIVES = 3
const PET_PX = 3
const ITEM_PX = 3
const PET_SPEED = 280
const SPRITES: Record<FallerKind, Sprite> = { meat: TREATS.meat, gem: TREATS.gem, coin: TREATS.coin, rock: HAZARDS.rock }
const VALUE: Record<FallerKind, number> = { meat: 1, coin: 2, gem: 3, rock: 0 }

// Catch falling treats, dodge falling rocks. Three lives, 45 seconds.
export class TreatCatch implements Game {
  private rng: Rng
  private pet: Sprite
  private x = W / 2
  private fallers: Faller[] = []
  private spawnIn = 0.5
  private time = 0
  private lives = START_LIVES
  private points = 0
  private caught = 0
  private flash = 0
  private facing = false

  constructor(speciesId: string, seed = Date.now()) {
    this.rng = makeRng(seed)
    const sp = speciesById(speciesId)
    this.pet = { grid: sp.grid, palette: sp.palette }
  }

  get over() { return this.time >= DURATION || this.lives <= 0 }
  get score() { return this.points }
  get summary() {
    return `${this.caught} treats caught, ${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left.`
  }

  update(dt: number, input: Input) {
    if (this.over) return
    this.time += dt
    this.flash = Math.max(0, this.flash - dt)
    this.movePet(dt, input)
    this.spawn(dt)
    this.step(dt)
  }

  private movePet(dt: number, input: Input) {
    const before = this.x
    if (input.pointer) this.x += clamp(input.pointer.x - this.x, -PET_SPEED * dt, PET_SPEED * dt)
    else this.x += input.dx * PET_SPEED * dt
    const half = spriteSize(this.pet, PET_PX).w / 2
    this.x = clamp(this.x, half, W - half)
    if (this.x !== before) this.facing = this.x < before
  }

  private spawn(dt: number) {
    this.spawnIn -= dt
    if (this.spawnIn > 0) return
    this.spawnIn = Math.max(0.28, 0.85 - this.time * 0.012)
    const roll = this.rng.next()
    const kind: FallerKind = roll < 0.2 ? 'rock' : roll < 0.3 ? 'gem' : roll < 0.45 ? 'coin' : 'meat'
    this.fallers.push({ kind, x: this.rng.range(20, W - 20), y: -20, vy: 90 + this.time * 3 + this.rng.range(0, 40) })
  }

  private step(dt: number) {
    const pet = spriteSize(this.pet, PET_PX)
    const petTop = H - pet.h - 8
    const itemSize = spriteSize(TREATS.meat, ITEM_PX)
    this.fallers = this.fallers.filter((f) => {
      f.y += f.vy * dt
      const touching = f.y + itemSize.h >= petTop && f.y <= H && Math.abs(f.x - this.x) < (pet.w + itemSize.w) / 2 - 4
      if (touching) {
        if (f.kind === 'rock') {
          this.lives -= 1
          this.flash = 0.35
        } else {
          this.points += VALUE[f.kind]
          this.caught += 1
        }
        return false
      }
      return f.y < H + 20
    })
  }

  render(ctx: CanvasRenderingContext2D) {
    const bg = ctx.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, '#1a1130')
    bg.addColorStop(1, '#2d1b3d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#3b2a4a'
    ctx.fillRect(0, H - 8, W, 8)

    const item = spriteSize(TREATS.meat, ITEM_PX)
    for (const f of this.fallers) drawSprite(ctx, SPRITES[f.kind], f.x - item.w / 2, f.y, ITEM_PX)

    const pet = spriteSize(this.pet, PET_PX)
    if (this.flash > 0) ctx.globalAlpha = Math.floor(this.flash * 20) % 2 ? 0.4 : 1
    drawSprite(ctx, this.pet, this.x - pet.w / 2, H - pet.h - 8, PET_PX, this.facing)
    ctx.globalAlpha = 1

    hudText(ctx, `Score ${this.points}`, 10, 8)
    hudText(ctx, `${'♥'.repeat(this.lives)}${'♡'.repeat(START_LIVES - this.lives)}`, W / 2, 8, 'center', '#ff6b8a')
    hudText(ctx, `${Math.max(0, Math.ceil(DURATION - this.time))}s`, W - 10, 8, 'right')
  }
}
