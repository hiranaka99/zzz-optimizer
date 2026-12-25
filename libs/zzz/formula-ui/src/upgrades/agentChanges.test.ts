import { SandboxStorage } from '@genshin-optimizer/common/database'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { expect, it } from 'vitest'
import { calculateAgent, readAgentSetup } from '../agentCalculator'
import { agentChanges } from './agentChanges'
import { targetsAfter } from './setupChanges'

/** A database with one Agent, whose target adds up these hits of theirs */
function squadOf(key: CharacterKey, ...hits: string[]) {
  const database = new ZzzDatabase(1, new SandboxStorage(), validation)
  database.chars.getOrCreate(key)
  database.teams.getOrCreate(key)
  database.teams.setTargetHits(
    key,
    hits.map((name) => ({
      ref: { sheet: key, name, dim: 'standardDmg' },
      count: 1,
    }))
  )
  return database
}

const valueNow = async (database: ZzzDatabase, key: CharacterKey) =>
  (await calculateAgent(database, key))!.value!

/** One hit of each skill */
const anbyHits = [
  'BasicAttackTurboVolt_0',
  'DashAttackTaserBlast_0',
  'SpecialAttackForkLightning_0',
  'ChainAttackElectroEngine_0',
  'AssistFollowUpLightningWhirl_0',
]

/** Equal apart from the rounding that another order of summation brings */
function expectSame(value: number | undefined, real: number) {
  expect(real).toBeGreaterThan(0)
  expect(value! / real).toBeCloseTo(1, 12)
}

it('raises each skill and the Core Skill by one level', async () => {
  const database = squadOf('Anby', ...anbyHits)
  database.chars.set('Anby', { basic: 3, special: 11, core: 5 })
  const now = await valueNow(database, 'Anby')
  const setup = readAgentSetup(database, 'Anby')!
  const { skills } = agentChanges(setup.agent)
  expect(skills.map(({ skill, level }) => [skill, level])).toEqual([
    ['basic', 4],
    ['dodge', 2],
    ['assist', 2],
    ['special', 12],
    ['chain', 2],
    ['core', 6],
  ])
  const values = [
    ...targetsAfter(
      setup,
      skills.map(({ change }) => change)
    ),
  ]
  for (const [i, { skill, level }] of skills.entries()) {
    const before = database.chars.get('Anby')![skill]
    database.chars.set('Anby', { [skill]: level })
    expect(database.chars.get('Anby')![skill]).toBe(level)
    expectSame(values[i], await valueNow(database, 'Anby'))
    // The last Core Skill level raises her Base ATK.
    expect(values[i]).toBeGreaterThan(now)
    database.chars.set('Anby', { [skill]: before })
  }
})

it("leaves out a skill at the highest level for the Agent's level", async () => {
  const database = squadOf('Anby', ...anbyHits)
  const { chars } = database
  const maxed = {
    basic: 12,
    dodge: 12,
    assist: 12,
    special: 12,
    chain: 12,
    core: 6,
  }
  const levels = () =>
    agentChanges(readAgentSetup(database, 'Anby')!.agent).skills.map(
      ({ skill, level }) => `${skill} ${level}`
    )
  chars.set('Anby', { ...maxed, chain: 11 })
  expect(levels()).toEqual(['chain 12'])
  // Lowering the Agent's level lowers the skills to what it allows.
  for (const level of [59, 50, 40, 30, 20, 10, 1]) {
    chars.set('Anby', { ...maxed, level })
    expect(levels()).toEqual([])
  }
  // Each level that is offered is one that the database keeps.
  chars.set('Anby', { ...maxed, level: 20 })
  expect(chars.get('Anby')).toMatchObject({ basic: 3, core: 1 })
  chars.set('Anby', { basic: 2, core: 0 })
  expect(levels()).toEqual(['basic 3', 'core 1'])
})

/** The rows from the Agent's Mindscape on, and what they make of the target */
function mindscapeRows(database: ZzzDatabase, key: CharacterKey) {
  const setup = readAgentSetup(database, key)!
  const { mindscapes } = agentChanges(setup.agent)
  const values = [
    ...targetsAfter(
      setup,
      mindscapes.map(({ change }) => change)
    ),
  ]
  return mindscapes.map(({ mindscape }, i) => ({ mindscape, value: values[i] }))
}

// Their recommended targets, with what each Mindscape does by default: Remielle
// has Special Voidflares from Mindscape 1 on without any setting.
it.each(['Anby', 'ZhuYuan', 'Remielle', 'Pyrois', 'Sunbringer'] as const)(
  'goes from the current Mindscape of %s to each further one',
  async (key) => {
    const database = squadOf(key)
    await calculateAgent(database, key) // loads the sheets
    for (const current of [0, 2]) {
      database.chars.set(key, { mindscape: current })
      const rows = mindscapeRows(database, key)
      expect(rows.map(({ mindscape }) => mindscape)).toEqual(
        [1, 2, 3, 4, 5, 6].slice(current)
      )
      for (const { mindscape, value } of rows) {
        database.chars.set(key, { mindscape })
        expectSame(value, await valueNow(database, key))
      }
    }
    database.chars.set(key, { mindscape: 6 })
    expect(mindscapeRows(database, key)).toEqual([])
  }
)

it('includes the skill levels and the active effects of a Mindscape', async () => {
  const database = squadOf('Anby', 'BasicAttackThunderbolt_0')
  // Saved in the squad, but without an effect until Mindscape 6
  database.teams.setConditional(
    'Anby',
    'Anby',
    'm6ChargeConsumed',
    'Anby',
    null,
    1
  )
  const now = await valueNow(database, 'Anby')
  const [m1, m2, m3, m4, m5, m6] = mindscapeRows(database, 'Anby').map(
    ({ value }) => value!
  )
  expectSame(m1, now)
  expectSame(m2, now)
  expectSame(m4, m3)
  // Mindscapes 3 and 5 each add 2 levels to every skill.
  database.chars.set('Anby', { basic: 3 })
  expectSame(m3, await valueNow(database, 'Anby'))
  database.chars.set('Anby', { basic: 5 })
  expectSame(m5, await valueNow(database, 'Anby'))
  expect(m6).toBeGreaterThan(m5)
})

it('raises the phase of the equipped W-Engine by one', async () => {
  const database = squadOf('Anby', 'BasicAttackThunderbolt_0')
  const { wengines } = database
  const phases = () =>
    agentChanges(readAgentSetup(database, 'Anby')!.agent).phases
  expect(phases()).toEqual([])
  const id = wengines.new({
    ...initialWengine('SteamOven'),
    level: 60,
    phase: 4,
    location: 'Anby',
  })
  database.teams.setTargetHit('Anby', {
    sheet: 'stat',
    name: 'impact',
    dim: 'final',
  })
  database.teams.setConditional('Anby', 'SteamOven', 'stacks', 'Anby', null, 8)
  const now = await valueNow(database, 'Anby')
  const [{ phase, change }, ...others] = phases()
  expect(phase).toBe(5)
  expect(others).toEqual([])
  const [value] = targetsAfter(readAgentSetup(database, 'Anby')!, [change])
  expect(value).toBeGreaterThan(now)
  wengines.set(id, { phase: 5 })
  expectSame(value, await valueNow(database, 'Anby'))
  expect(phases()).toEqual([])
})
