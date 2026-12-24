import { SandboxStorage } from '@genshin-optimizer/common/database'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  type CharacterKey,
  type DiscMainStatKey,
  type DiscSetKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import type { FormulaRef } from '@genshin-optimizer/zzz/formula'
import { enemy, recommendedTarget } from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { act, renderHook, waitFor } from '@testing-library/react'
import { type ReactNode, Suspense } from 'react'
import { expect, it } from 'vitest'
import {
  calculateAgent,
  calculateSetup,
  loadCalculatorSheets,
  readAgentSetup,
} from './agentCalculator'
import { CharCalcProvider } from './char/CharCalcProvider'
import {
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
  useZzzCalcContext,
} from './hooks'

function newDatabase() {
  const storage = new SandboxStorage()
  return { storage, database: new ZzzDatabase(1, storage, validation) }
}

const equipWengine = (
  { wengines }: ZzzDatabase,
  location: CharacterKey,
  key: WengineKey
) => wengines.new({ ...initialWengine(key), level: 60, location })

function equipDisc(
  { discs }: ZzzDatabase,
  location: CharacterKey,
  slotKey: DiscSlotKey,
  setKey: DiscSetKey,
  mainStatKey: DiscMainStatKey = discSlotToMainStatKeys[slotKey][0]
) {
  return discs.new({
    slotKey,
    setKey,
    rarity: 'S',
    level: 15,
    mainStatKey,
    substats: [
      { key: 'crit_dmg_', upgrades: 2 },
      { key: 'pen', upgrades: 1 },
    ],
    location,
    lock: false,
    trash: false,
  })
}

/** Mounts the providers of the Optimize page for an Agent */
function pageWrapper(database: ZzzDatabase, key: CharacterKey) {
  const tag = { src: key, dst: key, preset: 'preset0' } as const
  function Agent({ children }: { children: ReactNode }) {
    const character = useCharacter(key)!
    const team = useTeam(key)!
    return (
      <CharacterContext.Provider value={character}>
        <CharCalcProvider
          character={character}
          team={team}
          wengineId={character.equippedWengine}
          discIds={character.equippedDiscs}
        >
          <ResolvedOptTargetProvider team={team}>
            {children}
          </ResolvedOptTargetProvider>
        </CharCalcProvider>
      </CharacterContext.Provider>
    )
  }
  return ({ children }: { children: ReactNode }) => (
    <DatabaseContext.Provider
      value={{ database, databases: [database], setDatabase: () => {} }}
    >
      <TagContext.Provider value={tag}>
        <Suspense fallback={null}>
          <Agent>{children}</Agent>
        </Suspense>
      </TagContext.Provider>
    </DatabaseContext.Provider>
  )
}

/** What the Optimize page shows for an Agent */
async function shownOnOptimize(database: ZzzDatabase, key: CharacterKey) {
  database.teams.getOrCreate(key)
  const { result, unmount } = renderHook(
    () => ({
      value: useEquippedOptTargetValue(),
      target: useResolvedOptTarget(),
    }),
    { wrapper: pageWrapper(database, key) }
  )
  await waitFor(() => expect(result.current).toBeTruthy())
  const { value, target } = result.current
  unmount()
  return { value, ref: target.ref, tag: target.tag }
}

/** Three Agents who share teammates, but have their own gear and settings */
function roster() {
  const { storage, database } = newDatabase()
  const { chars, teams } = database
  for (const key of ['Billy', 'Nicole', 'Yanagi', 'Anby'] as const)
    chars.getOrCreate(key)
  chars.set('Yanagi', { mindscape: 2, core: 3 })

  equipWengine(database, 'Billy', 'StarlightEngineReplica')
  for (const slot of ['1', '2', '3', '4'] as const)
    equipDisc(database, 'Billy', slot, 'PufferElectro')
  for (const slot of ['5', '6'] as const)
    equipDisc(database, 'Billy', slot, 'WoodpeckerElectro')
  equipWengine(database, 'Nicole', 'UnfetteredGameBall')
  equipDisc(database, 'Nicole', '4', 'FreedomBlues', 'anomProf')
  for (const slot of ['1', '2'] as const)
    equipDisc(database, 'Yanagi', slot, 'ThunderMetal')

  // Billy with both teammates and a target of their own
  teams.getOrCreate('Billy')
  teams.setTeammate('Billy', 'Nicole', 0)
  teams.setTeammate('Billy', 'Anby', 1)
  teams.setFrame0('Billy', {
    ref: { sheet: 'Billy', name: 'standardDmgInst', dim: 'standardDmg' },
    critMode: 'crit',
  })
  teams.set('Billy', { enemyDef: 800, enemyStunMultiplier: 175 })
  const wearer = ['Nicole', null] as const
  teams.setFrameConditional(
    'Billy',
    0,
    'UnfetteredGameBall',
    'anomaly_counter',
    ...wearer,
    1
  )
  teams.setFrameConditional('Billy', 0, 'enemy', 'isStunned', 'Billy', null, 1)
  teams.setFrameBonusStat('Billy', 0, { q: 'atk', qt: 'combat' }, 250, false)
  teams.setFrameBonusStat('Billy', 0, { q: 'dmg_', qt: 'combat' }, 90, true)
  teams.setFrameEnemyStat('Billy', 0, { q: 'resRed_' }, 15)

  // Yanagi with the recommended target against another enemy
  teams.getOrCreate('Yanagi')
  teams.setTeammate('Yanagi', 'Nicole', 0)
  teams.set('Yanagi', { enemyDef: 600 })
  teams.setFrameConditional(
    'Yanagi',
    0,
    'anomaly',
    'anomTimePassed',
    'Yanagi',
    null,
    3
  )
  teams.setFrameBonusStat(
    'Yanagi',
    0,
    { q: 'dmg_', qt: 'combat', attribute: 'electric' },
    20,
    false
  )
  teams.setFrameEnemyStat('Yanagi', 0, { q: 'res_', attribute: 'electric' }, 20)

  // Nicole alone, with another hit mode
  teams.getOrCreate('Nicole')
  teams.setFrame0('Nicole', {
    ref: { sheet: 'Nicole', name: 'standardDmgInst', dim: 'standardDmg' },
    critMode: 'nonCrit',
  })
  return { storage, database }
}

it('gives every Agent the target and the value that Optimize shows', async () => {
  const { database } = roster()
  const values = new Set<number>()
  for (const key of ['Billy', 'Yanagi', 'Nicole'] as const) {
    const calculated = (await calculateAgent(database, key))!
    const shown = await shownOnOptimize(database, key)
    expect(calculated.value).toBeGreaterThan(0)
    expect(calculated.value).toBe(shown.value)
    expect(calculated.target.ref).toEqual(shown.ref)
    expect(calculated.target.tag).toEqual(shown.tag)
    values.add(calculated.value!)
  }
  expect(values.size).toBe(3)
})

it('recommends a target to an Agent without a saved squad and saves nothing', async () => {
  const { storage, database } = newDatabase()
  database.chars.getOrCreate('Miyabi')
  equipWengine(database, 'Miyabi', 'HailstormShrine')
  const before = Object.fromEntries(storage.entries)
  const { target, value, calc } = (await calculateAgent(database, 'Miyabi'))!
  expect(target.recommended).toBe(true)
  expect(target.ref).toEqual(recommendedTarget('Miyabi'))
  expect(value).toBeGreaterThan(0)
  expect(calc.compute(enemy.common.def).val).toBe(953)
  expect(Object.fromEntries(storage.entries)).toEqual(before)
  expect(database.teams.keys).toEqual([])
  expect((await shownOnOptimize(database, 'Miyabi')).value).toBe(value)
})

it('has no value for a target that the build can’t calculate', async () => {
  const { database } = newDatabase()
  database.chars.getOrCreate('Velina')
  database.chars.getOrCreate('Anby')
  database.teams.getOrCreate('Velina')
  database.teams.setTeammate('Velina', 'Anby', 0)
  const ref = { sheet: 'Velina', name: 'windAbloomDmg', dim: 'derivedDmg' }
  database.teams.setFrame0('Velina', { ref: ref as FormulaRef })
  const { target, value } = (await calculateAgent(database, 'Velina'))!
  expect(target.ref).toEqual(ref)
  expect(target.recommended).toBe(false)
  expect(target.tag).toBeUndefined()
  expect(value).toBeUndefined()
})

// The page saves the source that replaces the combined Abloom hit.
it('moves a target on the old combined Abloom hit without saving it', async () => {
  const { storage, database } = newDatabase()
  database.chars.getOrCreate('Anby')
  database.chars.getOrCreate('Phoenix')
  storage.set('zzz_team_Anby', {
    teammates: [{ characterKey: 'Anby' }, { characterKey: 'Phoenix' }],
    frames: [
      {
        ref: { sheet: 'Anby', name: 'abloomDmgInst', dim: 'anomalyDmg' },
        conditionals: [
          {
            sheet: 'Phoenix',
            src: 'Phoenix',
            dst: null,
            condKey: 'basicAbloom',
            condValue: 1,
          },
        ],
      },
    ],
  })
  const saved = new ZzzDatabase(1, storage, validation)
  const team = saved.teams.get('Anby')
  const before = Object.fromEntries(storage.entries)
  const { target, value } = (await calculateAgent(saved, 'Anby'))!
  expect(target.ref).toEqual({
    sheet: 'Phoenix',
    name: 'basicAbloomDmg',
    dim: 'anomalyDmg',
  })
  expect(value).toBeGreaterThan(0)
  expect(saved.teams.get('Anby')).toBe(team)
  expect(Object.fromEntries(storage.entries)).toEqual(before)
  const shown = await shownOnOptimize(saved, 'Anby')
  expect(shown.value).toBe(value)
  expect(shown.ref).toEqual(target.ref)
})

it('has nothing for an Agent who isn’t in the roster', async () => {
  expect(await calculateAgent(newDatabase().database, 'Miyabi')).toBeUndefined()
})

it('waits for every sheet, also of a teammate who joins during the load', async () => {
  const { database } = newDatabase()
  const { chars, teams } = database
  chars.getOrCreate('Ellen')
  chars.getOrCreate('Lycaon')
  chars.getOrCreate('Soukaku')
  equipWengine(database, 'Lycaon', 'TheRestrained')
  teams.getOrCreate('Ellen')
  teams.setTeammate('Ellen', 'Lycaon', 0)
  const setup = readAgentSetup(database, 'Ellen')!
  // None of them has been loaded by another test
  expect(() => calculateSetup(setup)).toThrow(
    'Formula sheets not loaded: Ellen, Lycaon, TheRestrained'
  )
  const calculating = calculateAgent(database, 'Ellen')
  teams.setTeammate('Ellen', 'Soukaku', 1)
  equipWengine(database, 'Soukaku', 'BashfulDemon')
  const { value } = (await calculating)!
  expect(value).toBeGreaterThan(0)
  expect(value).toBe((await shownOnOptimize(database, 'Ellen')).value)
})

it('calculates with gear and skills that aren’t saved', async () => {
  const { database } = roster()
  const setup = readAgentSetup(database, 'Billy')!
  const { character, discs } = setup.agent
  const preview = {
    ...setup,
    agent: {
      character: { ...character, basic: 5 },
      wengine: { ...initialWengine('SteelCushion'), level: 60 },
      discs: discs.slice(1),
    },
  }
  await loadCalculatorSheets(preview)
  const { value } = calculateSetup(preview)
  expect(value).toBeGreaterThan(0)
  expect(value).not.toBe((await calculateAgent(database, 'Billy'))!.value)
  // The same as after saving them
  database.chars.set('Billy', { basic: 5 })
  equipWengine(database, 'Billy', 'SteelCushion')
  database.discs.set(database.chars.get('Billy')!.equippedDiscs['1']!, {
    location: '',
  })
  expect((await shownOnOptimize(database, 'Billy')).value).toBe(value)
})

it('refuses squads whose saved rows were never checked', async () => {
  const { storage } = roster()
  await expect(
    calculateAgent(new ZzzDatabase(1, storage), 'Billy')
  ).rejects.toThrow('ValidatedTeams')
})

it('keeps the calculator when a disc or W-Engine is locked', async () => {
  const { database } = roster()
  const { chars, discs, wengines } = database
  await calculateAgent(database, 'Billy')
  const { result } = renderHook(useZzzCalcContext, {
    wrapper: pageWrapper(database, 'Billy'),
  })
  await waitFor(() => expect(result.current).toBeTruthy())
  const calc = result.current
  for (const wearer of ['Billy', 'Nicole'] as const) {
    const { equippedDiscs, equippedWengine } = chars.get(wearer)!
    for (const lock of [true, false]) {
      act(() => {
        discs.set(equippedDiscs['4']!, { lock })
        wengines.set(equippedWengine!, { lock })
      })
      expect(discs.get(equippedDiscs['4'])!.lock).toBe(lock)
      expect(result.current === calc).toBe(true)
    }
  }
  act(() => {
    discs.set(chars.get('Nicole')!.equippedDiscs['4']!, { level: 12 })
  })
  expect(result.current === calc).toBe(false)
})
