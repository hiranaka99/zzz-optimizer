import { expect, it } from 'vitest'
import { rows, section } from './cissiaTestFixture'
import { koledaSheet, setupKoledaSheet } from './koledaTestFixture'

setupKoledaSheet()

const m6 = 'Saturated Blast'
const bonus =
  'EX Special, Chain Attack and Ultimate explosions • Extra Fire DMG from ATK'

// ZZZ 3.4 text, HakushinData c89ce79, character/1101.json:1955
it('shows the Mindscape 6 explosion bonus as the only value in its section', () => {
  const view = koledaSheet({ mindscape: 6 })
  expect(rows(view, bonus)).toEqual([{ section: m6, value: 360 }])
  const m6Rows = [...view.container.querySelectorAll('li')].filter(
    (row) => section(view, row) === m6
  )
  expect(m6Rows).toHaveLength(1)
})

it('hides the explosion bonus below Mindscape 6', () => {
  expect(rows(koledaSheet({ mindscape: 5 }), bonus)).toEqual([])
})
