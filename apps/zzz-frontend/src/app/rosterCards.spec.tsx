import { SandboxStorage } from '@genshin-optimizer/common/database'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { getContrastRatio } from '@mui/material'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { renderRoster } from './characterTestUtils'

it.each([
  [390, 1],
  [800, 2],
  [1024, 2],
  [1280, 3],
])(
  'renders multiple rows before scrolling at %ipx without mounting the whole roster',
  (width, columns) => {
    const db = new ZzzDatabase(1, new SandboxStorage())
    for (const key of allCharacterKeys) db.chars.getOrCreate(key)
    renderRoster(db, { width })
    const cards = screen.getAllByRole('button', { name: /^Edit / })
    expect(cards.length).toBeGreaterThanOrEqual(2 * columns)
    expect(cards.length).toBeLessThan(allCharacterKeys.length)
    const portraits = cards.map((card) => card.querySelector('img')!)
    expect(portraits[0].getAttribute('fetchpriority')).toBe('high')
    for (const image of portraits.slice(0, columns))
      expect(image.getAttribute('loading')).toBe('eager')
    expect(portraits.at(-1)!.getAttribute('loading')).toBe('lazy')
  }
)

it('keeps the full agent name available and names the whole card as an edit action', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('OrphieMagus')
  renderRoster(db)

  const card = screen.getByRole('button', { name: 'Edit Orphie & Magus' })
  expect(within(card).getByTitle('Orphie & Magus').textContent).toBe(
    'Orphie & Magus'
  )
})

// Level cap for the following card checks: libs/zzz/consts/src/common.ts:290.
it('describes the visible level, Mindscape and each skill as the agent changes', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('Soldier0Anby')
  db.chars.set('Soldier0Anby', {
    level: 58,
    mindscape: 2,
    basic: 11,
    dodge: 8,
    assist: 7,
    special: 10,
    chain: 9,
    core: 0,
  })
  renderRoster(db)

  const name = 'Edit Soldier 0 - Anby'
  const card = screen.getByRole('button', {
    name,
    description:
      'Level 58 of 60. Mindscape 2. Basic Attack 11, Dodge 8, Assist 7, Special Attack 10, Chain Attack 9, Core Skill 0.',
  })
  expect(within(card).getByText('M2')).toBeTruthy()
  expect(within(card).getByText('11')).toBeTruthy()
  expect(within(card).getByText('0')).toBeTruthy()

  act(() => {
    db.chars.set('Soldier0Anby', {
      level: 60,
      mindscape: 3,
      basic: 12,
      core: 5,
    })
  })
  const updated = screen.getByRole('button', {
    name,
    description:
      'Level 60 of 60. Mindscape 3. Basic Attack 12, Dodge 8, Assist 7, Special Attack 10, Chain Attack 9, Core Skill 5.',
  })
  expect(within(updated).getByText('M3')).toBeTruthy()
  expect(within(updated).getByText('12')).toBeTruthy()
  expect(within(updated).getByText('5')).toBeTruthy()
})

it('marks the Agents whose gear is kept, also in the card’s description', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  for (const key of ['Anby', 'Billy'] as const) db.chars.getOrCreate(key)
  renderRoster(db)
  const card = (name: string, description = /Core Skill \d+\.$/) =>
    within(screen.getByRole('button', { name: `Edit ${name}`, description }))
  expect(card('Anby').queryByText('Protected')).toBeNull()
  act(() => {
    db.charMeta.set('Anby', { keepGear: true })
  })
  expect(
    card('Anby', /\. Other agents’ searches leave their gear out\.$/).getByText(
      'Protected'
    )
  ).toBeTruthy()
  expect(card('Billy').queryByText('Protected')).toBeNull()
  act(() => {
    db.charMeta.set('Anby', { keepGear: false })
  })
  expect(card('Anby').queryByText('Protected')).toBeNull()
})

it('keeps the small level cap legible against the roster card', () => {
  const db = new ZzzDatabase(1, new SandboxStorage())
  db.chars.getOrCreate('Anby')
  renderRoster(db)

  const card = screen.getByRole('button', { name: 'Edit Anby' })
  const cap = within(card).getByText('/ 60')
  let surface = cap
  while (
    surface.parentElement &&
    getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)'
  )
    surface = surface.parentElement
  expect(
    getContrastRatio(
      getComputedStyle(cap).color,
      getComputedStyle(surface).backgroundColor
    )
  ).toBeGreaterThanOrEqual(4.5)
})

it('opens the selected agent for editing when two names are similar', async () => {
  const storage = new SandboxStorage()
  const db = new ZzzDatabase(1, storage)
  db.chars.getOrCreate('Anby')
  db.chars.getOrCreate('Soldier0Anby')
  renderRoster(db)

  expect(screen.getByRole('button', { name: 'Edit Anby' })).toBeTruthy()
  const card = screen.getByRole('button', { name: 'Edit Soldier 0 - Anby' })
  expect(card).toBeInstanceOf(HTMLButtonElement)
  expect(card.tabIndex).toBe(0)
  fireEvent.click(card)
  const mindscape = await screen.findByLabelText(
    /M2\s*Mindscape/,
    {},
    { timeout: 60000 }
  )
  fireEvent.click(mindscape)
  const saved = new ZzzDatabase(1, storage)
  expect(saved.chars.get('Soldier0Anby')?.mindscape).toBe(2)
  expect(saved.chars.get('Anby')?.mindscape).toBe(0)
}, 70000)
