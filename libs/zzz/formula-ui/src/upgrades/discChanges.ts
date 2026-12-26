import { notEmpty } from '@genshin-optimizer/common/util'
import {
  allDiscSubStatKeys,
  type DiscMainStatKey,
  type DiscSubStatKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import type { SquadMember } from '../agentCalculator'
import type { TrialChange } from './trialChanges'

export type StatChange<Stat> = { stat: Stat; change: TrialChange }

export type MainStatChanges = {
  /** The disc as it is worn */
  disc: IDisc
  changes: StatChange<DiscMainStatKey>[]
  /** Main stats that the disc can't have, as they are among its substats */
  leftOut: DiscMainStatKey[]
}

/**
 * The changes to try out on the discs that a squad member wears. Nobody can add
 * a roll to an empty slot, so without any disc there are none.
 */
export function discChanges({
  character: { key: member },
  discs,
}: SquadMember): {
  /** One more roll of each substat, whichever disc it is on */
  rolls: StatChange<DiscSubStatKey>[]
  /** The substat that no worn disc can have, as it is the main stat of each */
  leftOutRoll?: DiscSubStatKey
  /** Each other main stat, for every worn disc that has a choice */
  mainStats: MainStatChanges[]
} {
  if (!discs.length) return { rolls: [], mainStats: [] }
  const leftOutRoll = allDiscSubStatKeys.find((stat) =>
    discs.every(({ mainStatKey }) => mainStatKey === stat)
  )
  return {
    rolls: allDiscSubStatKeys
      .filter((stat) => stat !== leftOutRoll)
      .map((stat) => ({
        stat,
        change: { member, build: { extraRolls: [stat] } },
      })),
    leftOutRoll,
    mainStats: (['4', '5', '6'] as const)
      .map((slot) => discs.find(({ slotKey }) => slotKey === slot))
      .filter(notEmpty)
      .map((disc) => {
        const isSubstat = (stat: DiscMainStatKey) =>
          disc.substats.some(({ key }) => key === stat)
        const others = discSlotToMainStatKeys[disc.slotKey].filter(
          (stat) => stat !== disc.mainStatKey
        )
        return {
          disc,
          changes: others
            .filter((stat) => !isSubstat(stat))
            .map((stat) => ({
              stat,
              change: {
                member,
                build: {
                  discs: discs.map((worn) =>
                    worn === disc ? { ...disc, mainStatKey: stat } : worn
                  ),
                },
              },
            })),
          leftOut: others.filter(isSubstat),
        }
      }),
  }
}
