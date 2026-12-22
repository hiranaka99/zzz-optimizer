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
    potential = 0,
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
          potential,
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
  const view = (key: CharacterKey) => calc.withTag({ src: key, dst: key })
  const listed = (key: CharacterKey) =>
    view(key).listFormulas(own.listing.formulas)
  return {
    dmg(name: string, key: CharacterKey) {
      const target = listed(key).find(({ tag }) => tag.name === name)
      return target && view(key).compute(target).val
    },
    ablooms: (key: CharacterKey) =>
      listed(key)
        .filter(({ tag }) => tag.damageType2 === 'abloom')
        .map(({ tag }) => tag.name),
  }
}

// #301. Alice's and Burnice's extra hits are not Abloom.
describe('Abloom shares', () => {
  it('lists no Abloom hit for extra-hit shares alone', () => {
    const extraHits = (abloom: number) =>
      squad(
        ['Alice', 'Piper', 'Burnice'],
        {
          Alice: { physical_anomaly_inflicted: 1 },
          Burnice: { additional_burn: 1, abloom },
        },
        { mindscape: { Burnice: 6 }, potential: 1 }
      )
    for (const key of ['Alice', 'Piper', 'Burnice'] as const) {
      expect(extraHits(0).dmg('anomalyDmgInst', key), key).toBeGreaterThan(0)
      expect(extraHits(0).ablooms(key), key).toEqual([])
      expect(extraHits(1).ablooms(key), key).toEqual(['exSpecialAbloomDmg'])
    }
  })

  it('keeps extra-hit shares out of a real Abloom hit', () => {
    const damage = (physical_anomaly_inflicted: number) =>
      squad(['Alice', 'Piper', 'Phoenix', 'Vivian'], {
        Phoenix: { basicAbloom: 1 },
        Vivian: { abloom: 1 },
        Alice: { physical_anomaly_inflicted },
      }).dmg
    const without = damage(0)
    const withAlice = damage(1)
    expect(withAlice('anomalyDmgInst', 'Piper')).not.toBeCloseTo(
      without('anomalyDmgInst', 'Piper')!
    )
    for (const name of ['coreAbloomDmg', 'basicAbloomDmg'])
      expect(withAlice(name, 'Piper'), name).toBeCloseTo(
        without(name, 'Piper')!,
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
    const off = squad(members, {}, { critMode: 'crit' }).dmg
    const on = squad(
      members,
      { Phoenix: { sear: 1 } },
      { critMode: 'crit' }
    ).dmg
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
