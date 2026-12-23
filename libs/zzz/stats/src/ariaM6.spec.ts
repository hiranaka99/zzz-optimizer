import { getCharactersData } from './executors/gen-stats/src/characterData'
import { mappedStats } from './index'

// ZZZ 3.4, HakushinData character/1501.json:496–886, 1341–1426. The skill screen
// lists each coordinated row as its main hit plus skill 1501022 (#638).
it('keeps Aria’s saved hit identities and totals her coordinated hits', () => {
  const { Aria } = getCharactersData()
  for (const skills of [Aria.skillParams, mappedStats.char.Aria]) {
    const pitch = skills.basic.BasicAttackPerfectPitch
    expect(pitch.map((hit) => hit.DamagePercentage)).toEqual([
      1.815, 2.072, 2.75, 3.163, 3.209, 3.622,
    ])
    const extra = {
      DamagePercentage: 0.413,
      DamagePercentageGrowth: 0.038,
      StunRatio: 0.165,
      StunRatioGrowth: 0.008,
      AttributeInfliction: 19.5,
    }
    for (const main of [2, 4])
      expect(pitch[main + 1]).toMatchObject({ parts: [pitch[main], extra] })
    expect(skills.chain.ChainAttackDreamCollab[0].DamagePercentage).toBe(8.162)
    expect(skills.chain.Ultimate100Energy[0].DamagePercentage).toBe(16.225)
  }
})
