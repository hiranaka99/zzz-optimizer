import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squad } from './testSquad'

// 3.4 char_Seed_gen.json, Core F and Mindscape 2: Direct Strike gives the
// Vanguard 1,000 ATK and 30% CRIT DMG. Besiege gives Seed and the Vanguard 25%
// DMG, and ignores 20% of DEF at M2.
const both = { onslaught: 1, directStrike: 1 }

function buffs(
  mates: SquadMember[],
  {
    seed = {},
    conds = both,
  }: { seed?: Partial<SquadMember>; conds?: object } = {}
) {
  const run = (active: object) =>
    squad([
      { key: 'Seed', mindscape: 2, conds: { ...active }, ...seed },
      ...mates,
    ])
  const on = run(conds)
  const off = run({})
  return (key: CharacterKey) => {
    const gain = (stat: Parameters<typeof on.final>[1]) =>
      on.final(key, stat) - off.final(key, stat)
    return {
      atk: Math.round(gain('atk')),
      crit_dmg_: +gain('crit_dmg_').toFixed(4),
      dmg_: +gain('common_dmg_').toFixed(4),
      defIgn_: +gain('direct_defIgn_').toFixed(4),
    }
  }
}
const vanguard = { atk: 1000, crit_dmg_: 0.3, dmg_: 0.25, defIgn_: 0.2 }
const nothing = { atk: 0, crit_dmg_: 0, dmg_: 0, defIgn_: 0 }

it('buffs Seed and the Vanguard, and no other teammate', () => {
  const gain = buffs([{ key: 'Nicole' }, { key: 'Soldier11' }])
  expect(gain('Soldier11')).toEqual(vanguard)
  expect(gain('Nicole')).toEqual(nothing)
  // Onslaught gives Seed the same ATK and CRIT DMG.
  expect(gain('Seed')).toEqual(vanguard)
})

it('gives nobody the Vanguard buffs without another Attack Agent', () => {
  const gain = buffs([{ key: 'Nicole' }, { key: 'Anby' }], {
    conds: { directStrike: 1 },
  })
  for (const key of ['Seed', 'Nicole', 'Anby'] as const)
    expect(gain(key), key).toEqual(nothing)
})

it.each([
  ['Seed has less', 0, 5000],
  ['Seed has more', 5000, 0],
])('picks the Vanguard when %s initial ATK', (_, seedAtk, mateAtk) => {
  const gain = buffs(
    [
      {
        key: 'Soldier11',
        stats: [ownBuff.initial.atk.add(mateAtk)],
      },
    ],
    { seed: { stats: [ownBuff.initial.atk.add(seedAtk)] } }
  )
  expect(gain('Soldier11')).toEqual(vanguard)
  expect(gain('Seed')).toEqual(vanguard)
})

// Evelyn and Soldier 0 - Anby have the same ATK without equipment.
it.each([
  ['Evelyn', 0, 1],
  ['Soldier0Anby', 1, 0],
  ['Evelyn', 0, 0],
] as const)(
  'picks only %s with %i and %i extra initial ATK',
  (picked, soldier0Anby, evelyn) => {
    const gain = buffs([
      { key: 'Evelyn', stats: [ownBuff.initial.atk.add(evelyn)] },
      { key: 'Soldier0Anby', stats: [ownBuff.initial.atk.add(soldier0Anby)] },
    ])
    for (const key of ['Evelyn', 'Soldier0Anby'] as const)
      expect(gain(key), key).toEqual(key === picked ? vanguard : nothing)
  }
)

it('ignores ATK gained in combat', () => {
  const gain = buffs([
    { key: 'Evelyn', stats: [ownBuff.initial.atk.add(1)] },
    { key: 'Soldier0Anby', stats: [ownBuff.combat.atk.add(5000)] },
  ])
  expect(gain('Evelyn')).toEqual(vanguard)
  expect(gain('Soldier0Anby')).toEqual(nothing)
})

it('needs both Direct Strike and Onslaught for Besiege', () => {
  const mates: SquadMember[] = [{ key: 'Soldier11' }]
  const direct = buffs(mates, { conds: { directStrike: 1 } })
  expect(direct('Soldier11')).toEqual({ ...vanguard, dmg_: 0, defIgn_: 0 })
  expect(direct('Seed')).toEqual(nothing)
  const onslaught = buffs(mates, { conds: { onslaught: 1 } })
  expect(onslaught('Soldier11')).toEqual(nothing)
  expect(onslaught('Seed')).toEqual({ ...vanguard, dmg_: 0, defIgn_: 0 })
})

it('ignores DEF only from Mindscape 2', () => {
  const gain = buffs([{ key: 'Soldier11' }], { seed: { mindscape: 1 } })
  expect(gain('Soldier11').defIgn_).toBe(0)
  expect(gain('Seed').defIgn_).toBe(0)
})

it('raises the Vanguard’s damage by the Besiege DMG Bonus', () => {
  const damage = (onslaught: number) =>
    listedTargetValue(
      squad([
        { key: 'Seed', conds: { directStrike: 1, onslaught } },
        { key: 'Soldier11' },
      ]).calc,
      'Soldier11',
      'standardDmgInst'
    )
  // Soldier 11's Additional Ability already gives 10% Fire DMG.
  expect(damage(1) / damage(0)).toBeCloseTo(1.35 / 1.1, 8)
})

it('reads Direct Strike from older saves that target Seed', () => {
  const { final } = squad(
    [{ key: 'Seed', conds: { onslaught: 1 } }, { key: 'Soldier11' }],
    [conditionalEntries('Seed', 'Seed', 'Seed')('directStrike', 1)]
  )
  expect(final('Soldier11', 'common_dmg_')).toBeCloseTo(0.25)
  expect(final('Seed', 'common_dmg_')).toBeCloseTo(0.25)
})
