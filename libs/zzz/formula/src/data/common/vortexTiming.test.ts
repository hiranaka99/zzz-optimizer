import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { beforeAll, expect, it } from 'vitest'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemyDebuff,
  formulaCatalog,
  loadFormulaSheets,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '../..'

beforeAll(async () => {
  await loadFormulaSheets(
    [
      'Roxy',
      'Soldier11',
      'Anby',
      'Nicole',
      'Piper',
      'Soukaku',
      'Miyabi',
      'Burnice',
      'Rina',
      'Corin',
      'Kafka',
      'Phoenix',
      'Alice',
    ],
    []
  )
})

function squad(
  key: CharacterKey,
  elapsed = 0,
  windsweptFirst = false,
  teammate?: CharacterKey,
  mindscape = 0
) {
  const members: CharacterKey[] = [key, 'Roxy']
  if (teammate) members.push(teammate)
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          key: member,
          level: 1,
          promotion: 0,
          core: 0,
          potential: 0,
          mindscape: member === key ? mindscape : 0,
          basic: 1,
          dodge: 1,
          special: 1,
          assist: 1,
          chain: 1,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    conditionalEntries(
      'anomaly',
      'Roxy',
      null
    )('vortexWindsweptFirst', +windsweptFirst),
    enemyDebuff.common.unstun_.add(1),
    conditionalEntries('anomaly', key, null)('anomTimePassed', elapsed),
  ]).withTag({ src: key, dst: key })
  return (name: string) =>
    calc.compute(read(formulaCatalog[key]![name].dims.anomalyDmg!, undefined))
      .val
}

// ZZZ 3.4, #141 multiplier table. At level 1 with neutral factors and no DEF,
// final DMG is the listed multiple of each contributor's ATK × AP / 100.
// ATK and AP from libs/zzz/stats/Data/Characters/<key>.json.
it.each([
  ['Soldier11', 'fire', 128 * 0.93 * 19],
  ['Anby', 'electric', 95 * 0.93 * 19],
  ['Nicole', 'ether', 93 * 0.93 * 19],
  ['Piper', 'physical', 109 * 1.18 * 8.75],
  ['Soukaku', 'ice', 96 * 0.96 * 13.75],
  ['Miyabi', 'frost', 127 * 1.48 * 15],
] as const)('uses the full duration for %s’s %s Vortex', (key, attr, dmg) => {
  expect(squad(key)(`vortexDmgInst_${attr}`)).toBeCloseTo(dmg, 8)
})

it('uses fresh Burn when Windswept came first without resetting Disorder', () => {
  const burnFirst = squad('Soldier11', 5)
  const windFirst = squad('Soldier11', 5, true)
  expect(burnFirst('vortexDmgInst_fire')).toBeCloseTo(128 * 0.93 * 14, 8)
  expect(windFirst('vortexDmgInst_fire')).toBeCloseTo(128 * 0.93 * 19, 8)
  expect(windFirst('disorderDmgInst_fire')).toBe(
    burnFirst('disorderDmgInst_fire')
  )
})

it.each([
  ['Burnice', 'Piper', 'fire', 124 * 1.2, 22, 10],
  ['Rina', 'Corin', 'electric', 103 * 0.92, 22.75, 7.75],
] as const)(
  'includes %s’s squad extension before subtracting elapsed time',
  (key, teammate, attr, factor, full, lastSecond) => {
    const name = `vortexDmgInst_${attr}`
    expect(squad(key, 12, true, teammate)(name)).toBeCloseTo(factor * full, 8)
    expect(squad(key, 12, false, teammate)(name)).toBeCloseTo(
      factor * lastSecond,
      8
    )
    expect(squad(key, 12, false)(name)).toBeLessThan(factor * lastSecond)
  }
)

it('includes the applicator’s own duration increase only when unlocked', () => {
  const burn = 'vortexDmgInst_fire'
  expect(squad('Phoenix', 10, false, undefined, 1)(burn)).toBeCloseTo(
    126 * 1.61 * 9,
    8
  )
  expect(squad('Phoenix', 10, false, undefined, 2)(burn)).toBeCloseTo(
    126 * 1.61 * 11,
    8
  )

  const shock = 'vortexDmgInst_electric'
  expect(squad('Kafka', 10)(shock)).toBeCloseTo(126 * 1.59 * 6.5, 8)
  expect(squad('Kafka', 10, false, 'Piper')(shock)).toBeCloseTo(
    126 * 1.59 * 10.25,
    8
  )
})

// 3.4 tooltips_gen.json (Vortex) and char_Alice_gen.json (Core Passive):
// Vortex settles the Physical Anomaly without triggering Disorder.
it('excludes Alice’s remaining-time Disorder bonus from Physical Vortex', () => {
  const full = squad('Alice', 3, true)
  expect(full('vortexDmgInst_physical')).toBeCloseTo(127 * 1.18 * 8.75, 8)
  expect(full('disorderDmgInst_physical')).toBeCloseTo(127 * 1.18 * 6.285, 8)
})
