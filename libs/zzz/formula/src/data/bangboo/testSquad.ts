import type {
  BangbooKey,
  BangbooLevelKey,
  CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  bangbooTagMapNodeEntries,
  type Calculator,
  isDmgQ,
  own,
  type TagMapNodeEntries,
} from '../..'
import { type SquadMember, squadCalculator } from '../char/testSquad'

type TestBangboo = { key: BangbooKey } & Partial<
  Record<BangbooLevelKey, number>
>

/** A squad with a Bangboo at its highest levels, unless they are given */
export function bangbooSquad(
  bangboo: TestBangboo | undefined,
  members: readonly SquadMember[],
  extra: TagMapNodeEntries = []
) {
  const calc = squadCalculator(members, [
    ...bangbooTagMapNodeEntries(
      bangboo && {
        level: 60,
        activeSkill: 10,
        additionalAbility: 5,
        ...bangboo,
      },
      members.map(({ key }) => key)
    ),
    ...extra,
  ])
  const view = (key: CharacterKey) => calc.withTag({ src: key, dst: key })
  return {
    calc,
    atk: (key: CharacterKey) => view(key).compute(own.final.atk).val,
    hits: (key: CharacterKey) => listedValues(calc, key),
  }
}

/** Every formula that an Agent can optimize for, split by whether it is DMG */
export function listedValues(calc: Calculator, key: CharacterKey) {
  const view = calc.withTag({ src: key, dst: key })
  const dmg = new Map<string, number>()
  const other = new Map<string, number>()
  for (const read of view.listFormulas(own.listing.formulas)) {
    const { sheet, name, q, qt, attribute } = read.tag
    const values = qt === 'formula' && isDmgQ(q) ? dmg : other
    values.set(
      [sheet, name, qt, q, attribute].join(' '),
      view.compute(read).val
    )
  }
  return { dmg, other }
}
