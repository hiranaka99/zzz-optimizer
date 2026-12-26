import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import {
  label,
  renderSheet,
  rows,
  Sheet,
  section,
  setupSheets,
} from './sheetTestUtils'

// Another Electric Agent, so the Additional Ability is active
const teammates: CharacterKey[] = ['Rina']
setupSheets('Cissia', ...teammates)

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json#L1478 and #L1013
it.each([
  {
    setting: 'venom',
    title: 'Venom is held or ran out less than 30s ago',
    where: 'Additional Ability: Festering Venom',
    buffs: { 'Squad CRIT DMG': 40, 'Additional CRIT DMG for Cissia': 10 },
  },
  {
    setting: 'etherVeil',
    title:
      'Ether Veil: Cold-Blooded is active (30s after Ultimate: Ophidiophobia)',
    where: 'Ultimate: Ophidiophobia',
    buffs: { 'Squad CRIT DMG from Ether Veil: Cold-Blooded': 5 },
  },
])(
  'shows the $setting setting under $where, and its CRIT DMG only while it is on',
  ({ setting, title, where, buffs }) => {
    const view = renderSheet('Cissia', { squad: teammates })
    // The Venom setting is also in the other sections it turns buffs on in
    expect(
      view.getAllByText(label(title)).map((el) => section(view, el))
    ).toContain(where)
    for (const buff of Object.keys(buffs)) expect(rows(view, buff)).toEqual([])

    view.rerender(
      <Sheet
        agent="Cissia"
        setup={{ squad: teammates, conds: { [setting]: 1 } }}
      />
    )
    for (const [buff, value] of Object.entries(buffs))
      expect(rows(view, buff)).toEqual([{ section: where, value }])
  }
)
