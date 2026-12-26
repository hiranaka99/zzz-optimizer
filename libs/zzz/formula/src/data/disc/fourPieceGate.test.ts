import type { NumNode } from '@genshin-optimizer/pando/engine'
import { compileTagMapValues } from '@genshin-optimizer/pando/engine'
import {
  allDiscSetKeys,
  type CharacterKey,
  type DiscSetKey,
} from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  discTagMapNodeEntries,
  teamData,
  withMember,
} from '../..'
import { Calculator } from '../../calculator'
import { conditionals } from '../../meta'
import { data, keys, values } from '..'
import { conditionalEntries, ownBuff, type TagMapNodeEntry } from '../util'
import { entriesForDisc } from './util'

Object.assign(values, compileTagMapValues(keys, data))

// One wearer per Attribute, covering every specialty that a set asks for
const wearers = [
  'Anby',
  'Nicole',
  'Ellen',
  'Koleda',
  'Piper',
  'Velina',
  'Zhao',
  'Sunbringer',
] as const satisfies readonly CharacterKey[]

/** The wearer of `count` pieces, with every setting of the set at its maximum */
function wearing(set: DiscSetKey, count: number, wearer: CharacterKey) {
  const settings = Object.values(
    conditionals[set] as Record<string, { name: string; max?: number }>
  )
  return new Calculator(
    keys,
    values,
    compileTagMapValues(keys, [
      ...teamData([wearer]),
      ...withMember(
        wearer,
        ...charTagMapNodeEntries({
          level: 60,
          promotion: 5,
          key: wearer,
          mindscape: 0,
          potential: 0,
          basic: 0,
          dodge: 0,
          special: 0,
          assist: 0,
          chain: 0,
          core: 6,
        }),
        // Enough for the sets that ask for a minimum of a stat
        ownBuff.initial.crit_.add(1),
        ownBuff.initial.anomMas.add(500),
        ...discTagMapNodeEntries({}, { [set]: count })
      ),
      ...settings.map(({ name, max }) =>
        conditionalEntries(set, wearer, null)(name, max ?? 1)
      ),
    ])
  ).withTag({ src: wearer, dst: wearer })
}

/** The rows that name a bonus in a list are not bonuses themselves */
const isBonus = ({ tag }: TagMapNodeEntry) =>
  tag.et !== 'display' && tag.qt !== 'listing'

/** How many bonuses of the set are not 0 */
function activeBonuses(set: DiscSetKey, count: number, wearer: CharacterKey) {
  const calc = wearing(set, count, wearer)
  return data.filter(
    (entry) =>
      entry.tag.sheet === set &&
      isBonus(entry) &&
      calc.compute(entry.value as NumNode).val !== 0
  ).length
}

const twoPieceBonuses = (set: DiscSetKey) =>
  entriesForDisc(set).filter(isBonus).length

describe.each(allDiscSetKeys)('%s', (set) => {
  it('gives only its 2-piece bonus with 2 or 3 pieces', () => {
    for (const wearer of wearers)
      for (const count of [2, 3])
        expect(activeBonuses(set, count, wearer), `${wearer}, ${count}`).toBe(
          twoPieceBonuses(set)
        )
  })

  it('gives more with 4 pieces', () => {
    const most = Math.max(...wearers.map((key) => activeBonuses(set, 4, key)))
    expect(most).toBeGreaterThan(twoPieceBonuses(set))
  })
})
