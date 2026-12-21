import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpEq, max } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { member0, member1, member2 } from '../util'

/**
 * Agents who activate Ether Veil: Delusion Reprise. If several have it on, the
 * first one listed is credited with the squad ATK. Aria's sheet relies on being
 * first and grants it without a check.
 */
const sources = ['Aria', 'NangongYu', 'Sunna'] as const
type LaterSource = Exclude<(typeof sources)[number], 'Aria'>

/**
 * 1 while another agent listed before `key` has Delusion Reprise on.
 * A team read excludes saved settings of agents no longer in the squad.
 */
export function earlierDelusionReprise(key: LaterSource) {
  return max(
    ...sources.slice(0, sources.indexOf(key)).flatMap((source: CharacterKey) =>
      [member0, member1, member2].map(
        (member) =>
          member.withTag({
            sheet: source,
            qt: 'cond',
            q: 'etherVeil',
            dst: key,
          }).max
      )
    )
  )
}

/**
 * Flat squad ATK from `key`'s Delusion Reprise, 0 if another agent is already
 * credited with it.
 *
 * That one agent's Veil replaces another's is inferred. The text only says that
 * activating it again ends the current one (HakushinData c89ce79,
 * character/1491.json:706, 1501.json:1335 and 1511.json:1014). In the game data
 * all three agents use the ability Player_ThemeSpace_Type_02, whose ATK modifier
 * has `ModifierStacking: "Replace"`, but no source shows it across agents.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Player_ThemeSpace_Type_02.json#L25-L31
 */
export function delusionRepriseAtk(
  key: LaterSource,
  etherVeil: { ifOn: (value: NumNode | number) => NumNode },
  atk: number
) {
  return etherVeil.ifOn(cmpEq(earlierDelusionReprise(key), 0, atk))
}
