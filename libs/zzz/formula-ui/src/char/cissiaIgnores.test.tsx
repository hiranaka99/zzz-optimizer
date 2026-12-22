import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Cissia_gen.json'
import english from '../../../localization/assets/locales/en/char_Cissia.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Cissia'
const members: CharacterKey[] = [key]
setupVelinaSheet(members)
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Cissia_gen', generated)
  i18n.addResourceBundle('en', 'char_Cissia', english)
})

/** Cissia at Core F with 1.7 initial Energy Regen */
function cissiaSheet(mindscape: number, venom: number) {
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape,
      }),
      ownBuff.initial.enerRegen.add(1.7 - 1.56)
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)('venom', venom),
  ])
  return render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}
type View = ReturnType<typeof cissiaSheet>

/** The last section heading above `el` */
const section = (view: View, el: Element) =>
  [...view.container.querySelectorAll('h4')]
    .filter(
      (heading) =>
        heading.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    .at(-1)?.textContent

/** The value and section of each row titled `title` */
const rows = (view: View, title: string) =>
  view.queryAllByText(title).map((el) => ({
    section: section(view, el),
    value: Number(el.closest('li')!.textContent!.match(/[\d.]+(?=%)/)?.[0]),
  }))

const defIgn = 'Squad Electric DEF ignore'
const resIgn = 'Squad Electric RES ignore'
const core = 'Core Passive: Fatal Concoction'
const m1 = 'Traveler and Prey'

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json#L1478 and #L1588.
// 1.7 Energy Regen is 2.5 steps over 1.4: 6% + 2.5 × 1%, and 140% of that at M1.
it.each([
  { mindscape: 0, def: 8.5, res: [] },
  { mindscape: 1, def: 11.9, res: [{ section: m1, value: 5 }] },
])(
  'lists the ignores in their sections at M$mindscape',
  ({ mindscape, def, res }) => {
    const view = cissiaSheet(mindscape, 1)
    expect(rows(view, defIgn)).toEqual([{ section: core, value: def }])
    expect(rows(view, resIgn)).toEqual(res)
  }
)

it('lists neither ignore while Venom is off', () => {
  const view = cissiaSheet(1, 0)
  expect(rows(view, defIgn)).toEqual([])
  expect(rows(view, resIgn)).toEqual([])
})
