import executor from './executor'
import type { GenStatsExecutorSchema } from './schema'
import { getCharactersData } from './src/characterData'

const options: GenStatsExecutorSchema = {}

describe('GenStats Executor', () => {
  it('ships only the skill parameters used by the calculator', () => {
    const { Anby } = getCharactersData()
    expect(Anby).not.toHaveProperty('calcedParams')
    expect(Anby.skillParams.basic['BasicAttackTurboVolt'][0]).toEqual({
      DamagePercentage: 0.312,
      DamagePercentageGrowth: 0.029,
      StunRatio: 0.156,
      StunRatioGrowth: 0.008,
      AttributeInfliction: 0,
    })
  })

  it('can run', async () => {
    const output = await executor(options)
    expect(output.success).toBe(true)
  })
})
