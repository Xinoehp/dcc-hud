import type { Sprite } from './engine'

// 8x8 pixel art for the mini-games. '.' is transparent.
const sprite = (palette: Record<string, string>, grid: string[]): Sprite => ({ palette, grid })

export const TREATS = {
  meat: sprite({ k: '#3a1d12', r: '#c9482f', w: '#f4ead2' }, [
    '..kkkk..',
    '.krrrrk.',
    'krrrrrrk',
    'krrrrrrk',
    '.krrrrk.',
    '..kkwk..',
    '...kwwk.',
    '....kk..',
  ]),
  gem: sprite({ k: '#13335a', b: '#4aa8ff', w: '#d8f0ff' }, [
    '..kkkk..',
    '.kbwbbk.',
    'kbwbbbbk',
    'kbbbbbbk',
    '.kbbbbk.',
    '..kbbk..',
    '...kk...',
    '........',
  ]),
  coin: sprite({ k: '#5a3a00', y: '#ffd23d', o: '#e0a000' }, [
    '..kkkk..',
    '.kyyyyk.',
    'kyyoyyyk',
    'kyyoyyyk',
    'kyyoyyyk',
    'kyyyyyyk',
    '.kyyyyk.',
    '..kkkk..',
  ]),
}

export const HAZARDS = {
  rock: sprite({ k: '#222', g: '#7d7d86', l: '#a9a9b4' }, [
    '..kkkk..',
    '.kgglgk.',
    'kgglggkk',
    'kggggggk',
    'kgggkggk',
    'kggggggk',
    '.kggggk.',
    '..kkkk..',
  ]),
}

export const ENEMIES = {
  rat: sprite({ k: '#222', g: '#8b7d6b', p: '#e8a0a0', e: '#ff3b3b' }, [
    '........',
    '.kk.....',
    'kpgkkkk.',
    'kgeggggk',
    'kggggggk',
    '.kggggk.',
    '..k..kp.',
    '........',
  ]),
  skeleton: sprite({ k: '#222', w: '#e9e6d8', e: '#111' }, [
    '..kkkk..',
    '.kwwwwk.',
    '.kewwek.',
    '.kwwwwk.',
    '..kwwk..',
    '.kwkkwk.',
    '..kwwk..',
    '..kk.kk.',
  ]),
  goblin: sprite({ k: '#1a2a12', g: '#6bbf3b', e: '#ffe14d', t: '#fff' }, [
    'k......k',
    'kk.kk.kk',
    '.kggggk.',
    '.kegget.',
    '.kggggk.',
    '.kgttgk.',
    '..kggk..',
    '..kkkk..',
  ]),
  ooze: sprite({ k: '#12351f', g: '#5be37d', d: '#2fa855', e: '#0b3d1f' }, [
    '........',
    '..kkkk..',
    '.kggggk.',
    'kggeggek',
    'kgggggdk',
    'kgdggggk',
    'kddddddk',
    '.kkkkkk.',
  ]),
}

export const GEM_XP = sprite({ k: '#3a0f5a', p: '#c06bff', w: '#f1d8ff' }, [
  '........',
  '...kk...',
  '..kpwk..',
  '.kppppk.',
  '..kppk..',
  '...kk...',
  '........',
  '........',
])
