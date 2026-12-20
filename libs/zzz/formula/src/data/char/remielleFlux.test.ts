import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import {
  conditionalEntries,
  discTagMapNodeEntries,
  enemy,
  own,
  ownBuff,
  team,
  toTag,
  validateFormulaRef,
} from '../..'
import { FeatheredFate } from '../../meta'
import { squad } from './testSquad'

const key = 'Remielle'
const direct = [
  'standardDmgInst',
  'BasicAttackLeap_0',
  'SpecialAttackSliverOfLight_0',
] as const

// 3.4 stats/Data/Characters/{Remielle,Jane,Anby}.json. Bonuses and RES are
// synthetic so selecting Lumiflux instead of either teammate gives zero.
function combat(order: CharacterKey[], boosted = true) {
  return squad(
    order.map((member) => ({
      key: member,
      stats:
        member === key && boosted
          ? [
              ownBuff.combat.dmg_.physical.add(0.25),
              ownBuff.combat.dmg_.electric.add(0.5),
            ]
          : [],
    })),
    boosted
      ? [
          enemy.common.res_.physical.add(0.4),
          enemy.common.res_.electric.add(0.2),
          enemy.common.res_.lumiflux.add(1),
        ]
      : [],
    'nonCrit'
  )
}

it('keeps saved direct hits on the next attribute, including last-to-first', () => {
  const base = combat([key, 'Jane', 'Anby'], false)
  const physical = combat(['Anby', key, 'Jane'])
  const electric = combat(['Anby', 'Jane', key])
  for (const name of direct) {
    const ref = { sheet: key, name, dim: 'standardDmg' }
    const saved = validateFormulaRef(JSON.parse(JSON.stringify(ref)))
    expect(saved).toEqual(ref)
    const tag = toTag(saved)!
    const plain = base.formula(
      key,
      name === 'standardDmgInst' ? name : `${name}:standardDmg`
    )
    expect(plain).toBeGreaterThan(0)
    for (const [result, factor] of [
      [physical, 0.75],
      [electric, 1.2],
    ] as const) {
      const view = result.calc.withTag({ src: key, dst: key })
      const hit = view
        .listFormulas(own.listing.formulas)
        .find(({ tag }) => tag.name === name && tag.q === ref.dim)!
      const value = view.compute(hit).val
      expect(value / plain, name).toBeCloseTo(factor, 6)
      const [optimized] = detach(
        [read({ ...tag, src: key })],
        result.calc,
        () => undefined
      )
      expect(result.calc.compute(optimized).val).toBeCloseTo(value, 6)
    }
  }
})

it('withholds unverified solo damage even for a saved target', () => {
  const view = combat([key], false).calc.withTag({ src: key, dst: key })
  const targets = view.listFormulas(own.listing.formulas)
  expect(targets.filter(({ tag }) => tag.q === 'standardDmg')).toHaveLength(0)
  for (const name of direct)
    expect(
      view.compute(read(toTag({ sheet: key, name, dim: 'standardDmg' })!)).val
    ).toBe(0)
})

// 3.4 dm-localization/assets/locales/en/disc_FeatheredFate_gen.json, 4-piece.
it('keeps Lumiflux membership and Feathered Fate without gaining an Attribute Anomaly', () => {
  const view = squad([
    {
      key,
      stats: [
        ...discTagMapNodeEntries({}, { FeatheredFate: 4 }),
        conditionalEntries('FeatheredFate', key, null)('entersOrActive', 1),
      ],
    },
    { key: 'Jane' },
  ]).calc.withTag({ src: key, dst: key })
  expect(view.compute(own.char.attribute).val).toBe('lumiflux')
  expect(view.compute(team.common.count.lumiflux).val).toBe(1)
  expect(view.compute(team.common.count.physical).val).toBe(1)
  expect(
    view.compute(read(FeatheredFate.buffs.set4_buff_.tag)).val
  ).toBeCloseTo(0.15)
  expect(
    view
      .listFormulas(own.listing.formulas)
      .filter(({ tag }) => tag.q === 'anomalyDmg')
  ).toHaveLength(0)
})
