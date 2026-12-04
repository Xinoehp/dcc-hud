import { ENEMIES } from './art'
import type { Rng, Sprite } from './engine'

export type EnemyId = keyof typeof ENEMIES

export interface EnemyType { id: EnemyId; hp: number; speed: number; radius: number; xp: number; sprite: Sprite }

export const ENEMY_TYPES: Record<EnemyId, EnemyType> = {
  rat: { id: 'rat', hp: 2, speed: 80, radius: 9, xp: 1, sprite: ENEMIES.rat },
  goblin: { id: 'goblin', hp: 4, speed: 58, radius: 10, xp: 2, sprite: ENEMIES.goblin },
  skeleton: { id: 'skeleton', hp: 6, speed: 42, radius: 10, xp: 3, sprite: ENEMIES.skeleton },
  ooze: { id: 'ooze', hp: 14, speed: 26, radius: 12, xp: 5, sprite: ENEMIES.ooze },
}

export interface Floor { name: string; from: number; tint: string; line: string; spawns: EnemyId[] }

// The run descends through Undermountain; each floor widens the enemy roster.
export const FLOORS: Floor[] = [
  { name: 'Dungeon Level', from: 0, tint: '#1d1b26', line: '#2a2735', spawns: ['rat', 'rat', 'goblin'] },
  { name: 'Arcane Chambers', from: 45, tint: '#171d33', line: '#252d4a', spawns: ['rat', 'goblin', 'skeleton'] },
  { name: "Maddgoth's Castle", from: 90, tint: '#2a1730', line: '#3d2446', spawns: ['goblin', 'skeleton', 'ooze'] },
  { name: 'The Lost Level', from: 135, tint: '#2b1414', line: '#44201f', spawns: ['skeleton', 'ooze', 'skeleton', 'goblin'] },
]

export const floorAt = (time: number) => [...FLOORS].reverse().find((f) => time >= f.from) ?? FLOORS[0]

export const pickEnemy = (rng: Rng, time: number): EnemyType => ENEMY_TYPES[rng.pick(floorAt(time).spawns)]

// Enemies get tougher the longer you survive.
export const hpScale = (time: number) => 1 + time / 90
