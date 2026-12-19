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
  ownBuff,
  squadWindsweptDuration,
  type TagMapNodeEntries,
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
      'Aria',
      'Sunna',
      'Promeia',
      'Jane',
      'Manato',
      'Claret',
    ],
    []
  )
})

function squad(
  key: CharacterKey,
  elapsed = 0,
  {
    windsweptFirst = false,
    teammate,
    mindscape = 0,
    gnawed = false,
  }: {
    windsweptFirst?: boolean
    teammate?: CharacterKey
    mindscape?: number
    gnawed?: boolean
  } = {}
) {
  const members: CharacterKey[] = [key, 'Roxy']
  if (teammate) members.push(teammate)
  const calc = timingCalculator(
    members,
    elapsed,
    [
      ...(gnawed
        ? [conditionalEntries('Jane', 'Jane', null)('gnawed', 1)]
        : []),
      conditionalEntries(
        'anomaly',
        'Roxy',
        null
      )('vortexWindsweptFirst', +windsweptFirst),
    ],
    mindscape
  )
  return (name: string) =>
    calc.compute(read(formulaCatalog[key]![name].dims.anomalyDmg!, undefined))
      .val
}

function timingCalculator(
  members: CharacterKey[],
  elapsed: number,
  extra: TagMapNodeEntries = [],
  mindscape = 0
) {
  const key = members[0]
  return zzzCalculatorWithEntries([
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
    ...extra,
    enemyDebuff.common.unstun_.add(1),
    conditionalEntries('anomaly', key, null)('anomTimePassed', elapsed),
  ]).withTag({ src: key, dst: key })
}

// ZZZ 3.4, #141 multiplier table. At level 1 with neutral factors and no DEF,
// final DMG is the listed multiple of each contributor's ATK × AP / 100.
// ATK and AP from libs/zzz/stats/Data/Characters/<key>.json.
// Run D confirms Miyabi can trigger Vortex and supports 15× for fresh
// Frost, distinct from Ice. It does not measure aged Frost.
// https://github.com/hiranaka99/zzz-optimizer/issues/285#issuecomment-7867770969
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

// ZZZ 3.4, Burnice.json (level 1 ATK and AP, 3 s extension). Use times
// within the observed tick intervals, counting the application as tick 1.
// https://github.com/hiranaka99/zzz-optimizer/issues/285#issuecomment-7867443041
// https://github.com/hiranaka99/zzz-optimizer/issues/285#issuecomment-7867592577
it.each([
  [0, 22],
  [5.88, 16], // B: 12 ticks fired
  [6.75, 15], // A: 14 ticks fired
  [7.12, 14.5], // C: 15 ticks fired, 5.88 s left
  [12.75, 9],
  [13, 9],
])(
  'settles complete Burn ticks for Fire Vortex after %s s',
  (elapsed, mult) => {
    const damage = squad('Burnice', elapsed, { teammate: 'Piper' })
    expect(damage('vortexDmgInst_fire')).toBeCloseTo(124 * 1.2 * mult, 8)
  }
)

// Preserve the existing continuous time model outside Fire Vortex.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L40-L112
it('uses fresh Burn when Windswept came first without resetting Disorder', () => {
  const burnFirst = squad('Soldier11', 5.25)
  const windFirst = squad('Soldier11', 5.25, { windsweptFirst: true })
  expect(burnFirst('vortexDmgInst_fire')).toBeCloseTo(128 * 0.93 * 13.5, 8)
  expect(windFirst('vortexDmgInst_fire')).toBeCloseTo(128 * 0.93 * 19, 8)
  expect(burnFirst('disorderDmgInst_fire')).toBeCloseTo(128 * 0.93 * 9.25, 8)
  expect(windFirst('disorderDmgInst_fire')).toBe(
    burnFirst('disorderDmgInst_fire')
  )
})

it('keeps fractional time for Electric Vortex', () => {
  expect(squad('Anby', 5.25)('vortexDmgInst_electric')).toBeCloseTo(
    95 * 0.93 * 12.4375,
    8
  )
})

// 3.4 char_Aria_gen.json:221–227 and stats/Data/Characters/Aria.json
// abilityParams[2]. Ether_System (BuffTemplateTb) gives Disorder 450% plus
// 62.5% per half second and Vortex 650% plus the same rate.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json#L151-L187
it('extends Nicole’s Corruption once while only Vortex uses application order', () => {
  const active = squad('Nicole', 10, { teammate: 'Aria', windsweptFirst: true })
  expect(active('disorderDmgInst_ether')).toBeCloseTo(93 * 0.93 * 8.25, 8)
  expect(active('vortexDmgInst_ether')).toBeCloseTo(93 * 0.93 * 22.75, 8)
})

it('keeps Disorder on Nicole’s own elapsed time when Vortex has a later clock', () => {
  const calc = timingCalculator(['Nicole', 'Roxy', 'Aria'], 9, [
    conditionalEntries('anomaly', 'Roxy', null)('anomTimePassed', 12),
  ])
  const damage = (name: string) =>
    calc.compute(read(formulaCatalog.Nicole![name].dims.anomalyDmg!, undefined))
      .val
  expect(damage('disorderDmgInst_ether')).toBeCloseTo(93 * 0.93 * 9.5, 8)
  expect(damage('vortexDmgInst_ether')).toBeCloseTo(93 * 0.93 * 7.75, 8)
})

// 3.4 stats/Data/Characters/{Aria,Anby,Nicole,Piper,Soldier11}.json.
// Aria has 124 ATK and 116 AP at level 1, plus 45 AP at Core 0
// (char_Aria_gen.json:192).
it('requires a qualifying teammate and grants Aria only one extension', () => {
  const factor = 124 * 1.61
  const damage = (mates: CharacterKey[], extra: TagMapNodeEntries = []) => {
    const calc = timingCalculator(['Aria', ...mates], 10, extra)
    const hit = calc
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === 'disorderDmgInst_ether')!
    return calc.compute(hit).val
  }
  expect(damage([])).toBeCloseTo(factor * 4.5, 8)
  expect(damage(['Soldier11'])).toBeCloseTo(factor * 4.5, 8)
  expect(damage(['Anby'])).toBeCloseTo(factor * 8.25, 8)
  expect(damage(['Nicole'])).toBeCloseTo(factor * 8.25, 8)
  expect(damage(['Piper'])).toBeCloseTo(factor * 8.25, 8)
  expect(damage(['Nicole', 'Anby'])).toBeCloseTo(factor * 8.25, 8)
  // stats/Data/Characters/{Sunna,NangongYu}.json: both faction matches
  // also qualify by specialty in 3.4. Check overlap and isolate the faction.
  expect(damage(['Sunna'])).toBeCloseTo(factor * 8.25, 8)
  const faction = ownBuff.common.count.withFaction('AngelsOfDelusion')
  expect(
    damage(['Soldier11'], withMember('Soldier11', faction.add(1)))
  ).toBeCloseTo(factor * 8.25, 8)
})

it.each([
  ['Soldier11', 'fire', 10],
  ['Anby', 'electric', 10],
  ['Piper', 'physical', 10],
  ['Soukaku', 'ice', 10],
  ['Miyabi', 'frost', 20],
] as const)(
  'leaves %s’s %s Disorder unchanged at expiry',
  (key, attr, time) => {
    const hit = `disorderDmgInst_${attr}`
    expect(squad(key, time, { teammate: 'Aria' })(hit)).toBe(
      squad(key, time)(hit)
    )
  }
)

it.each([
  ['Burnice', 'Piper', 'fire', 124 * 1.2, 22, 10],
  ['Rina', 'Corin', 'electric', 103 * 0.92, 22.75, 7.75],
] as const)(
  'includes %s’s squad extension before subtracting elapsed time',
  (key, teammate, attr, factor, full, lastSecond) => {
    const name = `vortexDmgInst_${attr}`
    expect(
      squad(key, 12, { windsweptFirst: true, teammate })(name)
    ).toBeCloseTo(factor * full, 8)
    expect(squad(key, 12, { teammate })(name)).toBeCloseTo(
      factor * lastSecond,
      8
    )
    expect(squad(key, 12)(name)).toBeLessThan(factor * lastSecond)
  }
)

it('includes the applicator’s own duration increase only when unlocked', () => {
  const burn = 'vortexDmgInst_fire'
  expect(squad('Phoenix', 10, { mindscape: 1 })(burn)).toBeCloseTo(
    126 * 1.61 * 9,
    8
  )
  expect(squad('Phoenix', 10, { mindscape: 2 })(burn)).toBeCloseTo(
    126 * 1.61 * 11,
    8
  )

  const shock = 'vortexDmgInst_electric'
  expect(squad('Kafka', 10)(shock)).toBeCloseTo(126 * 1.59 * 6.5, 8)
  expect(squad('Kafka', 10, { teammate: 'Piper' })(shock)).toBeCloseTo(
    126 * 1.59 * 10.25,
    8
  )
})

// 3.4 tooltips_gen.json (Vortex) and char_Alice_gen.json (Core Passive):
// Vortex settles the Physical Anomaly without triggering Disorder.
it('excludes Alice’s remaining-time Disorder bonus from Physical Vortex', () => {
  const full = squad('Alice', 3, { windsweptFirst: true })
  expect(full('vortexDmgInst_physical')).toBeCloseTo(127 * 1.18 * 8.75, 8)
  expect(full('disorderDmgInst_physical')).toBeCloseTo(127 * 1.18 * 6.285, 8)
})

// 3.4 AbilityConfigTemplateTb and BuffGroupTemplateTb: Erosion, Frost (37
// and 1037) and Strike. Check each extension at the ordinary expiry time.
it.each([
  ['Nicole', 'Aria', 'ether', 10, 93 * 0.93 * 10.25],
  ['Soukaku', 'Promeia', 'ice', 10, 96 * 0.96 * 13.225],
  ['Miyabi', 'Promeia', 'frost', 20, 127 * 1.48 * 2.25],
  ['Piper', 'Jane', 'physical', 10, 109 * 1.18 * 8.375],
] as const)(
  'uses %s’s remaining time with %s extending %s',
  (key, mate, attr, elapsed, expected) => {
    const hit = `vortexDmgInst_${attr}`
    const active = squad(key, elapsed, {
      teammate: mate,
      gnawed: mate === 'Jane',
    })
    expect(active(hit)).toBeCloseTo(expected, 8)
    if (mate === 'Jane')
      expect(squad(key, elapsed, { teammate: mate })(hit)).toBeCloseTo(
        109 * 1.18 * 8,
        8
      )
  }
)

// Wind rows 10006, 20006 and 30006 list 30000 ms, where Burn and Shock list
// 10000 ms for their 10 s. Roxy's Additional Ability adds
// AS_BuffAddDuration:20 to the Wind buff group for the squad once its
// "another Attack, Rupture or Armorer" check passes.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/MonsterElementAbnormalTemplateTb.json#L148-L176
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pryce_MathSkill.json#L245-L255
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L19402-L19415
it.each([
  [['Soldier11'], 30],
  [['Soldier11', 'Manato', 'Claret'], 30],
  [['Roxy'], 30],
  [['Roxy', 'Anby', 'Nicole'], 30],
  [['Roxy', 'Soldier11'], 50],
  [['Anby', 'Roxy', 'Manato'], 50],
  [['Nicole', 'Claret', 'Roxy'], 50],
] as const)('gives %j a Windswept duration of %is', (members, seconds) => {
  for (const member of members)
    expect(
      timingCalculator(
        [member, ...members.filter((m) => m !== member)],
        0
      ).compute(squadWindsweptDuration).val
    ).toBe(seconds)
})
