import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { DocumentDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { useTeammateBuffDisplayData } from '../teammate'
import { Sheet, setupSheets } from './sheetTestUtils'

const key: CharacterKey = 'Burnice'
const mate: CharacterKey = 'Piper'

setupSheets(key, mate)

/** What Burnice's sheet shows, or `children` on the page of `main` */
function show(potential: number, main = key, children?: ReactNode) {
  const view = render(
    <Sheet
      agent={key}
      setup={{ squad: [mate], potential, conds: { abloom: 1 } }}
      main={main}
    >
      {children}
    </Sheet>
  )
  const abloomButtons = view.queryAllByRole('button', { name: 'Abloom' })
  const texts = (selector: string) =>
    [...view.container.querySelectorAll(selector)].map((el) => el.textContent)
  const result = {
    abloomButtons: abloomButtons.length,
    cards: texts('h3'),
    sections: texts('h4'),
    text: view.container.textContent!,
  }
  view.unmount()
  return result
}

const tossing = 'EX Special Attack: Intense Heat Tossing Method'
const abloomDmg = 'Burnice: Intense Heat Tossing Method Abloom DMG'

// HakushinData c89ce79, character/1171.json:842-845 and 1192-1247
describe('Burnice’s Intense Heat Tossing Method', () => {
  it.each([
    [0, 0],
    [1, 1],
    [6, 1],
  ])('at Potential Lv. %i shows %i Abloom settings', (potential, shown) => {
    const sheet = show(potential)
    expect(sheet.abloomButtons).toBe(shown)
    expect(sheet.sections.filter((name) => name === tossing)).toHaveLength(
      shown
    )
    expect(sheet.text.includes(abloomDmg)).toBe(!!shown)
    // The skills around it stay
    for (const name of [
      'EX Special Attack: Intense Heat Stirring Method - Double Shot',
      'Chain Attack: Fuel-Fed Flame',
    ])
      expect(sheet.sections).toContain(name)
  })

  it.each([0, 1])(
    'follows the same gate on a teammate’s page (Lv. %i)',
    (potential) => {
      const card = show(
        potential,
        mate,
        <TagContext.Provider value={{ src: key, dst: mate }}>
          <TeammateCard />
        </TagContext.Provider>
      )
      expect(card.abloomButtons).toBe(potential)
      expect(card.text.includes('Abloom')).toBe(!!potential)
    }
  )
})

// The Awakened Potential has no text or values below Lv. 2 (3.4
// char_Burnice_gen.json, potential.desc)
it.each([
  [0, false],
  [1, false],
  [2, true],
])('at Potential Lv. %i shows the Potential section: %s', (level, shown) => {
  const { cards } = show(level)
  expect(cards).toContain('Core')
  expect(cards.includes('Potential')).toBe(shown)
})

/** Burnice's settings and buffs as the page of a teammate shows them */
function TeammateCard() {
  const { kitDocuments, listingOnlyReads } = useTeammateBuffDisplayData({
    teammateKey: key,
    mindscape: 0,
    sets: {},
    wengine: undefined,
  })
  return (
    <>
      {kitDocuments.map((document, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed teammate sheet order
        <DocumentDisplay key={index} document={document} />
      ))}
      {listingOnlyReads.map(({ tag }) => tag.name).join(' ')}
    </>
  )
}
