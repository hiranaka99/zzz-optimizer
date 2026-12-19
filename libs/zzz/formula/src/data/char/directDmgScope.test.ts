import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats } from '@genshin-optimizer/zzz/stats'
import { expect, it } from 'vitest'
import { anomalyMeta } from '../../meta'
import {
  conditionalEntries,
  enemyDebuff,
  own,
  ownBuff,
  type TagMapNodeEntries,
} from '../util'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squadCalculator } from './testSquad'

// Windswept and Contamination raise *direct* DMG only: HakushinData
// noun.json 3000010 and 3000011, TextMap Wind_System_Debuff_Des (#293).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L159854
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L437505

const windswept = conditionalEntries('anomaly', 'Velina', null)('windswept', 1)

function windSquad({ on = true, direct = 0 } = {}) {
  const bonus = direct ? [ownBuff.combat.direct_dmg_.add(direct)] : []
  const members: SquadMember[] = [
    {
      key: 'Velina',
      conds: {
        // Sweeping Cyclone, a Wind Abloom that needs Windswept
        windAbloom: 2,
        vortexContributor: Number(allStats.char.Burnice.id),
      },
      stats: bonus,
    },
    { key: 'Piper', stats: bonus },
    { key: 'Burnice', stats: bonus },
  ]
  const calc = squadCalculator(members, on ? [windswept] : [])
  return (key: CharacterKey, name: string) => listedTargetValue(calc, key, name)
}

const anomalyHits = [
  ['Burnice', 'anomalyDmgInst'], // Burn
  ['Piper', 'anomalyDmgInst'], // Assault
  ['Piper', 'disorderDmgInst_physical'],
  ['Velina', 'anomalyDmgInst'], // Windswept
] as const

it('keeps Windswept’s direct DMG bonus off Burn, Assault, Disorder and Windswept', () => {
  const on = windSquad()
  const off = windSquad({ on: false })
  for (const [key, name] of anomalyHits) {
    expect(off(key, name), `${key} ${name}`).toBeGreaterThan(0)
    expect(on(key, name) / off(key, name), `${key} ${name}`).toBeCloseTo(1, 8)
  }
  // Velina's direct Wind hit keeps the 10% bonus
  const direct =
    on('Velina', 'standardDmgInst') / off('Velina', 'standardDmgInst')
  expect(direct).toBeCloseTo(1.1, 8)
})

it('gives Windswept’s direct DMG bonus to direct Wind hits only', () => {
  const on = windSquad()
  const off = windSquad({ on: false })
  const ratio = (key: CharacterKey) =>
    on(key, 'standardDmgInst') / off(key, 'standardDmgInst')
  expect(ratio('Velina')).toBeCloseTo(1.1, 8)
  expect(ratio('Piper')).toBeCloseTo(1, 8) // Physical
  expect(ratio('Burnice')).toBeCloseTo(1, 8) // Fire
})

// Roxy's Additional Ability raises direct Wind DMG under Windswept by 8%
// (HakushinData character/1621.json). Billy (Attack) unlocks it.
it('gives Roxy’s Additional Ability bonus to the same direct Wind hits only', () => {
  const roxySquad = (on: boolean) => {
    const calc = squadCalculator(
      [{ key: 'Velina' }, { key: 'Roxy' }, { key: 'Billy' }],
      on ? [windswept] : []
    )
    return (key: CharacterKey) =>
      listedTargetValue(calc, key, 'standardDmgInst')
  }
  const on = roxySquad(true)
  const off = roxySquad(false)
  expect(on('Velina') / off('Velina')).toBeCloseTo(1.18, 8)
  expect(on('Roxy') / off('Roxy')).toBeCloseTo(1.18, 8)
  expect(on('Billy') / off('Billy')).toBeCloseTo(1, 8) // Physical
})

// The Anomaly section and saved targets read each bonus by its display tag.
// It shows each bonus to the members whose direct hits get it.
it('shows both bonuses by their tags to the members they boost', () => {
  const bonuses = (member: CharacterKey, extra: TagMapNodeEntries) => {
    const view = squadCalculator(
      [{ key: 'Velina' }, { key: 'Roxy' }, { key: 'Billy' }],
      extra
    ).withTag({ src: member, dst: member })
    const [roxy, ...rest] = view
      .listFormulas(own.listing.buffs)
      .filter(({ tag }) => tag.name === 'ability_direct_dmg_')
    expect(rest).toEqual([])
    return [
      view.compute(read(anomalyMeta.buffs.windswept_direct_dmg_.tag)).val,
      view.compute(roxy).val,
    ]
  }
  for (const member of ['Velina', 'Roxy'] as const) {
    expect(bonuses(member, [windswept]), member).toEqual([0.1, 0.08])
    expect(bonuses(member, []), member).toEqual([0, 0])
  }
  // Billy is Physical
  expect(bonuses('Billy', [windswept])).toEqual([0, 0])
  expect(bonuses('Billy', [windswept, contaminated('physical')])).toEqual([
    0.1, 0.08,
  ])
  expect(bonuses('Billy', [windswept, contaminated('ether')])).toEqual([0, 0])
  expect(bonuses('Billy', [contaminated('physical')])).toEqual([0, 0])
})

// Vortex and Wind Abloom need Windswept, so compare an added direct DMG bonus.
it('keeps direct DMG bonuses off Anomaly, Disorder, Vortex and Wind Abloom', () => {
  const base = windSquad()
  const boosted = windSquad({ direct: 0.5 })
  for (const [key, name] of [
    ...anomalyHits,
    ['Velina', 'vortexDmgInst_fire'],
    ['Burnice', 'vortexDmgInst_fire'],
    ['Velina', 'windAbloomDmg'],
  ] as const) {
    expect(base(key, name), `${key} ${name}`).toBeGreaterThan(0)
    expect(boosted(key, name), `${key} ${name}`).toBeCloseTo(base(key, name), 8)
  }
})

it('keeps direct DMG bonuses on standard, sheer and sharp hits', () => {
  const base = windSquad({ on: false })
  const boosted = windSquad({ on: false, direct: 0.5 })
  for (const key of ['Velina', 'Piper', 'Burnice'] as const)
    expect(
      boosted(key, 'standardDmgInst') / base(key, 'standardDmgInst'),
      key
    ).toBeCloseTo(1.5, 8)
  const hit = (direct: number) => {
    const calc = squadCalculator([
      { key: 'Yixuan', stats: [ownBuff.combat.direct_dmg_.add(direct)] },
      { key: 'Sunbringer', stats: [ownBuff.combat.direct_dmg_.add(direct)] },
    ])
    return (key: CharacterKey, name: string) =>
      listedTargetValue(calc, key, name)
  }
  for (const [key, name] of [
    ['Yixuan', 'sheerDmgInst'],
    ['Sunbringer', 'sharpDmgInst'],
  ] as const)
    expect(hit(0.5)(key, name) / hit(0)(key, name), name).toBeCloseTo(1.5, 8)
})

it('keeps a direct DMG bonus off Aria’s Abloom but on her direct hits', () => {
  const aria = (direct: number) => {
    const calc = squadCalculator([
      {
        key: 'Aria',
        conds: { abloomContributor: Number(allStats.char.Anby.id) },
        stats: [ownBuff.combat.direct_dmg_.add(direct)],
      },
      { key: 'Anby' },
    ])
    return (name: string) => listedTargetValue(calc, 'Aria', name)
  }
  const base = aria(0)
  const boosted = aria(0.5)
  expect(base('perfectPitchAbloomDmg')).toBeGreaterThan(0)
  expect(boosted('perfectPitchAbloomDmg')).toBeCloseTo(
    base('perfectPitchAbloomDmg'),
    8
  )
  expect(boosted('standardDmgInst') / base('standardDmgInst')).toBeCloseTo(
    1.5,
    8
  )
})

// Contamination extends Windswept's bonus to the direct hits of the attribute
// that triggered it (HakushinData noun.json 3000010, TextMap
// Wind_System_Debuff_Des). Unset is None. Options: Fire, Ice, Electric,
// Physical, Ether.
const contaminated = (attribute: string, src: CharacterKey = 'Velina') =>
  conditionalEntries(
    'anomaly',
    src,
    null
  )(
    'contaminatedAttribute',
    ['fire', 'ice', 'electric', 'physical', 'ether'].indexOf(attribute) + 1
  )

it('extends Windswept’s bonus to direct hits of the Contaminated attribute', () => {
  const physical = squadCalculator(
    [{ key: 'Velina' }, { key: 'Piper' }, { key: 'Burnice' }],
    [windswept, contaminated('physical')]
  )
  const off = windSquad({ on: false })
  const ratio = (key: CharacterKey, name: string) =>
    listedTargetValue(physical, key, name) / off(key, name)
  expect(ratio('Piper', 'standardDmgInst')).toBeCloseTo(1.1, 8)
  expect(ratio('Velina', 'standardDmgInst')).toBeCloseTo(1.1, 8)
  expect(ratio('Burnice', 'standardDmgInst')).toBeCloseTo(1, 8) // Fire
  expect(ratio('Piper', 'anomalyDmgInst')).toBeCloseTo(1, 8) // Assault
  expect(ratio('Piper', 'disorderDmgInst_physical')).toBeCloseTo(1, 8)
})

it('ignores the Contaminated attribute while Windswept is off', () => {
  const physical = squadCalculator(
    [{ key: 'Velina' }, { key: 'Piper' }, { key: 'Burnice' }],
    [contaminated('physical')]
  )
  const off = windSquad({ on: false })
  for (const key of ['Velina', 'Piper', 'Burnice'] as const)
    expect(
      listedTargetValue(physical, key, 'standardDmgInst') /
        off(key, 'standardDmgInst'),
      key
    ).toBeCloseTo(1, 8)
})

it('gives Roxy’s Additional Ability bonus to the Contaminated attribute too', () => {
  const squad = (extra: TagMapNodeEntries) => {
    const calc = squadCalculator(
      [{ key: 'Velina' }, { key: 'Roxy' }, { key: 'Billy' }],
      extra
    )
    return (key: CharacterKey) =>
      listedTargetValue(calc, key, 'standardDmgInst')
  }
  const off = squad([contaminated('physical')])
  const physical = squad([windswept, contaminated('physical')])
  const ether = squad([windswept, contaminated('ether')])
  expect(physical('Billy') / off('Billy')).toBeCloseTo(1.18, 8)
  expect(physical('Roxy') / off('Roxy')).toBeCloseTo(1.18, 8)
  expect(ether('Billy') / off('Billy')).toBeCloseTo(1, 8)
})

// Frost agents deal Ice DMG, so Ice Contamination covers their direct hits.
// 3.4 capture: Miyabi's direct EX hits measured ×1.10 under Velina's Ice
// Contamination (#283).
// https://github.com/hiranaka99/zzz-optimizer/issues/283#issuecomment-7868145776
it('covers a Frost agent’s direct Ice hits with Ice Contamination', () => {
  const squad = (extra: TagMapNodeEntries) =>
    listedTargetValue(
      squadCalculator([{ key: 'Velina' }, { key: 'Miyabi' }], extra),
      'Miyabi',
      'standardDmgInst'
    )
  const off = squad([])
  expect(squad([windswept]) / off).toBeCloseTo(1, 8)
  expect(squad([windswept, contaminated('ice')]) / off).toBeCloseTo(1.1, 8)
  expect(squad([windswept, contaminated('fire')]) / off).toBeCloseTo(1, 8)
})

// 3.4 captures (#283): Velina's direct Wind hits measured ×1.10 under
// Windswept, and a generic +20% DMG taken (the Airspace Sentinel's parry
// debuff) raised them ×1.20 more, so the two multiply.
// https://github.com/hiranaka99/zzz-optimizer/issues/283#issuecomment-7868348865
// https://github.com/hiranaka99/zzz-optimizer/issues/283#issuecomment-7868427157
it('multiplies Windswept’s bonus with the enemy’s generic DMG taken', () => {
  const dmgTaken = enemyDebuff.common.dmgInc_.add(0.2)
  const hit = (extra: TagMapNodeEntries) =>
    listedTargetValue(
      squadCalculator([{ key: 'Velina' }, { key: 'Piper' }], extra),
      'Velina',
      'standardDmgInst'
    )
  const neither = hit([])
  expect(neither).toBeGreaterThan(0)
  expect(hit([windswept]) / neither).toBeCloseTo(1.1, 8)
  expect(hit([dmgTaken]) / neither).toBeCloseTo(1.2, 8)
  expect(hit([windswept, dmgTaken]) / neither).toBeCloseTo(1.32, 8)
})

// Only Velina's trigger is measured (#283). Roxy's and Severian's share the
// same 10% provisionally. Roxy's +8% stays off: it needs an Attack, Rupture
// or Armorer squad member, and Piper is Anomaly.
it('provisionally gives the same 10% whichever Wind agent triggered Windswept', () => {
  for (const trigger of ['Velina', 'Roxy', 'Severian'] as const) {
    const squad = (extra: TagMapNodeEntries) => {
      const calc = squadCalculator([{ key: trigger }, { key: 'Piper' }], extra)
      return (key: CharacterKey) =>
        listedTargetValue(calc, key, 'standardDmgInst')
    }
    const off = squad([contaminated('physical', trigger)])
    const on = squad([
      conditionalEntries('anomaly', trigger, null)('windswept', 1),
      contaminated('physical', trigger),
    ])
    expect(on(trigger) / off(trigger), trigger).toBeCloseTo(1.1, 8)
    expect(on('Piper') / off('Piper'), trigger).toBeCloseTo(1.1, 8)
  }
})
