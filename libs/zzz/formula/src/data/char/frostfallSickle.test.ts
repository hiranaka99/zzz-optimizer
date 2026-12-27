import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  conditionalEntries,
  own,
  ownBuff,
  wengineTagMapNodeEntries,
} from '../..'
import { listedTargetValue } from './listedTargetValue'
import { squadCalculator } from './testSquad'

/** A squad with `key` wearing Frostfall Sickle, and 50% other DMG Bonus */
function wearing(key: CharacterKey, stacks: number, phase: 1 | 5 = 1) {
  return squadCalculator(
    [
      {
        key,
        stats: [
          ...wengineTagMapNodeEntries({
            key: 'FrostfallSickle',
            level: 60,
            modification: 5,
            phase,
          }),
          ownBuff.combat.common_dmg_.add(0.5),
        ],
      },
      // Featherbloom triggers Abloom on Ice Anomaly, including Miyabi's Frost
      // (3.4 char_Vivian_gen.json core). The calculator gives that Abloom the
      // Anomaly owner's bonuses, Frostfall Sickle's included. In game, Vivian's
      // may apply instead:
      // https://github.com/hiranaka99/zzz-optimizer/issues/406
      ...(key === 'Vivian' ? [] : [{ key: 'Vivian' as const }]),
      {
        key: 'Phoenix',
        mindscape: 4,
        conds: { basicAbloom: 1, ultAbloom: 1, m4Abloom: 1 },
      },
    ],
    [
      conditionalEntries('Vivian', 'Vivian', null)('abloom', 1),
      conditionalEntries('FrostfallSickle', key, null)('specialUsed', stacks),
    ]
  )
}

const listedBuffs = (key: CharacterKey, stacks: number) => {
  const view = wearing(key, stacks).withTag({ src: key, dst: key })
  return Object.fromEntries(
    view
      .listFormulas(own.listing.buffs)
      .filter(({ tag }) => tag.sheet === 'FrostfallSickle')
      .map((buff) => [buff.tag.name, view.compute(buff).val])
  )
}

// 3.4 wengine_FrostfallSickle_gen.json phaseDescs. Ice DMG joins the other 50%
// DMG Bonus. The Abloom bonus at two stacks multiplies the Abloom only.
it.each([
  // Phase, Ice DMG per stack, Abloom bonus
  [1, 0.2, 0.35],
  [5, 0.32, 0.5],
] as const)(
  'multiplies only the wearer’s Abloom, apart from other DMG Bonus, at phase %i',
  (phase, ice, abloom) => {
    const one = wearing('Miyabi', 1, phase)
    const two = wearing('Miyabi', 2, phase)
    const ratio = (name: string) =>
      listedTargetValue(two, 'Miyabi', name) /
      listedTargetValue(one, 'Miyabi', name)
    const iceDmg = (1.5 + 2 * ice) / (1.5 + ice)
    expect(ratio('anomalyDmgInst')).toBeCloseTo(iceDmg, 8)
    expect(ratio('disorderDmgInst_frost')).toBeCloseTo(iceDmg, 8)
    for (const [source, name] of [
      ['Vivian', 'coreAbloomDmg'],
      ['Phoenix', 'basicAbloomDmg'],
      ['Phoenix', 'ultAbloomDmg'],
      ['Phoenix', 'm4AbloomDmg'],
    ] as const) {
      const first = listedTargetValue(one, source, name)
      expect(first, name).toBeGreaterThan(0)
      expect(listedTargetValue(two, source, name), name).toBe(first)
      expect(ratio(name), name).toBeCloseTo(iceDmg * (1 + abloom), 8)
    }
  }
)

it('gives only Ice DMG below two stacks', () => {
  const none = wearing('Miyabi', 0)
  const one = wearing('Miyabi', 1)
  for (const name of [
    'coreAbloomDmg',
    'anomalyDmgInst',
    'disorderDmgInst_frost',
  ]) {
    const base = listedTargetValue(none, 'Miyabi', name)
    expect(listedTargetValue(one, 'Miyabi', name) / base, name).toBeCloseTo(
      1.7 / 1.5,
      8
    )
  }
})

it('gives an Ether wearer no Abloom bonus', () => {
  const abloom = (stacks: number) =>
    listedTargetValue(wearing('Vivian', stacks), 'Vivian', 'coreAbloomDmg')
  expect(abloom(0)).toBeGreaterThan(0)
  expect(abloom(2)).toBe(abloom(0))
})

it('lists the Abloom bonus with its value at two stacks', () => {
  expect(listedBuffs('Miyabi', 2)).toEqual({
    cond_ice_dmg_: 0.4,
    cond_abloom_buff_: 0.35,
  })
  expect(listedBuffs('Miyabi', 1).cond_abloom_buff_).toBe(0)
})
