import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  enemy,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import english from '../../../localization/assets/locales/en/char_JuFufu.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'JuFufu'
setupVelinaSheet([key])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_JuFufu', english)
})

// Her sheet keeps inactive bonuses visible at zero on purpose (#139)
it.each([0, 1])(
  "keeps Ju Fufu's inactive Potential bonuses at Potential Lv. %i",
  (potential) => {
    const calc = zzzCalculatorWithEntries([
      ...teamData([key]),
      ...withMember(
        key,
        ...charTagMapNodeEntries({ ...initialCharacterData(key), potential })
      ),
      own.common.critMode.add('nonCrit'),
      enemy.common.unstun_.add(1),
    ])
    const view = render(
      <VelinaSheet main={key} calc={calc}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    )
    for (const title of [
      english.potential_chain_final_dmg_,
      english.potential_ult_final_dmg_,
      english.potential_basic_hu_wei_dazeInc_,
      english.potential_dash_hu_wei_dazeInc_,
    ])
      expect(
        rows(view, title).map(({ value }) => value),
        title
      ).toEqual([0])
  }
)
