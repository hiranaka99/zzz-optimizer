import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { own } from '../util'
import { squad } from './testSquad'

/**
 * What `key`'s setting adds to the Energy Generation Rate and, as a share of the
 * initial value, to the Energy Regen of `member`
 */
function gains(
  key: CharacterKey,
  mindscape: number,
  conds: Record<string, number>,
  member = key
) {
  const { initial, final } = squad([
    { key, mindscape, conds },
    { key: 'Billy' },
  ])
  return {
    enerGenRate_: final(member, 'enerGenRate_'),
    enerRegen_: final(member, 'enerRegen') / initial(member, 'enerRegen') - 1,
  }
}

// The texts say Energy Generation Rate, and the game data raises Actor_SPGetRatio
// (#773). HakushinData c89ce79, character/1011.json:1445, 1181.json:1603 and
// 1021.json:1653. The sheets link the game data.
it.each([
  ['Anby', 1, 'm1After4thBasicHit', 0.12],
  ['Grace', 4, 'chargeConsumed', 0.2],
  ['Nekomata', 2, 'one_enemy_onField', 0.25],
] as const)(
  '%s’s Mindscape %i raises Energy Generation Rate, not Energy Regen',
  (key, mindscape, setting, bonus) => {
    for (const [m, on, expected] of [
      [mindscape - 1, 1, 0],
      [mindscape, 0, 0],
      [mindscape, 1, bonus],
    ]) {
      const { enerGenRate_, enerRegen_ } = gains(key, m, { [setting]: on })
      const name = `Mindscape ${m}, setting at ${on}`
      expect(enerGenRate_, name).toBeCloseTo(expected, 8)
      expect(enerRegen_, name).toBeCloseTo(0, 8)
    }
  }
)

// The text says Energy Regen, and the game data raises Actor_SpRecoverRatio.
// HakushinData c89ce79, character/1161.json:2078
it('Lighter’s Mindscape 4 raises a teammate’s Energy Regen, not their Energy Generation Rate', () => {
  const { enerGenRate_, enerRegen_ } = gains('Lighter', 4, {}, 'Billy')
  expect(enerRegen_).toBeCloseTo(0.1, 8)
  expect(enerGenRate_).toBeCloseTo(0, 8)
})

it.each(allCharacterKeys)(
  '%s can target Energy Regen, but not Energy Generation Rate',
  (key) => {
    const targets = squad([{ key }])
      .calc.withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .map(({ tag }) => tag.q)
    expect(targets).toContain('enerRegen')
    expect(targets).not.toContain('enerGenRate_')
  }
)
