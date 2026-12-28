import { objKeyMap } from '@genshin-optimizer/common/util'
import { compileTagMapValues, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey, MilestoneKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { charTagMapNodeEntries, teamData, withMember } from '../..'
import { Calculator } from '../../calculator'
import { enableDebugValues, keys, values } from '..'
import { contaminatedAttributes } from '../common/anomaly'
import { formulas } from '../testFormulas'
import {
  conditionalEntries,
  enemy,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'

enableDebugValues()

export type CritMode = 'avg' | 'nonCrit' | 'crit' | 'doubleCrit'

/** A character's ID, as the conditionals that pick a squad member store it */
export const characterId = (key: CharacterKey) =>
  Number(getCharacterMeta(key).id)

export type SquadMember = {
  key: CharacterKey
  level?: number
  promotion?: MilestoneKey
  mindscape?: number
  /** Potential level: 0 is the base kit, 1+ the enhanced kit */
  potential?: number
  /** One level for all, or the levels that differ from 11 */
  skills?:
    | number
    | Partial<
        Record<'basic' | 'dodge' | 'special' | 'assist' | 'chain', number>
      >
  core?: number
  /** Extra entries for this member, e.g. `ownBuff.initial.hp.add(1000)` */
  stats?: TagMapNodeEntries
  /** Conditionals owned by this member, by name */
  conds?: Record<string, number>
}

/** Set the unequipped member's initial stat before applying any other buffs. */
export function initialStat(
  key: CharacterKey,
  stat: 'atk' | 'crit_' | 'enerRegen' | 'anomMas',
  value: number,
  core?: number
) {
  const base = squad([{ key, core }]).initial(key, stat)
  return ownBuff.initial[stat].add(value - base)
}

/** The enemy's Contaminated attribute, set by `src`. Leave it out for None */
export const contaminated = (
  attribute: (typeof contaminatedAttributes)[number],
  src: CharacterKey = 'Velina'
) =>
  conditionalEntries(
    'anomaly',
    src,
    null
  )('contaminatedAttribute', contaminatedAttributes.indexOf(attribute) + 1)

const lv60Enemy = [
  enemy.common.def.add(953),
  enemy.common.res_.fire.add(0.1),
  enemyDebuff.common.stun_.add(1.5),
  enemyDebuff.common.unstun_.add(1),
]
/** No DEF or RES, so a hit deals exactly its multiple of the Agent's stats */
export const neutralEnemy = [enemyDebuff.common.unstun_.add(1)]

/**
 * A squad in member order. Unset fields default to Lv60, M0, Potential Lv. 0,
 * skills 11, Core 6
 * @param extra Entries outside any member, e.g. `enemy.common.res_.ice.add(0.2)`
 */
export function squadCalculator(
  members: readonly SquadMember[],
  extra: TagMapNodeEntries = [],
  critMode: CritMode = 'avg',
  target: TagMapNodeEntries = lv60Enemy
) {
  const data: TagMapNodeEntries = [
    ...teamData(members.map(({ key }) => key)),
    ...members.flatMap(
      ({
        key,
        level = 60,
        promotion = 5,
        mindscape = 0,
        potential = 0,
        skills = {},
        core = 6,
        stats = [],
        conds = {},
      }) => [
        ...withMember(
          key,
          ...charTagMapNodeEntries({
            level,
            promotion,
            key,
            mindscape,
            potential,
            ...objKeyMap(
              ['basic', 'dodge', 'special', 'assist', 'chain'],
              (skill) =>
                typeof skills === 'number' ? skills : (skills[skill] ?? 11)
            ),
            core,
          }),
          ...stats
        ),
        ...Object.entries(conds).map(([name, value]) =>
          conditionalEntries(key, key, null)(name, value)
        ),
      ]
    ),
    own.common.critMode.add(critMode),
    ...target,
    ...extra,
  ]
  return new Calculator(keys, values, compileTagMapValues(keys, data))
}

/**
 * Reads any member's initial and final stats and formulas (hit DMG, shields),
 * from that member's view
 * @param extra Entries outside any member, see `squadCalculator`
 */
export function squad(
  members: readonly SquadMember[],
  extra: TagMapNodeEntries = [],
  critMode: CritMode = 'avg'
) {
  const calc = squadCalculator(members, extra, critMode)
  const view = (key: CharacterKey) => calc.withTag({ src: key, dst: key })
  return {
    calc,
    initial: (key: CharacterKey, stat: keyof typeof own.initial) =>
      view(key).compute(own.initial[stat]).val,
    final: (key: CharacterKey, stat: keyof typeof own.final) =>
      view(key).compute(own.final[stat]).val,
    formula: (key: CharacterKey, name: string) => {
      const formula = formulas[key][name]
      if (!formula) throw new Error(`Missing formula ${key} / ${name}`)
      return view(key).compute(read(formula.tag)).val
    },
  }
}
