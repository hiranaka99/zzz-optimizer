import type { CharacterKey } from '@genshin-optimizer/zzz/consts'

export type OptimizeTab = 'setup' | 'optimize'

/** Keys of the Setup tab sections, in page order. Also the jump-row targets. */
export function setupSectionKeys(characterKey: CharacterKey): string[] {
  return [
    'eq',
    'Conditionals',
    'bonusStats',
    'teammates',
    'enemyStats',
    'anomaly',
    ...(characterKey === 'Sunbringer' ? ['emberburst'] : []),
    'charSheet',
  ]
}

export const setupSectionId = (key: string) => `opt-section-${key}`
