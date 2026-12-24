import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  isGenericDmgInstName,
  listingJoinId,
  lookupFormulaRef,
  own,
  recommendedTarget,
} from '../..'
import { type SquadMember, squadCalculator } from './testSquad'

/** The value of the Agent's recommended target, or undefined if it isn't listed */
function recommendedValue(
  key: CharacterKey,
  build: Omit<SquadMember, 'key'> = {},
  mates: CharacterKey[] = []
) {
  const id = listingJoinId(lookupFormulaRef(recommendedTarget(key))!.tag!)
  const calc = squadCalculator([
    { key, ...build },
    ...mates.map((key) => ({ key })),
  ]).withTag({ src: key, dst: key })
  const read = calc
    .listFormulas(own.listing.formulas)
    .find((read) => listingJoinId(read.tag) === id)
  return read && calc.compute(read).val
}

// Enhanced kits must keep the hit too: nobody chose this target, so it should
// never show up as unavailable
describe.each<[string, Omit<SquadMember, 'key'>]>([
  ['Mindscape 0', {}],
  ['Mindscape 6 and Potential Lv. 6', { mindscape: 6, potential: 6 }],
])('recommended targets alone, with default settings, at %s', (_, build) => {
  it.each(allCharacterKeys)('%s’s is available and above 0', (key) => {
    const ref = recommendedTarget(key)
    expect(isGenericDmgInstName(ref.name)).toBe(false)
    expect(lookupFormulaRef(ref)?.tag).toBeDefined()
    expect(recommendedValue(key, build)).toBeGreaterThan(0)
  })
})

it.each(allCharacterKeys)(
  '%s’s recommended target stays available next to every teammate',
  (key) => {
    const missing = allCharacterKeys.filter(
      (mate) => mate !== key && !recommendedValue(key, {}, [mate])
    )
    expect(missing).toEqual([])
  }
)
