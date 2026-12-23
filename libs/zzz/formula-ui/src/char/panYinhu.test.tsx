import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_PanYinhu_gen.json'
import english from '../../../localization/assets/locales/en/char_PanYinhu.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'PanYinhu'

setupVelinaSheet([key, 'JuFufu'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_PanYinhu_gen', generated)
  i18n.addResourceBundle('en', 'char_PanYinhu', english)
})

/** Pan Yinhu's sheet at level 60 and Core F */
const panYinhuSheet = (setup: Parameters<typeof calc>[1]) =>
  render(
    <VelinaSheet main={key} calc={calc(key, setup)}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

// HakushinData c89ce79, character/1421.json:1533,1552
describe('Pan Yinhu — Depleted Qi', () => {
  it('shows the Additional Ability and Mindscape 1 as DMG Bonus', () => {
    const view = panYinhuSheet({
      mindscape: 1,
      conds: { depleted_qi: 1 },
      squad: ['JuFufu'],
    })
    expect(rows(view, 'DMG Bonus')).toEqual([
      { section: 'Additional Ability: Iron Stomach', value: 20 },
      { section: 'Qi Shield', value: 10 },
    ])
    expect(rows(view, 'Enemy DMG Taken Increase')).toEqual([])
  })
})

// HakushinData c89ce79, character/1421.json:970 and :1570
describe('Pan Yinhu — Ultimate heal over time', () => {
  /** The shown heal per second at 20,000 final Max HP */
  const shownHeal = (mindscape: number) => {
    const setup = { mindscape, skillLevel: 11 }
    const hp = calc(key, setup).compute(own.final.hp).val
    return panYinhuSheet({
      ...setup,
      member: [ownBuff.combat.hp.add(20_000 - hp)],
    })
      .getAllByText(english.ultimate_healOverTime)
      .map((el) => el.closest('li')?.textContent)
  }

  it.each([
    [0, '270'],
    [4, '362.50'],
  ])('at Mindscape %i, shows %s HP/s at 20,000 Max HP', (mindscape, heal) => {
    expect(shownHeal(mindscape)).toEqual([
      `${english.ultimate_healOverTime}${heal}`,
    ])
  })
})
