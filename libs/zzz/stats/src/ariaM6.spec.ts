import { getCharactersData } from './executors/gen-stats/src/characterData'
import { mappedStats } from './index'

// ZZZ 3.4, HakushinData character/1501.json:496–691, 1341–1426.
// ZenlessData e394577, FileCfg/AvatarSkillTemplateTb.json:36238–36776.
// Both coordinated rows reuse 1501022, with different attack tags (#233).
it('keeps Aria’s saved hit identities and exposes both uses of the coordinated hit', () => {
  const { Aria } = getCharactersData()
  for (const skills of [Aria.skillParams, mappedStats.char.Aria]) {
    expect(
      skills.basic.BasicAttackPerfectPitch.map((hit) => hit.DamagePercentage)
    ).toEqual([1.815, 2.072, 2.75, 0.413, 3.209, 0.413])
    expect(skills.chain.ChainAttackDreamCollab[0].DamagePercentage).toBe(8.162)
    expect(skills.chain.Ultimate100Energy[0].DamagePercentage).toBe(16.225)
  }
})
