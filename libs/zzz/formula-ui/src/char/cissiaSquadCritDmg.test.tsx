import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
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
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Cissia'
// Another Electric Agent, so the Additional Ability is active
const members: CharacterKey[] = [key, 'Rina']
setupVelinaSheet(members)
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Cissia_gen', generated)
  i18n.addResourceBundle('en', 'char_Cissia', english)
})

function cissiaSheet(conds: Record<string, number> = {}) {
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          level: 60,
          promotion: 5,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  return (
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}

type View = ReturnType<typeof render>

/** The rows titled `title`, each with the heading of the section it is in */
const rows = (view: View, title: string) =>
  view.queryAllByText(title).map((el) => ({
    section: section(view, el),
    text: el.closest('li')!.textContent,
  }))

/** The last section heading above `el` */
const section = (view: View, el: Element) =>
  [...view.container.querySelectorAll('h4')]
    .filter(
      (heading) =>
        heading.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    .at(-1)?.textContent

/** Matches a label whose in-game terms are wrapped in <strong> */
const label = (text: string) => (_: string, el: Element | null) =>
  el?.textContent === text &&
  [...el.children].every((child) => child.textContent !== text)

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json#L1478 and #L1013
it.each([
  {
    setting: 'venom',
    title: 'Venom is held or ran out less than 30s ago',
    where: 'Additional Ability: Festering Venom',
    buffs: { 'Squad CRIT DMG': '40', 'Additional CRIT DMG for Cissia': '10' },
  },
  {
    setting: 'etherVeil',
    title:
      'Ether Veil: Cold-Blooded is active (30s after Ultimate: Ophidiophobia)',
    where: 'Ultimate: Ophidiophobia',
    buffs: { 'Squad CRIT DMG from Ether Veil: Cold-Blooded': '5' },
  },
])(
  'shows the $setting setting under $where, and its CRIT DMG only while it is on',
  ({ setting, title, where, buffs }) => {
    const view = render(cissiaSheet())
    // The Venom setting is also in the other sections it turns buffs on in
    expect(
      view.getAllByText(label(title)).map((el) => section(view, el))
    ).toContain(where)
    for (const buff of Object.keys(buffs)) expect(rows(view, buff)).toEqual([])

    view.rerender(cissiaSheet({ [setting]: 1 }))
    for (const [buff, value] of Object.entries(buffs))
      expect(rows(view, buff)).toEqual([
        {
          section: where,
          text: expect.stringMatching(new RegExp(`${value}(\\.0)?%`)),
        },
      ])
  }
)

it('warns only about the parts of the kit that are still missing', () => {
  expect(incompleteCharSheets.Cissia).toEqual({
    note: 'Corrode Bone’s extra DMG, Daze and CRIT Rate, its Mindscape 1 RES ignore, and the Mindscape 2, 4 and 6 effects are not modelled yet.',
    issues: [58],
  })
})
