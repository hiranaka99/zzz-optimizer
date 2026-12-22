import type { CharacterKey } from '@genshin-optimizer/zzz/consts'

type MovedHits = Partial<
  Record<CharacterKey, Record<string, Record<number, number>>>
>

/**
 * DB version 6 lists an ability's hits as the in-game skill screen does. Saved
 * hits whose raw skill is now part of a row with another index, as
 * `Agent: { Ability: { oldIndex: newIndex } }`. Leave out hits that stay put.
 *
 * A saved hit moves to the first new row containing the skill it calculated.
 * This is a record of the past: write literals, and never derive it from the
 * current rows or change it after its release.
 */
export const movedHits: MovedHits = {
  Billy: { BasicAttackFullFirepower: { 4: 5 } },
  Cissia: { EXSpecialAttackVenomousBite: { 1: 0 } },
  Corin: {
    DodgeCounterNope: { 1: 0 },
    QuickAssistEmergencyMeasures: { 1: 0 },
  },
}
