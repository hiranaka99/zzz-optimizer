import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { beforeAll, expect, it } from 'vitest'
import { addSourceNames, openPanel } from '../formulaTestUtils'
import { rows } from './cissiaTestFixture'
import { dialynSheet, key, setupDialynSheet } from './dialynTestFixture'

setupDialynSheet(['Soldier11', 'Yixuan', 'Nicole'])
beforeAll(addSourceNames)

// "Dialyn's EX Special Attack CRIT DMG is increased by 50%" with an Attack or
// Rupture teammate (char_Dialyn_gen.json:264-269)
it.each<{ teammate: CharacterKey; values: number[] }>([
  { teammate: 'Soldier11', values: [50] },
  { teammate: 'Yixuan', values: [50] },
  { teammate: 'Nicole', values: [] },
])(
  'shows EX Special CRIT DMG $values on the sheet with $teammate',
  ({ teammate, values }) => {
    const view = dialynSheet({ squad: [teammate] })
    expect(rows(view, 'EX Special CRIT DMG')).toEqual(
      values.map((value) => ({
        section: 'Additional Ability: External Line',
        value,
      }))
    )
  }
)

const buffLine =
  'Dialyn · Additional Ability: External Line EX Special CRIT DMG 50%'
it.each([
  { hit: 'EXSpecialAttackRock_0', buffs: [buffLine] },
  { hit: 'EXSpecialAttackGetLost_0', buffs: [buffLine] },
  { hit: 'BasicAttackHappyToBeOfService_0', buffs: [] },
  { hit: 'ChainAttackWelcomeMat_0', buffs: [] },
])(
  'lists the buff in the formula panel of $hit only if it is an EX Special ($buffs.length)',
  ({ hit, buffs }) => {
    const panel = openPanel(key, `${hit}:standardDmg`, { squad: ['Soldier11'] })
    expect(panel.sources(/^CRIT DMG/)).toEqual(['Base stat 50%', ...buffs])
  }
)
