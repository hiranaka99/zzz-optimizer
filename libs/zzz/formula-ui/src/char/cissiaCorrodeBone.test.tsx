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
const teammate = 'Anby'

setupVelinaSheet([key, teammate])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Cissia_gen', generated)
  i18n.addResourceBundle('en', 'char_Cissia', english)
})

/** Cissia's sheet at level 60, with one other Electric Agent */
function sheet(mindscape: number, conds: Record<string, number> = {}) {
  const member = (key: CharacterKey, core = 0, mindscape = 0) =>
    withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core,
        mindscape,
      })
    )
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, teammate]),
    ...member(key, 6, mindscape),
    ...member(teammate),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  return render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
}
type View = ReturnType<typeof sheet>

const row = (view: View, title: string) =>
  view.getByText(title).closest('li')!.textContent
const card = (el: Element) => el.closest('.MuiCard-root')!
/** Text of the sheet section that holds `el` */
const section = (el: Element) => card(el).textContent

const extraAtk = 'Corrode Bone extra DMG Multiplier (ATK)'
const dazeInc = 'Corrode Bone Daze increase from Electric Agents'
const stacks = 'Corrode Bone triggered in the last 15s (stacks)'
const crit = 'CRIT Rate from Corrode Bone'
const m1 = 'Corrode Bone Electric RES ignore'
const m2 = "Basic Attack: Serpent's Kiss DMG Bonus"
const noDaze =
  /extra Corrode Bone deals the same damage as the one listed under Basic Attack, but no Daze/

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json:271 and 1572
it("shows Corrode Bone's bonuses in the Core Passive section", () => {
  const view = sheet(0)
  expect(row(view, extraAtk)).toMatch(/335(\.0)?%/)
  expect(row(view, dazeInc)).toMatch(/60(\.0)?%/)
  for (const title of [extraAtk, dazeInc])
    expect(section(view.getByText(title))).toContain('Fatal Concoction')
})

it('shows the CRIT Rate stacks at Corrode Bone', () => {
  const view = sheet(0, { corrodeBone: 2 })
  // The setting is a card of its own inside the section
  expect(section(card(view.getByText(stacks)).parentElement!)).toContain(
    'Each trigger increases CRIT Rate by 6%'
  )
  expect(row(view, crit)).toMatch(/12(\.0)?%/)
})

// ZZZ 3.4 text, HakushinData c89ce79, character/1521.json:1592-1622
it('shows the Mindscape values and no-Daze notes in their sections', () => {
  const view = sheet(6)
  expect(row(view, m1)).toMatch(/10(\.0)?%/)
  expect(section(view.getByText(m1))).toContain('Traveler and Prey')
  expect(row(view, m2)).toMatch(/35(\.0)?%/)
  expect(section(view.getByText(m2))).toContain('Hunger and Hard Truths')
  const notes = view.getAllByText(noDaze).map(section)
  expect(notes).toHaveLength(2)
  expect(notes[0]).toContain("A Rogue's Resolve")
  expect(notes[1]).toContain('Home and Sixth Street')
})

it('shows no Mindscape value below its Mindscape', () => {
  const view = sheet(0)
  for (const title of [m1, m2]) expect(view.queryByText(title)).toBeNull()
})

it('warns only about what is still missing', () => {
  const warning = incompleteCharSheets.Cissia
  expect(warning?.note).not.toMatch(/Corrode Bone|Mindscape 2/)
  expect(warning?.note).toMatch(/DEF ignore/)
  expect(warning?.note).toMatch(/Additional Ability/)
})
