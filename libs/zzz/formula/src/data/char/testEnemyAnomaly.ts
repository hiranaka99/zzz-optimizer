import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries, enemy, type TagMapNodeEntries } from '../util'
import { characterId, type SquadMember, squadCalculator } from './testSquad'

/** The player's choice of who built the Anomaly, set by `setBy`'s controls */
export const anomalyBuiltBy = (builder: CharacterKey, setBy: CharacterKey) =>
  conditionalEntries(
    'anomaly',
    setBy,
    null
  )('enemyAnomalyBuilder', characterId(builder))

/**
 * Each choice of the `enemyAnomaly` setting in order, its DMG attribute, and its
 * Disorder multiplier (× ATK) with 0s and 4s of the Anomaly elapsed. Base + per
 * second × time left: Burn 450% + 100%, Shock and Corruption 450% + 125%,
 * Assault and Shatter 450% + 7.5%, all over 10s; Frost 600% + 75% over 20s; Wind
 * 100% and Genesis Flare 450% flat. Written out, not read from `disorderBase`,
 * whose file cites the sources (common/anomaly.ts).
 */
export const enemyAnomalyChoices = [
  ['fire', 'fire', 14.5, 10.5],
  ['electric', 'electric', 17, 12],
  ['ether', 'ether', 17, 12],
  ['physical', 'physical', 5.25, 4.95],
  ['ice', 'ice', 5.25, 4.95],
  ['frost', 'ice', 21, 18],
  ['wind', 'wind', 1, 1],
  ['genesisFlare', 'fire', 4.5, 4.5],
] as const
export type EnemyAnomalyChoice = (typeof enemyAnomalyChoices)[number][0]

/** One agent per Anomaly, whose own Disorder consumes it */
export const ordinaryDisorders = [
  ['fire', 'Soldier11', 'disorderDmgInst_fire'],
  ['electric', 'Anby', 'disorderDmgInst_electric'],
  ['ether', 'Nicole', 'disorderDmgInst_ether'],
  ['physical', 'Billy', 'disorderDmgInst_physical'],
  ['ice', 'Ellen', 'disorderDmgInst_ice'],
  ['frost', 'Miyabi', 'disorderDmgInst_frost'],
  ['wind', 'Velina', 'disorderDmgInst_wind'],
  ['genesisFlare', 'Sunbringer', 'disorderDmgInst_fire'],
] as const

export type EnemyAnomalySetup = {
  /** Unset when omitted */
  anomaly?: EnemyAnomalyChoice
  /** The member whose controls set the Anomaly. Defaults to the first. */
  setBy?: CharacterKey
  /** Who built the Anomaly. The calculator picks when omitted. */
  builder?: CharacterKey
  time?: number
  extra?: TagMapNodeEntries
}

/** Use the same elapsed time for every member, with no default Fire RES. */
export function squadWithAnomaly(
  members: SquadMember[],
  {
    anomaly,
    setBy = members[0].key,
    builder,
    time = 0,
    extra = [],
  }: EnemyAnomalySetup
) {
  const settings = members.map(({ key }) =>
    conditionalEntries('anomaly', key, null)('anomTimePassed', time)
  )
  if (anomaly) {
    const index = enemyAnomalyChoices.findIndex(
      ([choice]) => choice === anomaly
    )
    settings.push(
      conditionalEntries('anomaly', setBy, null)('enemyAnomaly', index + 1)
    )
  }
  if (builder) settings.push(anomalyBuiltBy(builder, setBy))
  return squadCalculator(members, [
    enemy.common.res_.fire.add(-0.1),
    ...settings,
    ...extra,
  ])
}
