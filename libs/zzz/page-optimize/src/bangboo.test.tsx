import { SandboxStorage } from '@genshin-optimizer/common/database'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import bangbooNames from '../../dm-localization/assets/locales/en/bangbooNames_gen.json'
import charNames from '../../dm-localization/assets/locales/en/charNames_gen.json'
import pageLabels from '../../localization/assets/locales/en/page_optimize.json'
import wengineLabels from '../../localization/assets/locales/en/page_wengine.json'
import { open, score } from './squadTestFixture'

beforeAll(() => {
  i18n.addResourceBundle('en', 'page_optimize', pageLabels)
  i18n.addResourceBundle('en', 'page_wengine', wengineLabels)
  i18n.addResourceBundle('en', 'bangbooNames_gen', bangbooNames)
  i18n.addResourceBundle('en', 'charNames_gen', charNames)
})

function squad() {
  const storage = new SandboxStorage()
  const database = new ZzzDatabase(1, storage, validation)
  const { chars, teams } = database
  for (const key of ['Billy', 'Nicole'] as const) chars.getOrCreate(key)
  teams.getOrCreate('Billy')
  teams.setTeammate('Billy', 'Nicole', 0)
  teams.setTargetHit('Billy', {
    sheet: 'Billy',
    name: 'standardDmgInst',
    dim: 'standardDmg',
  })
  return { storage, database }
}

async function openSquad(database: ZzzDatabase) {
  const view = open(database, 'Billy')
  await screen.findByRole('status')
  return view
}

const effectOf = (agent: string) =>
  screen.getByRole('button', { name: new RegExp(`Dodge Counter.*${agent}`) })
const field = (name: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name })
function type(name: string, value: number) {
  fireEvent.change(field(name), { target: { value } })
  fireEvent.blur(field(name))
}
async function pick(from: string, to: string) {
  fireEvent.click(screen.getByRole('button', { name: from }))
  const picker = within(
    await screen.findByRole('dialog', { name: 'Choose Bangboo' })
  )
  expect(
    picker.getByText('Only Bangboo that raise an Agent’s DMG are listed.')
  ).toBeTruthy()
  fireEvent.click(picker.getByRole('button', { name: to }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

it('counts a chosen Snap for each Agent who has its effect on, also after a reload', async () => {
  const { storage, database } = squad()
  const view = await openSquad(database)
  const none = score()
  expect(none).toBeGreaterThan(0)
  expect(screen.queryByRole('textbox', { name: 'Bangboo level' })).toBeNull()

  await pick('Add Bangboo', 'Snap')
  await screen.findByRole('button', { name: /Dodge Counter.*Billy/ })
  expect(score()).toBe(none)
  screen.getByText('The Bangboo’s own DMG isn’t included.')
  screen.getByText('Live Import doesn’t import your Bangboo. Choose it here.')

  // It is Billy's score, so Nicole's effect changes nothing.
  fireEvent.click(effectOf('Nicole'))
  expect(effectOf('Nicole').getAttribute('aria-pressed')).toBe('true')
  expect(score()).toBe(none)
  fireEvent.click(effectOf('Billy'))
  expect(score() / none).toBeCloseTo(1.1, 8)
  type('Active Skill level', 1)
  expect(score() / none).toBeCloseTo(1.028, 8)
  type('Active Skill level', 99)
  expect(field('Active Skill level').value).toBe('10')
  type('Active Skill level', 1)
  type('Bangboo level', 50)
  type('Additional Ability level', 3)
  expect(score() / none).toBeCloseTo(1.028, 8)
  view.unmount()

  await openSquad(new ZzzDatabase(1, storage, validation))
  expect(score() / none).toBeCloseTo(1.028, 8)
  expect(field('Bangboo level').value).toBe('50')
  expect(field('Active Skill level').value).toBe('1')
  expect(field('Additional Ability level').value).toBe('3')
  expect(effectOf('Billy').getAttribute('aria-pressed')).toBe('true')
  expect(effectOf('Nicole').getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(effectOf('Billy'))
  expect(score()).toBe(none)
  fireEvent.click(effectOf('Billy'))
  await pick('Snap', 'No Bangboo')
  await screen.findByRole('button', { name: 'Add Bangboo' })
  expect(score()).toBe(none)
})

const missing = () => screen.queryByRole('note')?.textContent
/** The score and what is missing, once the page has loaded a new squad member */
const expectSlot = (check: () => void, reason?: string) =>
  waitFor(() => {
    check()
    expect(missing()).toBe(reason)
  })

it('says who the squad lacks for a Bangboo, and counts it once they join', async () => {
  const { storage, database } = squad()
  const { teams } = database
  const join = (key: CharacterKey, slot: 0 | 1 = 0) =>
    act(() => teams.setTeammate('Billy', key, slot))
  await openSquad(database)
  const none = score()
  await pick('Add Bangboo', 'Knightboo')
  const star = (agent: string) =>
    screen.getByRole('button', { name: new RegExp(`Knight.s Star.*${agent}`) })
  await screen.findByRole('button', { name: /Knight.s Star.*Billy/ })
  expect(missing()).toBeUndefined()
  fireEvent.click(star('Billy'))
  const knightboo = score()
  expect(knightboo).toBeGreaterThan(none)
  const off = () => expect(score()).toBe(none)
  const on = () => expect(score()).toBeGreaterThan(none)

  // Without Nicole nobody is a Support Agent. The switch stays on for later.
  database.chars.getOrCreate('Anby')
  join('Anby')
  await expectSlot(off, 'No effect: the squad has no Support Agent.')
  expect(star('Billy').getAttribute('aria-pressed')).toBe('true')
  // Lucy isn't in the roster, which doesn't matter for who is in the squad.
  join('Lucy')
  await expectSlot(() => expect(score()).toBe(knightboo))

  await pick('Knightboo', 'Biggest Fan')
  await expectSlot(off, 'No effect: the squad has no Angels of Delusion Agent.')
  expect(screen.queryByRole('button', { name: /Knight.s Star/ })).toBeNull()
  join('Sunna')
  await expectSlot(on)
  type('Additional Ability level', 2)
  await expectSlot(
    off,
    'No effect: it needs 2 Angels of Delusion Agents. The squad has 1.'
  )
  join('Aria', 1)
  await expectSlot(on)

  await pick('Biggest Fan', 'Sleepwalkerboo')
  await expectSlot(off, 'No effect: it needs Sunbringer in the squad.')
  await pick('Sleepwalkerboo', 'Pom-Pom')
  await expectSlot(off, 'No effect: it needs Kafka or Robin in the squad.')
  // Robin gets it, and Billy still doesn't.
  join('Robin')
  await expectSlot(off)
  await screen.findByText('Independent DMG Bonus')
  screen.getByText('Only for Robin.')
  screen.getByText('2%')
  expect(
    new ZzzDatabase(1, storage, validation).teams.get('Billy')!.bangboo
  ).toMatchObject({ key: 'PomPom', additionalAbility: 5, conditionals: [] })
})
