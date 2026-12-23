import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Manato_gen.json'
import english from '../../../localization/assets/locales/en/char_Manato.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Manato'

setupVelinaSheet([key, 'JuFufu', 'Lucia'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Manato_gen', generated)
  i18n.addResourceBundle('en', 'char_Manato', english)
})

/** The heal rows on Manato's sheet at 20,000 final Max HP */
function healRows(squad: CharacterKey[]) {
  const hp = calc(key, { squad }).compute(own.final.hp).val
  const member = [ownBuff.combat.hp.add(20_000 - hp)]
  const view = render(
    <VelinaSheet main={key} calc={calc(key, { squad, member })}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  return view.queryAllByText(/Healing( per Remnant Flame)?$/).map((title) => ({
    section: section(view, title),
    row: title.closest('li')?.textContent,
  }))
}

// HakushinData c89ce79, character/1441.json:1176 and :1972
describe('Manato — heals', () => {
  const exSpecial = {
    section: 'EX Special Attack: Return to Ashes - Fall',
    row: 'EX Special Attack: Return to Ashes - Fall Healing6600',
  }
  const ability = {
    section: 'Additional Ability: Rekindled Heart',
    row: 'Healing per Remnant Flame400',
  }

  it.each<[string, CharacterKey]>([
    ['Support', 'Lucia'],
    ['Stun', 'JuFufu'],
  ])('shows both heals with a %s teammate', (_, mate) => {
    const rows = healRows([mate])
    expect(rows).toHaveLength(2)
    expect(rows).toEqual(expect.arrayContaining([exSpecial, ability]))
  })

  it('shows no Additional Ability heal without one', () => {
    expect(healRows([])).toEqual([exSpecial])
  })
})
