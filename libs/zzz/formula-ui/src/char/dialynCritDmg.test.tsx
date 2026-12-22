import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Dialyn_gen.json'
import english from '../../../localization/assets/locales/en/char_Dialyn.json'
import { addSourceNames, calc, openPanel } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Dialyn'

setupVelinaSheet([key, 'Soldier11', 'Yixuan', 'Nicole'])
beforeAll(() => {
  addSourceNames()
  i18n.addResourceBundle('en', 'char_Dialyn_gen', generated)
  i18n.addResourceBundle('en', 'char_Dialyn', english)
})

// "Dialyn's EX Special Attack CRIT DMG is increased by 50%" with an Attack or
// Rupture teammate (char_Dialyn_gen.json:264-269)
it.each<{ teammate: CharacterKey; values: number[] }>([
  { teammate: 'Soldier11', values: [50] },
  { teammate: 'Yixuan', values: [50] },
  { teammate: 'Nicole', values: [] },
])(
  'shows EX Special CRIT DMG $values on the sheet with $teammate',
  ({ teammate, values }) => {
    const view = render(
      <VelinaSheet main={key} calc={calc(key, { squad: [teammate] })}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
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
