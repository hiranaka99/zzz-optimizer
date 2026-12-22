import { resGain } from '../directIgnore/testIgnoreTable'
import { enemy, own } from '../util'
import { squadCalculator } from './testSquad'

const key = 'Alice'
const enemyPhysicalRes = 0.2
/** The 6th row, `5th-Hit (Enhanced)`: HakushinData c89ce79, character/1401.json:409-433 */
const enhancedHit = 'BasicAttackCelestialOverture_5'
const normalHits = [0, 1, 2, 3, 4].map(
  (hit) => `BasicAttackCelestialOverture_${hit}`
)

/** Every hit Alice lists at a Mindscape, by name */
function listed(mindscape: number, q: 'anomBuildup' | 'standardDmg') {
  const calc = squadCalculator(
    [{ key, mindscape }],
    [enemy.common.res_.physical.add(enemyPhysicalRes)],
    'nonCrit'
  ).withTag({ src: key, dst: key })
  return Object.fromEntries(
    calc
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.q === q)
      .map((hit) => [hit.tag.name!, calc.compute(hit).val])
  )
}

/** What Mindscape 4 multiplies each listed hit by. Mindscape 3 already has the skill levels */
function m4Gains(q: 'anomBuildup' | 'standardDmg') {
  const m3 = listed(3, q)
  const m4 = listed(4, q)
  expect(Object.keys(m4)).toEqual(Object.keys(m3))
  return Object.entries(m4)
    .filter(([name]) => m3[name])
    .map(([name, value]) => [name, value / m3[name]] as const)
}

// "Alice ignores 10% of the target's Physical DMG RES. Enhanced Basic Attack:
// Celestial Overture accumulates 25% more Physical Anomaly Buildup."
// HakushinData c89ce79, character/1401.json:1742
//
// The Buildup lists only the enhanced 5th hit's attack properties. The ignore
// has no such list:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Alice_Talent_03.json#L13-L46
describe('Alice Mindscape 4', () => {
  it('raises Anomaly Buildup by 25% on the enhanced 5th hit only', () => {
    const gains = m4Gains('anomBuildup')
    expect(gains.map(([name]) => name)).toEqual(
      expect.arrayContaining([...normalHits, enhancedHit])
    )
    for (const [name, gain] of gains)
      expect(gain, name).toBeCloseTo(name === enhancedHit ? 1.25 : 1)
  })

  it('changes direct DMG only by the 10% Physical RES ignore', () => {
    const gains = m4Gains('standardDmg')
    expect(gains.map(([name]) => name)).toEqual(
      expect.arrayContaining([...normalHits, enhancedHit])
    )
    for (const [name, gain] of gains)
      expect(gain, name).toBeCloseTo(resGain(0.1, enemyPhysicalRes))
  })
})
