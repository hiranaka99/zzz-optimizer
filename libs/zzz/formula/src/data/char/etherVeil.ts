import { cmpEq, max } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { member0, member1, member2 } from '../util'

/** An agent and the name of their toggle for an Ether Veil */
export type EtherVeilToggle = readonly [agent: CharacterKey, toggle: string]

/**
 * 1 while an agent in the squad has one of these Ether Veils on, else 0. The
 * reads exclude saved toggles of agents no longer in the squad or the roster, who
 * can't give the bonuses of a Veil. They work from any member, so also from gear,
 * whose wearer isn't known in advance.
 */
export function anyEtherVeilOn(toggles: readonly EtherVeilToggle[]) {
  return max(
    0,
    ...toggles.flatMap(([sheet, q]) =>
      [member0, member1, member2].map((member) =>
        cmpEq(
          member.char.key,
          sheet,
          member.withTag({ sheet, qt: 'cond', q }).max
        )
      )
    )
  )
}
