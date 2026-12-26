import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  type Candidate,
  type Progress,
  Solver,
} from '@genshin-optimizer/game-opt/solver'
import {
  cmpGE,
  compile,
  prod,
  prune,
  read,
  sum,
  traverse,
} from '@genshin-optimizer/pando/engine'
import {
  allDiscSlotKeys,
  allSpecialtyKeys,
  allWengineKeys,
  type CharacterKey,
  type DiscSetKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
  isWengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, ICachedWengine } from '@genshin-optimizer/zzz/db'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  maxedDevWengine,
  randomDevDisc,
} from '@genshin-optimizer/zzz/db/devData'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  discsToTagMapNodeEntries,
  discTagMapNodeEntries,
  enemy,
  formulaCatalog,
  loadFormulaSheets,
  own,
  ownBuff,
  teamData,
  toTag,
  wengineTagMapNodeEntries,
  withMember,
  withPreset,
  zzzCalculatorWithEntries,
  zzzCalculatorWithValues,
} from '@genshin-optimizer/zzz/formula'
import * as Anby from '@genshin-optimizer/zzz/formula/meta/char/Anby'
import * as Aria from '@genshin-optimizer/zzz/formula/meta/char/Aria'
import * as Billy from '@genshin-optimizer/zzz/formula/meta/char/Billy'
import * as Evelyn from '@genshin-optimizer/zzz/formula/meta/char/Evelyn'
import * as Kafka from '@genshin-optimizer/zzz/formula/meta/char/Kafka'
import * as NangongYu from '@genshin-optimizer/zzz/formula/meta/char/NangongYu'
import * as Norma from '@genshin-optimizer/zzz/formula/meta/char/Norma'
import * as Remielle from '@genshin-optimizer/zzz/formula/meta/char/Remielle'
import * as Velina from '@genshin-optimizer/zzz/formula/meta/char/Velina'
import * as Yixuan from '@genshin-optimizer/zzz/formula/meta/char/Yixuan'
import * as Yuzuha from '@genshin-optimizer/zzz/formula/meta/char/Yuzuha'
import * as BloodwingNocturne from '@genshin-optimizer/zzz/formula/meta/disc/BloodwingNocturne'
import * as BranchBladeSong from '@genshin-optimizer/zzz/formula/meta/disc/BranchBladeSong'
import * as KingOfTheSummit from '@genshin-optimizer/zzz/formula/meta/disc/KingOfTheSummit'
import * as ThornedRose from '@genshin-optimizer/zzz/formula/meta/disc/ThornedRose'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SolverWorker } from '../../../../tools/testing/SolverWorker'
import {
  type CreateSolverConfigArgs,
  createOptimizeConfig,
  createOptimizeRequest,
  createSolverConfig,
} from './config'
import { countWenginesBySpecialty, getEligibleEquipment } from './eligibility'
import { rainbowFilter } from './filters'
import {
  candidateConfig,
  configFromRequest,
  type OptimizeRequest,
} from './request'
import { OptimizeRunner } from './runner.mjs'

beforeEach(() => {
  vi.stubGlobal('Worker', SolverWorker)
})
afterEach(() => vi.unstubAllGlobals())

function disc(slotKey: DiscSlotKey, setKey: DiscSetKey): ICachedDisc {
  return {
    id: `${setKey}-${slotKey}`,
    setKey,
    slotKey,
    rarity: 'S',
    mainStatKey: discSlotToMainStatKeys[slotKey][0],
    substats: [],
    level: 15,
    location: '',
    lock: false,
    trash: false,
  }
}

const engine: ICachedWengine = {
  id: 'engine',
  key: 'DemaraBatteryMarkII',
  level: 60,
  modification: 5,
  phase: 1,
  location: '',
  lock: false,
}

test('Rupture Sheer Force keeps exact ties and filter boundaries across workers', async () => {
  const key = 'Yixuan'
  // Synthetic initial stats isolate binary64 rounding in the common formula.
  const view = (atk: number, hp: number) =>
    zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ownBuff.char.specialty.add('rupture'),
        ownBuff.combat.atk_.add(0.1),
        ...discTagMapNodeEntries({ atk, hp }, {})
      ),
    ]).withTag({ src: key, dst: key })
  const candidates = [
    { id: 2, atk: 1000, hp: 16700 },
    { id: 1, atk: 1320, hp: 15644 },
  ]
  const sheets = candidates.map(({ atk, hp }) => view(atk, hp))
  // ee1a45bed converted the difference of two already-rounded ATK values.
  // Conversion rates for the shared Rupture formula:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/AvatarSkillLevelTemplateTb.json#L47997-L48019
  const previous = sheets.map(
    (sheet) =>
      sheet.compute(own.initial.sheerForce).val +
      (sheet.compute(own.final.atk).val - sheet.compute(own.initial.atk).val) *
        0.3
  )
  expect(previous).toEqual([2000, 2000.0000000000002])
  expect(
    sheets.map((sheet) => sheet.compute(own.final.sheerForce).val)
  ).toEqual([2000, 2000])

  const { nodes, minimum, numOfBuilds } = createOptimizeRequest({
    characterKey: key,
    calc: view(0, 0),
    frames: [{ tag: own.final.sheerForce.tag, multiplier: 1 }],
    statFilters: [false, true].map((isMax) => ({
      tag: { q: 'sheerForce', qt: 'final' },
      value: 2000,
      isMax,
    })),
    allowRainbow: true,
    setFilter2: [],
    setFilter4: [],
    discsBySlot: objKeyMap(allDiscSlotKeys, () => []),
    wengines: [],
    numWorkers: 1,
    numOfBuilds: 4,
  })
  for (const numWorkers of [1, 8]) {
    const solver = new Solver({
      nodes,
      minimum: [...minimum],
      numWorkers,
      topN: numOfBuilds,
      setProgress: () => {},
      candidates: [
        [
          { id: 3, atk: 1000, hp: 16701 },
          ...candidates,
          { id: 0, atk: 1000, hp: 16699 },
        ],
      ],
    })
    expect(await solver.results).toEqual([
      { ids: [2], value: 2000 },
      { ids: [1], value: 2000 },
    ])
    expect(solver.progress.total).toBe(4)
  }
})

test('Yixuan’s Sheer DMG prunes dominated discs and keeps ranked ties across workers', async () => {
  const key = 'Yixuan'
  await loadFormulaSheets([key], [engine.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) =>
    [15, 12, 9, 6, 3, 0].map((level, i): ICachedDisc => {
      const item = disc(slot, slot <= '4' ? 'SwingJazz' : 'HormonePunk')
      if (slot === '5') item.mainStatKey = 'ether_dmg_'
      if (slot === '6') item.mainStatKey = 'atk_'
      return {
        ...item,
        id: `${slot}-${level}`,
        level,
        substats: [
          { key: slot === '3' ? 'crit_' : 'crit_dmg_', upgrades: 6 - i },
        ],
      }
    })
  )
  const cfg = createOptimizeConfig({
    characterKey: key,
    calc: zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries(initialCharacterData(key)),
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries([])
      ),
      own.common.critMode.add('avg'),
      enemy.common.unstun_.add(1),
    ]),
    frames: [{ tag: Yixuan.formulas.sheerDmgInst.tag, multiplier: 1 }],
    allowRainbow: true,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine, { ...engine, id: 'copy' }],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 2,
    setProgress: () => {},
  })!
  const { nodes, candidates, minimum, topN } = cfg
  // Inspect the original stat directions before affine substitutions.
  const ranks = candidates.map(
    (slot) => new Map(slot.map(({ id }, i) => [id, i]))
  )
  const reduced = prune(nodes, candidates, 'q', minimum, topN, ranks, true)
  for (const stat of [
    'atk',
    'atk_',
    'hp',
    'hp_',
    'crit_',
    'crit_dmg_',
    'ether_dmg_',
  ])
    expect(reduced.monotonicities.get(stat), stat).toEqual({
      inc: true,
      dec: false,
    })
  for (const slot of reduced.candidates.slice(1)) expect(slot).toHaveLength(2)
  const best = allDiscSlotKeys.map((slot) => `${slot}-15`)
  const single = new Solver({ ...cfg, minimum: [...minimum] })
  const expected = await single.results
  expect(expected.map(({ ids }) => ids)).toEqual([
    ['engine', ...best],
    ['copy', ...best],
  ])
  expect(expected[0].value).toBeGreaterThan(0)
  expect(expected[1].value).toBe(expected[0].value)
  const parallel = new Solver({ ...cfg, minimum: [...minimum], numWorkers: 8 })
  expect(await parallel.results).toEqual(expected)
  for (const { progress } of [single, parallel]) {
    expect(progress.total).toBe(2 * 6 ** 6)
    expect(progress.skipped + progress.computed).toBe(progress.total)
  }
})

test('only candidate W-Engines contribute tables and passives, folding fixed configurations', async () => {
  const key = 'Anby'
  await loadFormulaSheets([key], allWengineKeys)
  const oven: ICachedWengine = {
    ...engine,
    key: 'SteamOven',
    id: 'oven',
    phase: 5,
  }
  const view = (weapon: ICachedWengine) =>
    zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries(initialCharacterData(key)),
        ...wengineTagMapNodeEntries(weapon),
        ...discsToTagMapNodeEntries([])
      ),
      conditionalEntries('SteamOven', key, null)('stacks', 4),
    ]).withTag({ src: key, dst: key })
  const calc = view(engine)
  const config = (wengines: ICachedWengine[]) =>
    createSolverConfig({
      characterKey: key,
      calc,
      frames: [own.base.atk, own.combat.impact_].map(({ tag }) => ({
        tag,
        multiplier: 1,
      })),
      statFilters: [],
      setFilter2: [],
      setFilter4: [],
      wengines,
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
        disc(slot, 'SwingJazz'),
      ]),
      numWorkers: 1,
      numOfBuilds: wengines.length,
      setProgress: () => {},
    })
  const weak = {
    ...oven,
    id: 'weak',
    phase: 1,
    level: 1,
    modification: 0,
  } as const
  const copy = { ...oven, id: 'copy' }
  // Reuse the same team across changes in phase, level and the candidate pool.
  for (const { wengines, dynamicKeys } of [
    { wengines: [oven, copy], dynamicKeys: [] },
    { wengines: [{ ...oven, phase: 1 as const }], dynamicKeys: [] },
    { wengines: [weak], dynamicKeys: [] },
    { wengines: [engine], dynamicKeys: [] },
    { wengines: [weak, oven, copy], dynamicKeys: [oven.key] },
    {
      wengines: [engine, weak, oven, copy],
      dynamicKeys: [engine.key, oven.key],
    },
  ]) {
    const cfg = config(wengines)
    const inputs = new Set<string>()
    let tables = 0
    traverse(cfg.nodes, (node, visit) => {
      if (node.op === 'read') inputs.add(node.tag['q']!)
      if (node.op === 'subscript') tables++
      node.br.forEach(visit)
      node.x.forEach(visit)
    })
    expect(new Set([...inputs].filter(isWengineKey))).toEqual(
      new Set(dynamicKeys)
    )
    if (!dynamicKeys.length) {
      expect(tables).toBe(0)
      expect(cfg.candidates[0]).toEqual(wengines.map(({ id }) => ({ id })))
    }
    const expected = wengines
      .map((weapon) => {
        const sheet = view(weapon)
        return {
          ids: [
            weapon.id,
            ...allDiscSlotKeys.map((slot) => `SwingJazz-${slot}`),
          ],
          value:
            sheet.compute(own.base.atk).val +
            sheet.compute(own.combat.impact_).val,
        }
      })
      .sort((a, b) => b.value - a.value)
    for (const numWorkers of dynamicKeys.length ? [1, 8] : [1])
      expect(
        await new Solver({ ...cfg, minimum: [...cfg.minimum], numWorkers })
          .results
      ).toEqual(expected)
  }
})

test('scores candidate equipment from an empty build like the equipped sheet', async () => {
  const key = 'Anby'
  const wengines: ICachedWengine[] = [
    engine,
    { ...engine, id: 'oven', key: 'SteamOven', level: 1, modification: 0 },
  ]
  await loadFormulaSheets(
    [key],
    wengines.map((w) => w.key)
  )
  const discs = allDiscSlotKeys.map((slot) =>
    disc(slot, slot === '5' || slot === '6' ? 'HormonePunk' : 'SwingJazz')
  )
  const view = (weapon?: ICachedWengine) =>
    zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries(initialCharacterData(key)),
        ...wengineTagMapNodeEntries(weapon),
        ...discsToTagMapNodeEntries(weapon ? discs : [])
      ),
    ])
  const cfg = createOptimizeConfig({
    characterKey: key,
    calc: view(),
    frames: [{ tag: own.final.atk.tag, multiplier: 1 }],
    allowRainbow: true,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines,
    discsBySlot: objKeyMap(allDiscSlotKeys, (slot) =>
      discs.filter((d) => d.slotKey === slot)
    ),
    numWorkers: 1,
    numOfBuilds: 2,
    setProgress: () => {},
  })
  // The original disc reread contributes dynamic stats before set bonuses.
  // Reversing those terms can change the last bit of a saved score.
  const reads: string[] = []
  traverse([cfg!.nodes[0]], (node, visit) => {
    if (node.op === 'read') reads.push(node.tag['q']!)
    node.x.forEach(visit)
    node.br.forEach(visit)
  })
  expect(reads).toContain('atk_')
  expect(reads.indexOf('atk_')).toBeLessThan(reads.indexOf('HormonePunk'))
  const results = await new Solver(cfg!).results
  for (const weapon of wengines) {
    const sheet = view(weapon).withTag({ src: key, dst: key })
    expect(results.find((r) => r.ids[0] === weapon.id)?.value).toBeCloseTo(
      sheet.compute(own.final.atk).val
    )
  }
})

// Read the actual table-backed ATK through formula/src/data/wengine/util.ts.
// The filter threshold comes from the unrestricted run on the same inventory.
test.each([1, 4])(
  'W-Engine configurations preserve exact ATK scores, filters and input-order ties with %i workers',
  async (numWorkers) => {
    const wengines: ICachedWengine[] = [
      { ...engine, id: 'weak', level: 1, modification: 0 },
      engine,
      { ...engine, id: 'phase', phase: 2 },
      { ...engine, id: 'level', level: 50 },
      { ...engine, id: 'mod', level: 50, modification: 4 },
      { ...engine, id: 'copy' },
      { ...engine, id: 'oven', key: 'SteamOven' },
    ]
    await loadFormulaSheets(
      ['Anby'],
      wengines.map((w) => w.key)
    )
    const args: CreateSolverConfigArgs = {
      characterKey: 'Anby',
      calc: zzzCalculatorWithEntries([
        ...teamData(['Anby']),
        ...withMember(
          'Anby',
          ...charTagMapNodeEntries(initialCharacterData('Anby')),
          ...wengineTagMapNodeEntries(undefined),
          ...discsToTagMapNodeEntries([])
        ),
      ]),
      frames: [{ tag: own.final.atk.tag, multiplier: 1 }],
      setFilter2: [],
      setFilter4: [],
      statFilters: [],
      wengines,
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
        {
          ...disc(slot, 'SwingJazz'),
          substats: [{ key: 'atk_' as const, upgrades: Number(slot) }],
        },
        disc(slot, 'HormonePunk'),
      ]),
      numWorkers,
      numOfBuilds: 500,
      setProgress: () => {},
    }
    const all = await new Solver(createSolverConfig(args)).results
    args.statFilters = [
      { tag: { q: 'atk', qt: 'final' }, value: all[100].value, isMax: false },
    ]
    for (const grouped of [false, true]) {
      args.setFilter4 = grouped ? ['SwingJazz'] : []
      args.setFilter2 = grouped ? ['HormonePunk'] : []
      const expected = await new Solver(createSolverConfig(args)).results
      expect(expected.length).toBeGreaterThan(0)
      expect(expected.some((b) => b.ids[0] === 'weak')).toBe(false)
      for (const allowRainbow of grouped ? [true, false] : [true]) {
        const cfg = createOptimizeConfig({ ...args, allowRainbow })!
        expect(cfg.firstSlotGroups).toEqual([
          ['weak'],
          ['engine', 'copy'],
          ['phase'],
          ['level'],
          ['mod'],
          ['oven'],
        ])
        const solver = new Solver(cfg)
        expect(await solver.results).toEqual(expected)
        expect(solver.progress.computed + solver.progress.skipped).toBe(
          solver.progress.total
        )
      }
    }
    // Only one four-piece target also satisfies the pair filter. Exercise the
    // coordinator with a live top-N cutoff and a two-sided stat filter.
    args.setFilter4 = ['SwingJazz', 'HormonePunk']
    args.setFilter2 = ['HormonePunk']
    args.statFilters.push({
      tag: { q: 'atk', qt: 'final' },
      value: all[20].value,
      isMax: true,
    })
    const reference = await new Solver(createSolverConfig(args)).results
    expect(reference.length).toBeGreaterThan(5)
    const runner = new OptimizeRunner()
    try {
      const request = createOptimizeRequest({
        ...args,
        allowRainbow: true,
        numOfBuilds: 5,
      })
      expect(await runner.run(request, args.setProgress)).toEqual(
        reference.slice(0, 5)
      )
    } finally {
      runner.terminate()
    }
  }
)

const filters: Parameters<typeof getEligibleEquipment>[3] = {
  levelLow: 12,
  levelHigh: 15,
  useEquipped: false,
  slot4: ['hp_'],
  slot5: ['hp_'],
  slot6: ['hp_'],
  optWengine: true,
  wlevelLow: 50,
  wlevelHigh: 59,
  useEquippedWengine: false,
  wEngineTypes: ['stun'],
}

test('a level filter that empties a slot prevents both grouped and rainbow searches', () => {
  const equipment = getEligibleEquipment(
    'Anby',
    ['Anby'],
    [],
    { ...filters, optWengine: false, levelHigh: 14 },
    allDiscSlotKeys.map((slot) => ({
      ...disc(slot, 'AstralVoice'),
      level: slot === '3' ? 15 : 14,
    })),
    [{ ...engine, location: 'Anby' }]
  )
  expect(equipment.wengines).toHaveLength(1)
  expect(equipment.missingSlot).toBe('3')
  for (const allowRainbow of [true, false]) {
    expect(
      createOptimizeConfig({
        ...equipment,
        allowRainbow,
        characterKey: 'Anby',
        calc: zzzCalculatorWithValues([]),
        frames: [
          {
            tag: { et: 'own', sheet: 'AstralVoice', qt: 'common', q: 'count' },
            multiplier: 1,
          },
        ],
        setFilter2: [],
        setFilter4: [],
        statFilters: [],
        numWorkers: 1,
        numOfBuilds: 1,
        setProgress: () => {},
      })
    ).toBeNull()
  }
})

test('specialty counts follow the level and owner filters but not the chosen specialty', () => {
  const wengines: ICachedWengine[] = [
    { ...engine, id: 'low', level: 49 },
    { ...engine, id: 'min', level: 50 },
    { ...engine, id: 'mine', level: 59, location: 'Anby' },
    { ...engine, id: 'other', level: 55, location: 'Billy' },
    { ...engine, id: 'high' },
    { ...engine, id: 'attack', level: 55, key: 'TheBrimstone' },
  ]
  const count = (
    change: Partial<typeof filters>,
    squad: CharacterKey[] = ['Anby'],
    protectedAgents: CharacterKey[] = []
  ) =>
    countWenginesBySpecialty(
      'Anby',
      squad,
      protectedAgents,
      { ...filters, ...change },
      wengines
    )
  const counts = { attack: 1, stun: 2, anomaly: 0, support: 0, defense: 0 }
  expect(count({})).toMatchObject(counts)
  expect(count({ wEngineTypes: [] })).toEqual(count({}))
  expect(count({ useEquippedWengine: true })).toMatchObject({
    ...counts,
    stun: 3,
  })
  // Billy's own W-Engine leaves the count when Billy joins the squad.
  expect(count({ useEquippedWengine: true }, ['Anby', 'Billy'])).toEqual(
    count({})
  )
  // Protecting Anby changes nothing in her own search.
  expect(
    count({ useEquippedWengine: true }, ['Anby'], ['Anby', 'Billy'])
  ).toEqual(count({}))
  // Each count is what choosing only that specialty would allow.
  for (const type of allSpecialtyKeys)
    expect(
      getEligibleEquipment(
        'Anby',
        ['Anby'],
        [],
        { ...filters, wEngineTypes: [type] },
        [],
        wengines
      ).wengines
    ).toHaveLength(count({})[type])
})

test('only eligible equipment can appear in the ranked builds', async () => {
  const discs = allDiscSlotKeys.map((slot) => disc(slot, 'AstralVoice'))
  discs[0].location = 'Anby'
  const equipment = getEligibleEquipment(
    'Anby',
    ['Anby'],
    [],
    filters,
    [
      ...discs,
      { ...disc('1', 'BloodwingNocturne'), location: 'Billy' },
      { ...disc('2', 'BloodwingNocturne'), level: 11 },
      { ...disc('4', 'BloodwingNocturne'), mainStatKey: 'atk_' },
      { ...disc('5', 'BloodwingNocturne'), level: 12 },
    ],
    [
      engine,
      { ...engine, id: 'mine', level: 50, location: 'Anby' },
      { ...engine, id: 'other', level: 55, location: 'Billy' },
      { ...engine, id: 'low', level: 49 },
      { ...engine, id: 'attack', level: 55, key: 'TheBrimstone' },
    ]
  )
  const cfg = createOptimizeConfig({
    characterKey: 'Anby',
    calc: zzzCalculatorWithValues([]),
    frames: [
      {
        tag: {
          et: 'own',
          sheet: 'BloodwingNocturne',
          qt: 'common',
          q: 'count',
        },
        multiplier: 1,
      },
    ],
    allowRainbow: true,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    ...equipment,
    numWorkers: 1,
    numOfBuilds: 10,
    setProgress: () => {},
  })
  expect(await new Solver(cfg!).results).toEqual([
    {
      ids: [
        'mine',
        'AstralVoice-1',
        'AstralVoice-2',
        'AstralVoice-3',
        'AstralVoice-4',
        'BloodwingNocturne-5',
        'AstralVoice-6',
      ],
      value: 1,
    },
    {
      ids: [
        'mine',
        'AstralVoice-1',
        'AstralVoice-2',
        'AstralVoice-3',
        'AstralVoice-4',
        'AstralVoice-5',
        'AstralVoice-6',
      ],
      value: 0,
    },
  ])
})

// Lighter wears the best gear, which gives the squad 15% DMG
// (disc_SwingJazz_gen.json) and 25% DEF reduction (wengine_SpectralGaze_gen.json,
// phase 1). Taking his discs would lose the 15%.
test.each([
  { option: 'discs', options: { useEquipped: true } },
  { option: 'W-Engines', options: { useEquippedWengine: true } },
  {
    option: 'discs and W-Engines',
    options: { useEquipped: true, useEquippedWengine: true },
  },
  { option: 'nothing equipped', options: {} },
])(
  'a search allowed to use $option leaves out squad members’ and protected Agents’ gear and scores what equipping it gives',
  async ({ options }) => {
    const key = 'Koleda'
    const members = [key, 'Lighter'] as const
    const wengines: ICachedWengine[] = [
      { ...engine, id: 'Lighter', key: 'SpectralGaze', location: 'Lighter' },
      { ...engine, id: 'Billy', location: 'Billy' },
      { ...engine, id: key, level: 50, modification: 4, location: key },
    ]
    await loadFormulaSheets(
      members,
      wengines.map((w) => w.key)
    )
    const worn = (
      location: CharacterKey,
      slot: DiscSlotKey,
      setKey: DiscSetKey,
      upgrades: number
    ): ICachedDisc => ({
      ...disc(slot, setKey),
      id: `${location}-${slot}`,
      substats: [{ key: 'crit_dmg_', upgrades }],
      location,
    })
    const discs = allDiscSlotKeys.flatMap((slot) => [
      worn('Lighter', slot, slot <= '4' ? 'SwingJazz' : 'AstralVoice', 6),
      // Billy, who isn't in the squad, has nothing for slots 4 to 6
      ...(slot <= '3' ? [worn('Billy', slot, 'PufferElectro', 4)] : []),
      worn(key, slot, 'BranchBladeSong', 1),
    ])
    const view = (squad: readonly CharacterKey[], build?: string[]) => {
      /** Who wears it once `build` is equipped */
      const wearer = ({ id, location }: ICachedDisc | ICachedWengine) =>
        !build
          ? location
          : build.includes(id)
            ? key
            : location !== key && location
      return zzzCalculatorWithEntries([
        ...teamData(squad),
        ...squad.flatMap((member) =>
          withMember(
            member,
            ...charTagMapNodeEntries({
              ...initialCharacterData(member),
              level: 60,
              promotion: 5,
              core: 6,
            }),
            ...wengineTagMapNodeEntries(
              wengines.find((w) => wearer(w) === member)
            ),
            ...discsToTagMapNodeEntries(
              discs.filter((d) => wearer(d) === member)
            )
          )
        ),
        ...withPreset(
          'preset0',
          ...squad.flatMap((member) => [
            conditionalEntries('SwingJazz', member, null)('chain_or_ult', 1),
            conditionalEntries(
              'SpectralGaze',
              member,
              null
            )('hit_aftershock_electric', 1),
          ]),
          own.common.critMode.add('avg')
        ),
        enemy.common.def.add(953),
        enemy.common.unstun_.add(1),
      ])
    }
    const tag = formulaCatalog[key]!['standardDmgInst'].dims['standardDmg']
    /** The best build, checked against the score once it is equipped */
    const search = async (
      squad: readonly CharacterKey[],
      protectedAgents: readonly CharacterKey[] = []
    ) => {
      const cfg = createOptimizeConfig({
        ...getEligibleEquipment(
          key,
          squad,
          protectedAgents,
          {
            levelLow: 0,
            levelHigh: 15,
            useEquipped: false,
            slot4: [...discSlotToMainStatKeys[4]],
            slot5: [...discSlotToMainStatKeys[5]],
            slot6: [...discSlotToMainStatKeys[6]],
            optWengine: true,
            wlevelLow: 0,
            wlevelHigh: 60,
            useEquippedWengine: false,
            wEngineTypes: ['stun'],
            ...options,
          },
          discs,
          wengines
        ),
        characterKey: key,
        calc: view(squad),
        frames: [{ tag, multiplier: 1 }],
        allowRainbow: true,
        setFilter2: [],
        setFilter4: [],
        statFilters: [],
        numWorkers: 1,
        numOfBuilds: 1,
        setProgress: () => {},
      })
      const [{ ids, value }] = await new Solver(cfg!).results
      expect(value).toBeCloseTo(
        view(squad, ids)
          .withTag({ src: key, dst: key, preset: 'preset0' })
          .compute(read(tag, undefined)).val,
        6
      )
      return ids
    }
    const { useEquipped, useEquippedWengine } = options
    const gearOf = (wengine: string, slots1To3: string, slots4To6: string) => [
      wengine,
      ...allDiscSlotKeys.map(
        (slot) => `${slot <= '3' ? slots1To3 : slots4To6}-${slot}`
      ),
    ]
    expect(await search(members)).toEqual(
      gearOf(
        useEquippedWengine ? 'Billy' : key,
        useEquipped ? 'Billy' : key,
        key
      )
    )
    // Without Lighter in the squad, a search can use his gear
    const discOwner = useEquipped ? 'Lighter' : key
    expect(await search([key])).toEqual(
      gearOf(useEquippedWengine ? 'Lighter' : key, discOwner, discOwner)
    )
    // Lighter's gear is protected, Billy's isn't, and Koleda keeps her own
    expect(await search([key], ['Lighter', key])).toEqual(
      gearOf(
        useEquippedWengine ? 'Billy' : key,
        useEquipped ? 'Billy' : key,
        key
      )
    )
    expect(await search([key], ['Lighter', 'Billy'])).toEqual(
      gearOf(key, key, key)
    )
  }
)

test('coordinator requests preserve differently ordered sums across presets', () => {
  const count = own.common.count.sheet('AstralVoice')
  const target = own.common.count.sheet('custom')
  const { nodes } = createOptimizeRequest({
    characterKey: 'Anby',
    calc: zzzCalculatorWithEntries([
      ...withPreset('preset0', target.add(sum(1e16, -1e16, count))),
      ...withPreset('preset1', target.add(sum(1e16, count, -1e16))),
    ]),
    frames: (['preset0', 'preset1'] as const).map((preset) => ({
      tag: target.tag,
      multiplier: 1,
      preset,
    })),
    statFilters: [],
    setFilter2: [],
    setFilter4: [],
    allowRainbow: true,
    wengines: [engine],
    discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
      disc(slot, 'SwingJazz'),
    ]),
    numWorkers: 1,
    numOfBuilds: 1,
  })
  // Only the second preset rounds the +1 away before cancellation.
  expect(compile([nodes[0]], 'q', 1)([{ AstralVoice: 1 }])).toEqual([1])
})

test('coordinator requests share identical filter graphs and retain both thresholds', () => {
  const { nodes, minimum } = structuredClone(
    createOptimizeRequest({
      characterKey: 'Anby',
      calc: zzzCalculatorWithValues([]),
      frames: [
        { tag: own.common.count.sheet('AstralVoice').tag, multiplier: 1 },
      ],
      statFilters: [],
      setFilter2: ['AstralVoice', 'SwingJazz'],
      setFilter4: ['AstralVoice', 'SwingJazz'],
      allowRainbow: true,
      wengines: [engine],
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
        disc(slot, 'SwingJazz'),
      ]),
      numWorkers: 1,
      numOfBuilds: 1,
    })
  )
  expect(minimum.slice(1)).toEqual([2, 4])
  expect(nodes[1]).toBe(nodes[2])
})

test('changing worker count reuses the formula, changing the target scores the new objective', async () => {
  const args: CreateSolverConfigArgs & { allowRainbow: boolean } = {
    characterKey: 'Anby',
    calc: zzzCalculatorWithValues([]),
    frames: [
      {
        tag: { et: 'own', sheet: 'AstralVoice', qt: 'common', q: 'count' },
        multiplier: 1,
      },
    ],
    allowRainbow: true,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine],
    discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
      disc(slot, 'AstralVoice'),
      disc(slot, 'BloodwingNocturne'),
    ]),
    numWorkers: 1,
    numOfBuilds: 1,
    setProgress: () => {},
  }
  const first = createOptimizeConfig(args)!
  expect((await new Solver(first).results)[0].value).toBe(6)
  // A run can raise its top-N threshold without changing the next search.
  first.minimum[0] = 7
  const repeat = createOptimizeConfig({
    ...args,
    frames: structuredClone(args.frames),
    numWorkers: 2,
  })!
  expect(repeat.nodes).toBe(first.nodes)
  expect(repeat.numWorkers).toBe(2)
  expect((await new Solver(repeat).results)[0]?.value).toBe(6)
  const changed = createOptimizeConfig({
    ...args,
    frames: [
      {
        tag: {
          et: 'own',
          sheet: 'BloodwingNocturne',
          qt: 'common',
          q: 'count',
        },
        multiplier: 2,
      },
    ],
  })!
  const [best] = await new Solver(changed).results
  expect(best.value).toBe(12)
  expect(best.ids[1]).toBe('BloodwingNocturne-1')
})

test('the only legal 4+2 build survives stronger individual discs in slots 5 and 6', async () => {
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, 'AstralVoice'),
    ...(slot === '5' || slot === '6' ? [disc(slot, 'BloodwingNocturne')] : []),
  ])
  let progress: Progress | undefined
  const cfg = createOptimizeConfig({
    characterKey: 'Anby',
    calc: zzzCalculatorWithValues([]),
    frames: [
      {
        tag: { et: 'own', sheet: 'AstralVoice', qt: 'common', q: 'count' },
        multiplier: 10,
      },
      {
        tag: {
          et: 'own',
          sheet: 'BloodwingNocturne',
          qt: 'common',
          q: 'count',
        },
        multiplier: 9,
      },
    ],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 1,
    setProgress: (p) => {
      progress = p
    },
  })
  expect(cfg).not.toBeNull()
  const builds = await new Solver(cfg!).results
  expect({ builds, progress }).toEqual({
    builds: [
      {
        ids: [
          'engine',
          'AstralVoice-1',
          'AstralVoice-2',
          'AstralVoice-3',
          'AstralVoice-4',
          'BloodwingNocturne-5',
          'BloodwingNocturne-6',
        ],
        value: 58,
      },
    ],
    progress: {
      total: 1,
      remaining: 0,
      computed: 1,
      skipped: 0,
      failed: 0,
      best: 58,
    },
  })
})

test('4+2 allocations keep all eligible choices in W-Engine and slot order', async () => {
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    ...(slot === '2' ? [] : [disc(slot, 'AstralVoice')]),
    ...(['2', '4', '6'].includes(slot)
      ? [disc(slot, 'BloodwingNocturne')]
      : []),
  ])
  discsBySlot['4'].push({ ...disc('4', 'AstralVoice'), id: 'alternate' })
  discsBySlot['1'].push(disc('1', 'ChaoticMetal'))
  const args: CreateSolverConfigArgs = {
    characterKey: 'Anby',
    calc: zzzCalculatorWithValues([]),
    frames: [
      {
        tag: { et: 'own', sheet: 'AstralVoice', qt: 'common', q: 'count' },
        multiplier: 1,
      },
    ],
    setFilter2: ['BloodwingNocturne'],
    setFilter4: ['AstralVoice'],
    statFilters: [],
    wengines: [engine, { ...engine, id: 'another' }],
    discsBySlot,
    numWorkers: 2,
    numOfBuilds: 10,
    setProgress: () => {},
  }
  const cfg = createOptimizeConfig({ ...args, allowRainbow: false })
  expect(cfg?.minimum).toEqual([Number.NEGATIVE_INFINITY])
  expect(cfg?.nodes).toHaveLength(1)
  // Only the Astral Voice count is read. Chaotic Metal cannot occur
  // in either legal allocation.
  expect(cfg?.candidates[1]).toEqual([{ id: 'AstralVoice-1', AstralVoice: 1 }])
  expect(cfg?.candidates[4]).toEqual([
    { id: 'AstralVoice-4', AstralVoice: 1 },
    { id: 'BloodwingNocturne-4' },
    { id: 'alternate', AstralVoice: 1 },
  ])
  const unrestricted = createOptimizeConfig({ ...args, allowRainbow: true })
  expect(unrestricted?.minimum).toEqual([Number.NEGATIVE_INFINITY, 2, 4])
  expect(unrestricted?.nodes).toHaveLength(3)
  expect(cfg?.filter).toEqual([
    [
      ['engine', 'another'],
      ['AstralVoice-1'],
      ['BloodwingNocturne-2'],
      ['AstralVoice-3'],
      ['AstralVoice-4', 'alternate'],
      ['AstralVoice-5'],
      ['BloodwingNocturne-6'],
    ],
    [
      ['engine', 'another'],
      ['AstralVoice-1'],
      ['BloodwingNocturne-2'],
      ['AstralVoice-3'],
      ['BloodwingNocturne-4'],
      ['AstralVoice-5'],
      ['AstralVoice-6'],
    ],
  ])
  const solver = new Solver(cfg!)
  const builds = await solver.results
  expect(new Set(builds.map((b) => b.ids.join())).size).toBe(6)
  expect(solver.progress).toMatchObject({
    total: 6,
    remaining: 0,
    computed: 6,
  })

  // Both set modes admit the same six builds here. Reuse the coordinator
  // across modes and worker counts, including both identical engine copies.
  const runner = new OptimizeRunner()
  try {
    for (const allowRainbow of [false, true]) {
      let progress: Progress | undefined
      const request = createOptimizeRequest({
        ...args,
        allowRainbow,
        numWorkers: allowRainbow ? 1 : 2,
      })
      const results = await runner.run(request, (update) => {
        progress = update
      })
      expect(results).toEqual(builds)
      const reference = allowRainbow ? new Solver(unrestricted!) : solver
      await reference.results
      expect(progress).toEqual({
        ...reference.progress,
        best: builds[0].value,
      })
    }
  } finally {
    runner.terminate()
  }
})

test.each([1, 8])(
  'rainbow assignments cover four, five and six matching discs exactly once with %i workers',
  async (numWorkers) => {
    const args: CreateSolverConfigArgs = {
      characterKey: 'Anby',
      calc: zzzCalculatorWithValues([]),
      frames: [
        {
          tag: { et: 'own', sheet: 'AstralVoice', qt: 'common', q: 'count' },
          multiplier: 1,
        },
      ],
      setFilter2: [],
      setFilter4: ['AstralVoice', 'AstralVoice'],
      statFilters: [],
      wengines: [engine],
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) => [
        disc(slot, 'BloodwingNocturne'),
        disc(slot, 'AstralVoice'),
        disc(slot, 'ChaoticMetal'),
      ]),
      numWorkers,
      numOfBuilds: 200,
      setProgress: () => {},
    }
    const reference = await new Solver(createSolverConfig(args)).results
    // Choose two off-slots with two choices each, one off-slot, or none.
    expect(reference).toHaveLength(15 * 4 + 6 * 2 + 1)
    const cfg = createOptimizeConfig({ ...args, allowRainbow: true })!
    // Per four-slot allocation there are two pairs and one 4+1+1 group,
    // plus six assignments of five matches and one of six.
    expect(cfg.filter).toHaveLength(15 * 3 + 6 + 1)
    const solver = new Solver(cfg)
    expect(await solver.results).toEqual(reference)
    expect(solver.progress.total).toBe(reference.length)
  }
)

test.each([false, true])(
  'rainbow with a four-piece requirement (%s) keeps every off-slot tie in input order',
  async (partitioned) => {
    const keys = ['AstralVoice', 'BloodwingNocturne', 'ChaoticMetal'] as const
    const count = read({ q: keys[0] }, 'sum')
    const pair = read({ q: keys[1] }, 'sum')
    const other = read({ q: keys[2] }, 'sum')
    const request: OptimizeRequest = {
      ty: 'init',
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) =>
        Array.from({ length: slot < '5' ? 4 : 36 }, (_, i) => ({
          ...disc(slot, keys[i % 3]),
          id: `${slot}-${i}`,
        }))
      ),
      wengines: [
        engine,
        { ...engine, id: 'weak', level: 1, modification: 0 },
        { ...engine, id: 'copy' },
      ],
      setFilter2: [],
      setFilter4: partitioned ? [keys[0]] : [],
      allowRainbow: true,
      // Both singles beat either pair. An unguarded Cartesian product would
      // admit duplicate pairs scored as singles at the head of the ranking.
      nodes: [
        prod(
          0.1,
          sum(
            read({ q: 'lvl' }),
            cmpGE(count, 4, 0.2, 0),
            cmpGE(pair, 2, -1, 0),
            cmpGE(other, 2, -1, 0)
          )
        ),
        count,
      ],
      minimum: [0, partitioned ? 4 : 0],
      numOfBuilds: 300,
      numWorkers: 1,
    }
    const reference = candidateConfig(request, () => {})
    const expected = await new Solver(reference).results
    const total = 3 * 4 ** 4 * 36 ** 2
    // Among the first four, 4, 3 or 2 matches leave 0, 1 or 2 needed.
    const legal = 3 * 2 ** 4 * (36 ** 2 + 4 * (36 ** 2 - 24 ** 2) + 6 * 12 ** 2)
    for (const numWorkers of [1, 8]) {
      const solver = new Solver(
        configFromRequest({ ...request, numWorkers }, () => {})!
      )
      expect(solver.info.size).toBe(numWorkers)
      expect(await solver.results).toEqual(expected)
      const { remaining, computed, skipped } = solver.progress
      expect(remaining).toBe(0)
      expect(solver.progress.total).toBe(partitioned ? legal : total)
      expect(computed + skipped).toBe(solver.progress.total)
    }
  }
)

// Use the same seed and dev-data distributions as benchmark.ts. Damage,
// set effects and weapon tables come from the registered formula sheets.
function seededDiscs(size: number) {
  const slots = objKeyMap(allDiscSlotKeys, (): ICachedDisc[] => [])
  let seed = 42
  const random = vi
    .spyOn(Math, 'random')
    .mockImplementation(
      () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
    )
  try {
    for (let i = 0; i < size; i++) {
      const d = randomDevDisc()
      slots[d.slotKey].push({ ...d, id: `d-${i}` })
    }
    return slots
  } finally {
    random.mockRestore()
  }
}

async function damageConfig(
  key: 'Anby' | 'Yixuan' | 'Aria',
  discsBySlot: CreateSolverConfigArgs['discsBySlot'],
  wengines: ICachedWengine[],
  statFilters: CreateSolverConfigArgs['statFilters'] = []
) {
  await loadFormulaSheets(
    [key],
    wengines.map((w) => w.key)
  )
  const target = {
    Anby: Anby.formulas.standardDmgInst,
    Yixuan: Yixuan.formulas.sheerDmgInst,
    Aria: Aria.formulas.perfectPitchAbloomDmg,
  }[key]
  return createOptimizeConfig({
    characterKey: key,
    calc: zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries({
          ...initialCharacterData(key),
          level: 60,
          promotion: 5,
          core: 6,
        }),
        ...wengineTagMapNodeEntries(wengines[0]),
        ...discsToTagMapNodeEntries([]),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ]),
    frames: [{ tag: target.tag, multiplier: 1 }],
    wengines,
    discsBySlot,
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters,
    numWorkers: 1,
    numOfBuilds: 5,
    setProgress: () => {},
  })!
}

test('a level-one W-Engine is eliminated before expansion at the stronger copies’ cutoff', async () => {
  const strong = { ...maxedDevWengine('HellfireGears'), id: 'strong' }
  const weak = {
    ...maxedDevWengine('VortexArrow'),
    id: 'weak',
    level: 1,
    modification: 0,
    phase: 1,
  } as const
  const cfg = await damageConfig('Anby', seededDiscs(500), [
    strong,
    weak,
    { ...strong, id: 'copy' },
  ])
  const single = new Solver({ ...cfg, minimum: [...cfg.minimum] })
  const expected = await single.results
  expect(expected.slice(0, 2).map((b) => b.ids[0])).toEqual(['strong', 'copy'])
  const parallel = new Solver({
    ...cfg,
    minimum: [...cfg.minimum],
    numWorkers: 8,
  })
  expect(await parallel.results).toEqual(expected)
  expect(parallel.progress.total).toBe(single.progress.total)
  const limited = new Solver({ ...cfg, minimum: [expected.at(-1)!.value] })
  // Two of the three weapons remain. The third is excluded before any
  // worker asks to expand a configuration into 4+2 groups.
  expect(limited.progress.remaining).toBe((limited.progress.total * 2) / 3)
  expect(await limited.results).toEqual(expected)
}, 20000)

test.each([1000, 2000])(
  '%i discs eliminate most 4+2 combinations before dispatch at the top-five cutoff',
  async (size) => {
    const cfg = await damageConfig('Anby', seededDiscs(size), [engine])
    const single = new Solver({ ...cfg, minimum: [...cfg.minimum] })
    const expected = await single.results
    expect(expected).toHaveLength(5)
    const limited = new Solver({
      ...cfg,
      minimum: [expected[4].value],
      numWorkers: 8,
    })
    expect(limited.progress.remaining).toBeLessThan(single.progress.total / 4)
    expect(await limited.results).toEqual(expected)
    expect(limited.progress.computed + limited.progress.skipped).toBe(
      single.progress.total
    )
  },
  30000
)

test.each(['Anby', 'Yixuan', 'Aria'] as const)(
  '%s 4+2 top five match the complete ranking at an exact filtered cutoff',
  async (key) => {
    const slots = seededDiscs(100)
    const sets = [
      'WoodpeckerElectro',
      'BranchBladeSong',
      'HormonePunk',
    ] as const
    for (const slot of allDiscSlotKeys) {
      slots[slot] = slots[slot]
        .slice(0, slot < '3' ? 3 : 6)
        .map((d, i) => ({ ...d, setKey: sets[i % 3] }))
    }
    const cfg = await damageConfig(
      key,
      slots,
      [engine],
      [{ tag: { qt: 'initial', q: 'crit_' }, value: 20, isMax: false }]
    )
    // Keeping every legal build prevents a score cutoff from eliminating
    // a group. Repeat with the fifth score as an inclusive threshold.
    const all = new Solver({ ...cfg, minimum: [...cfg.minimum], topN: 2000 })
    const ranking = await all.results
    expect(all.progress.total).toBe(90 * 16)
    expect(ranking.length).toBeGreaterThan(5)
    expect(ranking.length).toBeLessThan(all.progress.total)
    const best = ranking.slice(0, 5)
    expect(best[4].value).toBeGreaterThan(0)
    for (const numWorkers of [1, 8]) {
      const solver = new Solver({
        ...cfg,
        numWorkers,
        minimum: [best[4].value, ...cfg.minimum.slice(1)],
      })
      expect(await solver.results).toEqual(best)
      expect(solver.progress.computed + solver.progress.skipped).toBe(
        all.progress.total
      )
    }
  }
)

test('empty allocations contribute neither builds nor progress', async () => {
  const solver = new Solver({
    nodes: [read({ q: 'score' }, 'sum')],
    minimum: [Number.NEGATIVE_INFINITY],
    candidates: [[{ id: 1, score: 2 }], [{ id: 2, score: 3 }]],
    filter: [[], [[1], []], [[1], [2]]],
    topN: 5,
    numWorkers: 1,
    setProgress: () => {},
  })
  expect(await solver.results).toEqual([{ ids: [1, 2], value: 5 }])
  expect(solver.progress).toEqual({
    total: 1,
    remaining: 0,
    computed: 1,
    skipped: 0,
    failed: 0,
  })
})

test.each([500, 2000])(
  '%i discs keep exact top scores and input-order ties after grouped and unrestricted pruning',
  async (size) => {
    const discsBySlot = objKeyMap(allDiscSlotKeys, (): ICachedDisc[] => [])
    let seed = 42
    const random = vi
      .spyOn(Math, 'random')
      .mockImplementation(
        () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
      )
    try {
      for (let i = 0; i < size; ++i) {
        const slot = allDiscSlotKeys[i % allDiscSlotKeys.length]
        discsBySlot[slot].push({
          ...randomDevDisc(slot),
          id: `disc-${size - i}`,
          // All products are legal in both modes.
          setKey: Number(slot) <= 4 ? 'AstralVoice' : 'BloodwingNocturne',
        })
      }
    } finally {
      random.mockRestore()
    }

    const topN = 8
    const request = {
      ty: 'init' as const,
      discsBySlot,
      wengines: [engine, { ...engine, id: 'copy' }],
      setFilter2: [],
      setFilter4: [],
      nodes: [read({ q: 'atk' }, 'sum')],
      minimum: [0],
      numOfBuilds: topN,
    }
    // Independent additive reference. Every suffix is available to every
    // prefix, so only the best eight prefixes can contribute a winning build.
    const { candidates } = configFromRequest(
      { ...request, allowRainbow: true, numWorkers: 1 },
      () => {}
    )!
    let expected = [{ ids: [] as string[], value: 0 }]
    for (const slot of candidates) {
      expected = expected
        .flatMap(({ ids, value }) =>
          slot.map((item) => ({
            ids: [...ids, item.id],
            value: value + (item['atk'] ?? 0),
          }))
        )
        .sort((a, b) => b.value - a.value)
        .slice(0, topN)
    }
    for (const allowRainbow of [true, false]) {
      for (const numWorkers of [1, 4]) {
        const cfg = configFromRequest(
          { ...request, allowRainbow, numWorkers },
          () => {}
        )!
        const solver = new Solver(cfg)
        const { remaining, total } = solver.progress
        expect(remaining).toBe(2 * topN ** allDiscSlotKeys.length)
        expect(remaining).toBeLessThan(total)
        expect(solver.info.size).toBe(numWorkers)
        expect(await solver.results).toEqual(expected)
        expect(solver.progress.computed + solver.progress.skipped).toBe(total)
      }
    }
  },
  20000
)

test.each([1, 5, 10])(
  'top %i agrees with exhaustive enumeration',
  async (topN) => {
    let seed = 42
    const next = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) % 7
    const slots = objKeyMap(allDiscSlotKeys, (slot) => [
      disc(slot, 'AstralVoice'),
      disc(slot, 'BloodwingNocturne'),
      ...(slot === '1' ? [disc(slot, 'ChaoticMetal')] : []),
    ])
    const engines = [engine, { ...engine, id: 'other' }]
    const items = [engines, ...allDiscSlotKeys.map((slot) => slots[slot])].map(
      (slot) =>
        slot.map(({ id }) => ({
          id,
          score: next(),
          stat: next(),
          AstralVoice: Number(id.startsWith('AstralVoice-')),
        }))
    )
    const all = items.reduce<typeof items>(
      (acc, slot) =>
        acc.flatMap((build) => slot.map((item) => [...build, item])),
      [[]]
    )
    for (const numWorkers of [1, 8]) {
      for (const mode of ['any', 'grouped', 'explicit', 'impossible']) {
        const explicit = mode === 'explicit'
        const lower = mode === 'impossible' ? 100 : 17
        const upper = 25
        const legal = all.filter((build) => {
          if (mode === 'any') return true
          const sets = build.slice(1).map((item) => item.id.split('-')[0])
          const four = sets.find(
            (key) => sets.filter((k) => k === key).length === 4
          )
          return (
            four &&
            new Set(sets).size === 2 &&
            (!explicit ||
              (four === 'AstralVoice' && sets.includes('BloodwingNocturne')))
          )
        })
        const expected = legal
          .filter((b) => {
            const total = b.reduce((n, i) => n + i.stat, 0)
            return total >= lower && total <= upper
          })
          .map((b) => ({
            ids: b.map((i) => i.id),
            value:
              b.reduce((n, i) => n + i.score, 0) +
              (mode === 'grouped' &&
              b.filter((i) => i.id.startsWith('AstralVoice-')).length === 4
                ? 5
                : 0),
          }))
          .sort((a, b) => b.value - a.value)
        const stat = read({ q: 'stat' }, 'sum')
        const score = read({ q: 'score' }, 'sum')
        const target =
          mode === 'grouped'
            ? sum(score, cmpGE(read({ q: 'AstralVoice' }, 'sum'), 4, 5, 0))
            : score
        const solver = new Solver({
          nodes: [target, stat, prod(-1, stat)],
          // Pando’s numeric index signature also covers the string ID.
          candidates: items as unknown as Candidate<string>[][],
          minimum: [Number.NEGATIVE_INFINITY, lower, -upper],
          topN,
          numWorkers,
          setProgress: () => {},
          ...(mode === 'any'
            ? {}
            : {
                groupReadKeys: ['AstralVoice'],
                filter: rainbowFilter({
                  discsBySlot: slots,
                  wengines: engines,
                  setFilter2: explicit ? ['BloodwingNocturne'] : [],
                  setFilter4: explicit ? ['AstralVoice'] : [],
                }),
              }),
        })
        const results = await solver.results
        expect(results.map((r) => r.value)).toEqual(
          expected.slice(0, topN).map((r) => r.value)
        )
        expect(new Set(results.map((r) => r.ids.join())).size).toBe(
          results.length
        )
        for (const result of results) expect(expected).toContainEqual(result)
        const { remaining, computed, skipped, total } = solver.progress
        expect(remaining).toBe(0)
        expect(computed + skipped).toBe(total)
        expect(total).toBe(legal.length)
      }
    }
  },
  20000
)

// The registered buffs in formula/src/data/{disc,char}/sheets and W-Engine
// tables in data/wengine/util.ts supply the thresholds and scores. Equipment
// follows stats/Data/{Characters,Wengine} and consts/src/disc.ts.
test.each([
  ['BranchBladeSong', BranchBladeSong.buffs.set4_passive],
  [
    'KingOfTheSummit',
    KingOfTheSummit.buffs.set4_team_launchExSpecialOrChain_crit_dmg_,
  ],
  [
    'BloodwingNocturne',
    BloodwingNocturne.buffs.set4_team_launchExSpecialOrChain_sharp_dmg_,
  ],
  ['ThornedRose', ThornedRose.buffs.set4_crit_],
  ['Evelyn', Evelyn.buffs.ability_chainSkill_mv_mult],
] as const)(
  'prunes multi-engine rainbow builds across the %s threshold',
  async (sheet, buff) => {
    const key = sheet === 'Evelyn' ? 'Evelyn' : 'Anby'
    const members =
      key === 'Evelyn' ? ([key, 'Anby'] as const) : ([key] as const)
    const set = sheet === 'Evelyn' ? 'SwingJazz' : sheet
    const weapon: ICachedWengine =
      key === 'Evelyn' ? { ...engine, key: 'TheBrimstone' } : engine
    const wengines: ICachedWengine[] = [
      weapon,
      { ...weapon, id: 'copy' },
      {
        ...weapon,
        id: 'other',
        level: 59,
        key: key === 'Evelyn' ? 'StarlightEngine' : 'SteamOven',
      },
    ]
    await loadFormulaSheets(
      members,
      wengines.map((w) => w.key)
    )
    const discsBySlot = objKeyMap(allDiscSlotKeys, (slot): ICachedDisc[] => {
      const strong = disc(
        slot,
        slot === '5' ? 'AstralVoice' : slot === '6' ? 'ChaoticMetal' : set
      )
      if (sheet === 'ThornedRose' && slot >= '4') strong.mainStatKey = 'def_'
      else if (sheet === 'BranchBladeSong' && slot === '6')
        strong.mainStatKey = 'anomMas_'
      else if (slot === '4') strong.mainStatKey = 'crit_'
      else strong.substats = [{ key: 'crit_', upgrades: 5 }]
      const alternate = slot === '1' ? 'PufferElectro' : strong.setKey
      return [strong, { ...disc(slot, alternate), id: `low-${slot}` }]
    })
    const calc = zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            level: 60,
            promotion: 5,
            core: 6,
          })
        )
      ),
      ...withMember(
        key,
        ...wengineTagMapNodeEntries(weapon),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) => discsBySlot[slot][0])
        )
      ),
      ...(sheet === 'KingOfTheSummit' || sheet === 'BloodwingNocturne'
        ? withPreset(
            'preset0',
            conditionalEntries(sheet, key, null)('launchExSpecialOrChain', 1)
          )
        : []),
    ])
    const cfg = createOptimizeConfig({
      characterKey: key,
      calc,
      frames: [
        { tag: buff.tag, multiplier: 1 },
        { tag: own.base.atk.tag, multiplier: 1 },
      ],
      allowRainbow: true,
      setFilter2: [],
      setFilter4: [],
      statFilters: [],
      wengines,
      discsBySlot,
      numWorkers: 1,
      // Include tied builds from both copies of the first W-Engine.
      numOfBuilds: 65,
      setProgress: () => {},
    })!
    const score = compile([cfg.nodes[0]], 'q', cfg.candidates.length)
    const all = cfg.candidates.reduce<typeof cfg.candidates>(
      (builds, slot) =>
        builds.flatMap((build) => slot.map((item) => [...build, item])),
      [[]]
    )
    const expected = all.map((build) => ({
      ids: build.map((c) => c.id),
      value: score(build)[0],
    }))
    expect(
      new Set(
        expected
          .filter((b) => b.ids[0] === weapon.id && b.ids[1] !== 'low-1')
          .map((b) => b.value)
      ).size
    ).toBeGreaterThan(1)
    expected.sort((a, b) => b.value - a.value)
    for (const numWorkers of [1, 2]) {
      const solver = new Solver({
        ...cfg,
        minimum: [...cfg.minimum],
        numWorkers,
      })
      expect(await solver.results).toEqual(expected.slice(0, cfg.topN))
      expect(solver.progress.skipped).toBeGreaterThan(0)
      expect(solver.progress.computed + solver.progress.skipped).toBe(
        all.length
      )
    }
  }
)

// 3.4, HakushinData c89ce79, equipment/33500.json:5. Four pieces give 10% CRIT
// Rate in any Ether Veil, here without turning on the set's own setting.
test.each([
  [0, 0],
  [1, 0.1],
])(
  'ranks White Water Ballad with a squad member’s Ether Veil at %i',
  async (etherVeil, bonus) => {
    const members = ['Anby', 'Lucia'] as const
    await loadFormulaSheets(members, [engine.key])
    const discsBySlot = objKeyMap(allDiscSlotKeys, (slot): ICachedDisc[] => {
      const isSet = slot <= '4'
      const item = disc(slot, isSet ? 'WhiteWaterBallad' : 'ChaoticMetal')
      const other = { ...disc(slot, 'PufferElectro'), id: 'three-pieces' }
      return slot === '1' ? [other, item] : [item]
    })
    const calc = zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries(initialCharacterData(member))
        )
      ),
      ...withPreset(
        'preset0',
        conditionalEntries('Lucia', 'Lucia', null)('etherVeil', etherVeil)
      ),
    ])
    const solver = new Solver(
      createOptimizeConfig({
        characterKey: 'Anby',
        calc,
        frames: [{ tag: own.final.crit_.tag, multiplier: 1 }],
        allowRainbow: true,
        setFilter2: [],
        setFilter4: [],
        statFilters: [],
        wengines: [engine],
        discsBySlot,
        numWorkers: 1,
        numOfBuilds: 2,
        setProgress: () => {},
      })!
    )
    const builds = await solver.results
    expect(builds).toHaveLength(2)
    expect(builds[0].value - builds[1].value).toBeCloseTo(bonus, 8)
    if (bonus) expect(builds[1].ids).toContain('three-pieces')
  }
)

function masteryDiscs(substats: ICachedDisc['substats'] = []) {
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot): ICachedDisc[] => [
    {
      ...disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
      substats,
    },
  ])
  const hp = discsBySlot['6'][0]
  const mastery = { ...hp, id: 'mastery', mainStatKey: 'anomMas_' } as const
  discsBySlot['6'].push(mastery)
  const equipped = (sixth: ICachedDisc) =>
    discsToTagMapNodeEntries(
      allDiscSlotKeys.map((slot) =>
        slot === '6' ? sixth : discsBySlot[slot][0]
      )
    )
  return { discsBySlot, hp, mastery, equipped }
}

// 3.4 char_Aria_gen.json:216 and stats/Data/Characters/Aria.json:7–34.
// Slot 6 S-rank +15 Mastery adds 30% (consts/src/disc.ts:96–115,141–162).
// Both builds have the same four substats, nine rolls and 4+2 set bonuses.
test.each([
  ['Aria', 0],
  ['Anby', 0],
  ['Aria', 2],
  ['Anby', 2],
] as const)(
  'Perfect Pitch Abloom on %s’s Anomaly at M%i ranks initial Mastery and matches both sheet scores',
  async (source, mindscape) => {
    const key = 'Aria'
    const weapon = { ...engine, key: 'RainforestGourmet' } as const
    const members = source === key ? ([key] as const) : ([key, source] as const)
    await loadFormulaSheets(members, [weapon.key])
    const { discsBySlot, hp, mastery, equipped } = masteryDiscs([
      { key: 'crit_', upgrades: 3 },
      { key: 'crit_dmg_', upgrades: 2 },
      { key: 'pen', upgrades: 2 },
      { key: 'anomProf', upgrades: 2 },
    ])
    const view = (sixth: ICachedDisc) =>
      zzzCalculatorWithEntries([
        ...teamData(members),
        ...members.flatMap((agent) =>
          withMember(
            agent,
            ...charTagMapNodeEntries({
              ...initialCharacterData(agent),
              promotion: 5,
              mindscape: agent === key ? mindscape : 0,
            })
          )
        ),
        ...withMember(
          key,
          ...wengineTagMapNodeEntries(weapon),
          ...equipped(sixth)
        ),
        ...withPreset(
          'preset0',
          own.common.critMode.add('avg'),
          conditionalEntries(key, key, null)('momentOfDelusion', 1),
          conditionalEntries(
            key,
            key,
            null
          )(
            'abloomContributor',
            source === key ? 0 : Number(getCharacterMeta(source).id)
          )
        ),
        enemy.common.def.add(953),
        enemy.common.unstun_.add(1),
      ])
    const tag = Aria.formulas.perfectPitchAbloomDmg.tag
    const low = view(hp)
    const cfg = createOptimizeConfig({
      characterKey: key,
      calc: low,
      frames: [{ tag, multiplier: 1 }],
      allowRainbow: false,
      setFilter2: [],
      setFilter4: [],
      statFilters: [],
      wengines: [weapon],
      discsBySlot,
      numWorkers: 1,
      numOfBuilds: 2,
      setProgress: () => {},
    })
    const results = await new Solver(cfg!).results
    expect(results.map((r) => r.ids[6])).toEqual([mastery.id, hp.id])
    // char_Aria_gen.json:232–240. At 196.3 and 151 Mastery M1 gives 73.15%
    // and 50.5% CRIT Rate. M2 ignores 24% DEF with Moment active.
    const average = mindscape ? [1.182875, 1.12625] : [1, 1]
    expect(results[0].value / results[1].value).toBeCloseTo(
      (1.3 * average[0]) / average[1],
      5
    )
    for (const [index, calc] of [view(mastery), low].entries()) {
      const sheet = calc.withTag({ src: key, dst: key, preset: 'preset0' })
      expect(sheet.compute(own.initial.anomMas).val).toBeCloseTo(
        index === 0 ? 196.3 : 151
      )
      const target = sheet
        .listFormulas(own.listing.formulas)
        .find((r) => r.tag.name === tag.name)!
      expect(results[index].value).toBeCloseTo(sheet.compute(target).val)
      if (source === 'Anby') {
        // 3.4 Anby.json:7–34, Electric_System 125% (BuffTemplateTb.json:40–334)
        // and char_Aria_gen.json:217. Aria's disc PEN and AP don't enter Shock.
        const def = 794 / (794 + 953 * (mindscape ? 0.76 : 1))
        const shock =
          (95 + 59 * 5.423 + 169 + 75) * 1.25 * 0.93 * 2 * def * average[index]
        expect(results[index].value).toBeCloseTo(
          shock * (index === 0 ? 2.80709 : 2.1593)
        )
      }
    }
  }
)

test('ordinary Luminize ranks initial ATK through Jane and matches both sheet scores', async () => {
  const members = ['Remielle', 'Jane', 'Yanagi'] as const
  const weapon = { ...engine, key: 'OdeOfResurrectedWings' } as const
  await loadFormulaSheets(members, [weapon.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
  ])
  const option = (key: 'atk' | 'def'): ICachedDisc => ({
    ...disc('1', 'AstralVoice'),
    level: 0,
    id: key,
    substats: [
      { key, upgrades: 1 },
      { key: 'crit_', upgrades: 1 },
      { key: 'crit_dmg_', upgrades: 1 },
    ],
  })
  discsBySlot['1'] = [option('def'), option('atk')]
  const view = (first: ICachedDisc) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((key) =>
        withMember(
          key,
          ...charTagMapNodeEntries({
            ...initialCharacterData(key),
            level: 60,
            promotion: 5,
            core: 6,
          })
        )
      ),
      ...withMember(
        'Remielle',
        ...wengineTagMapNodeEntries(weapon),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) =>
            slot === '1' ? first : discsBySlot[slot][0]
          )
        )
      ),
      ...withPreset(
        'preset0',
        conditionalEntries(
          'Remielle',
          'Remielle',
          null
        )('voidflareContributor', Number(getCharacterMeta('Jane').id)),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const tag = Remielle.formulas.assist_luminize_dmg.tag
  const [low, high] = discsBySlot['1'].map(view)
  const cfg = createOptimizeConfig({
    characterKey: 'Remielle',
    calc: low,
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [weapon],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 2,
    setProgress: () => {},
  })
  const results = await new Solver(cfg!).results
  expect(results.map((r) => r.ids[1])).toEqual(['atk', 'def'])
  expect(results[0].value).toBeGreaterThan(results[1].value)
  for (const [index, calc] of [high, low].entries()) {
    const sheet = calc.withTag({
      src: 'Remielle',
      dst: 'Remielle',
      preset: 'preset0',
    })
    expect(sheet.compute(own.initial.atk).val).toBeLessThan(4000)
    const target = sheet
      .listFormulas(own.listing.formulas)
      .find((r) => r.tag.name === tag.name)!
    expect(results[index].value).toBeCloseTo(sheet.compute(target).val)
  }
})

// Freedom Blues takes 20% off the RES, so its hits still build up 10%.
test('Anomaly Buildup against 110% RES scores 0 unless a set lowers it, as on the sheet', async () => {
  const key = 'Anby'
  await loadFormulaSheets([key], [engine.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) =>
    slot === '5' || slot === '6'
      ? [disc(slot, 'SwingJazz')]
      : (['AstralVoice', 'FreedomBlues'] as const).map((set) => ({
          ...disc(slot, set),
          id: `${slot}-${set}`,
        }))
  )
  const view = (set: 'AstralVoice' | 'FreedomBlues') =>
    zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries(initialCharacterData(key)),
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map(
            (slot) =>
              discsBySlot[slot].find(({ setKey }) => setKey === set) ??
              discsBySlot[slot][0]
          )
        )
      ),
      ...withPreset(
        'preset0',
        conditionalEntries('FreedomBlues', key, null)('exSpecialHit', 1),
        own.common.critMode.add('avg'),
        enemy.common.anomBuildupRes_.electric.add(1.1)
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const { tag } = Anby.formulas.anomalyBuildupInst
  const cfg = createOptimizeConfig({
    characterKey: key,
    calc: view('AstralVoice'),
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: true,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 16,
    setProgress: () => {},
  })
  const [best, ...others] = await new Solver(cfg!).results
  expect(best.ids.slice(1, 5)).toEqual(
    ['1', '2', '3', '4'].map((slot) => `${slot}-FreedomBlues`)
  )
  expect(others.length).toBeGreaterThan(0)
  for (const { value } of others) expect(value).toBe(0)
  const sheet = (set: 'AstralVoice' | 'FreedomBlues') =>
    view(set)
      .withTag({ src: key, dst: key, preset: 'preset0' })
      .compute(read(tag, undefined)).val
  expect(sheet('AstralVoice')).toBe(0)
  expect(sheet('FreedomBlues')).toBeGreaterThan(0)
  expect(best.value).toBeCloseTo(sheet('FreedomBlues'))
})

// Norma's Core Passive turns in-combat Sheer Force into flat ATK
// (Norma.ts core_atk). Lucia's Darkbreaker supplies the Sheer Force.
test('Norma’s missiles rank ATK with squad Sheer Force ATK and match both sheet scores', async () => {
  const key = 'Norma'
  const members = [key, 'Lucia'] as const
  await loadFormulaSheets(members, [engine.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
  ])
  const option = (stat: 'atk' | 'def'): ICachedDisc => ({
    ...disc('1', 'AstralVoice'),
    level: 0,
    id: stat,
    substats: [{ key: stat, upgrades: 1 }],
  })
  discsBySlot['1'] = [option('def'), option('atk')]
  const view = (first: ICachedDisc) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            level: 60,
            promotion: 5,
            mindscape: member === key ? 6 : 0,
          })
        )
      ),
      ...withMember(
        key,
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) =>
            slot === '1' ? first : discsBySlot[slot][0]
          )
        )
      ),
      ...withPreset(
        'preset0',
        conditionalEntries('Lucia', 'Lucia', null)('darkbreaker', 1),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const tag = Norma.formulas.m6_dmg.tag
  const [low, high] = discsBySlot['1'].map(view)
  const cfg = createOptimizeConfig({
    characterKey: key,
    calc: low,
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 2,
    setProgress: () => {},
  })
  const results = await new Solver(cfg!).results
  expect(results.map((r) => r.ids[1])).toEqual(['atk', 'def'])
  expect(results[0].value).toBeGreaterThan(results[1].value)
  for (const [index, calc] of [high, low].entries()) {
    const sheet = calc.withTag({ src: key, dst: key, preset: 'preset0' })
    expect(sheet.compute(own.final.sheerForce).val).toBeGreaterThan(0)
    const target = sheet
      .listFormulas(own.listing.formulas)
      .find((r) => r.tag.name === tag.name)!
    expect(results[index].value).toBeCloseTo(sheet.compute(target).val)
  }
})

// Seed's Core Passive buffs the Attack teammate with the highest initial ATK
// (seedVanguard.ts), so a disc can decide whether Evelyn is that teammate.
test('a disc that makes Evelyn Seed’s Vanguard scores with the Vanguard buffs, as on the sheet', async () => {
  const key = 'Evelyn'
  const rival = 'Soldier0Anby'
  const members = ['Seed', rival, key] as const
  await loadFormulaSheets(members, [engine.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
  ])
  const option = (stat: 'atk' | 'def'): ICachedDisc => ({
    ...disc('1', 'AstralVoice'),
    id: stat,
    substats: [{ key: stat, upgrades: 1 }],
  })
  const [low, high] = [option('def'), option('atk')]
  discsBySlot['1'] = [low, high]
  const set = conditionalEntries('Seed', 'Seed', null)
  const view = (first: ICachedDisc, rivalAtk: number) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            level: 60,
            promotion: 5,
            core: 6,
          })
        )
      ),
      ...withMember(rival, ownBuff.initial.atk.add(rivalAtk)),
      ...withMember(
        key,
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) =>
            slot === '1' ? first : discsBySlot[slot][0]
          )
        )
      ),
      ...withPreset(
        'preset0',
        set('directStrike', 1),
        set('onslaught', 1),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const stats = (calc: ReturnType<typeof view>, src: CharacterKey) =>
    calc.withTag({ src, dst: src, preset: 'preset0' })
  const initialAtk = (first: ICachedDisc, src: CharacterKey) =>
    stats(view(first, 0), src).compute(own.initial.atk).val
  // The rival's ATK lies between Evelyn's with the one disc and the other.
  const rivalAtk =
    (initialAtk(low, key) + initialAtk(high, key)) / 2 - initialAtk(low, rival)
  const calcs = [high, low].map((first) => stats(view(first, rivalAtk), key))
  const dmg = calcs.map((calc) => calc.compute(own.final.common_dmg_).val)
  expect(dmg[0] - dmg[1]).toBeCloseTo(0.25)

  const tag = Evelyn.formulas.standardDmgInst.tag
  const cfg = createOptimizeConfig({
    characterKey: key,
    calc: view(low, rivalAtk),
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 2,
    setProgress: () => {},
  })
  const results = await new Solver(cfg!).results
  expect(results.map((r) => r.ids[1])).toEqual(['atk', 'def'])
  for (const [index, calc] of calcs.entries())
    expect(results[index].value).toBeCloseTo(
      calc.compute(read(tag, undefined)).val,
      6
    )
})

// Both squad effects count once per squad: 15% DMG (disc_SwingJazz_gen.json) and
// 25% DEF reduction (wengine_SpectralGaze_gen.json, phase 1).
test('squad effects that a teammate already gives score once, as on the sheet', async () => {
  const key = 'Koleda'
  const teammate = 'Lighter'
  const members = [key, teammate] as const
  const gaze: ICachedWengine = { ...engine, id: 'gaze', key: 'SpectralGaze' }
  await loadFormulaSheets(members, [engine.key, gaze.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'AstralVoice' : 'SwingJazz'),
  ])
  // Koleda's fourth Swing Jazz disc has no substats, the other disc has CRIT DMG
  const swing = { ...disc('1', 'SwingJazz'), id: 'swing' }
  const other: ICachedDisc = {
    ...disc('1', 'PufferElectro'),
    id: 'other',
    substats: [{ key: 'crit_dmg_', upgrades: 5 }],
  }
  discsBySlot['1'] = [swing, other]
  const gear = (wengine: ICachedWengine, first: ICachedDisc) => [
    ...wengineTagMapNodeEntries(wengine),
    ...discsToTagMapNodeEntries(
      allDiscSlotKeys.map((slot) =>
        slot === '1' ? first : discsBySlot[slot][0]
      )
    ),
  ]
  const view = (
    wengine: ICachedWengine,
    first: ICachedDisc,
    teammateGear = gear(gaze, swing)
  ) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            level: 60,
            promotion: 5,
            core: 6,
          }),
          ...(member === key ? gear(wengine, first) : teammateGear)
        )
      ),
      ...withPreset(
        'preset0',
        ...members.flatMap((member) => [
          conditionalEntries('SwingJazz', member, null)('chain_or_ult', 1),
          conditionalEntries(
            'SpectralGaze',
            member,
            null
          )('hit_aftershock_electric', 1),
        ]),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const onSheet = (calc: ReturnType<typeof view>) =>
    calc.withTag({ src: key, dst: key, preset: 'preset0' })
  const builds = [engine, gaze].flatMap((wengine) =>
    [swing, other].map((first) => ({ wengine, first }))
  )
  for (const { wengine, first } of builds) {
    const sheet = onSheet(view(wengine, first))
    expect(sheet.compute(own.final.common_dmg_).val).toBeCloseTo(0.15, 8)
    expect(sheet.compute(enemy.common.defRed_).val).toBeCloseTo(0.25, 8)
  }
  // Without the teammate's gear, Koleda's own gives both
  const alone = onSheet(view(gaze, swing, []))
  expect(alone.compute(own.final.common_dmg_).val).toBeCloseTo(0.15, 8)
  expect(alone.compute(enemy.common.defRed_).val).toBeCloseTo(0.25, 8)

  const tag = formulaCatalog[key]!['standardDmgInst'].dims['standardDmg']
  const cfg = createOptimizeConfig({
    characterKey: key,
    calc: view(engine, swing),
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: true,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine, gaze],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 4,
    setProgress: () => {},
  })
  const results = await new Solver(cfg!).results
  expect(results).toHaveLength(4)
  for (const { wengine, first } of builds) {
    const result = results.find(
      ({ ids }) => ids.includes(wengine.id) && ids.includes(first.id)
    )!
    expect(result.value).toBeCloseTo(
      onSheet(view(wengine, first)).compute(read(tag, undefined)).val,
      6
    )
  }
  // A second Swing Jazz adds nothing, so the CRIT DMG wins
  expect(results[0].ids).toContain('other')
})

// Dialyn's Rock adds 320% of the ATK of the Attack Agent before Dialyn, who is
// the last teammate when Dialyn is optimized (char_Dialyn_gen.json:272).
test('Dialyn’s Rock scores with the gear of the previous squad member, as on the sheet', async () => {
  const key = 'Dialyn'
  await loadFormulaSheets([key, 'Billy', 'Nicole', 'Yixuan'], [engine.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
  ])
  const option = (stat: 'atk' | 'def'): ICachedDisc => ({
    ...disc('1', 'AstralVoice'),
    id: stat,
    substats: [{ key: stat, upgrades: 1 }],
  })
  const [low, high] = [option('def'), option('atk')]
  discsBySlot['1'] = [low, high]
  const gear = (first: ICachedDisc) => [
    ...wengineTagMapNodeEntries(engine),
    ...discsToTagMapNodeEntries(
      allDiscSlotKeys.map((slot) =>
        slot === '1' ? first : discsBySlot[slot][0]
      )
    ),
  ]
  const tag = formulaCatalog[key]!['EXSpecialAttackRock_0'].dims['standardDmg']
  /** Scores both builds, and checks them against the sheet */
  const solve = async (
    teammates: CharacterKey[],
    teammateGear: ReturnType<typeof gear> = []
  ) => {
    const members: CharacterKey[] = [key, ...teammates]
    const view = (first: ICachedDisc) =>
      zzzCalculatorWithEntries([
        ...teamData(members),
        ...members.flatMap((member) =>
          withMember(
            member,
            ...charTagMapNodeEntries({
              ...initialCharacterData(member),
              level: 60,
              promotion: 5,
              core: 6,
            }),
            ...(member === key
              ? gear(first)
              : member === 'Nicole'
                ? []
                : teammateGear)
          )
        ),
        ...withPreset('preset0', own.common.critMode.add('avg')),
        enemy.common.def.add(953),
        enemy.common.unstun_.add(1),
      ])
    const cfg = createOptimizeConfig({
      characterKey: key,
      calc: view(low),
      frames: [{ tag, multiplier: 1 }],
      allowRainbow: false,
      setFilter2: [],
      setFilter4: [],
      statFilters: [],
      wengines: [engine],
      discsBySlot,
      numWorkers: 1,
      numOfBuilds: 2,
      setProgress: () => {},
    })
    const results = await new Solver(cfg!).results
    expect(results.map((r) => r.ids[1])).toEqual(['atk', 'def'])
    for (const [index, first] of [high, low].entries())
      expect(results[index].value).toBeCloseTo(
        view(first)
          .withTag({ src: key, dst: key, preset: 'preset0' })
          .compute(read(tag, undefined)).val,
        6
      )
    return results[0].value
  }
  const bare = await solve(['Nicole', 'Billy'])
  const weapon = await solve(
    ['Nicole', 'Billy'],
    wengineTagMapNodeEntries(engine)
  )
  const weaponAndDiscs = await solve(['Nicole', 'Billy'], gear(high))
  expect(weapon).toBeGreaterThan(bare)
  expect(weaponAndDiscs).toBeGreaterThan(weapon)
  // Nicole is Support, so with her last there is no bonus left to gear for
  const reordered = await solve(['Billy', 'Nicole'], gear(high))
  expect(reordered).toBeLessThan(bare)
  expect(reordered).toBeCloseTo(await solve(['Billy', 'Nicole']), 6)
  // Yixuan's Sheer Force
  expect(await solve(['Nicole', 'Yixuan'], gear(high))).toBeGreaterThan(
    await solve(['Nicole', 'Yixuan'])
  )
})

test('Starlight - Billy’s Ultimate at 2 Brilliant Starlight stacks scores as on the sheet', async () => {
  const key = 'StarlightBilly'
  const members = [key, 'PanYinhu'] as const
  await loadFormulaSheets(members, [engine.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
  ])
  // Sheer Force comes from HP and ATK, so these two only differ through it
  const option = (stat: 'hp_' | 'def_'): ICachedDisc => ({
    ...disc('1', 'AstralVoice'),
    id: stat,
    substats: [{ key: stat, upgrades: 5 }],
  })
  discsBySlot['1'] = [option('def_'), option('hp_')]
  const set = conditionalEntries(key, key, null)
  const view = (first: ICachedDisc, brilliantStarlight: number) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            level: 60,
            promotion: 5,
            core: 6,
            mindscape: member === key ? 6 : 0,
          })
        )
      ),
      ...withMember(
        key,
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) =>
            slot === '1' ? first : discsBySlot[slot][0]
          )
        )
      ),
      ...withPreset(
        'preset0',
        set('brilliantStarlight', brilliantStarlight),
        conditionalEntries('PanYinhu', 'PanYinhu', null)('meridian_flow', 1),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const tag =
    formulaCatalog[key]!['UltimateStarlightKnightFlyingKick_0'].dims['sheerDmg']
  const score = (calc: ReturnType<typeof view>) =>
    calc
      .withTag({ src: key, dst: key, preset: 'preset0' })
      .compute(read(tag, undefined)).val
  const [low, high] = discsBySlot['1']
  const cfg = createOptimizeConfig({
    characterKey: key,
    calc: view(low, 2),
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 2,
    setProgress: () => {},
  })
  const results = await new Solver(cfg!).results
  expect(results.map((r) => r.ids[1])).toEqual(['hp_', 'def_'])
  for (const [index, first] of [high, low].entries()) {
    expect(results[index].value).toBeCloseTo(score(view(first, 2)), 6)
    expect(results[index].value).toBeGreaterThan(score(view(first, 0)))
  }
})

// #264: 1 ordinary Voidflare after entry leaves 2 Special and 1 ordinary.
test('full-store Luminize scores a mixed store as the sheet does', async () => {
  const members = ['Remielle', 'Jane', 'Yanagi'] as const
  const weapon = { ...engine, key: 'OdeOfResurrectedWings' } as const
  await loadFormulaSheets(members, [weapon.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
  ])
  const option = (key: 'atk' | 'def'): ICachedDisc => ({
    ...disc('1', 'AstralVoice'),
    level: 0,
    id: key,
    substats: [
      { key, upgrades: 1 },
      { key: 'crit_', upgrades: 1 },
      { key: 'crit_dmg_', upgrades: 1 },
    ],
  })
  discsBySlot['1'] = [option('def'), option('atk')]
  const cond = Remielle.conditionals
  const set = conditionalEntries('Remielle', 'Remielle', null)
  const view = (first: ICachedDisc) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((key) =>
        withMember(
          key,
          ...charTagMapNodeEntries({
            ...initialCharacterData(key),
            level: 60,
            promotion: 5,
            core: 6,
            mindscape: key === 'Remielle' ? 1 : 0,
          })
        )
      ),
      ...withMember(
        'Remielle',
        ...wengineTagMapNodeEntries(weapon),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) =>
            slot === '1' ? first : discsBySlot[slot][0]
          )
        )
      ),
      ...withPreset(
        'preset0',
        set('voidflareContributor', Number(getCharacterMeta('Jane').id)),
        set(
          cond.storedVoidflares.name,
          cond.storedVoidflares.list.indexOf('1') + 1
        ),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const { formulas } = Remielle
  const tag = formulas.basic_rainbowsEnd_fullStoreLuminize_dmg.tag
  const [low, high] = discsBySlot['1'].map(view)
  const cfg = createOptimizeConfig({
    characterKey: 'Remielle',
    calc: low,
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [weapon],
    discsBySlot,
    numWorkers: 1,
    numOfBuilds: 2,
    setProgress: () => {},
  })
  const results = await new Solver(cfg!).results
  expect(results.map((r) => r.ids[1])).toEqual(['atk', 'def'])
  for (const [index, calc] of [high, low].entries()) {
    const sheet = calc.withTag({
      src: 'Remielle',
      dst: 'Remielle',
      preset: 'preset0',
    })
    const listed = (name: string) =>
      sheet.listFormulas(own.listing.formulas).find((r) => r.tag.name === name)
    const target = listed(tag.name)!
    const value = sheet.compute(target).val
    // Both kinds count: more than the ordinary Voidflare alone
    const ordinary = sheet.compute(
      listed(formulas.basic_rainbowsEnd_luminize_dmg.name)!
    ).val
    expect(ordinary).toBeGreaterThan(0)
    expect(value).toBeGreaterThan(ordinary)
    expect(results[index].value).toBeCloseTo(value)
  }
})

// 3.4 stats/Data/Characters/Yuzuha.json:7–34 and consts/src/disc.ts:141–162.
// Core A gives 100 Mastery, or 130 with the slot 6 disc. Tanuki Wish then
// adds 6% Anomaly DMG (HakushinData c89ce79 character/1411.json:1732–1733).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Yuzuha_MathSkill.json#L234-L255
test('Optimize scores Yuzuha’s Mastery once on both Vortex listings during Tanuki Wish', async () => {
  const members = ['Velina', 'Yuzuha'] as const
  const weapon = { ...engine, key: 'WeepingCradle' } as const
  await loadFormulaSheets(members, [weapon.key])
  const { discsBySlot, hp, mastery, equipped } = masteryDiscs()
  const tag = Yuzuha.formulas.vortexDmgInst_physical.tag
  for (const wish of [0, 1]) {
    const view = (sixth: ICachedDisc) =>
      zzzCalculatorWithEntries([
        ...teamData(members),
        ...members.flatMap((key) =>
          withMember(
            key,
            ...charTagMapNodeEntries({
              ...initialCharacterData(key),
              promotion: 5,
              core: 1,
            })
          )
        ),
        ...withMember(
          'Yuzuha',
          ...wengineTagMapNodeEntries(weapon),
          ...equipped(sixth)
        ),
        ...withPreset(
          'preset0',
          own.common.critMode.add('avg'),
          conditionalEntries('Yuzuha', 'Yuzuha', null)('tanuki_wish', wish)
        ),
        enemy.common.def.add(953),
        enemy.common.unstun_.add(1),
      ])
    const low = view(hp)
    const cfg = createOptimizeConfig({
      characterKey: 'Yuzuha',
      calc: low,
      frames: [{ tag, multiplier: 1 }],
      allowRainbow: false,
      setFilter2: [],
      setFilter4: [],
      statFilters: [],
      wengines: [weapon],
      discsBySlot,
      numWorkers: 1,
      numOfBuilds: 2,
      setProgress: () => {},
    })
    const results = await new Solver(cfg!).results
    expect(results).toHaveLength(2)
    expect(results[0].value / results[1].value).toBeCloseTo(wish ? 1.06 : 1, 6)
    if (wish) expect(results[0].ids[6]).toBe(mastery.id)
    for (const result of results) {
      const calc = result.ids[6] === mastery.id ? view(mastery) : low
      for (const key of members) {
        const sheet = calc.withTag({ src: key, dst: key, preset: 'preset0' })
        const target = sheet
          .listFormulas(own.listing.formulas)
          .find((r) => r.tag.name === tag.name)!
        expect(result.value).toBeCloseTo(sheet.compute(target).val)
      }
    }
  }
})

// Use the contributor and trigger from 3.4 Run B with synthetic 50% coverage.
// https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213
test('Optimize scores a Joyau Dore candidate like the listed Sweeping Abloom at 50% coverage', async () => {
  const members = ['Velina', 'Roxy'] as const
  const joyau = { ...engine, key: 'JoyauDore', id: 'joyau' } as const
  await loadFormulaSheets(members, [engine.key, joyau.key])
  const discs = allDiscSlotKeys.map((slot) =>
    disc(slot, slot <= '4' ? 'AstralVoice' : 'SwingJazz')
  )
  const view = (weapon: ICachedWengine) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((key) =>
        withMember(key, ...charTagMapNodeEntries(initialCharacterData(key)))
      ),
      ...withMember(
        'Velina',
        ...wengineTagMapNodeEntries(weapon),
        ...discsToTagMapNodeEntries(discs)
      ),
      ...withPreset(
        'preset0',
        own.common.critMode.add('avg'),
        conditionalEntries('anomaly', 'Roxy', null)('windswept', 1),
        conditionalEntries('Velina', 'Velina', null)('windAbloom', 2),
        conditionalEntries(
          'Velina',
          'Velina',
          null
        )('windContributor', Number(getCharacterMeta('Roxy').id)),
        conditionalEntries('JoyauDore', 'Velina', null)('windExSpecialUsed', 2),
        conditionalEntries('JoyauDore', 'Roxy', null)('buildupMissed', 0.5)
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const tag = Velina.formulas.windAbloomDmg.tag
  const cfg = createOptimizeConfig({
    characterKey: 'Velina',
    calc: view(engine),
    frames: [{ tag, multiplier: 1 }],
    allowRainbow: false,
    setFilter2: [],
    setFilter4: [],
    statFilters: [],
    wengines: [engine, joyau],
    discsBySlot: objKeyMap(allDiscSlotKeys, (slot) =>
      discs.filter((d) => d.slotKey === slot)
    ),
    numWorkers: 1,
    numOfBuilds: 1,
    setProgress: () => {},
  })
  const [best] = await new Solver(cfg!).results
  expect(best.ids).toEqual([joyau.id, ...discs.map((d) => d.id)])
  const sheet = view(joyau).withTag({
    src: 'Velina',
    dst: 'Velina',
    preset: 'preset0',
  })
  const target = sheet
    .listFormulas(own.listing.formulas)
    .find((r) => r.tag.name === tag.name)!
  expect(best.value).toBeGreaterThan(0)
  expect(best.value).toBeCloseTo(sheet.compute(target).val, 8)
})

// 3.4 HakushinData c89ce79, character/1261.json:270-274 and 1177-1181: both hits
// also count as Dash Attacks from Potential Lv. 1. Each set has one bonus for
// Basic Attacks and Dash Attacks.
test.each(
  [0, 1].flatMap((potential) =>
    (
      [
        ['PolarMetal', 'standardDmg'],
        ['ShockstarDisco', 'dazeBuildup'],
      ] as const
    ).flatMap(([set, dim]) =>
      [
        'BasicAttackDancingBlades_5',
        'EXSpecialAttackAerialSweepClearout_0',
        'BasicAttackSalchowJump_0',
      ].map((name) => ({ potential, set, dim, name }))
    )
  )
)(
  'Optimize scores Jane’s $name $dim with $set as on the sheet at Potential Lv. $potential',
  async ({ potential, set, dim, name }) => {
    const key = 'Jane'
    await loadFormulaSheets([key], [engine.key])
    const discs = allDiscSlotKeys.map((slot) =>
      disc(slot, slot <= '4' ? set : 'SwingJazz')
    )
    const calc = zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries({ ...initialCharacterData(key), potential }),
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries(discs)
      ),
      ...withPreset('preset0', own.common.critMode.add('avg')),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
    const cfg = createOptimizeConfig({
      characterKey: key,
      calc,
      frames: [{ tag: toTag({ sheet: key, name, dim })!, multiplier: 1 }],
      allowRainbow: false,
      setFilter2: [],
      setFilter4: [],
      statFilters: [],
      wengines: [engine],
      discsBySlot: objKeyMap(allDiscSlotKeys, (slot) =>
        discs.filter((d) => d.slotKey === slot)
      ),
      numWorkers: 1,
      numOfBuilds: 1,
      setProgress: () => {},
    })
    const [best] = await new Solver(cfg!).results
    const sheet = calc.withTag({ src: key, dst: key, preset: 'preset0' })
    const target = sheet
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === name && tag.q === dim)!
    expect(best.value).toBeGreaterThan(0)
    expect(best.value).toBeCloseTo(sheet.compute(target).val, 8)
  }
)

const enemyDisorderHits = [
  {
    key: 'Kafka',
    mindscape: 6,
    formulas: [
      Kafka.formulas.core_lightningSurge_dmg,
      Kafka.formulas.basic_lightningSurge_dmg,
      Kafka.formulas.exSpecial_lightningSurge_dmg,
      Kafka.formulas.m4_lightningSurge_dmg,
      Kafka.formulas.basic_polarityDisorder_dmg,
      Kafka.formulas.ult_polarityDisorder_dmg,
    ],
  },
  {
    key: 'NangongYu',
    mindscape: 0,
    formulas: [NangongYu.formulas.polarityDisorder_dmg],
  },
] as const
// Choices: 0 is unset (Electric), 6 Frost, 8 Genesis Flare
test.each(
  enemyDisorderHits.flatMap((agent) =>
    [0, 6, 8].map((enemyAnomaly) => ({ ...agent, enemyAnomaly }))
  )
)(
  '$key’s Disorder hits score as on the sheet for Anomaly $enemyAnomaly on the enemy',
  async ({ key, mindscape, formulas, enemyAnomaly }) => {
    const members = [key, 'Burnice'] as const
    await loadFormulaSheets(members, [engine.key])
    const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
      disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'FreedomBlues'),
    ])
    const calc = zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            level: 60,
            promotion: 5,
            mindscape: member === key ? mindscape : 0,
          })
        )
      ),
      ...withMember(
        key,
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) => discsBySlot[slot][0])
        )
      ),
      ...withPreset(
        'preset0',
        // Set by the teammate, for the whole squad
        conditionalEntries(
          'anomaly',
          'Burnice',
          null
        )('enemyAnomaly', enemyAnomaly),
        conditionalEntries('anomaly', key, null)('anomTimePassed', 3),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.res_.electric.add(0.4),
      enemy.common.res_.ice.add(0.2),
      enemy.common.res_.fire.add(-0.2),
      enemy.common.unstun_.add(1),
    ])
    const sheet = calc.withTag({
      src: key,
      dst: key,
      preset: 'preset0',
    })
    for (const { tag } of formulas) {
      const cfg = createOptimizeConfig({
        characterKey: key,
        calc,
        frames: [{ tag, multiplier: 1 }],
        allowRainbow: false,
        setFilter2: [],
        setFilter4: [],
        statFilters: [],
        wengines: [engine],
        discsBySlot,
        numWorkers: 1,
        numOfBuilds: 1,
        setProgress: () => {},
      })
      const [result] = await new Solver(cfg!).results
      const target = sheet
        .listFormulas(own.listing.formulas)
        .find((r) => r.tag.name === tag.name)!
      expect(result.value, tag.name).toBeGreaterThan(0)
      expect(result.value, tag.name).toBeCloseTo(sheet.compute(target).val, 6)
    }
  }
)

// Windswept and Roxy's Additional Ability raise direct Wind DMG only (#295):
// HakushinData noun.json 3000011 and character/1621.json.
test('Windswept’s direct DMG bonuses score only direct Wind hits, as on the sheet', async () => {
  const members = ['Velina', 'Roxy', 'Billy'] as const
  await loadFormulaSheets(members, [engine.key])
  const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
    disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
  ])
  const view = (
    key: (typeof members)[number],
    windswept: boolean,
    contaminated: number
  ) =>
    zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            level: 60,
            promotion: 5,
          })
        )
      ),
      ...withMember(
        key,
        ...wengineTagMapNodeEntries(engine),
        ...discsToTagMapNodeEntries(
          allDiscSlotKeys.map((slot) => discsBySlot[slot][0])
        )
      ),
      ...withPreset(
        'preset0',
        ...(windswept
          ? [conditionalEntries('anomaly', 'Velina', null)('windswept', 1)]
          : []),
        ...(contaminated
          ? [
              conditionalEntries(
                'anomaly',
                'Velina',
                null
              )('contaminatedAttribute', contaminated),
            ]
          : []),
        own.common.critMode.add('avg')
      ),
      enemy.common.def.add(953),
      enemy.common.unstun_.add(1),
    ])
  const score = async (
    key: 'Velina' | 'Billy',
    windswept: boolean,
    contaminated = 0
  ) => {
    const tag = { Velina, Billy }[key].formulas.standardDmgInst.tag
    const calc = view(key, windswept, contaminated)
    const cfg = createOptimizeConfig({
      characterKey: key,
      calc,
      frames: [{ tag, multiplier: 1 }],
      allowRainbow: false,
      setFilter2: [],
      setFilter4: [],
      statFilters: [],
      wengines: [engine],
      discsBySlot,
      numWorkers: 1,
      numOfBuilds: 1,
      setProgress: () => {},
    })
    const [result] = await new Solver(cfg!).results
    const sheet = calc.withTag({ src: key, dst: key, preset: 'preset0' })
    const target = sheet
      .listFormulas(own.listing.formulas)
      .find((r) => r.tag.name === tag.name)!
    expect(result.value).toBeGreaterThan(0)
    expect(result.value).toBeCloseTo(sheet.compute(target).val)
    return result.value
  }
  // 10% Windswept + 8% Roxy, both on Velina's Wind hit only
  expect(
    (await score('Velina', true)) / (await score('Velina', false))
  ).toBeCloseTo(1.18, 8)
  expect(
    (await score('Billy', true)) / (await score('Billy', false))
  ).toBeCloseTo(1, 8)
  // Physical Contamination (4th option) extends both to Billy's hit (#296)
  expect(
    (await score('Billy', true, 4)) / (await score('Billy', false, 4))
  ).toBeCloseTo(1.18, 8)
})

// #402, #403 and #411. Only the owner's sheet declares the hit, so the search must
// resolve the optimized member's stats and attribute along with the owner's
// settings and bonuses.
const phoenixHits = {
  owner: 'Phoenix',
  hits: ['basicAbloomDmg', 'ultAbloomDmg', 'm4AbloomDmg'],
  conds: ['basicAbloom', 'ultAbloom', 'm4Abloom', 'sear'],
} as const
const vivianHits = {
  owner: 'Vivian',
  hits: ['coreAbloomDmg'],
  conds: ['abloom'],
} as const
// #405. At 1 Guard Feather
const vivianM6Hits = {
  owner: 'Vivian',
  hits: ['m6_guard_feather_abloom_dmg'],
  conds: ['guard_feathers_consumed'],
} as const
const burniceHits = {
  owner: 'Burnice',
  hits: ['exSpecialAbloomDmg'],
  conds: ['abloom'],
} as const
const graceHits = {
  owner: 'Grace',
  hits: ['grenadeAbloomDmg'],
  conds: ['abloom'],
} as const
// #420. Both at 1 stack
const nangongYuHits = {
  owner: 'NangongYu',
  hits: ['vibratoAbloomDmg', 'vibratoModifiedAbloomDmg'],
  conds: ['vibratoStacks', 'vibratoModifiedStacks'],
} as const
const promeiaHits = {
  owner: 'Promeia',
  hits: [
    'mercilessJudgmentAbloomDmg',
    'hangingJudgmentAbloomDmg',
    'glaciatingImpalementAbloomDmg',
    'promeiaM6AbloomDmg',
  ],
  conds: [
    'mercilessJudgmentAbloom',
    'hangingJudgmentAbloom',
    'glaciatingImpalementAbloom',
    'presumptionOfGuilt',
  ],
} as const
test.each([
  { key: 'Phoenix', ...phoenixHits },
  { key: 'Piper', ...phoenixHits },
  { key: 'Vivian', ...vivianHits },
  { key: 'Piper', ...vivianHits },
  { key: 'Vivian', ...vivianM6Hits },
  { key: 'Piper', ...vivianM6Hits },
  { key: 'Burnice', ...burniceHits },
  { key: 'Piper', ...burniceHits },
  { key: 'Grace', ...graceHits },
  { key: 'Piper', ...graceHits },
  { key: 'NangongYu', ...nangongYuHits },
  { key: 'Piper', ...nangongYuHits },
  { key: 'Promeia', ...promeiaHits },
  { key: 'Piper', ...promeiaHits },
] as const)(
  'scores $owner’s Abloom on $key like the calculator',
  async ({ key, owner, hits, conds }) => {
    const members = [owner, 'Piper'] as const
    const weapon = { ...engine, key: 'WeepingGemini' } as const
    await loadFormulaSheets(members, [weapon.key])
    const discsBySlot = objKeyMap(allDiscSlotKeys, (slot) => [
      disc(slot, slot === '5' || slot === '6' ? 'SwingJazz' : 'AstralVoice'),
    ])
    const option = (stat: 'atk' | 'def'): ICachedDisc => ({
      ...discsBySlot['1'][0],
      id: stat,
      substats: [{ key: stat, upgrades: 1 }],
    })
    discsBySlot['1'] = [option('def'), option('atk')]
    const view = (first: ICachedDisc) =>
      zzzCalculatorWithEntries([
        ...teamData(members),
        ...members.flatMap((member) =>
          withMember(
            member,
            ...charTagMapNodeEntries({
              ...initialCharacterData(member),
              level: 60,
              promotion: 5,
              core: 6,
              mindscape: 6,
              potential: 1,
            }),
            ...(member === key
              ? [
                  ...wengineTagMapNodeEntries(weapon),
                  ...discsToTagMapNodeEntries([
                    first,
                    ...allDiscSlotKeys
                      .slice(1)
                      .map((slot) => discsBySlot[slot][0]),
                  ]),
                ]
              : [])
          )
        ),
        ...conds.map((cond) => conditionalEntries(owner, owner, null)(cond, 1)),
        own.common.critMode.add('avg'),
        enemy.common.def.add(953),
        enemy.common.res_.fire.add(0.2),
        enemy.common.unstun_.add(1),
      ])
    const scores = new Set<number>()
    for (const name of hits) {
      const cfg = createOptimizeConfig({
        characterKey: key,
        calc: view(option('def')),
        frames: [
          {
            tag: toTag({ sheet: owner, name, dim: 'anomalyDmg' })!,
            multiplier: 1,
          },
        ],
        allowRainbow: false,
        setFilter2: [],
        setFilter4: [],
        statFilters: [],
        wengines: [weapon],
        discsBySlot,
        numWorkers: 1,
        numOfBuilds: 2,
        setProgress: () => {},
      })
      const results = await new Solver(cfg!).results
      expect(results.map(({ ids }) => ids[1])).toEqual(['atk', 'def'])
      for (const [index, stat] of (['atk', 'def'] as const).entries()) {
        const sheet = view(option(stat)).withTag({
          src: key,
          dst: key,
          preset: 'preset0',
        })
        const target = sheet
          .listFormulas(own.listing.formulas)
          .find(({ tag }) => tag.name === name)!
        const { val } = sheet.compute(target)
        expect(val).toBeGreaterThan(0)
        expect(results[index].value).toBeCloseTo(val, 6)
        scores.add(val)
      }
    }
    expect(scores.size).toBe(2 * hits.length)
  }
)
