import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import { beforeAll, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  loadFormulaSheets,
  own,
  ownBuff,
  type TagMapNodeEntries,
  teamData,
  toTag,
  wengineTagMapNodeEntries,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

beforeAll(async () => {
  await loadFormulaSheets(
    ['Velina', 'Piper', 'Vivian', 'Roxy', 'Severian', 'Promeia'],
    ['JoyauDore']
  )
})

function squad({
  mates = [] as CharacterKey[],
  core = 6,
  mindscape = 0,
  windswept = ['Velina'] as CharacterKey[],
  event = 0,
  contributor = undefined as CharacterKey | undefined,
  stored = 0,
  live = 0,
  seconds = 0,
  tint = 0,
  otherAbloom = false,
  mastery = 0,
  joyauDoreStacks = undefined as number | undefined,
  def = 953,
  windRes = 0.3,
  extra = [] as TagMapNodeEntries,
} = {}) {
  const members: CharacterKey[] = ['Velina', ...mates]
  const select = conditionalEntries('Velina', 'Velina', null)
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          key,
          level: 60,
          promotion: 5,
          potential: 0,
          basic: 1,
          dodge: 1,
          special: 1,
          assist: 1,
          chain: 1,
          core: key === 'Velina' ? core : 6,
          mindscape: key === 'Velina' ? mindscape : 0,
        }),
        ...(key === 'Promeia' ? [ownBuff.initial.anomMas.add(mastery)] : []),
        ...(joyauDoreStacks !== undefined && key === 'Velina'
          ? wengineTagMapNodeEntries({
              key: 'JoyauDore',
              level: 60,
              modification: 5,
              phase: 1,
            })
          : []),
        // Isolate a second attacker's Wind Abloom. Vivian's own five listed
        // attributes don't include Wind, so supply a fixed share for this control.
        ...(otherAbloom && key === 'Velina'
          ? ownBuff.combat.anom_mv_mult_.wind.addWithDmgType('abloom', 0.5)
          : [])
      )
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(def),
    enemy.common.unstun_.add(1),
    enemy.common.res_.wind.add(windRes),
    ...extra,
    ...windswept.map((src) =>
      conditionalEntries('anomaly', src, null)('windswept', 1)
    ),
    select('windAbloom', event),
    select(
      'windContributor',
      contributor ? Number(allStats.char[contributor].id) : 0
    ),
    select('windBuildupAtk', stored),
    select('exSpecialAtk', live),
    select('previousWindsweptSeconds', seconds),
    select('chromaticTint', tint),
    conditionalEntries(
      'JoyauDore',
      'Velina',
      null
    )('windExSpecialUsed', joyauDoreStacks ?? 0),
    ...(mates.includes('Vivian')
      ? [conditionalEntries('Vivian', 'Vivian', null)('abloom', 1)]
      : []),
  ])
  function damage(name: string, key: CharacterKey = 'Velina') {
    const view = calc.withTag({ src: key, dst: key })
    const target = view
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => (tag.name ?? tag.q) === name)
    return target && view.compute(target).val
  }
  return {
    damage,
    optimized() {
      const tag = toTag({
        sheet: 'Velina',
        name: 'windAbloomDmg',
        dim: 'derivedDmg',
      })!
      const [hit] = detach(
        [read({ ...tag, src: 'Velina', dst: 'Velina' })],
        calc,
        () => undefined
      )
      return calc.compute(hit).val
    },
    abloom: damage('windAbloomDmg'),
    wind: damage('anomalyDmgInst')!,
  }
}

// 3.4 stats/Data/Characters/Promeia.json (112 + 36 at F) and
// char_Promeia_gen.json:275. A point of initial Mastery above 150 adds 0.35%
// squad Abloom DMG. It joins the 10% of Velina's Tea Party.
it('raises Wind Abloom with Promeia’s squad Abloom bonus, but not Windswept or Vortex', () => {
  const compare = (mastery: number) =>
    squad({ mates: ['Promeia'], event: 1, mastery })
  const at = compare(2)
  const over = compare(3)
  expect(at.abloom).toBeGreaterThan(0)
  expect(over.abloom! / at.abloom!).toBeCloseTo((1.1 + 0.0035) / 1.1, 8)
  expect(over.wind).toBe(at.wind)
  for (const key of ['Velina', 'Promeia'] as const) {
    expect(at.damage('vortexDmgInst_ice', key)).toBeGreaterThan(0)
    // 114 AP at Core F, and 1.5 more from the point above 150
    expect(
      over.damage('vortexDmgInst_ice', key)! /
        at.damage('vortexDmgInst_ice', key)!
    ).toBeCloseTo(115.5 / 114, 8)
  }
})

// #141 Testing Decisions, CNPRODWin3.4.0 abilities 15611201–15611207.
it.each([
  [0, 0.85, 1.35],
  [1, 0.95, 1.55],
  [2, 1.05, 1.75],
  [3, 1.15, 1.95],
  [4, 1.25, 2.15],
  [5, 1.35, 2.35],
  [6, 1.45, 2.55],
])(
  'uses the fixed Cyclone multipliers at Core %i',
  (core, condensed, sweeping) => {
    const off = squad({ core })
    expect(off.abloom).toBeUndefined()
    for (const [event, mult] of [
      [1, condensed],
      [2, sweeping],
    ]) {
      const active = squad({ core, event })
      expect(active.abloom! / off.wind).toBeCloseTo(mult / 12.5, 8)
      expect(active.wind).toBe(off.wind)
    }
  }
)

it('requires Windswept and rechecks Tea Party for the saved Ultimate event', () => {
  const mates: CharacterKey[] = ['Piper']
  for (const event of [1, 2, 3])
    expect(squad({ event, mates, windswept: [] }).abloom).toBeUndefined()
  expect(squad({ event: 3 }).abloom).toBeUndefined()
  const active = squad({ mates, event: 3 })
  expect(active.abloom! / active.wind).toBeCloseTo(0.544, 8)
  const direct = 'UltimateHeedTheTempest_0'
  expect(active.damage(direct)).toBeGreaterThan(0)
  expect(active.damage(direct)).toBe(squad({ mates }).damage(direct))
})

it('uses only the selected contributor’s M4 share for Condensed Cyclone in Optimize', () => {
  const setup = { event: 1, mindscape: 4, mates: ['Roxy'] as CharacterKey[] }
  for (const contributor of ['Velina', 'Roxy'] as const) {
    const base = squad({ ...setup, contributor })
    const mixed = squad({ ...setup, contributor, stored: 0.5 })
    expect(mixed.optimized()).toBeCloseTo(mixed.abloom!, 8)
    expect(mixed.optimized() / base.optimized()).toBeCloseTo(
      contributor === 'Velina' ? 1.075 : 1,
      8
    )
  }
})

it('keeps the saved Optimize hit independent of Tint and zero without a contributor', () => {
  const setup = { event: 2, mates: ['Roxy'] as CharacterKey[] }
  expect(squad(setup).optimized()).toBe(0)
  for (const contributor of ['Velina', 'Roxy'] as const) {
    const active = squad({ ...setup, contributor })
    expect(active.optimized()).toBeCloseTo(active.abloom!, 8)
    expect(squad({ ...setup, contributor, tint: 1 }).optimized()).toBeCloseTo(
      active.abloom!,
      8
    )
  }
})

// CNPRODWin3.4.0, #141. Published M2 Sweeping Cyclone capture:
// https://upload-os-bbs.hoyolab.com/upload/2026/06/21/306023932/941f99f323c6ab8310121333b37a2b8c_6112397300395290676.png
it('matches the captured Sweeping hit with one Tea Party and M1 RES bonus', () => {
  const sweeping = (mindscape: number, ...mates: CharacterKey[]) =>
    squad({ event: 2, mindscape, mates })
  const solo = sweeping(0).abloom!
  const eligible = sweeping(0, 'Piper').abloom!
  expect(eligible / solo).toBeCloseTo(1.1, 8)
  expect(sweeping(1, 'Piper').abloom! / eligible).toBeCloseTo(0.9 / 0.7, 8)
  const m2 = sweeping(2, 'Piper')
  expect(m2.abloom! / sweeping(2).abloom!).toBeCloseTo(1.25, 8)
  expect(Math.round((4_180_194 * m2.abloom!) / m2.wind)).toBe(852_760)
})

// #141, CNPRODWin3.4.0 rev. 21230404, Velina_Talent_03 and Velina_Talent_04_Enemy.
it('keeps M4 buildup on Abloom and M6 reapplication off both Abloom and Vortex', () => {
  const setup = { mates: ['Piper'] as CharacterKey[], mindscape: 6, event: 2 }
  const prior = squad({ ...setup, stored: 1 })
  const reapplied = squad({ ...setup, stored: 1, seconds: 16 })
  expect(reapplied.wind).toBeGreaterThan(prior.wind)
  expect(prior.abloom! / squad(setup).abloom!).toBeCloseTo(1.15, 8)
  expect(reapplied.abloom).toBe(prior.abloom)
  const vortex = 'vortexDmgInst_physical'
  expect(prior.damage(vortex)).toBeGreaterThan(0)
  expect(reapplied.damage(vortex, 'Piper')).toBe(prior.damage(vortex))
})

it('keeps Tea Party off another attacker’s Abloom from Velina’s buildup', () => {
  const mates: CharacterKey[] = ['Vivian', 'Piper']
  const generic = 'abloomDmgInst'
  const other = squad({ mates, otherAbloom: true, mindscape: 1 })
  const upgraded = squad({ mates, otherAbloom: true, mindscape: 2 })
  expect(upgraded.damage(generic)).toBeGreaterThan(0)
  expect(upgraded.damage(generic)).toBe(other.damage(generic))
  expect(upgraded.damage(generic, 'Piper')).toBeGreaterThan(0)
  for (const event of [1, 2, 3]) {
    const active = squad({ mates, otherAbloom: true, mindscape: 2, event })
    expect(active.damage(generic)).toBe(upgraded.damage(generic))
    expect(active.damage(generic, 'Piper')).toBe(
      upgraded.damage(generic, 'Piper')
    )
    expect(active.abloom).toBe(squad({ mates, mindscape: 2, event }).abloom)
  }
})

it('resolves the selected Wind buildup independently of who set Windswept', () => {
  const mates: CharacterKey[] = ['Roxy']
  const setup = { event: 2, mates, mindscape: 4 }
  expect(squad(setup).abloom).toBeUndefined()
  expect(squad({ ...setup, contributor: 'Severian' }).abloom).toBeUndefined()
  const self = squad({ ...setup, contributor: 'Velina' })
  const roxy = squad({ ...setup, contributor: 'Roxy' })
  expect(self.abloom! / self.wind).toBeCloseTo(0.204, 8)
  expect(roxy.abloom! / roxy.damage('anomalyDmgInst', 'Roxy')!).toBeCloseTo(
    0.255,
    8
  )
  for (const windswept of [mates, ['Velina', 'Roxy'] as CharacterKey[]]) {
    expect(squad({ ...setup, windswept }).abloom).toBeUndefined()
    expect(squad({ ...setup, windswept, contributor: 'Velina' }).abloom).toBe(
      self.abloom
    )
    expect(squad({ ...setup, windswept, contributor: 'Roxy' }).abloom).toBe(
      roxy.abloom
    )
  }
  expect(squad({ ...setup, contributor: 'Velina', live: 1 }).abloom).toBe(
    self.abloom
  )
  expect(
    squad({ ...setup, contributor: 'Velina', stored: 1 }).abloom! / self.abloom!
  ).toBeCloseTo(1.15, 8)
  expect(squad({ ...setup, contributor: 'Roxy', stored: 1 }).abloom).toBe(
    roxy.abloom
  )
  const third = squad({
    ...setup,
    mates: ['Roxy', 'Severian'],
    contributor: 'Severian',
  })
  expect(
    third.abloom! / third.damage('anomalyDmgInst', 'Severian')!
  ).toBeCloseTo(0.255, 8)
})

// #272 Run B, CNPRODWin3.4.0_R21395382: Roxy alone built and triggered a
// 33,325 Windswept. Velina's Sweeping Cyclone then dealt 8,430 Abloom with
// Tea Party (+10%) and two W1 Joyau Dore stacks (+7% each), but without her
// own DMG bonuses. The second stack came after Roxy's buildup.
// https://github.com/hiranaka99/zzz-optimizer/issues/272#issuecomment-7891334213
it('matches Run B with Roxy’s 63 buildup AP and Velina’s two-stack Abloom bonus', () => {
  const atk = squad({ mates: ['Roxy'] }).damage('atk', 'Roxy')!
  const run = squad({
    mates: ['Roxy'],
    windswept: ['Roxy'],
    event: 2,
    contributor: 'Roxy',
    joyauDoreStacks: 2,
    def: 952.8,
    windRes: 0,
    extra: [
      ...withMember(
        'Roxy',
        ownBuff.initial.atk.add(2697 - atk),
        ownBuff.initial.pen_.add(0.24)
      ),
      enemy.common.stun_.add(1.5),
      conditionalEntries('enemy', 'Roxy', null)('isStunned', 1),
      conditionalEntries('JoyauDore', 'Roxy', null)('buildupMissed', 1),
    ],
  })
  const windswept = run.damage('anomalyDmgInst', 'Roxy')!
  expect(run.damage('anomProf', 'Roxy')).toBe(123)
  expect(Math.round(windswept)).toBe(33_325)
  expect(Math.round(run.abloom!)).toBe(8_430)
  expect(run.abloom! / windswept).toBeCloseTo(
    (2.55 / 12.5) * (1 + 0.1 + 2 * 0.07),
    8
  )
  expect(Math.round((33_325 * run.abloom!) / windswept)).toBe(8_430)
})
