import { fireRes, resGain } from '../directIgnore/testIgnoreTable'
import { gearEntries } from '../testGear'
import { conditionalEntries, own, type TagMapNodeEntries } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Evelyn'
const followUp = 'm6_follow_up_dmg_'
/** Chain Attack: Lunalux - Snare, which every Chain Attack bonus covers */
const snare = 'ChainAttackLunaluxSnare_0:standardDmg'

const evelyn = (
  build: Omit<SquadMember, 'key'> = {},
  mates: SquadMember[] = [],
  extra: TagMapNodeEntries = []
) => squad([{ key, mindscape: 6, ...build }, ...mates], extra, 'nonCrit')

/** Checks that `on` raises the follow-up and the Chain Attack by `gain` */
function expectGain(
  on: ReturnType<typeof squad>,
  off: ReturnType<typeof squad>,
  gain: number
) {
  for (const hit of [followUp, snare] as const)
    expect(on.formula(key, hit) / off.formula(key, hit), hit).toBeCloseTo(
      gain,
      6
    )
}

// "This DMG is considered Chain Attack DMG", HakushinData c89ce79:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1321.json#L1827
describe('Evelyn Mindscape 6 follow-up', () => {
  it('ignores Fire RES with Heartstring Nocturne like a Chain Attack', () => {
    const withStacks = (stacks: number) =>
      evelyn(
        { stats: gearEntries('HeartstringNocturne') },
        [],
        [
          conditionalEntries(
            'HeartstringNocturne',
            key,
            null
          )('heartstring', stacks),
        ]
      )
    // 12.5% per stack, up to 2:
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/weapon/14132.json#L98
    expectGain(withStacks(1), withStacks(0), resGain(0.125, fireRes))
    expectGain(withStacks(2), withStacks(0), resGain(0.25, fireRes))
  })

  it('gains Ju Fufu’s Chain Attack DMG bonuses like a Chain Attack', () => {
    const withTigersRoar = (tigers_roar: number) =>
      evelyn({}, [{ key: 'JuFufu', potential: 6, conds: { tigers_roar } }])
    // The Core Passive adds 20% DMG to Evelyn's own 30%, and Potential Lv. 6
    // raises the final DMG by 10%:
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1391.json#L1759
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1391.json#L1909
    expectGain(withTigersRoar(1), withTigersRoar(0), (1.5 / 1.3) * 1.1)
  })

  it('gains the Additional Ability’s 30% DMG once', () => {
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1321.json#L1778
    expectGain(evelyn({}, [{ key: 'Koleda' }]), evelyn(), 1.3)
  })

  it('deals 375% of her ATK, from Mindscape 6', () => {
    const { formula, final } = evelyn()
    // The reference hit uses 150% ATK with the same enemy factors
    expect(final(key, 'atk')).toBeGreaterThan(0)
    expect(
      formula(key, followUp) / formula(key, 'standardDmgInst')
    ).toBeCloseTo(3.75 / 1.5)
    expect(evelyn({ mindscape: 5 }).formula(key, followUp)).toBe(0)
  })

  it('is a Fire Chain Attack target', () => {
    const target = evelyn()
      .calc.withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === followUp)
    expect(target?.tag).toMatchObject({
      attribute: 'fire',
      damageType1: 'chain',
      skillType1: 'chainSkill',
    })
  })
})
