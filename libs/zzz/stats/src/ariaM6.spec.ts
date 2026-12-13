import { getCharactersDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import { getCharactersData } from './executors/gen-stats/src/characterData'
import { mappedStats } from './index'

// ZZZ 3.4, HakushinData character/1501.json:496–886, 1341–1426.
// ZenlessData e394577, FileCfg/AvatarSkillTemplateTb.json:36238–36776.
// Both coordinated rows reuse 1501022, with different attack tags (#233).
it('keeps Aria’s saved hit identities and exposes both uses of the coordinated hit', () => {
  const { Aria } = getCharactersData()
  for (const skills of [Aria.skillParams, mappedStats.char.Aria]) {
    const pitch = skills.basic.BasicAttackPerfectPitch
    expect(pitch.map((hit) => hit.DamagePercentage)).toEqual([
      1.815, 2.072, 2.75, 0.413, 3.209, 0.413,
    ])
    for (const index of [3, 5]) {
      expect(pitch[index]).toEqual({
        DamagePercentage: 0.413,
        DamagePercentageGrowth: 0.038,
        StunRatio: 0.165,
        StunRatioGrowth: 0.008,
        AttributeInfliction: 19.5,
      })
    }
    expect(skills.chain.ChainAttackDreamCollab[0].DamagePercentage).toBe(8.162)
    expect(skills.chain.Ultimate100Energy[0].DamagePercentage).toBe(16.225)
  }
})

// 3.4 character/1501.json:550–886. Both enhanced copies must agree
// with the ordinary coordinated hit for every generated skill parameter.
it.each([
  'DamagePercentage',
  'DamagePercentageGrowth',
  'StunRatio',
  'StunRatioGrowth',
  'AttributeInfliction',
] as const)('rejects changed enhanced coordinated %s', (field) => {
  const characters = structuredClone(getCharactersDetailedJSONData())
  for (const { Param } of characters.Aria.skills.Basic.Description) {
    for (const row of Param ?? []) {
      if (row.Param?.['1501008'] && row.Param['1501022'])
        row.Param['1501022'][field] += 1
    }
  }
  expect(() => getCharactersData(characters)).toThrow(
    /Aria.*Perfect Pitch.*1501022/
  )
})

it('rejects a missing Perfect Pitch hit table even when its description survives', () => {
  const characters = structuredClone(getCharactersDetailedJSONData())
  const pitch = characters.Aria.skills.Basic.Description.find(
    ({ Name, Param }) => Name === 'Basic Attack: Perfect Pitch' && Param
  )!
  delete pitch.Param
  expect(() => getCharactersData(characters)).toThrow(/Aria.*Perfect Pitch/)
})

it.each([
  'Charge Level Three Attack DMG Multiplier (Coordinated)',
  'Charge Level Three Attack Daze Multiplier (Coordinated)',
  'Enhanced Charge Attack DMG Multiplier (Coordinated)',
  'Enhanced Charge Attack Daze Multiplier (Coordinated)',
])('rejects a missing coordinated hit in just the %s row', (name) => {
  const characters = structuredClone(getCharactersDetailedJSONData())
  const row = characters.Aria.skills.Basic.Description.flatMap(
    ({ Param }) => Param ?? []
  ).find(({ Name }) => Name === name)!
  delete row.Param!['1501022']
  expect(() => getCharactersData(characters)).toThrow(/Aria.*Perfect Pitch/)
})
