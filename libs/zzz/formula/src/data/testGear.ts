import type { BaseRead } from '@genshin-optimizer/pando/engine'
import type {
  CharacterKey,
  DiscSetKey,
  SpecialtyKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { discTagMapNodeEntries, wengineTagMapNodeEntries } from '..'
import type * as meta from '../meta'
import { type SquadMember, squadCalculator } from './char/testSquad'
import { conditionalEntries, type TagMapNodeEntries } from './util'

export type GearKey = DiscSetKey | WengineKey

const isWengine = (gear: GearKey): gear is WengineKey =>
  (allWengineKeys as readonly string[]).includes(gear)

/** A Lv. 60 W-Engine, or `count` pieces of a disc set, for its wearer */
export const gearEntries = (gear: GearKey, phase: 1 | 5 = 1, count = 4) =>
  isWengine(gear)
    ? wengineTagMapNodeEntries({
        key: gear,
        level: 60,
        modification: 5,
        phase,
      })
    : discTagMapNodeEntries({}, { [gear]: count })

const wearerOf: Record<SpecialtyKey, CharacterKey> = {
  attack: 'Billy',
  stun: 'Anby',
  anomaly: 'Piper',
  support: 'Nicole',
  defense: 'Ben',
  rupture: 'Yixuan',
  armorer: 'Sunbringer',
}

export type Wearer<G extends GearKey = GearKey> = Partial<SquadMember> & {
  /** Settings of the gear, by name */
  gearConds?: Partial<Record<keyof (typeof meta)[G]['conditionals'], number>>
  /** Pieces of a disc set worn. 0 for a member without the gear */
  count?: number
}

/**
 * Reads stats of a squad wearing `gear`, at Skill and Core level 0. Without a
 * `key`, a wearer is one Agent of the W-Engine's specialty, or Anby for a disc set
 * @returns `(read, member = the first)`
 */
export function wearing<G extends GearKey>(
  gear: G,
  wearers: Wearer<G> | readonly Wearer<G>[] = {},
  phase: 1 | 5 = 5,
  extra: TagMapNodeEntries = []
) {
  const squad = [wearers].flat().map((wearer) => ({
    key: isWengine(gear) ? wearerOf[getWengineStat(gear).type] : 'Anby',
    skills: 0,
    core: 0,
    ...wearer,
  })) as (Wearer<G> & SquadMember)[]
  const calc = squadCalculator(
    squad.map(({ count = 4, stats = [], ...member }) => ({
      ...member,
      stats: [...(count ? gearEntries(gear, phase, count) : []), ...stats],
    })),
    [
      ...squad.flatMap(({ key, gearConds = {} }) =>
        Object.entries<number>(gearConds as Record<string, number>).map(
          ([name, value]) => conditionalEntries(gear, key, null)(name, value)
        )
      ),
      ...extra,
    ]
  )
  return (read: BaseRead, member = squad[0].key) =>
    calc.withTag({ src: member, dst: member }).compute(read).val
}
