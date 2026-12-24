import { createTestSandboxStorage } from '@genshin-optimizer/common/database'
import {
  type CharacterKey,
  type DiscSetKey,
  discSlotToMainStatKeys,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { initialWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderOptimize, trackCards } from './optimizeTestUtils'

function setup(main: CharacterKey, teammate: CharacterKey) {
  const database = new ZzzDatabase(1, createTestSandboxStorage())
  database.dbMeta.set({ optCharKey: main })
  database.chars.getOrCreate(main)
  database.chars.getOrCreate(teammate)
  database.teams.getOrCreate(main)
  database.teams.setTeammate(main, teammate, 0)
  database.teams.setTeammateOptConfigId(
    main,
    main,
    database.optConfigs.new({ optWengine: true })
  )
  /** Saves a setting of a squad member, or of their gear */
  const saveSetting = (
    src: CharacterKey,
    sheet: CharacterKey | DiscSetKey | WengineKey,
    condKey: string,
    value: number
  ) =>
    database.teams.setFrameConditional(
      main,
      0,
      sheet,
      condKey,
      src,
      null,
      value
    )
  return { database, saveSetting }
}

/** Opens a dialog, and reads the bonuses on one of its cards */
async function openPreview(name: RegExp, title: string, showAll: boolean) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
  const dialog = within(screen.getByRole('dialog'))
  // Without waiting: the page has loaded the squad's sheets, so opening the set
  // effects suspends nothing
  if (showAll)
    fireEvent.click(dialog.getByRole('button', { name: /^Show all/ }))
  // The sheets of W-Engines that nobody wears load now
  const heading = await dialog.findByRole(
    'heading',
    { name: title, level: 3 },
    { timeout: 20000 }
  )
  const card = heading.closest<HTMLElement>('.MuiCard-root')!
  const rows = () =>
    [...card.querySelectorAll('li')]
      .map((row) => row.textContent!.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
  return { card: within(card), rows }
}

// 3.4, #670. 10% from HakushinData c89ce79, equipment/33500.json:5.
it('previews White Water Ballad in a squad member’s Ether Veil', async () => {
  const { database, saveSetting } = setup('Billy', 'Lucia')
  saveSetting('Lucia', 'Lucia', 'etherVeil', 1)
  // Lucia wears the set as well, with both of its settings on
  for (const slotKey of ['1', '2', '3', '4'] as const)
    database.discs.new({
      slotKey,
      setKey: 'WhiteWaterBallad',
      rarity: 'S',
      level: 0,
      mainStatKey: discSlotToMainStatKeys[slotKey][0],
      substats: [],
      location: 'Lucia',
      lock: false,
      trash: false,
    })
  saveSetting('Lucia', 'WhiteWaterBallad', 'inEtherVeil', 1)
  saveSetting('Lucia', 'WhiteWaterBallad', 'activateExtendVeil', 1)
  await renderOptimize(database)
  const { card, rows } = await openPreview(
    /^Set conditionals/,
    'White Water Ballad',
    true
  )
  const inVeil = [
    expect.stringMatching(/^CRIT Rate inside any Ether Veil ?10%/),
  ]
  const own = () =>
    card.getByRole('button', { name: /^Equipper is inside an Ether Veil/ })
  expect(own().getAttribute('aria-pressed')).toBe('false')
  expect(rows()).toEqual(inVeil)
  act(() => saveSetting('Lucia', 'Lucia', 'etherVeil', 0))
  expect(rows()).toEqual([])
  // With no Ether Veil on, the set's own setting still turns the bonus on
  fireEvent.click(own())
  expect(rows()).toEqual(inVeil)
  fireEvent.click(own())
  act(() => saveSetting('Lucia', 'Lucia', 'etherVeil', 1))
  expect(rows()).toEqual(inVeil)
  // Her setting stays saved, but she no longer counts
  act(() => database.teams.setTeammate('Billy', null, 0))
  expect(database.teams.get('Billy')!.frames[0].conditionals).toContainEqual(
    expect.objectContaining({ sheet: 'Lucia', condValue: 1 })
  )
  expect(rows()).toEqual([])
}, 40000)

// 3.4, dm-localization/assets/locales/en/wengine_JoyauDore_gen.json:8, phase 1.
// Remielle's EX Special Attack takes the Attribute of the next squad member, here
// Velina's Wind (#282).
it('previews Joyau Dore on Remielle next to a Wind Agent who wears it too', async () => {
  const { database, saveSetting } = setup('Remielle', 'Velina')
  database.wengines.new({ ...initialWengine('JoyauDore'), location: 'Velina' })
  saveSetting('Velina', 'JoyauDore', 'windExSpecialUsed', 2)
  await renderOptimize(database)
  const { rows } = await openPreview(
    /^W-Engine filters and conditionals/,
    'Joyau Dore',
    false
  )
  const passive = expect.stringMatching(/^Anomaly Proficiency ?70/)
  // Velina's copy is hers alone
  await waitFor(() => expect(rows()).toEqual([passive]))
  act(() => saveSetting('Remielle', 'JoyauDore', 'windExSpecialUsed', 2))
  expect(rows()).toEqual([
    passive,
    expect.stringMatching(/^Vortex and Windswept DMG Bonus ?14/),
    expect.stringMatching(/^Anomaly Proficiency ?60/),
    // The shares of buildup that get the squad bonus, for both of them
    expect.stringMatching(/^Share of Remielle.*Share of Velina/),
  ])
  act(() => database.teams.setTeammate('Remielle', null, 0))
  expect(rows()).toEqual([passive])
}, 40000)

it.each([
  ['set effects', /^Set conditionals/, 'White Water Ballad', true],
  ['W-Engine', /^W-Engine filters/, 'Starlight Engine', false],
] as const)(
  'leaves the other %s cards alone on switching one effect',
  async (_, name, title, showAll) => {
    const { database, saveSetting } = setup('Billy', 'Lucia')
    saveSetting('Lucia', 'Lucia', 'etherVeil', 1)
    for (const key of ['StarlightEngine', 'SteamOven', 'JoyauDore'] as const)
      database.wengines.new(initialWengine(key))
    const renderCard = vi.fn()
    await renderOptimize(database, true, trackCards(renderCard))
    const { card, rows } = await openPreview(name, title, showAll)
    const before = rows().length
    renderCard.mockClear()
    fireEvent.click(card.getAllByRole('button', { pressed: false }).at(-1)!)
    await waitFor(() => expect(rows().length).toBeGreaterThan(before))
    expect(renderCard).not.toHaveBeenCalled()
  },
  40000
)
