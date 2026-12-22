import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { beforeAll, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  loadFormulaSheets,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

// Phoenix's trigger covers Wind, so Velina lists another Agent's Abloom too
const squadMembers: CharacterKey[] = ['Velina', 'Anby', 'Phoenix']
beforeAll(async () => {
  await loadFormulaSheets(squadMembers, [])
})

function squad(
  mindscape: number,
  selections: Record<string, number> = {},
  members = squadMembers
) {
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((key) =>
      withMember(
        key,
        ...charTagMapNodeEntries({
          key,
          level: 60,
          promotion: 5,
          mindscape: key === 'Velina' ? mindscape : 0,
          potential: 0,
          core: 6,
          basic: 1,
          dodge: 1,
          assist: 1,
          special: 1,
          chain: 1,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries('Phoenix', 'Phoenix', null)('basicAbloom', 1),
    ...Object.entries(selections).map(([name, value]) =>
      conditionalEntries('Velina', 'Velina', null)(name, value)
    ),
  ])
  const view = calc.withTag({ src: 'Velina', dst: 'Velina' })
  const targets = view.listFormulas(own.listing.formulas)
  return {
    atk: view.compute(own.final.atk).val,
    initial: view.compute(own.initial.atk).val,
    teammate: calc.withTag({ src: 'Anby', dst: 'Anby' }).compute(own.final.atk)
      .val,
    damage(name: string) {
      const target = targets.find(
        ({ tag }) =>
          tag.name === name &&
          (tag.q === 'standardDmg' || tag.q === 'anomalyDmg')
      )
      if (!target) throw new Error(`Missing target ${name}`)
      return view.compute(target).val
    },
  }
}

const ex = 'EXSpecialAttackWindShearPurifyingRise_0'
const windTargets = ['anomalyDmgInst', 'basicAbloomDmg', 'disorderDmgInst_wind']

// #141, CNPRODWin3.4.0 ability 15611103: +15% ATK for 40s, refreshed on start.
it('applies one M4 bonus to Velina on EX start through refresh, then expires', () => {
  const off = squad(4)
  const start = squad(4, { exSpecialAtk: 1 })
  // The next EX starts while the original window still covers the stored buildup.
  const refreshed = squad(4, { exSpecialAtk: 1, windBuildupAtk: 1 })
  const expired = squad(4, { exSpecialAtk: 0 })
  expect(off.atk).toBe(off.initial)
  expect(off.damage(ex)).toBeGreaterThan(0)
  for (const active of [start, refreshed]) {
    expect(active.initial).toBe(off.initial)
    expect(active.atk / off.atk).toBeCloseTo(1.15, 6)
    expect(active.damage(ex) / off.damage(ex)).toBeCloseTo(1.15, 6)
    expect(active.teammate).toBe(off.teammate)
  }
  expect(expired.atk).toBe(off.atk)
  expect(expired.damage(ex)).toBe(off.damage(ex))
})

it('keeps the ATK at Wind buildup independent of the current EX window', () => {
  const off = squad(4)
  const prior = squad(4, { exSpecialAtk: 1 })
  const during = squad(4, { exSpecialAtk: 1, windBuildupAtk: 1 })
  const after = squad(4, { windBuildupAtk: 1 })
  for (const target of windTargets) {
    const base = off.damage(target)
    expect(base).toBeGreaterThan(0)
    expect(prior.damage(target), target).toBe(base)
    expect(during.damage(target) / base, target).toBeCloseTo(1.15, 6)
    expect(after.damage(target), target).toBe(during.damage(target))
  }
  expect(after.damage(ex)).toBe(off.damage(ex))
  expect(during.damage(ex)).toBe(prior.damage(ex))
})

// Run B's buff covered 59.346133% of the gauge. With M4's 15% in
// place of Hormone Punk, that would add 8.90192% of base ATK.
// https://github.com/hiranaka99/zzz-optimizer/issues/280#issuecomment-7870898803
it('weights M4 by the Wind buildup dealt during the bonus even after expiry', () => {
  const off = squad(4)
  const mixed = squad(4, { windBuildupAtk: 0.59346133 })
  for (const target of windTargets) {
    expect(mixed.damage(target) / off.damage(target), target).toBeCloseTo(
      1.0890192,
      8
    )
  }
  expect(mixed.damage(ex)).toBe(off.damage(ex))
})

it('ignores retained selections below M4 and restores them on unlock', () => {
  const saved = { exSpecialAtk: 1, windBuildupAtk: 1 }
  for (const mindscape of [4, 3, 0, 4, 5, 6]) {
    const off = squad(mindscape)
    const active = squad(mindscape, saved)
    const ratio = mindscape >= 4 ? 1.15 : 1
    expect(active.atk / off.atk).toBeCloseTo(ratio, 6)
    expect(
      active.damage('anomalyDmgInst') / off.damage('anomalyDmgInst')
    ).toBeCloseTo(ratio, 6)
  }
})

// #141: Vortex gets ATK from the non-Wind contributor.
it("does not apply Velina's live or stored bonus to Vortex", () => {
  // Anby has to be the only one who can supply it
  const vortex = (selections?: Record<string, number>) =>
    squad(4, selections, ['Velina', 'Anby']).damage('vortexDmgInst_electric')
  const baseline = vortex()
  expect(vortex({ exSpecialAtk: 1 })).toBe(baseline)
  expect(vortex({ windBuildupAtk: 1 })).toBe(baseline)
})
