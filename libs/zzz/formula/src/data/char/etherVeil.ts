import { max } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { member0, member1, member2 } from '../util'

/** An agent and the name of their setting for having an Ether Veil on */
export type EtherVeilToggle = readonly [agent: CharacterKey, setting: string]

/**
 * 1 while an agent in `reader`'s squad has one of these Ether Veils on, else 0.
 * A team read excludes saved settings of agents no longer in the squad.
 */
export function anyEtherVeilOn(
  reader: CharacterKey,
  toggles: readonly EtherVeilToggle[]
) {
  return max(
    0,
    ...toggles.flatMap(([sheet, q]) =>
      [member0, member1, member2].map(
        (member) => member.withTag({ sheet, qt: 'cond', q, dst: reader }).max
      )
    )
  )
}
