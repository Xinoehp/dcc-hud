export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'legendary', 'celestial'] as const
export type Tier = (typeof TIERS)[number]
export const isRandomTier = (t: Tier | string) => t === 'bronze' || t === 'silver'
export const TIER_LABEL: Record<Tier, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  legendary: 'Legendary',
  celestial: 'Celestial',
}
// Boss tiers share the same star colours as box tiers.
export const BOSS_TIER_NAME: Record<Tier, string> = {
  bronze: 'Neighborhood',
  silver: 'Borough',
  gold: 'City',
  platinum: 'Province',
  legendary: 'Country',
  celestial: 'Floor',
}
