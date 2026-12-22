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
import generated from '../../../dm-localization/assets/locales/en/char_Caesar_gen.json'
import english from '../../../localization/assets/locales/en/char_Caesar.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
import { incompleteCharSheets } from './incompleteSheets'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Caesar'
const mate: CharacterKey = 'Piper'

setupVelinaSheet([key, mate])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Caesar_gen', generated)
  i18n.addResourceBundle('en', 'char_Caesar', english)
})

/** Caesar's sheet at level 60 and Core F, in a squad with Piper */
function caesarSheet(mindscape: number, conds: Record<string, number> = {}) {
  const member = (key: CharacterKey, mindscape = 0) =>
    withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 60,
        promotion: 5,
        core: 6,
        mindscape,
      })
    )
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, mate]),
    ...member(key, mindscape),
    ...member(mate),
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

/** The text of each row in the section titled `title` */
const rowsOf = (view: ReturnType<typeof render>, title: string) =>
  [...view.container.querySelectorAll('li')]
    .filter((row) => section(view, row) === title)
    .map((row) => row.textContent)

it('shows the Additional Ability as 25% squad DMG Bonus', () => {
  const ability = 'Additional Ability: Battle Spirit'
  expect(rowsOf(caesarSheet(0, { ability_debuff: 1 }), ability)).toEqual([
    expect.stringMatching(/^\s*DMG Bonus\s*25(\.0)?%$/),
  ])
})

it('no longer warns that the Counter Assist has no formulas', () => {
  expect(incompleteCharSheets.Caesar).toBeUndefined()
  expect(incompleteCharSheets.Seth).toBeDefined()
})

it('shows the full Mindscape 6 DMG Bonus against the primary target', () => {
  const skills =
    'EX Special Attack: Overpowered Shield Bash and Assist Follow-Up: Aiding Blade'
  const view = caesarSheet(6)
  expect(rows(view, `${skills} DMG to the primary target`)).toEqual([
    { section: "Overlord's Will", value: 100 },
  ])
})
