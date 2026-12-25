import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { own } from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { expect, it } from 'vitest'
import {
  agentTag,
  calculateAgent,
  calculateSetup,
  loadCalculatorSheets,
  readAgentSetup,
} from './agentCalculator'
import { resetTeamSheets } from './teamSheets'

function squad() {
  const database = new ZzzDatabase(1, createTestSandboxStorage(), validation)
  for (const key of ['Anby', 'Ben', 'Nicole'] as const)
    database.chars.getOrCreate(key)
  const { teams } = database
  teams.getOrCreate('Anby')
  teams.setTeammate('Anby', 'Ben', 0)
  // The enemy is Stunned for only one of the hits, so both states count.
  const ref = {
    sheet: 'Anby',
    name: 'BasicAttackTurboVolt_0',
    dim: 'standardDmg',
  } as const
  teams.setTargetHits('Anby', [
    { ref, count: 1, stunned: false },
    { ref, count: 1, stunned: true },
  ])
  const result = async () => {
    const { calc, value } = (await calculateAgent(database, 'Anby'))!
    const dmgBonus = (key: 'Anby' | 'Ben') =>
      calc.withTag(agentTag(key)).compute(own.final.common_dmg_).val
    return { value: value!, anby: dmgBonus('Anby'), ben: dmgBonus('Ben') }
  }
  return { database, teams, result }
}

// The levels are from the examples in #774.
it.each([
  [1, 0.028],
  [10, 0.1],
])(
  'adds Snap’s DMG Bonus at Active Skill Lv. %i for each Agent who has it on',
  async (activeSkill, bonus) => {
    const { teams, result } = squad()
    const before = await result()
    expect(before).toMatchObject({ anby: 0, ben: 0 })
    teams.setBangboo('Anby', 'Snap')
    teams.setBangbooLevels('Anby', { activeSkill })
    expect(await result()).toEqual(before)

    teams.setBangbooConditional('Anby', 'Ben', 'superstar', 1)
    const teammate = await result()
    expect(teammate.ben).toBeCloseTo(bonus)
    expect(teammate).toMatchObject({ anby: 0, value: before.value })

    teams.setBangbooConditional('Anby', 'Anby', 'superstar', 1)
    const both = await result()
    expect(both.anby).toBeCloseTo(bonus)
    expect(both.value).toBeCloseTo(before.value * (1 + bonus))

    teams.setBangboo('Anby', null)
    expect(await result()).toEqual(before)
  }
)

it('counts Snap for an Agent only while they are in the squad', async () => {
  const { database, teams } = squad()
  teams.setBangboo('Anby', 'Snap')
  teams.setBangbooConditional('Anby', 'Ben', 'superstar', 1)
  const settings = () =>
    readAgentSetup(database, 'Anby')!.squad.bangboo!.conditionals
  const saved = settings()
  expect(saved).toHaveLength(1)
  teams.setTeammate('Anby', 'Nicole', 0)
  expect(settings()).toEqual([])
  teams.setTeammate('Anby', 'Ben', 0)
  expect(settings()).toEqual(saved)
})

it('loads the sheet of the Bangboo, and says if it is missing', async () => {
  resetTeamSheets()
  const { database, teams } = squad()
  teams.setBangboo('Anby', 'Snap')
  const setup = readAgentSetup(database, 'Anby')!
  const { bangboo, ...withoutBangboo } = setup.squad
  await loadCalculatorSheets({ ...setup, squad: withoutBangboo })
  expect(() => calculateSetup(setup)).toThrow('Formula sheets not loaded: Snap')
  await loadCalculatorSheets(setup)
  expect(loadCalculatorSheets(setup)).toBeUndefined()
  expect(calculateSetup(setup).value).toBeGreaterThan(0)
})
