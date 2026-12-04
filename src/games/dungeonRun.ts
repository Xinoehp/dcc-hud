import { GEM_XP } from './art'
import { floorAt, hpScale, pickEnemy, type EnemyType } from './enemies'
import { H, W, clamp, drawSprite, hudText, makeRng, spriteSize, type Game, type Input, type Rng, type Sprite } from './engine'
import { offerUpgrades, type RunStats, type Upgrade } from './upgrades'
import { speciesById } from '../lib/pets'

export const RUN_DURATION = 180
const PET_PX = 3
const PET_RADIUS = 10
const SPRITE_PX = 3
const SHOT_SPEED = 280
const SHOT_LIFE = 1.1
const RANGE = 230
const MAX_ENEMIES = 70
const INVULN = 1
const CARD = { w: 140, h: 110, gap: 14 }

interface Enemy { type: EnemyType; x: number; y: number; hp: number; flash: number }
interface Shot { x: number; y: number; vx: number; vy: number; life: number }
interface Gem { x: number; y: number; xp: number }

/** How a pet's 5e stat block feeds into the run. See statBlock() in lib/pets.ts. */
export interface RunPower { hp: number; attack: number }

// Auto-attacking survivorlike: the pet fights on its own, the player steers and picks upgrades.
export class DungeonRun implements Game {
  private rng: Rng
  private pet: Sprite
  private stats: RunStats
  private x = W / 2
  private y = H / 2
  private facing = false
  private enemies: Enemy[] = []
  private shots: Shot[] = []
  private gems: Gem[] = []
  private time = 0
  private spawnIn = 1
  private attackIn = 0.4
  private invuln = 0
  private level = 1
  private xp = 0
  private xpNeed = 4
  private kills = 0
  private choosing: Upgrade[] | null = null
  private dead = false

  constructor(speciesId: string, power: RunPower, seed = Date.now()) {
    this.rng = makeRng(seed)
    const sp = speciesById(speciesId)
    this.pet = { grid: sp.grid, palette: sp.palette }
    const maxHp = 6 + Math.floor(power.hp / 3)
    this.stats = { maxHp, hp: maxHp, damage: 2 + Math.floor(power.attack / 3), cooldown: 0.6, speed: 120, magnet: 50, shots: 1 }
  }

  get won() { return !this.dead && this.time >= RUN_DURATION }
  get over() { return this.dead || this.won }
  get score() { return Math.floor(this.time) }
  get summary() {
    const where = floorAt(this.time).name
    return `${this.won ? 'Escaped Undermountain!' : `Fell in the ${where}.`} Level ${this.level}, ${this.kills} kills.`
  }

  update(dt: number, input: Input) {
    if (this.over) return
    if (this.choosing) return this.handleChoice(input)
    this.time += dt
    this.invuln = Math.max(0, this.invuln - dt)
    this.movePet(dt, input)
    this.spawn(dt)
    this.moveEnemies(dt)
    this.autoAttack(dt)
    this.moveShots(dt)
    this.collectGems(dt)
    this.enemies.forEach((e) => (e.flash = Math.max(0, e.flash - dt)))
  }

  private movePet(dt: number, input: Input) {
    let dx = input.dx
    let dy = input.dy
    if (input.down && input.pointer) {
      const px = input.pointer.x - this.x
      const py = input.pointer.y - this.y
      if (Math.hypot(px, py) > 6) { dx = px; dy = py }
    }
    const len = Math.hypot(dx, dy)
    if (len > 0) {
      this.x += (dx / len) * this.stats.speed * dt
      this.y += (dy / len) * this.stats.speed * dt
      if (dx !== 0) this.facing = dx < 0
    }
    this.x = clamp(this.x, 16, W - 16)
    this.y = clamp(this.y, 16, H - 16)
  }

  private spawn(dt: number) {
    this.spawnIn -= dt
    if (this.spawnIn > 0 || this.enemies.length >= MAX_ENEMIES) return
    this.spawnIn = Math.max(0.3, 1.1 - this.time * 0.0045)
    const count = this.time > 130 ? 2 : 1
    for (let i = 0; i < count; i++) {
      const type = pickEnemy(this.rng, this.time)
      const edge = Math.floor(this.rng.range(0, 4))
      const x = edge === 0 ? -10 : edge === 1 ? W + 10 : this.rng.range(0, W)
      const y = edge === 2 ? -10 : edge === 3 ? H + 10 : this.rng.range(0, H)
      this.enemies.push({ type, x, y, hp: Math.ceil(type.hp * hpScale(this.time)), flash: 0 })
    }
  }

  private moveEnemies(dt: number) {
    for (const e of this.enemies) {
      const dx = this.x - e.x
      const dy = this.y - e.y
      const d = Math.hypot(dx, dy) || 1
      e.x += (dx / d) * e.type.speed * dt
      e.y += (dy / d) * e.type.speed * dt
      if (d < e.type.radius + PET_RADIUS && this.invuln <= 0) {
        this.stats.hp -= 1
        this.invuln = INVULN
        if (this.stats.hp <= 0) this.dead = true
      }
    }
  }

  private nearestEnemy() {
    let best: Enemy | null = null
    let bestD = RANGE
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - this.x, e.y - this.y)
      if (d < bestD) { best = e; bestD = d }
    }
    return best
  }

  private autoAttack(dt: number) {
    this.attackIn -= dt
    if (this.attackIn > 0) return
    const target = this.nearestEnemy()
    if (!target) return
    this.attackIn = this.stats.cooldown
    const base = Math.atan2(target.y - this.y, target.x - this.x)
    const n = this.stats.shots
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.22
      this.shots.push({ x: this.x, y: this.y, vx: Math.cos(a) * SHOT_SPEED, vy: Math.sin(a) * SHOT_SPEED, life: SHOT_LIFE })
    }
  }

  private moveShots(dt: number) {
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.life -= dt
      const hit = this.enemies.find((e) => Math.hypot(e.x - s.x, e.y - s.y) < e.type.radius + 3)
      if (hit) {
        hit.hp -= this.stats.damage
        hit.flash = 0.1
        if (hit.hp <= 0) this.kill(hit)
        return false
      }
      return s.life > 0
    })
  }

  private kill(e: Enemy) {
    this.kills += 1
    this.gems.push({ x: e.x, y: e.y, xp: e.type.xp })
    this.enemies = this.enemies.filter((x) => x !== e)
  }

  private collectGems(dt: number) {
    this.gems = this.gems.filter((g) => {
      const d = Math.hypot(this.x - g.x, this.y - g.y)
      if (d < this.stats.magnet) {
        g.x += ((this.x - g.x) / (d || 1)) * 220 * dt
        g.y += ((this.y - g.y) / (d || 1)) * 220 * dt
      }
      if (d >= 12) return true
      this.xp += g.xp
      return false
    })
    if (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed
      this.level += 1
      this.xpNeed = Math.round(this.xpNeed * 1.35 + 2)
      this.choosing = offerUpgrades(this.rng)
    }
  }

  private cardRect(i: number) {
    const total = 3 * CARD.w + 2 * CARD.gap
    return { x: (W - total) / 2 + i * (CARD.w + CARD.gap), y: H / 2 - CARD.h / 2, w: CARD.w, h: CARD.h }
  }

  private handleChoice(input: Input) {
    if (!this.choosing) return
    let picked = input.digit && input.digit <= this.choosing.length ? input.digit - 1 : -1
    if (input.click) {
      const c = input.click
      picked = this.choosing.findIndex((_, i) => {
        const r = this.cardRect(i)
        return c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h
      })
    }
    if (picked < 0) return
    this.choosing[picked].apply(this.stats)
    this.choosing = null
  }

  render(ctx: CanvasRenderingContext2D) {
    this.drawFloor(ctx)
    for (const g of this.gems) drawSprite(ctx, GEM_XP, g.x - 12, g.y - 12, SPRITE_PX)
    for (const e of this.enemies) {
      const s = spriteSize(e.type.sprite, SPRITE_PX)
      ctx.globalAlpha = e.flash > 0 ? 0.5 : 1
      drawSprite(ctx, e.type.sprite, e.x - s.w / 2, e.y - s.h / 2, SPRITE_PX)
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#ffe14d'
    for (const s of this.shots) ctx.fillRect(s.x - 2, s.y - 2, 4, 4)

    const p = spriteSize(this.pet, PET_PX)
    ctx.globalAlpha = this.invuln > 0 && Math.floor(this.invuln * 16) % 2 ? 0.35 : 1
    drawSprite(ctx, this.pet, this.x - p.w / 2, this.y - p.h / 2, PET_PX, this.facing)
    ctx.globalAlpha = 1

    this.drawHud(ctx)
    if (this.choosing) this.drawChoice(ctx, this.choosing)
  }

  private drawFloor(ctx: CanvasRenderingContext2D) {
    const floor = floorAt(this.time)
    ctx.fillStyle = floor.tint
    ctx.fillRect(0, 0, W, H)
    ctx.strokeStyle = floor.line
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H) }
    for (let y = 0; y <= H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y) }
    ctx.stroke()
  }

  private drawHud(ctx: CanvasRenderingContext2D) {
    hudText(ctx, floorAt(this.time).name, 10, 8)
    hudText(ctx, `${Math.max(0, Math.ceil(RUN_DURATION - this.time))}s`, W - 10, 8, 'right')
    hudText(ctx, `HP ${this.stats.hp}/${this.stats.maxHp}`, 10, 26, 'left', '#ff6b8a')
    hudText(ctx, `Lv ${this.level}`, W - 10, 26, 'right', '#c06bff')
    ctx.fillStyle = '#000'
    ctx.fillRect(0, H - 8, W, 8)
    ctx.fillStyle = '#c06bff'
    ctx.fillRect(0, H - 8, (W * this.xp) / this.xpNeed, 8)
  }

  private drawChoice(ctx: CanvasRenderingContext2D, options: Upgrade[]) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)'
    ctx.fillRect(0, 0, W, H)
    hudText(ctx, 'LEVEL UP! Pick one (1-3 or click)', W / 2, 40, 'center', '#ffc83d')
    options.forEach((u, i) => {
      const r = this.cardRect(i)
      ctx.fillStyle = '#1b1530'
      ctx.fillRect(r.x, r.y, r.w, r.h)
      ctx.strokeStyle = '#c06bff'
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1)
      hudText(ctx, `${i + 1}. ${u.name}`, r.x + r.w / 2, r.y + 10, 'center', '#ffc83d')
      wrap(ctx, u.desc, r.w - 16).forEach((line, li) => hudText(ctx, line, r.x + r.w / 2, r.y + 40 + li * 18, 'center'))
    })
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}
