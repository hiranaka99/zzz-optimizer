import { SandboxStorage } from '@genshin-optimizer/common/database'
import type { CharacterKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  type TeamConditional,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { expect, it } from 'vitest'
import {
  type AgentSetup,
  calculateAgent,
  loadCalculatorSheets,
  readAgentSetup,
} from '../agentCalculator'
import {
  type SetupChange,
  setupAfterChange,
  targetsAfter,
} from './setupChanges'
import { wengineChange } from './wengineChange'

/** An Agent who wears a W-Engine, with a teammate and a hit as the target */
function squad(
  key: CharacterKey,
  {
    teammate = 'Nicole',
    name = 'standardDmgInst',
    dim = 'standardDmg',
  }: {
    teammate?: CharacterKey
    name?: string
    dim?: string
  } = {}
) {
  const database = new ZzzDatabase(1, new SandboxStorage(), validation)
  database.chars.getOrCreate(key)
  database.chars.getOrCreate(teammate)
  database.teams.getOrCreate(key)
  database.teams.setTeammate(key, teammate, 0)
  database.teams.setTargetHit(key, { sheet: key, name, dim })
  database.wengines.new({ ...initialWengine('SteelCushion'), location: key })
  return database
}

const valueNow = async (database: ZzzDatabase, key: CharacterKey) =>
  (await calculateAgent(database, key))!.value!

async function valueAfter(setup: AgentSetup, change: SetupChange) {
  await loadCalculatorSheets(setupAfterChange(setup, change))
  return [...targetsAfter(setup, [change])][0]
}

/** Equal apart from the rounding that another order of summation brings */
function expectSame(value: number | undefined, real: number) {
  expect(real).toBeGreaterThan(0)
  expect(value! / real).toBeCloseTo(1, 12)
}

const effect = (
  sheet: WengineKey,
  condKey: string,
  src: CharacterKey,
  condValue: number
): TeamConditional => ({ sheet, condKey, src, dst: null, condValue })

// Attack, Stun and Support W-Engines with a switch, stacks, or several of them
it.each([
  ['Billy', 'StarlightEngine', { dodgecounter_quickassist: 1 }],
  ['Billy', 'TheBrimstone', { hit_basic_dash_dodge: 8 }],
  ['Soukaku', 'WeepingCradle', { attack: 1, stacks: 6 }],
] as const)(
  'has the value of %s really wearing %s, with its effects off and on',
  async (wearer, key, values) => {
    const database = squad(wearer)
    const { wengines, teams, storage } = database
    const setup = readAgentSetup(database, wearer)!
    const before = JSON.stringify(storage.entries)
    const wengine = {
      ...initialWengine(key),
      level: 50,
      modification: 4,
      phase: 3,
    } as const
    const effects = Object.entries(values).map(([name, value]) =>
      effect(key, name, wearer, value)
    )
    const off = await valueAfter(setup, wengineChange(setup, wearer, wengine))
    const on = await valueAfter(
      setup,
      wengineChange(setup, wearer, wengine, effects)
    )
    expect(JSON.stringify(storage.entries)).toBe(before)

    wengines.new({ ...wengine, location: wearer })
    expectSame(off, await valueNow(database, wearer))
    teams.setConditionals(wearer, effects)
    expectSame(on, await valueNow(database, wearer))
    expect(on).toBeGreaterThan(off!)
  }
)

it('starts with the saved effects, and leaves those of a teammate with the same W-Engine', async () => {
  const wearer = 'Velina'
  const anomaly = { name: 'anomalyDmgInst', dim: 'anomalyDmg' }
  const database = squad(wearer, { teammate: 'Remielle', ...anomaly })
  const { teams, wengines } = database
  const joyau = initialWengine('JoyauDore')
  wengines.new({ ...joyau, location: 'Remielle' })
  const stacks = (src: CharacterKey, value: number) =>
    effect('JoyauDore', 'windExSpecialUsed', src, value)
  // Shares belong to the W-Engine, but to each squad member and not its wearer.
  const missed = effect('JoyauDore', 'buildupMissed', wearer, 0.5)
  teams.setConditionals(wearer, [stacks(wearer, 1), stacks('Remielle', 2)])
  const setup = readAgentSetup(database, wearer)!

  const saved = wengineChange(setup, wearer, joyau)
  expect(saved.conditionals).toBe(setup.squad.settings.conditionals)
  const turnedOff = wengineChange(setup, wearer, joyau, [stacks(wearer, 0)])
  expect(turnedOff.conditionals).toContainEqual(stacks('Remielle', 2))
  const changes = [
    [saved, []],
    [turnedOff, [stacks(wearer, 0)]],
    [
      wengineChange(setup, wearer, joyau, [stacks(wearer, 2), missed]),
      [stacks(wearer, 2), missed],
    ],
  ] as const
  const values = []
  for (const [change] of changes) values.push(await valueAfter(setup, change))
  expect(new Set(values).size).toBe(3)

  wengines.new({ ...joyau, location: wearer })
  for (const [i, [, updates]] of changes.entries()) {
    teams.setConditionals(wearer, updates)
    expectSame(values[i], await valueNow(database, wearer))
  }
})

it('counts only the stats of a W-Engine of another specialty, as when it is really worn', async () => {
  const database = squad('Billy')
  const setup = readAgentSetup(database, 'Billy')!
  // An Anomaly W-Engine with CRIT DMG
  const wengine = { ...initialWengine('HailstormShrine'), phase: 5 } as const
  const effects = [effect('HailstormShrine', 'exSpecialOrAnomaly', 'Billy', 2)]
  const off = await valueAfter(setup, wengineChange(setup, 'Billy', wengine))
  const on = await valueAfter(
    setup,
    wengineChange(setup, 'Billy', wengine, effects)
  )
  expect(on).toBe(off)
  database.wengines.new({ ...wengine, location: 'Billy' })
  database.teams.setConditionals('Billy', effects)
  expectSame(on, await valueNow(database, 'Billy'))
})
