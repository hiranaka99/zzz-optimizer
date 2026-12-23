import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm from '@genshin-optimizer/zzz/stats/char/Nekomata'
import { squad } from './testSquad'

const key = 'Nekomata'
const mate: CharacterKey = 'Nicole'

/** Nekomata and Nicole, with or without the Pawpad Ambush state */
const nekoSquad = (potential: number, pawpad_ambush: number) =>
  squad([{ key, potential, conds: { pawpad_ambush } }, { key: mate }])

// 3.4 HakushinData c89ce79, character/1021.json:1723-1782
describe('Nekomata’s Potential Awakening: Nightborne Instinct', () => {
  it('has the CRIT DMG of each Potential level', () => {
    expect(dm.potential.crit_dmg_).toEqual([0, 0, 0.2, 0.3, 0.4, 0.5, 0.6])
  })

  it.each([
    { potential: 0, crit_dmg_: 0 },
    { potential: 1, crit_dmg_: 0 },
    { potential: 2, crit_dmg_: 0.2 },
    { potential: 3, crit_dmg_: 0.3 },
    { potential: 4, crit_dmg_: 0.4 },
    { potential: 5, crit_dmg_: 0.5 },
    { potential: 6, crit_dmg_: 0.6 },
  ])(
    'adds $crit_dmg_ to her own CRIT DMG only in Pawpad Ambush at Potential Lv. $potential',
    ({ potential, crit_dmg_ }) => {
      const base = squad([{ key }, { key: mate }])
      const [off, on] = [0, 1].map((active) => nekoSquad(potential, active))
      expect(off.final(key, 'crit_dmg_')).toBeCloseTo(
        base.final(key, 'crit_dmg_'),
        8
      )
      expect(on.final(key, 'crit_dmg_')).toBeCloseTo(
        base.final(key, 'crit_dmg_') + crit_dmg_,
        8
      )
      // An in-combat bonus, for Nekomata alone
      expect(on.initial(key, 'crit_dmg_')).toBeCloseTo(
        base.initial(key, 'crit_dmg_'),
        8
      )
      expect(on.final(mate, 'crit_dmg_')).toBeCloseTo(
        base.final(mate, 'crit_dmg_'),
        8
      )
    }
  )
})
