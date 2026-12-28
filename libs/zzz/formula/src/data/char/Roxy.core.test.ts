import type { AttributeKey, CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import {
  conditionalKeysFromReads,
  listTeammateTeamBuffReads,
  withPreset,
} from '../../util'
import { contaminatedAttributes } from '../common/anomaly'
import { conditionalEntries, own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { contaminated, initialStat, squad, squadCalculator } from './testSquad'

// "When Roxy's initial Energy Regen exceeds 1.2, for every 0.01 above this
// value, ATK increases by 5, up to a maximum increase of 960, and Impact
// increases by 0.4, up to a maximum increase of 76.8" (HakushinData
// character/1621.json, Core F). The game divides the excess by the step and
// doesn't floor it:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pryce_UniqueSkill.json#L106-L121
it.each([
  { regen: 1.1, atk: 0, impact: 0 },
  { regen: 1.2, atk: 0, impact: 0 },
  { regen: 2, atk: 400, impact: 32 },
  { regen: 2.045, atk: 422.5, impact: 33.8 },
  { regen: 3.12, atk: 960, impact: 76.8 },
  { regen: 4, atk: 960, impact: 76.8 },
])(
  'gives $atk ATK and $impact Impact at $regen initial Energy Regen',
  ({ regen, atk, impact }) => {
    const roxy = squad([
      {
        key: 'Roxy',
        stats: [initialStat('Roxy', 'enerRegen', regen)],
      },
    ])
    expect(roxy.initial('Roxy', 'enerRegen')).toBeCloseTo(regen, 8)
    const gain = (stat: 'atk' | 'impact') =>
      roxy.final('Roxy', stat) - roxy.initial('Roxy', stat)
    expect(gain('atk')).toBeCloseTo(atk, 6)
    expect(gain('impact')).toBeCloseTo(impact, 6)
  }
)

it('ignores Energy Regen gained in combat', () => {
  const roxy = squad([
    { key: 'Roxy', stats: [ownBuff.combat.enerRegen.add(1)] },
  ])
  const base = squad([{ key: 'Roxy' }])
  expect(roxy.final('Roxy', 'enerRegen')).toBeGreaterThan(
    base.final('Roxy', 'enerRegen')
  )
  expect(roxy.final('Roxy', 'atk')).toBeCloseTo(base.final('Roxy', 'atk'), 6)
})

// "for every 1% CRIT Rate Roxy has, when non-Armorer characters deal DMG of the
// corresponding attribute or Wind DMG, their CRIT DMG increases by 0.4%, up to
// 40%. When Armorer characters deal DMG of the corresponding attribute or Wind
// DMG, their Laceration DMG increases by 0.2%, up to 20%" (HakushinData
// character/1621.json, Core F). The game checks each hit's attribute, with one
// modifier per attribute:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pryce_UniqueSkill.json#L189-L398
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pryce_UniqueSkill.json#L407-L667
type Contaminated = (typeof contaminatedAttributes)[number] | 'none'

// The squad has a Wind Stun, a Physical Anomaly and a Fire Armorer Agent.
// Windswept stays off: only Roxy's own toggle gates these buffs.
function contaminatedSquad(
  attribute: Contaminated,
  { on = true, crit = 1, mate = 'Piper' as CharacterKey } = {}
) {
  return squadCalculator(
    [
      {
        key: 'Roxy',
        stats: [ownBuff.initial.crit_.add(crit)],
        conds: { contamination: Number(on) },
      },
      { key: mate },
      { key: 'Sunbringer' },
    ],
    attribute === 'none' ? [] : [contaminated(attribute, 'Roxy')],
    'crit'
  )
}

/** What the Core Passive adds to a stat on the member's hits of an attribute */
function gain(
  key: CharacterKey,
  stat: 'crit_dmg_' | 'laceration_dmg_',
  hit: AttributeKey,
  attribute: Contaminated
) {
  const value = (on: boolean) =>
    contaminatedSquad(attribute, { on })
      .withTag({ src: key, dst: key })
      .compute(own.final[stat].withTag({ attribute: hit })).val
  return value(true) - value(false)
}

const hits = ['wind', ...contaminatedAttributes] as const

it.each(['none', ...contaminatedAttributes] as const)(
  'raises only Wind and Contaminated hits with %s Contaminated',
  (attribute) => {
    for (const hit of hits) {
      const boosted = hit === 'wind' || hit === attribute
      for (const key of ['Roxy', 'Piper'] as const) {
        const crit = gain(key, 'crit_dmg_', hit, attribute)
        expect(crit, `${key} ${hit}`).toBeCloseTo(boosted ? 0.4 : 0, 8)
        const laceration = gain(key, 'laceration_dmg_', hit, attribute)
        expect(laceration, `${key} ${hit}`).toBe(0)
      }
      expect(
        gain('Sunbringer', 'laceration_dmg_', hit, attribute),
        hit
      ).toBeCloseTo(boosted ? 0.2 : 0, 8)
      expect(gain('Sunbringer', 'crit_dmg_', hit, attribute), hit).toBe(0)
    }
  }
)

it('raises the DMG of the members’ own hits by attribute', () => {
  // Base CRIT DMG and Laceration DMG are both 50%, and every hit crits.
  const ratio = (
    key: CharacterKey,
    attribute: Contaminated,
    mate: CharacterKey = 'Piper'
  ) => {
    const name = key === 'Sunbringer' ? 'sharpDmgInst' : 'standardDmgInst'
    const dmg = (on: boolean) =>
      listedTargetValue(contaminatedSquad(attribute, { on, mate }), key, name)
    return dmg(true) / dmg(false)
  }
  for (const attribute of ['none', 'physical', 'fire'] as const)
    expect(ratio('Roxy', attribute), attribute).toBeCloseTo(1.9 / 1.5, 8)
  // Piper is Physical
  expect(ratio('Piper', 'none')).toBeCloseTo(1, 8)
  expect(ratio('Piper', 'fire')).toBeCloseTo(1, 8)
  expect(ratio('Piper', 'physical')).toBeCloseTo(1.9 / 1.5, 8)
  // Burnice is Fire
  expect(ratio('Burnice', 'none', 'Burnice')).toBeCloseTo(1, 8)
  expect(ratio('Burnice', 'physical', 'Burnice')).toBeCloseTo(1, 8)
  expect(ratio('Burnice', 'fire', 'Burnice')).toBeCloseTo(1.9 / 1.5, 8)
  // Sunbringer is a Fire Armorer
  expect(ratio('Sunbringer', 'none')).toBeCloseTo(1, 8)
  expect(ratio('Sunbringer', 'physical')).toBeCloseTo(1, 8)
  expect(ratio('Sunbringer', 'fire')).toBeGreaterThan(1)
})

it('scales with Roxy’s CRIT Rate up to the cap', () => {
  const bonus = (total: number) => {
    const roxyCrit = squad([{ key: 'Roxy' }]).final('Roxy', 'crit_')
    const wind = (on: boolean) =>
      contaminatedSquad('none', { on, crit: total - roxyCrit })
        .withTag({ src: 'Roxy', dst: 'Roxy' })
        .compute(own.final.crit_dmg_.withTag({ attribute: 'wind' })).val
    return wind(true) - wind(false)
  }
  expect(bonus(0.5)).toBeCloseTo(0.2, 8)
  expect(bonus(1)).toBeCloseTo(0.4, 8)
  expect(bonus(1.5)).toBeCloseTo(0.4, 8)
})

// Listings and the stats panel have no hit, so each buff shows its value to the
// members whose own attribute gets it.
it('lists each buff for the members it raises', () => {
  const listed = (attribute: Contaminated, on = true) => {
    const calc = contaminatedSquad(attribute, { on })
    const value = (key: CharacterKey, name: string) => {
      const view = calc.withTag({ src: key, dst: key })
      const reads = view
        .listFormulas(own.listing.buffs)
        .filter(({ tag }) => tag.name === name)
      expect(reads, `${key} ${name}`).toHaveLength(1)
      return view.compute(reads[0]).val
    }
    return {
      roxy: value('Roxy', 'core_crit_dmg_'),
      piper: value('Piper', 'core_crit_dmg_'),
      sunbringer: value('Sunbringer', 'core_laceration_dmg_'),
    }
  }
  expect(listed('none')).toEqual({ roxy: 0.4, piper: 0, sunbringer: 0 })
  expect(listed('physical')).toEqual({ roxy: 0.4, piper: 0.4, sunbringer: 0 })
  expect(listed('fire')).toEqual({ roxy: 0.4, piper: 0, sunbringer: 0.2 })
  expect(listed('fire', false)).toEqual({ roxy: 0, piper: 0, sunbringer: 0 })
})

// The teammate panel shows the settings that each listed buff depends on.
it('needs the Contaminated attribute only once Contamination is on', () => {
  const settings = (on: boolean, owner?: CharacterKey) => {
    const toggle = conditionalEntries('Roxy', 'Roxy', null)
    const calc = squadCalculator(
      [{ key: 'Roxy' }, { key: 'Piper' }],
      withPreset('preset0', toggle('contamination', Number(on)))
    ).withTag({ src: 'Roxy', dst: 'Piper', preset: 'preset1' })
    const reads = listTeammateTeamBuffReads(calc, 'Roxy', 0).filter(
      ({ tag }) => tag.name === 'core_crit_dmg_'
    )
    return [...conditionalKeysFromReads(calc, reads, owner)].sort()
  }
  expect(settings(false, 'Piper')).toEqual([])
  expect(settings(false, 'Roxy')).toEqual(['Roxy:contamination'])
  expect(settings(false)).toEqual(['Roxy:contamination'])
  expect(settings(true)).toEqual([
    'Roxy:contamination',
    'anomaly:contaminatedAttribute',
  ])
})
