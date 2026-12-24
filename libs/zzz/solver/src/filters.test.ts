import { objKeyMap } from '@genshin-optimizer/common/util'
import { allDiscSlotKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { expect, test } from 'vitest'
import { rainbowFilter, setsInBuilds } from './filters'

const sets = ['AstralVoice', 'SwingJazz', 'ChaosJazz', 'SoulRock'] as const
const [a, b, c, d] = sets

type Rules = Parameters<typeof setsInBuilds>[0]

test.each<[string, Rules, DiscSetKey[]]>([
  ['no rules', rules([], [], true), [a, b, c, d]],
  ['no rules without rainbow', rules([], [], false), [a, b, c, d]],
  // The other two discs are free, or a pair of any set.
  ['a 4p rule', rules([], [a], true), [a, b, c, d]],
  ['a 4p rule without rainbow', rules([], [a], false), [a, b, c, d]],
  ['a 2p rule', rules([b], [], true), [a, b, c, d]],
  ['a 2p rule without rainbow', rules([b], [], false), [a, b, c, d]],
  ['both rules', rules([b, c], [a], true), [a, b, c]],
  ['both rules without rainbow', rules([b, c], [a], false), [a, b, c]],
  // Four of the set meet both rules, which frees the other two.
  ['a set in both rules', rules([a, b], [a], true), [a, b, c, d]],
  ['a set in both rules without rainbow', rules([a, b], [a], false), [a, b]],
  // Without rainbow the pair is of another set, so these allow no build.
  ['the same set twice without rainbow', rules([a], [a], false), []],
])('%s', (_, rules, expected) => {
  const allowed = setsInBuilds(rules)
  expect(sets.filter((set) => allowed.has(set))).toEqual(expected)
  // The search only groups discs by set if a 4p set is required.
  if (rules.allowRainbow && !rules.setFilter4.length) return
  expect(searchedSets(rules)).toEqual(expected)
})

function rules(
  setFilter2: DiscSetKey[],
  setFilter4: DiscSetKey[],
  allowRainbow: boolean
): Rules {
  return { setFilter2, setFilter4, allowRainbow }
}

/** The sets of the discs that a search tries, with one of each set and slot. */
function searchedSets(rules: Rules) {
  const groups = rainbowFilter({
    ...rules,
    wengines: [],
    discsBySlot: objKeyMap(allDiscSlotKeys, (slotKey) =>
      sets.map((setKey) => ({ id: setKey, setKey, slotKey }) as ICachedDisc)
    ),
  })
  const used = new Set(groups.flat(2))
  return sets.filter((set) => used.has(set))
}
