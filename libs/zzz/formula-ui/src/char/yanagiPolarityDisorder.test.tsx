import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Yanagi_gen.json'
import english from '../../../localization/assets/locales/en/char_Yanagi.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Yanagi'

setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Yanagi_gen', generated)
  i18n.addResourceBundle('en', 'char_Yanagi', english)
})

const exSpecial = generated.special.EXSpecialAttackGekkaRuten.name
const ultimate = generated.chain.UltimateRaieiTenge.name
const { 2: m2, 6: m6 } = generated.mindscapes

// The thrusts raise the EX Special's Polarity Disorder only. The Ultimate's
// stays at 15% of the Disorder:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1173
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1221.json#L1749
it.each([
  { mindscape: 0, thrustSections: [exSpecial] },
  { mindscape: 2, thrustSections: [exSpecial, m2.name] },
  { mindscape: 6, thrustSections: [exSpecial, m2.name, m6.name] },
])(
  'at M$mindscape, keeps the thrusts off the Ultimate but not its Polarity Disorder type',
  ({ mindscape, thrustSections }) => {
    const view = render(
      <VelinaSheet main={key} calc={calc(key, { mindscape })}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
    const sections = (role: 'button' | 'slider', name: string) =>
      view.getAllByRole(role, { name }).map((el) => section(view, el))
    expect(sections('slider', english.m2Cond)).toEqual(thrustSections)
    expect(sections('button', english.polarityDisorderCond[0])).toEqual([
      exSpecial,
      ultimate,
    ])
  }
)
