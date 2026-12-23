import { valueString } from '@genshin-optimizer/common/util'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { own } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_AstraYao_gen.json'
import english from '../../../localization/assets/locales/en/char_AstraYao.json'
import { calc } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'AstraYao'

setupVelinaSheet([key, 'Evelyn', 'Miyabi', 'Trigger', 'Rina'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_AstraYao_gen', generated)
  i18n.addResourceBundle('en', 'char_AstraYao', english)
})

/**
 * The titles and values in the Mindscape 4 section of Astra Yao's sheet, with
 * her buffs on `recipient`.
 */
function m4Rows(
  recipient: CharacterKey,
  { mindscape = 4, idyllic_cadenza = 1 } = {}
) {
  const sheetCalc = calc(key, {
    mindscape,
    conds: { idyllic_cadenza },
    squad: [recipient === key ? 'Evelyn' : recipient],
  })
  const atk = sheetCalc.compute(own.final.atk).val
  const view = render(
    <VelinaSheet main={key} calc={sheetCalc}>
      <TagContext.Provider value={{ src: key, dst: recipient }}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </TagContext.Provider>
    </VelinaSheet>
  )
  const rows = [...view.container.querySelectorAll('li')]
    .filter((row) => section(view, row) === '"Hair Upon Your Nape"')
    .map((row) => row.textContent!.trim())
  view.unmount()
  return {
    rows,
    extraDmg: `Quick Assist Flat DMG Bonus${valueString(3 * atk)}`,
  }
}
const buildup = 'Quick Assist Anomaly Buildup50%'
const daze = 'Quick Assist Daze Increase50%'

it('shows all three Mindscape 4 buffs on her own sheet', () => {
  const { rows, extraDmg } = m4Rows(key)
  expect(rows).toEqual([extraDmg, buildup, daze])
})

it('shows a teammate only the Mindscape 4 buff of their specialty', () => {
  const evelyn = m4Rows('Evelyn')
  expect(evelyn.rows).toEqual([evelyn.extraDmg])
  expect(m4Rows('Miyabi').rows).toEqual([buildup])
  expect(m4Rows('Trigger').rows).toEqual([daze])
  expect(m4Rows('Rina').rows).toEqual([])
})

it('hides the Mindscape 4 buffs below Mindscape 4 or outside Idyllic Cadenza', () => {
  expect(m4Rows(key, { mindscape: 3 }).rows).toEqual([])
  expect(m4Rows(key, { idyllic_cadenza: 0 }).rows).toEqual([])
})

it('no longer warns that the Mindscape 4 extra DMG is unverified', () => {
  expect(incompleteCharSheets.AstraYao).toBeUndefined()
})
