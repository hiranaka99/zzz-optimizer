import { own, ownBuff } from '../util'
import { type CritMode, squad } from './testSquad'

const key = 'Zhao'
const ultimate = 'UltimateBunnyBarrage_0'

function build(chain: number, mindscape = 0, critMode: CritMode = 'nonCrit') {
  return squad(
    // Ignore DEF, so unbuffed damage is ATK × DMG Multiplier
    [
      {
        key,
        mindscape,
        skills: { chain },
        stats: [ownBuff.combat.defIgn_.add(1)],
      },
    ],
    [],
    critMode
  )
}

// Ultimate: Bunny Barrage is 1341014 + 1341023. ZZZ 3.4 HakushinData c89ce79,
// character/1341.json: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1341.json
describe('Zhao: Ultimate: Bunny Barrage', () => {
  it.each([
    { level: 1, dmg: 17.498 + 4.375, daze: 1.614 + 0.403 },
    { level: 11, dmg: 33.408 + 8.355, daze: 2.354 + 0.593 },
  ])('adds up both parts at Lv. $level', ({ level, dmg, daze }) => {
    const { formula, final } = build(level)
    expect(
      formula(key, `${ultimate}:standardDmg`) / final(key, 'atk')
    ).toBeCloseTo(dmg)
    expect(
      formula(key, `${ultimate}:dazeBuildup`) / final(key, 'impact')
    ).toBeCloseTo(daze)
    expect(
      formula(key, `${ultimate}:anomBuildup`) / (final(key, 'anomMas') / 100)
    ).toBeCloseTo(1.4666 + 0.367)
  })

  it('lists one hit', () => {
    const { calc } = build(11)
    const names = calc
      .withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .map(({ tag }) => tag.name)
    expect(
      new Set(names.filter((name) => name?.startsWith('UltimateBunnyBarrage')))
    ).toEqual(new Set([ultimate]))
  })

  // Mindscape 4: her Ultimate's CRIT DMG increases by 40%.
  it.each([
    { mindscape: 0, bonus: 0 },
    { mindscape: 3, bonus: 0 },
    { mindscape: 4, bonus: 0.4 },
    { mindscape: 6, bonus: 0.4 },
  ])(
    'gains $bonus CRIT DMG on both parts at M$mindscape',
    ({ mindscape, bonus }) => {
      const crit = build(11, mindscape, 'crit')
      const nonCrit = build(11, mindscape)
      expect(
        crit.formula(key, `${ultimate}:standardDmg`) /
          nonCrit.formula(key, `${ultimate}:standardDmg`)
      ).toBeCloseTo(1 + crit.final(key, 'crit_dmg_') + bonus)
    }
  )
})
