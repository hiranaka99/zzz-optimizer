import {
  compileTagMapValues,
  read,
  setDebugMode,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { charTagMapNodeEntries, teamData, withMember } from '../..'
import { Calculator } from '../../calculator'
import { data, keys, values } from '..'
import { contaminatedAttributes } from '../common/anomaly'
import { formulas } from '../testFormulas'
import {
  conditionalEntries,
  enemy,
  enemyDebuff,
  own,
  type Tag,
  type TagMapNodeEntries,
} from '../util'

setDebugMode(true)
// This is generally unnecessary, but without it, some tags in `DebugCalculator` will be missing
Object.assign(values, compileTagMapValues(keys, data))

export type CritMode = 'avg' | 'nonCrit' | 'crit' | 'doubleCrit'

export type SquadMember = {
  key: CharacterKey
  level?: number
  promotion?: number
  mindscape?: number
  /** Potential level: 0 is the base kit, 1+ the enhanced kit */
  potential?: number
  skills?: Partial<
    Record<'basic' | 'dodge' | 'special' | 'assist' | 'chain', number>
  >
  core?: number
  /** Extra entries for this member, e.g. `ownBuff.initial.hp.add(1000)` */
  stats?: TagMapNodeEntries
  /** Conditionals owned by this member, by name */
  conds?: Record<string, number>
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

/**
 * A squad in member order. Unset fields default to Lv60, M0, Potential Lv. 0,
 * skills 11, Core 6
 * @param extra Entries outside any member, e.g. `enemy.common.res_.ice.add(0.2)`
 */
export function squadCalculator(
  members: readonly SquadMember[],
  extra: TagMapNodeEntries = [],
  critMode: CritMode = 'avg'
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
            basic: 11,
            dodge: 11,
            special: 11,
            assist: 11,
            chain: 11,
            ...skills,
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
    enemy.common.def.add(953),
    enemy.common.res_.fire.add(0.1),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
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
    formula: <K extends CharacterKey>(
      key: K,
      name: keyof (typeof formulas)[K] & string
    ) =>
      view(key).compute(
        read(
          (formulas[key] as Record<string, { tag: Tag }>)[name].tag,
          undefined
        )
      ).val,
  }
}
