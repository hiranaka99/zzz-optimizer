import { describe, expect, it } from 'vitest'
import {
  setupSoldier0AnbySheet,
  soldier0AnbySheet,
} from './soldier0AnbyTestFixture'

setupSoldier0AnbySheet()

/** The headings of the sheet's cards and of the sections inside them */
function headings(potential: number) {
  const view = soldier0AnbySheet({ potential })
  const texts = (selector: string) =>
    [...view.container.querySelectorAll(selector)].map((el) => el.textContent)
  const result = { cards: texts('h3'), sections: texts('h4') }
  view.unmount()
  return result
}

// HakushinData c89ce79, character/1381.json: Boundary needs Potential Lv. 1, and
// the Awakened Potential has no text below Lv. 2.
describe('Soldier 0 - Anby’s sheet', () => {
  it.each([
    [0, false, false],
    [1, true, false],
    [2, true, true],
    [6, true, true],
  ])(
    'at Potential Lv. %i shows Boundary: %s, the Potential section: %s',
    (potential, hasBoundary, awakened) => {
      const { cards, sections } = headings(potential)
      expect(sections).toContain('Special Attack: Azure Flash')
      expect(sections.includes('Special Attack: Azure Flash - Boundary')).toBe(
        hasBoundary
      )
      expect(cards).toContain('Core')
      expect(cards.includes('Potential')).toBe(awakened)
    }
  )
})
