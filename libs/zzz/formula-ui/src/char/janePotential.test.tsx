import { describe, expect, it } from 'vitest'
import { renderSheet, section, setupSheets } from './sheetTestUtils'

setupSheets('Jane')

/** The sheet's section cards, and the text of each row in the Potential card */
function sheet(potential: number) {
  const view = renderSheet('Jane', { potential })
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
    expect(sheet(potential).rows).toEqual([
      { section: lethalDance, text: `Jane's Assault CRIT DMG${value}` },
    ])
  })

  it.each([0, 1])('is not on the sheet at Potential Lv. %i', (potential) => {
    const { cards, text } = sheet(potential)
    expect(cards).toContain('Core')
    expect(cards).not.toContain('Potential')
    expect(text).not.toContain('Lethal Dance')
  })
})
