import { SandboxStorage } from '@genshin-optimizer/common/database'
import { objKeyMap } from '@genshin-optimizer/common/util'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscMainStatKey,
  type DiscSetKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  initialWengine,
  type TargetHit,
  ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  CharacterContext,
  DatabaseContext,
  useCharacter,
  useTeam,
} from '@genshin-optimizer/zzz/db-ui'
import type { FormulaRef } from '@genshin-optimizer/zzz/formula'
import {
  enemy,
  nextMember,
  own,
  prevMember,
  Read,
  recommendedTarget,
  remielleFluxAttribute,
} from '@genshin-optimizer/zzz/formula'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { findUpgrades } from '@genshin-optimizer/zzz/solver'
import { act, renderHook, waitFor } from '@testing-library/react'
import { type ReactNode, Suspense } from 'react'
import { describe, expect, it } from 'vitest'
import {
  calculateAgent,
  calculateSetup,
  hitFrames,
  loadCalculatorSheets,
  readAgentSetup,
  targetFrames,
} from './agentCalculator'
import {
  BuildCalcProvider,
  CharCalcMockCountProvider,
  CharCalcProvider,
} from './char/CharCalcProvider'
import {
  BuildOptTargetProvider,
  ResolvedOptTargetProvider,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
  useSetupOwner,
  useZzzCalcContext,
} from './hooks'

const EMPTY_DISC_IDS = objKeyMap(allDiscSlotKeys, () => undefined)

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

/**
 * Mounts the providers of the Optimize page for an Agent
 * @param owner Whose squad and target it uses
 */
function pageWrapper(
  database: ZzzDatabase,
  key: CharacterKey,
  owner: CharacterKey = key
) {
  const tag = { src: key, dst: key, preset: 'preset0' } as const
  function Agent({ children }: { children: ReactNode }) {
    const character = useCharacter(key)!
    const team = useTeam(owner)!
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
  teams.setTargetHit('Billy', {
    sheet: 'Billy',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  teams.setTargetSettings('Billy', { critMode: 'crit' })
  teams.set('Billy', { enemyDef: 800, enemyStunMultiplier: 175 })
  const wearer = ['Nicole', null] as const
  teams.setConditional(
    'Billy',
    'UnfetteredGameBall',
    'anomaly_counter',
    ...wearer,
    1
  )
  teams.setConditional('Billy', 'enemy', 'isStunned', 'Billy', null, 1)
  teams.setBonusStat('Billy', { q: 'atk', qt: 'combat' }, 250, false)
  teams.setBonusStat('Billy', { q: 'dmg_', qt: 'combat' }, 90, true)
  teams.setEnemyStat('Billy', { q: 'resRed_' }, 15)

  // Yanagi with the recommended target against another enemy
  teams.getOrCreate('Yanagi')
  teams.setTeammate('Yanagi', 'Nicole', 0)
  teams.set('Yanagi', { enemyDef: 600 })
  teams.setConditional('Yanagi', 'anomaly', 'anomTimePassed', 'Yanagi', null, 3)
  teams.setBonusStat(
    'Yanagi',
    { q: 'dmg_', qt: 'combat', attribute: 'electric' },
    20,
    false
  )
  teams.setEnemyStat('Yanagi', { q: 'res_', attribute: 'electric' }, 20)

  // Nicole alone, with another hit mode
  teams.getOrCreate('Nicole')
  teams.setTargetHit('Nicole', {
    sheet: 'Nicole',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  teams.setTargetSettings('Nicole', { critMode: 'nonCrit' })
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
  database.teams.setTargetHit('Velina', ref as FormulaRef)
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

describe('a target with several hits', () => {
  const chosen = {
    sheet: 'Velina',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  }
  // Not available in this squad
  const windAbloom = {
    sheet: 'Velina',
    name: 'windAbloomDmg',
    dim: 'derivedDmg',
  }
  const resistance = (value: number) => ({
    enemyStats: [{ tag: { q: 'resRed_' }, value }],
  })
  function open(key: CharacterKey, teammate: CharacterKey, frames: object[]) {
    const { storage, database } = newDatabase()
    database.chars.getOrCreate(key)
    database.chars.getOrCreate(teammate)
    storage.set(`zzz_team_${key}`, {
      teammates: [{ characterKey: key }, { characterKey: teammate }],
      frames,
    })
    return { storage, database: new ZzzDatabase(1, storage, validation) }
  }

  it('says for each one whether the squad has it, with the first entry’s settings', async () => {
    const first = {
      ref: chosen,
      multiplier: 3,
      critMode: 'crit',
      ...resistance(20),
    }
    const { database } = open('Velina', 'Anby', [
      first,
      { ref: windAbloom, critMode: 'nonCrit', ...resistance(70) },
    ])
    const several = (await calculateAgent(database, 'Velina'))!
    expect(several.target).toMatchObject({
      ref: chosen,
      recommended: false,
      hits: [
        { ref: chosen, count: 3, available: true, tag: several.target.tag },
        { ref: windAbloom, count: 1, available: false, tag: undefined },
      ],
    })
    // The hit that the squad doesn't have adds nothing.
    const single = open('Velina', 'Anby', [first]).database
    const one = (await calculateAgent(single, 'Velina'))!
    expect(one.target.hits).toHaveLength(1)
    expect(one.value).toBeGreaterThan(0)
    expect(several.value).toBe(3 * one.value!)
    expect(await shownOnOptimize(database, 'Velina')).toEqual({
      ...(await shownOnOptimize(single, 'Velina')),
      value: several.value,
    })
  })

  const hit = (sheet: string, name: string, dim = 'standardDmg') => ({
    ref: { sheet, name, dim } as FormulaRef,
  })
  const basic = hit('Billy', 'BasicAttackFullFirepower_0')
  const ultimate = hit('Billy', 'UltimateStarlightShineBright_0')
  const anomaly = hit('Billy', 'anomalyDmgInst', 'anomalyDmg')
  const cannon = hit('CannonRotor', 'damage')
  type Hits = TargetHit[]
  const calculate = async (database: ZzzDatabase, hits: Hits) => {
    expect(database.teams.setTargetHits('Billy', hits)).toBe(true)
    return (await calculateAgent(database, 'Billy'))!
  }

  it('adds up its hits by their counts, in any order', async () => {
    const { database } = roster()
    const hits = [
      { ...basic, count: 20 },
      { ...ultimate, count: 1.5 },
      { ...anomaly, count: 0.3 },
    ]
    let sum = 0
    for (const { ref, count } of hits) {
      const { value } = await calculate(database, [{ ref, count }])
      // The count of a single hit changes nothing.
      expect((await calculate(database, [{ ref, count: 1 }])).value).toBe(value)
      sum += count * value!
    }
    const { value } = await calculate(database, hits)
    expect(value! / sum).toBeCloseTo(1, 12)
    expect((await shownOnOptimize(database, 'Billy')).value).toBe(value)
    const [a, b, c] = hits
    for (const order of [
      [c, b, a],
      [b, a, c],
    ])
      expect((await calculate(database, order)).value).toBe(value)
  })

  describe('for a Stunned enemy and for one that isn’t', () => {
    const state = (database: ZzzDatabase, key: CharacterKey, on: boolean) =>
      database.teams.setConditional(key, 'enemy', 'isStunned', key, null, +on)
    // Hugo's Totalize, Corin's DMG and Nekomata's CRIT DMG depend on it
    // themselves. Trigger, a teammate and a disc set change it for others.
    it.each<[CharacterKey, CharacterKey, FormulaRef[]]>([
      [
        'Hugo',
        'Trigger',
        [
          hit('Hugo', 'EXSpecialAttackSoulHunterPunishment_0').ref,
          hit('Hugo', 'anomalyDmgInst', 'anomalyDmg').ref,
        ],
      ],
      [
        'Corin',
        'Rina',
        [
          hit('Corin', 'BasicAttackWipeout_0').ref,
          hit('Corin', 'anomalyDmgInst', 'anomalyDmg').ref,
        ],
      ],
      [
        'Nekomata',
        'Trigger',
        [
          hit('Nekomata', 'standardDmgInst').ref,
          hit('Nekomata', 'anomalyDmgInst', 'anomalyDmg').ref,
        ],
      ],
    ])(
      'adds up what each hit of %s deals alone in its state',
      async (key, teammate, refs) => {
        const { database } = newDatabase()
        const { chars, teams } = database
        for (const agent of [key, teammate]) {
          chars.getOrCreate(agent)
          chars.set(agent, { level: 60, core: 6, mindscape: 6 })
          for (const slot of ['1', '2', '3', '4'] as const)
            equipDisc(database, agent, slot, 'ShiningAria')
        }
        teams.getOrCreate(key)
        teams.setTeammate(key, teammate, 0)
        teams.set(key, { enemyStunMultiplier: 175 })
        teams.setEnemyStat(key, { q: 'resRed_' }, 15)
        const alone = async (ref: FormulaRef, stunned: boolean) => {
          state(database, key, stunned)
          teams.setTargetHits(key, [{ ref, count: 1 }])
          return (await calculateAgent(database, key))!.value!
        }
        const hits = refs.flatMap((ref, i) => [
          { ref, count: 2 + i, stunned: true },
          { ref, count: 0.5 + i, stunned: false },
        ])
        const values: number[] = []
        for (const { ref, stunned } of hits)
          values.push(await alone(ref, stunned))
        for (const i of [0, 2]) expect(values[i]).toBeGreaterThan(values[i + 1])
        const sum = hits.reduce(
          (sum, { count }, i) => sum + count * values[i],
          0
        )

        const totals = new Set<number | undefined>()
        for (const order of [hits, [...hits].reverse()]) {
          expect(teams.setTargetHits(key, order)).toBe(true)
          const { calc, target, value } = (await calculateAgent(database, key))!
          // Each one alone, also through what the solver gets
          expect(
            target.hits.map(({ calcRead }) => calc.compute(calcRead!).val)
          ).toEqual(order.map((hit) => values[hits.indexOf(hit)]))
          const score = targetFrames(target)!.map(
            ({ tag, multiplier, preset = 'preset0' }) =>
              multiplier *
              calc.compute(new Read(tag, undefined).with('preset', preset)).val
          )
          expect(score.reduce((sum, value) => sum + value)).toBe(value)
          expect(value! / sum).toBeCloseTo(1, 12)
          expect((await shownOnOptimize(database, key)).value).toBe(value)
          totals.add(value)
        }
        // The first hit decides about the shared settings, but not about the total.
        expect(totals.size).toBe(1)
      }
    )

    it('needs a second preset only while the hits differ', async () => {
      const { database } = roster()
      const { teams } = database
      const setup = () => readAgentSetup(database, 'Billy')!
      const both = [basic, ultimate].map((hit) => ({ ...hit, count: 2 }))
      for (const hits of [both.slice(0, 1), both]) {
        const { target } = await calculate(database, hits)
        expect(setup().squad).not.toHaveProperty('bothStates')
        for (const frame of targetFrames(target)!)
          expect(frame).not.toHaveProperty('preset')
      }
      const mixed = await calculate(database, [
        both[0],
        { ...both[1], stunned: false },
      ])
      expect(setup().squad.bothStates).toBe(true)
      expect(mixed.target.hits.map(({ preset }) => preset)).toEqual([
        'preset0',
        'preset1',
      ])
      // Also to say what each one adds, in the order of the list
      expect(
        hitFrames(mixed.target)!.map((frame) => frame?.preset ?? 'preset0')
      ).toEqual(['preset0', 'preset1'])
      // The enemy settings decide for the one that is left.
      teams.setTargetHits('Billy', ([first]) => [first])
      state(database, 'Billy', false)
      expect(setup().squad).not.toHaveProperty('bothStates')
    })

    it('still shares every other setting', async () => {
      const { database } = roster()
      const { teams } = database
      const hits = [
        { ...basic, count: 1, stunned: true },
        { ...basic, count: 1, stunned: false },
      ]
      const values = async () => {
        const { calc, target } = await calculate(database, hits)
        return target.hits.map(({ calcRead }) => calc.compute(calcRead!).val)
      }
      teams.setTargetSettings('Billy', { critMode: 'avg' })
      let before = await values()
      for (const change of [
        () =>
          teams.setBonusStat('Billy', { q: 'atk', qt: 'combat' }, 500, false),
        () => teams.setEnemyStat('Billy', { q: 'resRed_' }, 30),
        () =>
          teams.setConditional(
            'Billy',
            'UnfetteredGameBall',
            'anomaly_counter',
            'Nicole',
            null,
            0
          ),
        () => teams.set('Billy', { enemyDef: 500 }),
        () => teams.setTargetSettings('Billy', { critMode: 'nonCrit' }),
      ]) {
        change()
        const after = await values()
        after.forEach((value, i) => expect(value).not.toBe(before[i]))
        before = after
      }
    })
  })

  it('has no value without any available hit', async () => {
    const { database } = roster()
    const { target, value } = await calculate(database, [
      { ...cannon, count: 1 },
      { ...cannon, count: 2 },
    ])
    expect(target).toMatchObject({ several: true, available: false })
    expect(value).toBeUndefined()
    expect(targetFrames(target)).toBeUndefined()
    // Not even with a W-Engine to search that has it, as for a single hit
    expect(targetFrames(target, [{ key: 'CannonRotor' }])).toBeUndefined()
  })

  it('searches one hit without its count, as before', async () => {
    const { database } = roster()
    const { target } = await calculate(database, [{ ...basic, count: 7 }])
    expect(targetFrames(target)).toEqual([{ tag: target.tag, multiplier: 1 }])
  })

  it('searches the available hits by their counts, and those of other W-Engines', async () => {
    const { database } = roster()
    const hits = [
      { ...cannon, count: 4 },
      { ...basic, count: 20 },
    ]
    const without = (await calculate(database, hits)).target
    expect(without).toMatchObject({ several: true, available: true })
    const [, { tag }] = without.hits
    expect(targetFrames(without)).toEqual([{ tag, multiplier: 20 }])
    expect(targetFrames(without, [{ key: 'SteamOven' }])).toHaveLength(1)
    const frames = targetFrames(without, [{ key: 'CannonRotor' }])!
    expect(frames.map(({ multiplier }) => multiplier).sort()).toEqual([20, 4])

    // Without the W-Engine it adds 0. With it, the search and the equipped
    // build add up the same hits.
    const before = (await calculate(database, hits)).calc
    const score = (calc: typeof before, list: typeof frames) =>
      list.reduce(
        (sum, { tag, multiplier }) =>
          sum + multiplier * calc.compute(new Read(tag, undefined)).val,
        0
      )
    expect(score(before, frames)).toBe(score(before, targetFrames(without)!))
    equipWengine(database, 'Billy', 'CannonRotor')
    const worn = await calculate(database, hits)
    expect(worn.target.hits[0].available).toBe(true)
    expect(targetFrames(worn.target)).toEqual(frames)
    expect(score(worn.calc, frames)).toBe(worn.value)
  })

  it('has a term for each of several hits in their order, to say what it adds', async () => {
    const { database } = roster()
    const { target } = await calculate(database, [
      { ...cannon, count: 4 },
      { ...basic, count: 20 },
      { ...cannon, count: 1 },
    ])
    const { tag } = target.hits[1]
    expect(hitFrames(target)).toEqual([
      undefined,
      { tag, multiplier: 20 },
      undefined,
    ])
    const frames = hitFrames(target, [{ key: 'CannonRotor' }])!
    expect(frames.map((frame) => frame?.multiplier)).toEqual([4, 20, 1])
    const { target: single } = await calculate(database, [
      { ...basic, count: 20 },
    ])
    expect(hitFrames(single)).toBeUndefined()
  })

  it('recommends one hit while none is chosen, with the saved settings', async () => {
    const { database } = open('Velina', 'Anby', [{ critMode: 'crit' }])
    const { target } = (await calculateAgent(database, 'Velina'))!
    expect(target.recommended).toBe(true)
    expect(target.hits).toMatchObject([
      { ref: recommendedTarget('Velina'), count: 1, available: true },
    ])
    expect(readAgentSetup(database, 'Velina')).toMatchObject({
      savedHits: [],
      squad: { settings: { critMode: 'crit' } },
    })
  })

  it('moves the old combined Abloom hit in every entry', async () => {
    const attack = {
      sheet: 'Anby',
      name: 'standardDmgInst',
      dim: 'standardDmg',
    }
    const combined = {
      sheet: 'Anby',
      name: 'abloomDmgInst',
      dim: 'anomalyDmg',
    }
    const source = {
      sheet: 'Phoenix',
      name: 'basicAbloomDmg',
      dim: 'anomalyDmg',
    }
    const conditional = {
      sheet: 'Phoenix',
      src: 'Phoenix',
      dst: null,
      condKey: 'basicAbloom',
      condValue: 1,
    }
    const { storage, database } = open('Anby', 'Phoenix', [
      { ref: attack, conditionals: [conditional] },
      { ref: combined, multiplier: 2 },
    ])
    const { target } = (await calculateAgent(database, 'Anby'))!
    expect(target.hits).toMatchObject([
      { ref: attack, count: 1 },
      { ref: source, count: 2, available: true },
    ])
    // Only the page saves it.
    expect(storage.get('zzz_team_Anby').frames[1].ref).toEqual(combined)
    await shownOnOptimize(database, 'Anby')
    expect(storage.get('zzz_team_Anby').frames).toMatchObject([
      { ref: attack, conditionals: [conditional] },
      { ref: source, multiplier: 2 },
    ])
  })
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

describe('another squad member’s setup', () => {
  /** Ellen's squad, whose damage depends on the ATK of both supports */
  function squad(hits: TargetHit[]) {
    const { database } = newDatabase()
    const { chars, teams } = database
    for (const key of ['Ellen', 'Soukaku', 'AstraYao'] as const)
      chars.getOrCreate(key)
    equipWengine(database, 'Ellen', 'DeepSeaVisitor')
    equipWengine(database, 'Soukaku', 'BashfulDemon')
    for (const key of ['Ellen', 'Soukaku', 'AstraYao'] as const)
      equipDisc(database, key, '5', 'FreedomBlues', 'atk_')
    teams.getOrCreate('Ellen')
    teams.setTeammate('Ellen', 'Soukaku', 0)
    teams.setTeammate('Ellen', 'AstraYao', 1)
    teams.setTargetHits('Ellen', hits)
    teams.setBonusStat('Ellen', { q: 'dmg_', qt: 'combat' }, 20, false)
    teams.setConditional('Ellen', 'enemy', 'isStunned', 'Ellen', null, 1)
    for (const [key, name] of [
      ['Soukaku', 'flyTheFlag'],
      ['AstraYao', 'graceful_andante'],
    ] as const)
      teams.setConditional('Ellen', key, name, key, null, 1)
    // Soukaku has a setup of her own, which doesn't count here.
    teams.getOrCreate('Soukaku')
    teams.setTargetHit('Soukaku', { sheet: 'stat', name: 'hp', dim: 'final' })
    // Better gear that nobody wears
    const wengineId = database.wengines.new({
      ...initialWengine('KaboomTheCannon'),
      level: 60,
    })
    const [four, six] = (['4', '6'] as const).map((slotKey) => {
      const id = equipDisc(database, 'Soukaku', slotKey, 'SwingJazz', 'atk_')
      database.discs.set(id, { location: '' })
      return id
    })
    return { database, build: { wengineId, discIds: { '4': four, '6': six } } }
  }
  const basic = (name: string): FormulaRef => ({
    sheet: 'Ellen',
    name,
    dim: 'standardDmg',
  })
  const targets: [string, TargetHit[]][] = [
    ['one hit', [{ ref: basic('BasicAttackFlashFreezeTrimming_2'), count: 1 }]],
    [
      'several hits',
      [
        {
          ref: basic('BasicAttackFlashFreezeTrimming_2'),
          count: 3,
          stunned: true,
        },
        {
          ref: basic('BasicAttackFlashFreezeTrimming_0'),
          count: 2,
          stunned: false,
        },
      ],
    ],
  ]

  it.each(targets)(
    'values a member’s builds by %s of the Agent whose setup is used',
    async (_, hits) => {
      const { database, build } = squad(hits)
      const { chars, discs, wengines } = database
      const discIds = { ...EMPTY_DISC_IDS, ...build.discIds }
      const stat = (key: CharacterKey) =>
        new Read({ ...own.final.atk.tag, src: key, dst: key }, undefined)
      const useShown = () => {
        const calc = useZzzCalcContext()!
        const target = useResolvedOptTarget()
        return {
          owner: useSetupOwner(),
          value: useEquippedOptTargetValue(),
          target,
          calc,
          atk: calc.compute(own.final.atk).val,
          others: [
            calc.compute(own.initial.atk.withTag({ src: 'Ellen' })).val,
            calc.compute(own.initial.atk.withTag({ src: 'AstraYao' })).val,
          ],
        }
      }
      const Page = pageWrapper(database, 'Soukaku', 'Ellen')
      const equipped = renderHook(useShown, { wrapper: Page })
      await waitFor(() => expect(equipped.result.current).toBeTruthy())
      const preview = renderHook(useShown, {
        wrapper: ({ children }) => (
          <Page>
            <BuildCalcProvider wengineId={build.wengineId} discIds={discIds}>
              <BuildOptTargetProvider>{children}</BuildOptTargetProvider>
            </BuildCalcProvider>
          </Page>
        ),
      })
      await waitFor(() => expect(preview.result.current).toBeTruthy())
      const before = equipped.result.current
      const after = preview.result.current
      expect(before.owner).toBe('Ellen')
      expect(before.target.agent).toBe('Ellen')
      expect(before.value).toBe(
        (await calculateAgent(database, 'Ellen'))!.value
      )
      expect(after.value).toBeGreaterThan(before.value!)
      // Only the gear of the open Agent differs.
      expect(after.others).toEqual(before.others)
      expect(after.atk).not.toBe(before.atk)

      // The same after equipping it
      for (const { id, location } of discs.values)
        if (location === 'Soukaku') discs.set(id, { location: '' })
      for (const id of Object.values(build.discIds))
        discs.set(id, { location: 'Soukaku' })
      wengines.set(build.wengineId, { location: 'Soukaku' })
      expect(chars.get('Soukaku')!.equippedWengine).toBe(build.wengineId)
      const worn = (await calculateAgent(database, 'Ellen'))!
      expect(after.value).toBe(worn.value)
      expect(after.atk).toBe(worn.calc.compute(stat('Soukaku')).val)
    },
    20000
  )

  it('previews gear without changing who is next to whom in the squad', async () => {
    const { database } = squad(targets[0][1])
    const Page = pageWrapper(database, 'Soukaku', 'Ellen')
    function Preview({ children }: { children: ReactNode }) {
      return (
        <CharCalcMockCountProvider
          character={useCharacter('Soukaku')!}
          team={useTeam('Ellen')!}
        >
          {children}
        </CharCalcMockCountProvider>
      )
    }
    const { result } = renderHook(useZzzCalcContext, {
      wrapper: ({ children }) => (
        <Page>
          <Preview>{children}</Preview>
        </Page>
      ),
    })
    await waitFor(() => expect(result.current).toBeTruthy())
    const next = (dst: CharacterKey) =>
      [prevMember, nextMember].map(
        ({ char }) => result.current!.compute(char.key.withTag({ dst })).val
      )
    expect(next('Ellen')).toEqual(['AstraYao', 'Soukaku'])
    expect(next('Soukaku')).toEqual(['Ellen', 'AstraYao'])
    expect(next('AstraYao')).toEqual(['Soukaku', 'Ellen'])
  })

  it('previews gear for a squad with a member outside the roster', async () => {
    const { database } = newDatabase()
    database.chars.getOrCreate('Remielle')
    database.teams.getOrCreate('Remielle')
    database.teams.setTeammate('Remielle', 'ZhuYuan', 0)
    const Page = pageWrapper(database, 'Remielle')
    function Preview({ children }: { children: ReactNode }) {
      return (
        <CharCalcMockCountProvider
          character={useCharacter('Remielle')!}
          team={useTeam('Remielle')!}
        >
          {children}
        </CharCalcMockCountProvider>
      )
    }
    const { result } = renderHook(useZzzCalcContext, {
      wrapper: ({ children }) => (
        <Page>
          <Preview>{children}</Preview>
        </Page>
      ),
    })
    await waitFor(() => expect(result.current).toBeTruthy())
    expect(result.current!.compute(remielleFluxAttribute).val).toBe('ether')
  })

  it.each(targets)(
    'judges a member’s upgrades by %s of the Agent whose setup is used',
    async (_, hits) => {
      const { database, build } = squad(hits)
      const { chars, discs, wengines } = database
      const { calc, target, value } = (await calculateAgent(database, 'Ellen'))!
      const { equippedWengine, equippedDiscs } = chars.get('Soukaku')!
      const work = findUpgrades(
        {
          characterKey: 'Soukaku',
          calc,
          target: targetFrames(target, [], 'Soukaku')!,
          wengine: wengines.get(equippedWengine),
          equipped: { '5': discs.get(equippedDiscs['5']) },
        },
        [discs.get(build.discIds['6'])!],
        new AbortController().signal
      )
      const { value: found } = await work.next()
      const [upgrade] = found!
      expect(upgrade.current / value!).toBeCloseTo(1, 10)
      discs.set(build.discIds['6'], { location: 'Soukaku' })
      const worn = (await calculateAgent(database, 'Ellen'))!
      expect(worn.value).toBeGreaterThan(value!)
      expect(upgrade).toMatchObject({ kind: 'exact' })
      if (upgrade.kind === 'exact')
        expect(upgrade.value / worn.value!).toBeCloseTo(1, 10)
    }
  )

  it('names the Agent of a hit in a search for a member’s gear', async () => {
    const { database } = squad(targets[1][1])
    const { target } = (await calculateAgent(database, 'Ellen'))!
    const engines = [{ key: 'KaboomTheCannon' as const }]
    const ellen = { src: 'Ellen', dst: 'Ellen' }
    const frames = targetFrames(target, engines)!
    const named = (frames: ReturnType<typeof hitFrames>) =>
      frames!.map((frame) => ({ ...frame, tag: { ...frame!.tag, ...ellen } }))
    expect(targetFrames(target, engines, 'Soukaku')).toEqual(named(frames))
    expect(hitFrames(target, engines, 'Soukaku')).toEqual(
      named(hitFrames(target, engines))
    )
    // The solver already fills in its own Agent.
    expect(frames.every(({ tag }) => !('src' in tag))).toBe(true)
    expect(targetFrames(target, engines, 'Ellen')).toEqual(frames)
  })
})
