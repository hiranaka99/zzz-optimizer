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
import { loadCalculatorSheets, readAgentSetup } from '../agentCalculator'
import { resetTeamSheets } from '../teamSheets'
import { agentChanges } from './agentChanges'
import { discChanges } from './discChanges'
import {
  setupAfterChange,
  type TrialChange,
  targetsAfter,
  tryChanges,
} from './trialChanges'
import { expectSame, valueNow } from './upgradeTestUtils'
import { wengineChange } from './wengineChange'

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

// Three B-Rank rolls of these stats are worth one S-Rank roll. ZZZ 3.4, B-Rank
// (library 2000) and S-Rank (4000), by the property IDs 23203, 20103, 21103 and
// 12102:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L453-L512
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L573-L632
// A second piece of the set would add 10% ATK:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/31400.json#L4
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

// One roll of ATK (12103) in ZZZ 3.4: 6 on a B-Rank disc (library 2000), 13 on an
// A-Rank one (3000) and 19 on an S-Rank one (4000).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L453-L633
it.each([
  ['B', 9, 6],
  ['A', 12, 13],
] as const)(
  'compares an S-Rank ATK roll with the rolls of a worn %s-Rank disc',
  async (rarity, level, atk) => {
    const { database, discs } = ben()
    for (const id of Object.values(discs)) database.discs.remove(id)
    const id = equip(database, 'Ben', '1', ['atk'], { rarity, level })
    const setup = readAgentSetup(database, 'Ben')!
    const { change } = discChanges(setup.agent).rolls.find(
      ({ stat }) => stat === 'atk'
    )!
    const [withRoll] = targetsAfter(setup, [change])
    const now = await valueNow(database, 'Ben')
    database.discs.set(id, { substats: [{ key: 'atk', upgrades: 2 }] })
    const ownRoll = (await valueNow(database, 'Ben')) - now
    // The hit's damage is linear in flat ATK.
    expect((withRoll! - now) / ownRoll).toBeCloseTo(19 / atk, 6)
  }
)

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

it('leaves out a roll that no worn disc can have', () => {
  const { database, discs } = ben()
  const { rolls, leftOutRoll } = discChanges(
    readAgentSetup(database, 'Ben')!.agent
  )
  expect(rolls).toHaveLength(allDiscSubStatKeys.length)
  expect(leftOutRoll).toBeUndefined()
  // Discs whose main stats differ can have either as a substat.
  for (const slot of ['2', '4', '5', '6'] as const)
    database.discs.remove(discs[slot])
  const hpOnly = discChanges(readAgentSetup(database, 'Ben')!.agent)
  expect(hpOnly.leftOutRoll).toBe('hp')
  expect(hpOnly.rolls.map(({ stat }) => stat)).toEqual(
    allDiscSubStatKeys.filter((stat) => stat !== 'hp')
  )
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
  const changes: TrialChange[] = [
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
  // One flat DEF roll (property 13103) of an S-Rank disc is worth 15, ZZZ 3.4:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/RandPropertyLibraryTemplateTb.json#L597-L602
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

it("counts the squad's Bangboo in the current value and in every trial", async () => {
  const { database, discs } = ben()
  const { chars, teams, wengines } = database
  chars.set('Ben', { core: 3 })
  const engineId = chars.get('Ben')!.equippedWengine!
  const trial = { ...initialWengine('TusksOfFury'), level: 60 } as const
  const effect = {
    sheet: 'TusksOfFury',
    src: 'Ben',
    dst: null,
    condKey: 'interrupt_perfdodge',
    condValue: 1,
  } as const
  const tryAll = async () => {
    // Trying them out has to load the Bangboo itself.
    resetTeamSheets()
    const setup = readAgentSetup(database, 'Ben')!
    const { skills, mindscapes, phase } = agentChanges(setup.agent)
    const { rolls } = discChanges(setup.agent)
    const changes = [
      skills.find(({ skill }) => skill === 'core')!.change,
      mindscapes.at(-1)!.change,
      phase!.change,
      wengineChange(setup, 'Ben', trial),
      wengineChange(setup, 'Ben', trial, [effect]),
      rolls.find(({ stat }) => stat === 'atk')!.change,
    ]
    const results = []
    const work = tryChanges({ setup, changes }, new AbortController().signal)
    for await (const found of work) results.push(...found)
    expect(results).toHaveLength(changes.length)
    return results
  }
  const without = await tryAll()
  // Nicole is the Support Agent that Knightboo needs.
  teams.setBangboo('Ben', 'Knightboo')
  teams.setBangbooConditional('Ben', 'Ben', 'knightsStar', 1)
  const results = await tryAll()
  for (const [i, { value, current }] of results.entries()) {
    expect(current).toBeGreaterThan(without[i].current!)
    expect(value).toBeGreaterThan(without[i].value!)
  }

  expectSame(results[0].current, await valueNow(database, 'Ben'))
  const [core, mindscape, phase, engine, engineOn, roll] = results.map(
    ({ value }) => value
  )
  const character = chars.get('Ben')!
  chars.set('Ben', { core: character.core + 1 })
  expectSame(core, await valueNow(database, 'Ben'))
  chars.set('Ben', { core: character.core, mindscape: 6 })
  expectSame(mindscape, await valueNow(database, 'Ben'))
  chars.set('Ben', { mindscape: character.mindscape })
  wengines.set(engineId, { phase: 2 })
  expectSame(phase, await valueNow(database, 'Ben'))
  wengines.set(engineId, { phase: 1 })
  const { substats } = database.discs.get(discs['1'])!
  database.discs.set(discs['1'], {
    substats: substats.map(({ key, upgrades }) => ({
      key,
      upgrades: key === 'atk' ? upgrades + 1 : upgrades,
    })),
  })
  expectSame(roll, await valueNow(database, 'Ben'))
  database.discs.set(discs['1'], { substats })
  wengines.new({ ...trial, location: 'Ben' })
  expectSame(engine, await valueNow(database, 'Ben'))
  teams.setConditionals('Ben', [effect])
  expectSame(engineOn, await valueNow(database, 'Ben'))
  expect(engineOn).toBeGreaterThan(engine!)
})
