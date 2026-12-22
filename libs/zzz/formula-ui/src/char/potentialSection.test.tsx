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
import { beforeAll, describe, expect, it } from 'vitest'
import janeGenerated from '../../../dm-localization/assets/locales/en/char_Jane_gen.json'
import anbyGenerated from '../../../dm-localization/assets/locales/en/char_Soldier0Anby_gen.json'
import janeEnglish from '../../../localization/assets/locales/en/char_Jane.json'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const members = ['Jane', 'Soldier0Anby', 'Koleda'] as const
setupVelinaSheet([...members])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Jane_gen', janeGenerated)
  i18n.addResourceBundle('en', 'char_Jane', janeEnglish)
  i18n.addResourceBundle('en', 'char_Soldier0Anby_gen', anbyGenerated)
})

/** The sheet's section cards, and the text of each row in the Potential card */
function sheet(
  key: CharacterKey,
  potential: number,
  conds: Record<string, number> = {}
) {
  const calc = zzzCalculatorWithEntries([
    ...teamData(members),
    ...members.flatMap((member) =>
      withMember(
        member,
        ...charTagMapNodeEntries({
          ...initialCharacterData(member),
          level: 60,
          promotion: 5,
          core: 6,
          potential,
        })
      )
    ),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    ...Object.entries(conds).map(([name, value]) =>
      conditionalEntries(key, key, null)(name, value)
    ),
  ])
  const view = render(
    <VelinaSheet main={key} calc={calc}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )
  const cards = [...view.container.querySelectorAll('h3')]
  const card = cards.find(({ textContent }) => textContent === 'Potential')
  const result = {
    cards: cards.map(({ textContent }) => textContent),
    text: view.container.textContent!,
    rows: [
      ...(card?.parentElement?.parentElement?.querySelectorAll('li') ?? []),
    ].map((row) => ({
      section: section(view, row),
      text: row.textContent!.trim(),
    })),
  }
  view.unmount()
  return result
}

const lethalDance = 'Awakened Potential: Lethal Dance'

// ZZZ 3.4, HakushinData c89ce79, character/1261.json:2121-2170
describe('Jane’s Awakened Potential: Lethal Dance', () => {
  it.each([
    [2, '10%'],
    [3, '15%'],
    [4, '20%'],
    [5, '25%'],
    [6, '30%'],
  ])('at Potential Lv. %i shows %s Assault CRIT DMG', (potential, value) => {
    expect(sheet('Jane', potential).rows).toEqual([
      { section: lethalDance, text: `Physical Anomaly CRIT DMG${value}` },
    ])
  })

  it.each([0, 1])('is not on the sheet at Potential Lv. %i', (potential) => {
    const { cards, text } = sheet('Jane', potential)
    expect(cards).toContain('Core')
    expect(cards).not.toContain('Potential')
    expect(text).not.toContain('Lethal Dance')
  })
})

// Awakened Potential replaces her Additional Ability's 25% Aftershock DMG, which
// that section also shows before. HakushinData c89ce79, character/1381.json:1655
it('keeps the section of an Agent with a value there at Potential Lv. 0', () => {
  const { cards, rows } = sheet('Soldier0Anby', 0, { markedWithSilverStar: 1 })
  expect(cards).toContain('Potential')
  expect(rows.map(({ text }) => text)).toEqual([expect.stringMatching(/25%$/)])
})
