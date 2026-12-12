import { read } from '@genshin-optimizer/pando/engine'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  enemy,
  loadFormulaSheets,
  own,
  ownBuff,
  type TagMapNodeEntries,
  teamBuff,
  teamData,
  toTag,
  wengineTagMapNodeEntries,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

const key = 'Velina'
beforeAll(async () => {
  await loadFormulaSheets([key], ['JoyauDore'])
})

function velina(stats: TagMapNodeEntries = [], mindscape = 0) {
  return zzzCalculatorWithEntries([
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        key,
        level: 60,
        promotion: 5,
        mindscape,
        potential: 0,
        basic: 1,
        dodge: 1,
        special: 1,
        assist: 1,
        chain: 1,
        core: 6,
      }),
      ...stats
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
  ]).withTag({ src: key, dst: key })
}

// Independent examples from #141, Testing Decisions (CNPRODWin3.4.0).
it('keeps fractional Breeze in Bloom steps with a level 1 Joyau Dore', () => {
  const calc = velina(
    wengineTagMapNodeEntries({
      key: 'JoyauDore',
      level: 1,
      modification: 0,
      phase: 1,
    })
  )
  expect(calc.compute(own.initial.enerRegen).val).toBeCloseTo(1.488, 8)
  expect(calc.compute(own.final.common_dmg_).val).toBeCloseTo(0.06048, 8)
  expect(
    calc.compute(own.final.anomMas).val - calc.compute(own.initial.anomMas).val
  ).toBeCloseTo(14.4, 8)
})

it('drops the placeholder self, squad and enemy buffs from the listings', () => {
  const calc = velina([], 6)
  const names = [ownBuff.listing.buffs, teamBuff.listing.buffs]
    .flatMap((listing) => calc.listFormulas(listing))
    .filter(({ tag }) => tag.sheet === key)
    .map(({ tag }) => tag.name)
  expect(names).toContain('core_common_dmg_')
  expect(names).toContain('core_anomMas')
  expect(names).not.toContain('m6_dmg_')
  expect(names).not.toContain('team_dmg_')
  expect(names).not.toContain('enemy_defRed_')
})

// 3.4 Velina.json (stats, coreStats) and char_Velina_gen.json (Mindscapes 3 and 5).
it.each([
  [0, 1],
  [3, 3],
  [5, 5],
])(
  'keeps Core F stats, skill levels and saved basic attack at M%i',
  (mindscape, level) => {
    const calc = velina([], mindscape)
    expect(calc.compute(own.initial.anomMas).val).toBe(112)
    expect(calc.compute(own.initial.anomProf).val).toBe(165)
    for (const skill of allSkillKeys)
      expect(calc.compute(own.char[skill]).val).toBe(level)

    const tag = toTag({
      sheet: key,
      name: 'BasicAttackDancingFans_0',
      dim: 'standardDmg',
    })
    expect(tag).toBeDefined()
    expect(calc.compute(read(tag!, undefined)).val).toBeGreaterThan(0)
  }
)

it.each([
  [1.1, 0, 0],
  [1.2, 0, 0],
  [2.87, 0.35, 83.5],
  [2.88, 0.35, 84],
  [3, 0.35, 84],
])(
  'limits each bonus independently at %f initial Energy Regen',
  (regen, dmg, mastery) => {
    const calc = velina([ownBuff.initial.enerRegen.add(regen - 1.2)])
    expect(calc.compute(own.initial.enerRegen).val).toBeCloseTo(regen, 8)
    expect(calc.compute(own.final.common_dmg_).val).toBeCloseTo(dmg, 8)
    expect(
      calc.compute(own.final.anomMas).val -
        calc.compute(own.initial.anomMas).val
    ).toBeCloseTo(mastery, 8)
  }
)

it('lists both Optimize targets unchanged by combat-only Energy Regen', () => {
  const initial = ownBuff.initial.enerRegen.add(0.288)
  const before = velina([initial])
  const after = velina([initial, ownBuff.combat.enerRegen.add(1)])
  expect(after.compute(own.final.enerRegen).val).toBeGreaterThan(
    before.compute(own.final.enerRegen).val
  )
  for (const calc of [before, after]) {
    const targets = calc.listFormulas(own.listing.formulas)
    const bonus = (name: string) => {
      const target = targets.find(
        ({ tag }) => tag.sheet === key && tag.name === name
      )
      expect(target, name).toBeDefined()
      return calc.compute(target!).val
    }
    expect(bonus('core_common_dmg_')).toBeCloseTo(0.06048, 8)
    expect(bonus('core_anomMas')).toBeCloseTo(14.4, 8)
  }
})
