import { own, ownBuff, type TagMapNodeEntries } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Phoenix'
const heals = ['soulSearchingBlaze_heal', 'rebirth_heal'] as const

/** Phoenix with every setting that raises or adds DMG */
const phoenix = (
  stats: TagMapNodeEntries = [],
  mindscape = 0
): SquadMember => ({
  key,
  mindscape,
  stats,
  conds: { basicAbloom: 1, ultAbloom: 1, m4Abloom: 1, sear: 1 },
})

/** Everything on Phoenix's own page, by name and formula type */
const listed = (member: SquadMember) => {
  const view = squad([member]).calc.withTag({ src: key, dst: key })
  return Object.fromEntries(
    view
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.sheet === key)
      .map((read) => [`${read.tag.name}:${read.tag.q}`, view.compute(read).val])
  )
}

// HakushinData c89ce79, character/1641.json:1072 and :1701
describe('Phoenix — heals', () => {
  it.each([
    ['no extra HP', []],
    ['more initial HP', [ownBuff.initial.hp.add(5000)]],
    ['a combat HP% buff', [ownBuff.combat.hp_.add(0.3)]],
  ] as const)('with %s, heal a tenth and half of final Max HP', (_, stats) => {
    const { final } = squad([phoenix([...stats])])
    const formulas = listed(phoenix([...stats]))
    const hp = final(key, 'hp')
    expect(hp).toBeGreaterThan(0)
    expect(formulas['soulSearchingBlaze_heal:heal']).toBeCloseTo(hp * 0.1, 6)
    expect(formulas['rebirth_heal:heal']).toBeCloseTo(hp * 0.5, 6)
  })

  it('double with Max HP, which changes nothing else on her page', () => {
    const hp = squad([phoenix([], 6)]).final(key, 'hp')
    const base = listed(phoenix([], 6))
    const doubled = listed(phoenix([ownBuff.combat.hp.add(hp)], 6))
    const isHeal = (name: string) => heals.some((h) => name === `${h}:heal`)
    const others = (values: Record<string, number>) =>
      Object.fromEntries(
        Object.entries(values).filter(([name]) => !isHeal(name))
      )
    for (const heal of heals)
      expect(doubled[`${heal}:heal`]).toBeCloseTo(2 * base[`${heal}:heal`], 6)
    expect(others(doubled)).toEqual(others(base))
    expect(Object.keys(others(base))).toEqual(
      expect.arrayContaining([
        'core_dmg:standardDmg',
        'anomalyDmgInst:anomalyDmg',
        'basicAbloomDmg:anomalyDmg',
        'ultAbloomDmg:anomalyDmg',
        'm4AbloomDmg:anomalyDmg',
      ])
    )
  })
})
