import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { FieldsDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { conditionalEntries } from '@genshin-optimizer/zzz/formula'
import { buffs } from '@genshin-optimizer/zzz/formula/meta/char/Alice'
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Alice_gen.json'
import { TagTitle } from '../components/TagTitle'
import { hitTag, text } from '../formulaTestUtils'
import { renderSheet, Sheet, section, setupSheets } from './sheetTestUtils'

const key = 'Alice'
const tick = 'Core Passive Physical Anomaly Tick DMG (every 0.95s)'

setupSheets(key)

// ZZZ 3.4 text, HakushinData c89ce79, character/1401.json:1620
it('shows the Core Passive tick as a hit, with no setting to turn it on', () => {
  const view = renderSheet(key)
  const row = view.getByText(tick).closest('li')!
  expect(section(view, row)).toBe(generated.core.name)
  // 2.5% of her 6735.27 Assault at Core F
  expect(row.textContent).toContain('168.38')
  // Alice's Assault still turns her Anomaly Buildup bonus on
  const settings = view
    .getAllByRole('button')
    .filter((button) => section(view, button) === generated.core.name)
    .map((button) => button.textContent!.trim())
    .filter(Boolean) // Icon buttons
  expect(settings).toEqual(['Alice triggers Assault'])
})

// 18% per second left of the 10s, by the clock of the page's own Agent
it.each([
  [key, '54%'],
  ['Jane', '144%'],
] as const)('shows the Disorder bonus %s gets', (owner, bonus) => {
  const clock = (member: CharacterKey, seconds: number) =>
    conditionalEntries('anomaly', member, null)('anomTimePassed', seconds)
  const view = render(
    <Sheet
      agent={key}
      main={owner}
      setup={{
        squad: ['Jane'],
        team: [clock(key, 7), clock('Jane', 2)],
      }}
    >
      <TagContext.Provider value={{ src: key, dst: owner }}>
        <FieldsDisplay
          fields={[{ title: 'Bonus', fieldRef: buffs.core_addl_disorder_.tag }]}
        />
      </TagContext.Provider>
    </Sheet>
  )
  expect(view.container.textContent).toContain(bonus)
})

it('names the tick in target lists', () => {
  expect(text(<TagTitle tag={hitTag(key, 'core_tick_dmg')} />)).toBe(tick)
})
