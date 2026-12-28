import { isIn } from '@genshin-optimizer/common/util'
import { allAttributeKeys } from '@genshin-optimizer/zzz/consts'
import type { TeamEnemy } from '@genshin-optimizer/zzz/db'
// Only types: the table behind this module loads on demand, see useEnemies.
import type {
  EnemyChoice,
  EnemyResKey,
  EnemyValues,
} from '@genshin-optimizer/zzz/stats/enemies'

/** The rows that a preset defines. The others are the player's own debuffs. */
export const resKeys = [
  'res_',
  'dazeRes_',
  'anomBuildupRes_',
] as const satisfies EnemyResKey[]
export const isResKey = (q: string): q is EnemyResKey => isIn(resKeys, q)

/** What a preset gives for an Attribute. It has no RES for Lumiflux. */
export const presetRes = (
  values: EnemyValues,
  q: EnemyResKey,
  attribute: (typeof allAttributeKeys)[number]
) => (attribute === 'lumiflux' ? 0 : values[q][attribute])

/**
 * The enemy after a pick, with the player's own debuffs. `level` is only for a
 * fight below level 60, and has to be the one that `values` are for.
 */
export function pickEnemy(
  before: TeamEnemy,
  { monsterId, variantId, values }: EnemyChoice,
  level?: number
): TeamEnemy {
  const enemyPreset = { monsterId, variantId, ...(level && { level }) }
  // Other rows for the same values would only outdate the results.
  if (!isEnemyChanged(before, values)) return { ...before, enemyPreset }
  return {
    enemyPreset,
    enemyDef: values.def,
    enemyStunMultiplier: values.stunMultiplier,
    enemyStats: [
      ...resKeys.flatMap((q) =>
        allAttributeKeys.flatMap((attribute) => {
          const value = presetRes(values, q, attribute)
          return value ? [{ tag: { q, attribute }, value }] : []
        })
      ),
      ...before.enemyStats.filter(({ tag }) => !isResKey(tag.q)),
    ],
  }
}

/** Whether the enemy differs from the preset in a value that a pick sets. */
export function isEnemyChanged(
  { enemyDef, enemyStunMultiplier, enemyStats }: TeamEnemy,
  values: EnemyValues
) {
  return (
    enemyDef !== values.def ||
    enemyStunMultiplier !== values.stunMultiplier ||
    resKeys.some((q) =>
      allAttributeKeys.some((attribute) => {
        // Rows add up, and one without an Attribute is for all of them.
        const total = enemyStats.reduce(
          (sum, { tag, value }) =>
            tag.q === q && (tag.attribute ?? attribute) === attribute
              ? sum + value
              : sum,
          0
        )
        return Math.abs(total - presetRes(values, q, attribute)) > 1e-6
      })
    )
  )
}
