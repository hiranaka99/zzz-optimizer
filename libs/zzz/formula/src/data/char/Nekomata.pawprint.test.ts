import { formulas } from '../testFormulas'
import { enemyDebuff, own, ownBuff, type TagMapNodeEntries } from '../util'
import { squad } from './testSquad'

const key = 'Nekomata'
const pawprint = 'super_mean_pawprint_dmg'

/** Non-CRIT and without enemy DEF, so the hit deals its Base DMG */
const nekomata = (potential: number, ...stats: TagMapNodeEntries) =>
  squad(
    [{ key, potential, stats }],
    [enemyDebuff.common.defRed_.add(1)],
    'nonCrit'
  )
const listed = ({ calc }: ReturnType<typeof squad>) =>
  calc
    .withTag({ src: key, dst: key })
    .listFormulas(own.listing.formulas)
    .filter(({ tag }) => tag.name === pawprint)

// 3.4 HakushinData c89ce79, character/1021.json:1627
describe('Nekomata Super Mean Pawprint', () => {
  it('is not listed and deals nothing at Potential Lv. 0, even with flat DMG', () => {
    const base = nekomata(0, ownBuff.combat.flat_dmg.add(100))
    expect(listed(base)).toEqual([])
    expect(base.formula(key, pawprint)).toBe(0)
  })

  it.each([1, 6])(
    'is listed once and deals 30 percent of in-combat ATK at Potential Lv. %i',
    (potential) => {
      const base = nekomata(potential)
      expect(listed(base)).toHaveLength(1)
      expect(base.formula(key, pawprint)).toBeCloseTo(
        0.3 * base.final(key, 'atk')
      )
      const buffed = nekomata(potential, ownBuff.combat.atk.add(1000))
      expect(
        buffed.formula(key, pawprint) - base.formula(key, pawprint)
      ).toBeCloseTo(300)
    }
  )

  // The data gives none of these, but that is not confirmed in game (#466)
  it('is Physical DMG of no skill type, with no Daze or Anomaly Buildup', () => {
    const [{ tag }] = listed(nekomata(1))
    expect(tag).toMatchObject({ attribute: 'physical', q: 'standardDmg' })
    for (const type of [
      'damageType1',
      'damageType2',
      'skillType1',
      'skillType2',
    ] as const)
      expect(tag[type], type).toBeFalsy()
    expect(
      Object.keys(formulas[key]).filter((name) => /pawprint/i.test(name))
    ).toEqual([pawprint])
  })

  it('gains Physical and general DMG Bonus, but none for a skill type', () => {
    const { dmg_, common_dmg_ } = ownBuff.combat
    const base = nekomata(1).formula(key, pawprint)
    const ratio = (...stats: TagMapNodeEntries) =>
      nekomata(1, ...stats).formula(key, pawprint) / base
    expect(ratio(dmg_.physical.add(0.2))).toBeCloseTo(1.2)
    expect(ratio(common_dmg_.add(0.2))).toBeCloseTo(1.2)
    expect(ratio(dmg_.fire.add(0.2))).toBeCloseTo(1)
    for (const type of [
      'basic',
      'special',
      'exSpecial',
      'dodgeCounter',
    ] as const)
      expect(ratio(...dmg_.addWithDmgType(type, 0.2)), type).toBeCloseTo(1)
  })
})
