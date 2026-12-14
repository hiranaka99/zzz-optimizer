import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { beforeAll, describe, expect, it } from 'vitest'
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
import { anomalyMultipliers } from './util'

beforeAll(async () => {
  await loadFormulaSheets(
    ['Phoenix', 'Piper', 'Alice', 'Burnice', 'Vivian', 'Miyabi'],
    []
  )
})

type Conds = Partial<Record<CharacterKey, Record<string, number>>>

function squad(
  members: CharacterKey[],
  conds: Conds = {},
  {
    critMode = 'nonCrit' as 'nonCrit' | 'crit',
    mindscape = {} as Partial<Record<CharacterKey, number>>,
  } = {}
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
          potential: 0,
          basic: 1,
          dodge: 1,
          special: 1,
          assist: 1,
          chain: 1,
          core: 6,
          mindscape: mindscape[key] ?? 0,
        })
      )
    ),
    own.common.critMode.add(critMode),
    enemy.common.def.add(953),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).flatMap(([sheet, values]) =>
      Object.entries(values).map(([name, value]) =>
        conditionalEntries(
          sheet as CharacterKey,
          sheet as CharacterKey,
          null
        )(name, value)
      )
    ),
  ])
  return (name: string, key: CharacterKey) => {
    const view = calc.withTag({ src: key, dst: key })
    const target = view
      .listFormulas(own.listing.formulas)
      .find(({ tag }) => tag.name === name)
    return target && view.compute(target).val
  }
}

// #300. Phoenix's triggers set OverrideFinalDamageRatio, one value for every
// attribute (HakushinData character/1641.json gives 225%, 300% and M4 600%).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pheony_UniqueSkill.json#L196-L330
describe('Phoenix’s Abloom', () => {
  const mates: CharacterKey[] = ['Phoenix', 'Piper', 'Vivian', 'Miyabi']
  it.each([
    ['basicAbloom', 2.25, 0],
    ['ultAbloom', 3, 0],
    ['m4Abloom', 6, 4],
  ])(
    'deals a fixed multiplier on every attribute for %s',
    (cond, fixed, phoenixMindscape) => {
      const dmg = squad(
        mates,
        { Phoenix: { [cond]: 1 } },
        { mindscape: { Phoenix: phoenixMindscape } }
      )
      for (const [key, attribute] of [
        ['Phoenix', 'fire'],
        ['Piper', 'physical'],
        ['Vivian', 'ether'],
        ['Miyabi', 'ice'],
      ] as const) {
        const ratio = dmg('abloomDmgInst', key)! / dmg('anomalyDmgInst', key)!
        expect(ratio).toBeCloseTo(fixed / anomalyMultipliers[attribute], 8)
      }
    }
  )
})

// #301. Alice's and Burnice's extra hits are not Abloom.
describe('Abloom shares', () => {
  it('lists no Abloom hit for extra-hit shares alone', () => {
    const dmg = squad(
      ['Alice', 'Piper', 'Burnice'],
      {
        Alice: { physical_anomaly_inflicted: 1 },
        Burnice: { additional_burn: 1 },
      },
      { mindscape: { Burnice: 6 } }
    )
    expect(dmg('anomalyDmgInst', 'Piper')).toBeGreaterThan(0)
    for (const key of ['Alice', 'Piper', 'Burnice'] as const)
      expect(dmg('abloomDmgInst', key)).toBeUndefined()
  })

  it('keeps extra-hit shares out of a real Abloom hit', () => {
    const members: CharacterKey[] = ['Alice', 'Piper', 'Phoenix']
    const without = squad(members, { Phoenix: { basicAbloom: 1 } })
    const withAlice = squad(members, {
      Phoenix: { basicAbloom: 1 },
      Alice: { physical_anomaly_inflicted: 1 },
    })
    expect(withAlice('abloomDmgInst', 'Piper')).toBeCloseTo(
      without('abloomDmgInst', 'Piper')!,
      6
    )
  })
})

// #302. Sear's CRIT is limited to AbnormalDamage, which excludes Disorder.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pheony_UniqueSkill.json#L700-L756
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Promeia_MathSkill.json#L73-L87
describe('Phoenix’s Sear CRIT', () => {
  const members: CharacterKey[] = ['Phoenix', 'Piper']
  const compare = (name: string) => {
    const off = squad(members, {}, { critMode: 'crit' })
    const on = squad(members, { Phoenix: { sear: 1 } }, { critMode: 'crit' })
    return [off(name, 'Piper')!, on(name, 'Piper')!]
  }
  it('crits Anomaly DMG', () => {
    const [off, on] = compare('anomalyDmgInst')
    expect(on).toBeGreaterThan(off)
  })
  // Velina_CardS3_Base_01.json matches AbnormalDamage hits of the Catalysis
  // (Vortex) group.
  it('crits Vortex DMG', () => {
    const [off, on] = compare('vortexDmgInst_physical')
    expect(on).toBeGreaterThan(off)
  })
  it('leaves Disorder DMG alone', () => {
    const [off, on] = compare('disorderDmgInst_physical')
    expect(on).toBeCloseTo(off, 6)
  })
})
