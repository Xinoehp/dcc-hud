import { DungeonRun } from './dungeonRun'
import type { Game, GameId } from './engine'
import { TreatCatch } from './treatCatch'
import { statBlock, usableTier, type Pet } from '../lib/pets'

// Add a new mini-game: implement Game, register it here and in GAMES (lib/pets.ts) + pets_games.sql.
export function createGame(kind: GameId, pet: Pet): Game {
  switch (kind) {
    case 'treat_catch':
      return new TreatCatch(pet.species)
    case 'dungeon_run': {
      const block = statBlock(pet.species, usableTier(pet))
      return new DungeonRun(pet.species, { hp: block.hp, attack: block.attack })
    }
  }
}
