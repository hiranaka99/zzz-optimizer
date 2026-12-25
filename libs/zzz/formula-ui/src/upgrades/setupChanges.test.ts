import { SandboxStorage } from '@genshin-optimizer/common/database'
import {
  allDiscSubStatKeys,
  type CharacterKey,
  type DiscSlotKey,
  type DiscSubStatKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  type ICachedDisc,
  initialWengine,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import type { FormulaRef } from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { expect, it } from 'vitest'
import {
  calculateAgent,
  loadCalculatorSheets,
  readAgentSetup,
} from '../agentCalculator'
import { discChanges } from './discChanges'
import {
  type SetupChange,
  setupAfterChange,
  targetsAfter,
} from './setupChanges'

const newDatabase = () => new ZzzDatabase(1, new SandboxStorage(), validation)

const equip = (
  { discs }: ZzzDatabase,
  location: CharacterKey,
  slotKey: DiscSlotKey,
  substats: DiscSubStatKey[],
  change: Partial<ICachedDisc> = {}
) =>
  discs.new({
    slotKey,
    setKey: 'SwingJazz',
    rarity: 'S',
    level: 15,
    mainStatKey: discSlotToMainStatKeys[slotKey][0],
    substats: substats.map((key) => ({ key, upgrades: 1 })),
    location,
    lock: false,
    trash: false,
    ...change,
  })

const benHit: FormulaRef = {
  sheet: 'Ben',
  name: 'standardDmgInst',
  dim: 'standardDmg',
}

/** Ben, whose initial DEF adds to his initial ATK, with every substat */
function ben(target: FormulaRef = benHit) {
  const database = newDatabase()
  database.chars.getOrCreate('Ben')
  database.chars.getOrCreate('Nicole')
  database.teams.getOrCreate('Ben')
  database.teams.setTeammate('Ben', 'Nicole', 0)
  database.teams.setTargetHit('Ben', target)
  database.wengines.new({
    ...initialWengine('SteelCushion'),
    level: 60,
    location: 'Ben',
  })
  const discs = {
    '1': equip(database, 'Ben', '1', ['atk', 'def', 'hp_', 'atk_']),
    '2': equip(database, 'Ben', '2', ['hp', 'def_', 'pen', 'crit_']),
    '4': equip(database, 'Ben', '4', ['crit_dmg_', 'anomProf'], {
      mainStatKey: 'crit_',
      level: 9,
    }),
    '5': equip(database, 'Ben', '5', ['atk', 'def_'], {
      rarity: 'A',
      level: 6,
    }),
    '6': equip(database, 'Ben', '6', ['crit_', 'pen']),
  }
  return { database, discs }
}

const valueNow = async (database: ZzzDatabase, key: CharacterKey) =>
  (await calculateAgent(database, key))!.value!

/** Equal apart from the rounding that another order of summation brings */
function expectSame(value: number | undefined, real: number) {
  expect(real).toBeGreaterThan(0)
  expect(value! / real).toBeCloseTo(1, 12)
}

it('gives each substat the value of one more roll on an equipped S-Rank disc', async () => {
  const { database } = ben()
  const now = await valueNow(database, 'Ben')
  const setup = readAgentSetup(database, 'Ben')!
  const { rolls } = discChanges(setup.agent)
  expect(rolls.map(({ stat }) => stat)).toEqual(allDiscSubStatKeys)
  const values = [
    ...targetsAfter(
      setup,
      rolls.map(({ change }) => change)
    ),
  ]
  const helps: DiscSubStatKey[] = []
  for (const [i, { stat }] of rolls.entries()) {
    const disc = database.discs.values.find(
      ({ rarity, substats }) =>
        rarity === 'S' && substats.some(({ key }) => key === stat)
    )!
    database.discs.set(disc.id, {
      substats: disc.substats.map(({ key, upgrades }) => ({
        key,
        upgrades: key === stat ? upgrades + 1 : upgrades,
      })),
    })
    expectSame(values[i], await valueNow(database, 'Ben'))
    database.discs.set(disc.id, { substats: disc.substats })
    if (values[i]! > now * (1 + 1e-9)) helps.push(stat)
  }
  // DEF only helps through his initial stats.
  expect(helps).toEqual([
    'atk',
    'def',
    'atk_',
    'def_',
    'pen',
    'crit_',
    'crit_dmg_',
  ])
})

// Three B-Rank rolls of these stats are worth one S-Rank roll. A second piece of
// the set would add 10% ATK.
it('gives a roll its S-Rank value on a B-Rank disc, whose own stats and set stay', async () => {
  const { database, discs } = ben()
  for (const id of Object.values(discs)) database.discs.remove(id)
  const stats = ['pen', 'crit_', 'crit_dmg_', 'atk_'] as const
  const id = equip(database, 'Ben', '1', [...stats], {
    rarity: 'B',
    level: 9,
    setKey: 'HormonePunk',
  })
  const setup = readAgentSetup(database, 'Ben')!
  const { rolls } = discChanges(setup.agent)
  const now = await valueNow(database, 'Ben')
  for (const stat of stats) {
    const { change } = rolls.find((roll) => roll.stat === stat)!
    const [value] = targetsAfter(setup, [change])
    database.discs.set(id, {
      substats: stats.map((key) => ({ key, upgrades: key === stat ? 4 : 1 })),
    })
    expect(database.discs.get(id)!.substats).toContainEqual({
      key: stat,
      upgrades: 4,
    })
    expectSame(value, await valueNow(database, 'Ben'))
    expect(value).toBeGreaterThan(now)
  }
})

it('replaces each main stat in slots 4, 5 and 6 at the same level and rank', async () => {
  const { database, discs } = ben()
  const setup = readAgentSetup(database, 'Ben')!
  const { mainStats } = discChanges(setup.agent)
  expect(
    mainStats.map(({ disc, changes, leftOut }) => ({
      slot: disc.slotKey,
      stats: changes.map(({ stat }) => stat),
      leftOut,
    }))
  ).toEqual([
    {
      slot: '4',
      stats: ['hp_', 'atk_', 'def_'],
      leftOut: ['crit_dmg_', 'anomProf'],
    },
    {
      slot: '5',
      stats: [
        'atk_',
        'pen_',
        'electric_dmg_',
        'fire_dmg_',
        'ice_dmg_',
        'physical_dmg_',
        'ether_dmg_',
        'wind_dmg_',
      ],
      leftOut: ['def_'],
    },
    {
      slot: '6',
      stats: ['atk_', 'def_', 'anomMas_', 'impact_', 'enerRegen_'],
      leftOut: [],
    },
  ])
  const now = await valueNow(database, 'Ben')
  const better: string[] = []
  for (const { disc, changes } of mainStats) {
    const id = discs[disc.slotKey as '4' | '5' | '6']
    const values = targetsAfter(
      setup,
      changes.map(({ change }) => change)
    )
    for (const { stat } of changes) {
      const { value } = values.next()
      database.discs.set(id, { mainStatKey: stat })
      expect(database.discs.get(id)!.mainStatKey).toBe(stat)
      expectSame(value!, await valueNow(database, 'Ben'))
      if (value! > now * (1 + 1e-9)) better.push(`${disc.slotKey} ${stat}`)
    }
    database.discs.set(id, { mainStatKey: disc.mainStatKey })
  }
  // His hits deal Fire DMG, and his initial DEF adds to his initial ATK.
  expect(better).toEqual(expect.arrayContaining(['5 fire_dmg_', '6 def_']))
  expect(better).not.toContain('5 ice_dmg_')
})

it('has no disc changes without a disc', () => {
  const { database, discs } = ben()
  for (const id of Object.values(discs)) database.discs.remove(id)
  expect(discChanges(readAgentSetup(database, 'Ben')!.agent)).toEqual({
    rolls: [],
    mainStats: [],
  })
})

it('replaces a record, a W-Engine and conditionals, also for a teammate', async () => {
  const { database } = ben()
  const { chars, teams, wengines, storage } = database
  const setup = readAgentSetup(database, 'Ben')!
  const before = JSON.stringify(storage.entries)
  const gameBall = {
    ...initialWengine('UnfetteredGameBall'),
    level: 60,
    phase: 5,
  } as const
  const { conditionals } = setup.squad.settings
  const row = {
    sheet: 'UnfetteredGameBall',
    src: 'Nicole',
    dst: null,
    condKey: 'anomaly_counter',
    condValue: 1,
  } as const
  const changes: SetupChange[] = [
    {
      member: 'Ben',
      build: { character: { ...setup.agent.character, basic: 9, core: 3 } },
    },
    { member: 'Ben', build: { wengine: undefined } },
    { member: 'Nicole', build: { wengine: gameBall } },
    {
      member: 'Nicole',
      build: { wengine: gameBall },
      conditionals: [...conditionals, row],
    },
  ]
  await Promise.all(
    changes.map((change) =>
      loadCalculatorSheets(setupAfterChange(setup, change))
    )
  )
  const [levels, noEngine, engineOff, engineOn] = targetsAfter(setup, changes)
  expect(JSON.stringify(storage.entries)).toBe(before)

  const { basic, core, equippedWengine } = chars.get('Ben')!
  chars.set('Ben', { basic: 9, core: 3 })
  expectSame(levels, await valueNow(database, 'Ben'))
  chars.set('Ben', { basic, core })
  wengines.set(equippedWengine!, { location: '' })
  expectSame(noEngine, await valueNow(database, 'Ben'))
  wengines.set(equippedWengine!, { location: 'Ben' })
  wengines.new({ ...gameBall, location: 'Nicole' })
  expectSame(engineOff, await valueNow(database, 'Ben'))
  teams.setConditional('Ben', row.sheet, row.condKey, row.src, row.dst, 1)
  expectSame(engineOn, await valueNow(database, 'Ben'))
  expect(engineOn).toBeGreaterThan(engineOff!)
})

it('works for a stat and for a total of several hits', async () => {
  const { database } = ben({ sheet: 'stat', name: 'def', dim: 'final' })
  const rollValues = () => {
    const setup = readAgentSetup(database, 'Ben')!
    const { rolls } = discChanges(setup.agent)
    return rolls.map(
      ({ change }) => [...targetsAfter(setup, [change])][0] as number
    )
  }
  const now = await valueNow(database, 'Ben')
  const gains = rollValues().map((value) => value - now)
  // One flat DEF roll of an S-Rank disc is worth 15.
  expect(gains[allDiscSubStatKeys.indexOf('def')]).toBeCloseTo(15, 9)
  expect(gains[allDiscSubStatKeys.indexOf('def_')]).toBeGreaterThan(1)
  expect(gains.filter((gain) => Math.abs(gain) > 1e-9)).toHaveLength(2)

  const anomaly = { ...benHit, name: 'anomalyDmgInst', dim: 'anomalyDmg' }
  const each = [benHit, anomaly].map((ref) => {
    database.teams.setTargetHits('Ben', [{ ref, count: 1 }])
    return rollValues()
  })
  database.teams.setTargetHits('Ben', [
    { ref: benHit, count: 3 },
    { ref: anomaly, count: 0.5 },
  ])
  for (const [i, value] of rollValues().entries())
    expectSame(value, 3 * each[0][i] + 0.5 * each[1][i])
})
