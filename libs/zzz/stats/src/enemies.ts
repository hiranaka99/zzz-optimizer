import type { AttributeKey } from '@genshin-optimizer/zzz/consts'
import table from './enemies_gen.json'

// Load this module only on demand: the table is large and few pages need it.

/** Both are needed: some variant IDs belong to more than one monster. */
export type EnemyId = { monsterId: number; variantId: number }

/** The data has no RES for Lumiflux. The order is that of the table. */
export const enemyAttributes = [
  'physical',
  'fire',
  'ice',
  'electric',
  'ether',
  'wind',
] as const satisfies AttributeKey[]
export type EnemyAttribute = (typeof enemyAttributes)[number]

export const enemyResKeys = ['res_', 'dazeRes_', 'anomBuildupRes_'] as const
export type EnemyResKey = (typeof enemyResKeys)[number]

/** All in percent, except for DEF. */
export type EnemyValues = {
  def: number
  stunMultiplier: number
} & Record<EnemyResKey, Record<EnemyAttribute, number>>

export type EnemyChoice = EnemyId & {
  /** The same for variants of a name that have the same values. */
  key: string
  name: string
  /** Whether the game tags a variant with this name as a boss of any kind. */
  boss: boolean
  values: EnemyValues
}

export type Enemy = Pick<EnemyChoice, 'name' | 'boss'> & {
  /** One for each different set of values. The first variant stands for it. */
  choices: EnemyChoice[]
}

/** The generated file. */
export type EnemyTable = {
  /** DEF in 1/100 of the base DEF from level 1 on. The last value stays. */
  defCurve: number[]
  /** Base DEF, Stun damage ratio, then per kind of RES each Attribute's. */
  values: number[][]
  /** Name, whether it is a boss, then monster ID, variant ID and values. */
  enemies: [name: string, boss: 0 | 1, variants: [number, number, number][]][]
}

const { defCurve, values, enemies } = table as EnemyTable

/**
 * The enemy's Stun DMG Multiplier in percent, from the ratio in the data.
 * The rule is inferred: the most common ratio, 5,000, gives the 150% that the
 * app always used. If #738 finds another one in game, change only this.
 */
function stunMultiplier(stunDamageTakenRatio: number) {
  return 100 + stunDamageTakenRatio / 100
}

/**
 * DEF at a level, or at the highest one. ZZZ 3.4:
 * - Base DEF: https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/MonsterSubTemplateTb.json#L99066-L99070
 * - Curve 1000: https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/LevelCurveTemplateTb.json#L3
 */
function defAt(base: number, level = defCurve.length) {
  const index = Math.min(Math.max(level, 1), defCurve.length) - 1
  return Math.round((base * defCurve[index]) / 100)
}

function toChoice(
  [name, boss]: EnemyTable['enemies'][number],
  [monsterId, variantId, index]: [number, number, number],
  level?: number
): EnemyChoice {
  const [baseDef, stunRatio, ...res] = values[index]
  const resOf = (kind: EnemyResKey) =>
    Object.fromEntries(
      enemyAttributes.map((attribute, i) => [
        attribute,
        res[enemyResKeys.indexOf(kind) * enemyAttributes.length + i] / 100,
      ])
    ) as Record<EnemyAttribute, number>
  return {
    monsterId,
    variantId,
    key: `${name}:${index}`,
    name,
    boss: !!boss,
    values: {
      def: defAt(baseDef, level),
      stunMultiplier: stunMultiplier(stunRatio),
      res_: resOf('res_'),
      dazeRes_: resOf('dazeRes_'),
      anomBuildupRes_: resOf('anomBuildupRes_'),
    },
  }
}

/**
 * The enemy with this monster and variant ID, if the table has it. Its DEF is
 * that of `level`, or of level 60 and above without one.
 */
export function getEnemy(
  { monsterId, variantId }: EnemyId,
  level?: number
): EnemyChoice | undefined {
  for (const enemy of enemies)
    for (const variant of enemy[2])
      if (variant[0] === monsterId && variant[1] === variantId)
        return toChoice(enemy, variant, level)
  return undefined
}

let all: Enemy[] | undefined
/** Every enemy by name, at level 60 and above. */
export function getAllEnemies(): readonly Enemy[] {
  all ??= enemies.map((enemy) => {
    const [name, boss, variants] = enemy
    const choices = new Map<number, EnemyChoice>()
    for (const variant of variants)
      if (!choices.has(variant[2]))
        choices.set(variant[2], toChoice(enemy, variant))
    return { name, boss: !!boss, choices: [...choices.values()] }
  })
  return all
}
