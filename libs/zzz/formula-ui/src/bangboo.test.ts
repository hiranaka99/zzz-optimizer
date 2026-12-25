import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import type { BangbooKey, CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { type FormulaRef, own } from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { expect, it } from 'vitest'
import {
  agentTag,
  bangbooEffect,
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

// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/bangboo/54015.json#L215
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

/** What a squad's Bangboo does for its first Agent. Only `roster` has stats. */
async function effectOn(
  key: BangbooKey,
  members: readonly CharacterKey[],
  {
    roster = members,
    additionalAbility = 5,
    hit,
    on = [],
  }: {
    roster?: readonly CharacterKey[]
    additionalAbility?: number
    hit?: FormulaRef
    on?: readonly CharacterKey[]
  } = {}
) {
  const database = new ZzzDatabase(1, createTestSandboxStorage(), validation)
  for (const member of roster) database.chars.getOrCreate(member)
  const { teams } = database
  const [main, ...mates] = members
  teams.getOrCreate(main)
  mates.forEach((mate, i) => teams.setTeammate(main, mate, i as 0 | 1))
  if (hit) teams.setTargetHit(main, hit)
  const value = async () => {
    const setup = readAgentSetup(database, main)!
    await loadCalculatorSheets(setup)
    const { calc, target, value } = calculateSetup(setup)
    const effect = bangbooEffect(calc, setup.squad, main, target)
    return { value: value!, effect }
  }
  const without = await value()
  expect(without.effect).toBeUndefined()
  teams.setBangboo(main, key)
  teams.setBangbooLevels(main, { additionalAbility })
  for (const member of on)
    teams.setBangbooConditional(main, member, 'knightsStar', 1)
  const { value: after, effect } = await value()
  const saved = teams.get(main)!.bangboo!.conditionals
  return { ratio: after / without.value, effect: effect!.on, saved }
}

// #775. Only who is in the squad counts, so a teammate missing in the roster
// still meets the condition.
it.each<[BangbooKey, CharacterKey[], CharacterKey[], boolean]>([
  ['Knightboo', ['Billy', 'Nicole'], ['Billy'], true],
  ['Knightboo', ['Billy', 'Anby'], ['Billy', 'Anby'], false],
  ['BiggestFan', ['Billy', 'Sunna'], ['Billy'], true],
  ['BiggestFan', ['Billy', 'Nicole'], ['Billy', 'Nicole'], false],
  ['Sleepwalkerboo', ['Sunbringer', 'Billy'], ['Sunbringer'], true],
  ['Sleepwalkerboo', ['Billy', 'Sunbringer'], ['Billy', 'Sunbringer'], false],
  ['PomPom', ['Kafka', 'Billy'], ['Kafka'], true],
  ['PomPom', ['Robin', 'Kafka'], ['Robin'], true],
  ['PomPom', ['Billy', 'Robin'], ['Billy', 'Robin'], false],
])('says whether %s does anything: %j', async (key, members, roster, on) => {
  const sheet = members[0]
  const dim = sheet === 'Sunbringer' ? 'sharpDmg' : 'standardDmg'
  const result = await effectOn(key, members, {
    roster,
    hit: { sheet, name: `${dim}Inst`, dim },
    on: key === 'Knightboo' ? members : [],
  })
  expect(result.effect).toBe(on)
  if (on) expect(result.ratio).toBeGreaterThan(1)
  else expect(result.ratio).toBe(1)
  // An unmet condition keeps the player's settings.
  expect(result.saved).toHaveLength(key === 'Knightboo' ? 2 : 0)
})

it('says that Pom-Pom changes a Vortex from Kafka’s Anomaly, but not a hit of Velina', async () => {
  const effect = (name: string, dim: string) =>
    effectOn('PomPom', ['Velina', 'Kafka'], {
      hit: { sheet: 'Velina', name, dim },
    })
  const vortex = await effect('vortexDmgInst_electric', 'anomalyDmg')
  expect(vortex.ratio).toBeCloseTo(1.02, 8)
  expect(vortex.effect).toBe(true)
  const hit = await effect('standardDmgInst', 'standardDmg')
  expect(hit).toMatchObject({ ratio: 1, effect: false })
})

it('needs two Angels of Delusion Agents for Biggest Fan at level 2, one at level 3', async () => {
  const effect = async (additionalAbility: number) =>
    (await effectOn('BiggestFan', ['Billy', 'Sunna'], { additionalAbility }))
      .effect
  expect(await effect(2)).toBe(false)
  expect(await effect(3)).toBe(true)
})

it('leaves nothing of a Bangboo that another one replaces', async () => {
  const { database, teams, result } = squad()
  database.chars.getOrCreate('Nicole')
  teams.setTeammate('Anby', 'Nicole', 1)
  const before = await result()
  teams.setBangboo('Anby', 'Snap')
  teams.setBangbooConditional('Anby', 'Anby', 'superstar', 1)
  expect((await result()).anby).toBeGreaterThan(0)
  teams.setBangboo('Anby', 'Knightboo')
  expect(await result()).toEqual(before)
  teams.setBangbooConditional('Anby', 'Anby', 'knightsStar', 1)
  const knightboo = await result()
  expect(knightboo.value).toBeGreaterThan(before.value)
  expect(knightboo.anby).toBe(0)
  teams.setBangboo('Anby', 'Sleepwalkerboo')
  expect(await result()).toEqual(before)
  teams.setBangboo('Anby', 'Knightboo')
  expect(await result()).toEqual(before)
})
