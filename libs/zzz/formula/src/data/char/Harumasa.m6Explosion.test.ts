import { expect, it } from 'vitest'
import { ownBuff, type TagMapNodeEntries } from '../util'
import { listedTargetNames } from './listedTargetValue'
import { squad } from './testSquad'

const key = 'Harumasa'
const explosion = 'm6_dmg'

// "dealing 1,500% of Harumasa's ATK to the target as Electric DMG"
// (HakushinData c89ce79, character/1201.json:2060)
it('deals 1,500% ATK as Electric DMG at M6', () => {
  // Remove DEF and CRIT to read flat DMG directly.
  const harumasa = (stats: TagMapNodeEntries = []) =>
    squad(
      [{ key, mindscape: 6, stats: [ownBuff.combat.defIgn_.add(1), ...stats] }],
      [],
      'nonCrit'
    )
  const base = harumasa()
  expect(listedTargetNames(base.calc, key)).toContain(explosion)
  expect(base.formula(key, explosion)).toBeCloseTo(15 * base.final(key, 'atk'))

  const electric = harumasa([ownBuff.combat.dmg_.electric.add(0.5)])
  expect(electric.formula(key, explosion)).toBeCloseTo(
    base.formula(key, explosion) * 1.5
  )

  const flat = harumasa([ownBuff.combat.flat_dmg.add(100)])
  expect(
    flat.formula(key, explosion) - base.formula(key, explosion)
  ).toBeCloseTo(100)
})
