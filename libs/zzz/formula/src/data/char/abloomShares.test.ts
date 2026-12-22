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
        { Burnice: { additional_burn: 1, abloom } },
        { mindscape: { Burnice: 6 }, potential: 1 }
      )
    for (const key of ['Alice', 'Piper', 'Burnice'] as const) {
      expect(extraHits(0).dmg('anomalyDmgInst', key), key).toBeGreaterThan(0)
      expect(extraHits(0).ablooms(key), key).toEqual([])
      expect(extraHits(1).ablooms(key), key).toEqual(['exSpecialAbloomDmg'])
    }
    // Alice's extra hit is a target of its own (#527)
    expect(extraHits(0).dmg('core_tick_dmg', 'Alice')).toBeGreaterThan(0)
  })

  it('keeps extra-hit shares out of a real Abloom hit', () => {
    const damage = (additional_burn: number) =>
      squad(
        ['Burnice', 'Phoenix', 'Vivian'],
        {
          Phoenix: { basicAbloom: 1 },
          Vivian: { abloom: 1 },
          Burnice: { additional_burn },
        },
        { mindscape: { Burnice: 6 } }
      ).dmg
    const without = damage(0)
    const withShare = damage(1)
    expect(withShare('anomalyDmgInst', 'Burnice')).not.toBeCloseTo(
      without('anomalyDmgInst', 'Burnice')!
    )
    for (const name of ['coreAbloomDmg', 'basicAbloomDmg'])
      expect(withShare(name, 'Burnice'), name).toBeCloseTo(
        without(name, 'Burnice')!,
        6
      )
  })

  // Her share once cut a Physical teammate's Assault to 2.5% (#527)
  it('keeps Alice’s extra hit out of a teammate’s Assault and Abloom', () => {
    const damage = (...alice: CharacterKey[]) =>
      squad([...alice, 'Piper', 'Phoenix', 'Vivian'], {
        Phoenix: { basicAbloom: 1 },
        Vivian: { abloom: 1 },
      }).dmg
    const without = damage()
    const withAlice = damage('Alice')
    for (const name of ['anomalyDmgInst', 'coreAbloomDmg', 'basicAbloomDmg']) {
      expect(without(name, 'Piper'), name).toBeGreaterThan(0)
      expect(withAlice(name, 'Piper'), name).toBeCloseTo(
        without(name, 'Piper')!,
        6
      )
    }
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
