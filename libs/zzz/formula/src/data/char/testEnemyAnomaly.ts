import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { conditionalEntries } from '../util'

/** The player's choice of who built the Anomaly, set by `setBy`'s controls */
export const anomalyBuiltBy = (builder: CharacterKey, setBy: CharacterKey) =>
  conditionalEntries(
    'anomaly',
    setBy,
    null
  )('enemyAnomalyBuilder', Number(getCharacterMeta(builder).id))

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
