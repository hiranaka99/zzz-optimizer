import type { AttributeKey, CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  allAttributeKeys,
  allCharacterKeys,
} from '@genshin-optimizer/zzz/consts'
import { squad } from '../char/testSquad'
import { formulas } from '../testFormulas'
import { enemy, type Tag } from '../util'

type ResKey = 'dazeRes_' | 'anomBuildupRes_'
type Row = [value: number, attribute?: AttributeKey]

const resRow = (key: ResKey, [value, attribute]: Row) =>
  (attribute ? enemy.common[key][attribute] : enemy.common[key]).add(value)

/**
 * Each RES is twice the one before, so what a hit loses tells exactly which of
 * them it read. Together they stay below 100%.
 */
const resOf = (attribute: AttributeKey) =>
  0.005 * 2 ** allAttributeKeys.indexOf(attribute)
const distinctRes = allAttributeKeys.map(
  (attribute): Row => [resOf(attribute), attribute]
)

const electricHit = ['Anby', 'EXSpecialAttackLightningBolt_0'] as const
const fireHit = ['Koleda', 'EXSpecialAttackBoilingFurnace_0'] as const

describe.each([
  ['Daze RES', 'dazeRes_', 'dazeBuildup'],
  ['Anomaly Buildup RES', 'anomBuildupRes_', 'anomBuildup'],
] as const)('%s of the enemy', (_name, resKey, dim) => {
  /** What each hit builds up, as a share of what it does without any RES. */
  function shares(...rows: Row[]) {
    const build = (rows: Row[]) =>
      squad(
        [{ key: 'Anby' }, { key: 'Koleda' }],
        rows.map((row) => resRow(resKey, row))
      ).formula as (key: CharacterKey, name: string) => number
    const [value, base] = [build(rows), build([])]
    const share = (key: CharacterKey, hit: string) => {
      const name = `${hit}:${dim}`
      expect(base(key, name)).toBeGreaterThan(0)
      return value(key, name) / base(key, name)
    }
    return { electric: share(...electricHit), fire: share(...fireHit) }
  }

  it.each<[string, Row[], electric: number, fire: number]>([
    ['one Attribute lowers only its hits', [[0.2, 'electric']], 0.8, 1],
    ['no Attribute lowers every hit', [[0.2]], 0.8, 0.8],
    ['both add up', [[0.1], [0.2, 'electric']], 0.7, 0.9],
    ['a negative value raises it', [[-0.2, 'electric']], 1.2, 1],
    ['100% leaves nothing', [[1, 'electric']], 0, 1],
    ['more than 100% leaves nothing', [[1.5, 'electric']], 0, 1],
    ['a sum above 100% leaves nothing', [[0.6], [0.6, 'fire']], 0.4, 0],
  ])('%s', (_case, rows, electric, fire) => {
    const share = shares(...rows)
    expect(share.electric).toBeCloseTo(electric, 8)
    expect(share.fire).toBeCloseTo(fire, 8)
  })

  it('is read with the Attribute of every hit of every Agent', () => {
    const wrong: string[] = []
    let checked = 0
    for (const key of allCharacterKeys) {
      const names = Object.entries(
        formulas[key] as Record<string, { tag: Tag }>
      ).filter(([, { tag }]) => tag.q === dim)
      // Aria's Mindscape 1 ignores RES, so its hits lose a smaller share.
      const mindscape = key === 'Aria' ? 0 : 6
      const read = (rows: Row[]) =>
        squad(
          [{ key, mindscape }],
          rows.map((row) => resRow(resKey, row))
        ).formula as (key: CharacterKey, name: string) => number
      const [base, resisted] = [read([]), read(distinctRes)]
      for (const [name, { tag }] of names) {
        const value = base(key, name)
        if (!value) continue
        checked++
        const lowered = (1 - resisted(key, name) / value).toFixed(6)
        // Only Yuzuha's Sugarburst Sparkles have no fixed Attribute. They are
        // Physical without a Flavor Match (see Yuzuha.flavorMatch.test.ts).
        const attribute = tag.attribute ?? 'physical'
        if (lowered !== resOf(attribute).toFixed(6))
          wrong.push(`${key} ${name} (${attribute}): ${lowered}`)
      }
    }
    expect(wrong).toEqual([])
    expect(checked).toBeGreaterThan(500)
  }, 30000)
})

const tint = 'SweepingCyclone_1:anomBuildup'
it.each([
  [1, 'fire', 'wind'],
  [2, 'ice', 'fire'],
] as const)(
  'lowers the buildup of Velina’s Tint %i by its Attribute',
  (chromaticTint, attribute, other) => {
    const velina = (...extra: Row[]) =>
      squad(
        [{ key: 'Velina', mindscape: 2, conds: { chromaticTint } }],
        extra.map((row) => resRow('anomBuildupRes_', row))
      ).formula('Velina', tint as never)
    expect(velina()).toBeGreaterThan(0)
    expect(velina([0.2, attribute]) / velina()).toBeCloseTo(0.8, 8)
    expect(velina([0.2, other])).toBe(velina())
  }
)

// Aria's Mindscape 1 ignores 10% of the RES (see ariaFandomPower.test.ts).
it.each([
  [0.3, 0.8],
  [1.05, 0.05],
  [1.3, 0],
])(
  'takes Aria’s RES ignore off %d Ether RES before stopping at 0',
  (res, share) => {
    const [resisted, base] = [
      [resRow('anomBuildupRes_', [res, 'ether'])],
      [],
    ].map((extra) =>
      squad([{ key: 'Aria', mindscape: 1 }], extra).formula(
        'Aria',
        'BasicAttackSweetMelody_0:anomBuildup'
      )
    )
    expect(resisted / base).toBeCloseTo(share / 1.1, 8)
  }
)
