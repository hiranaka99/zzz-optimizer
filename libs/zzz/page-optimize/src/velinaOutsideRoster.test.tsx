import { SandboxStorage } from '@genshin-optimizer/common/database'
import { valueString } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ZzzDatabase } from '@genshin-optimizer/zzz/db'
import * as validation from '@genshin-optimizer/zzz/formula/validation'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { fireEvent, screen, within } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import names from '../../dm-localization/assets/locales/en/charNames_gen.json'
import velinaEnglish from '../../localization/assets/locales/en/char_Velina.json'
import optimizeEnglish from '../../localization/assets/locales/en/page_optimize.json'
import sheetEnglish from '../../localization/assets/locales/en/sheet.json'
import { open, score } from './squadTestFixture'

beforeAll(() => {
  i18n.addResourceBundle('en', 'charNames_gen', names)
  i18n.addResourceBundle('en', 'char_Velina', velinaEnglish)
  i18n.addResourceBundle('en', 'page_optimize', optimizeEnglish)
  i18n.addResourceBundle('en', 'sheet', sheetEnglish)
})

function setupSquad({
  inRoster,
  teammates,
}: {
  inRoster: readonly CharacterKey[]
  teammates: readonly CharacterKey[]
}) {
  const database = new ZzzDatabase(1, new SandboxStorage(), validation)
  const { chars, teams } = database
  for (const key of inRoster) chars.getOrCreate(key)
  const main = inRoster[0]
  teams.getOrCreate(main)
  for (const [slot, key] of teammates.entries())
    teams.setTeammate(main, key, slot as 0 | 1)
  teams.setTargetHit(main, {
    sheet: main,
    name: 'vortexDmgInst_fire',
    dim: 'anomalyDmg',
  })
  return database
}

describe('Velina Vortex teammate card outside the roster (#843)', () => {
  it('names Velina, hides Windbite with an outside-roster note, and lets the player choose a contributor', async () => {
    const database = setupSquad({
      inRoster: ['Lucy', 'Ben'],
      teammates: ['Velina', 'Ben'],
    })
    open(database, 'Lucy')
    await screen.findByText('Windswept owner', {}, { timeout: 10000 })

    const ownerRow = within(screen.getByText('Windswept owner').closest('li')!)
    expect(ownerRow.getByText('Velina')).toBeTruthy()
    expect(screen.queryByText('Choose who inflicted Windswept.')).toBeNull()
    expect(
      screen.queryByRole('button', {
        name: 'Velina spends 2 Windbite on Vortex',
      })
    ).toBeNull()
    expect(
      screen.getByText(
        'Velina isn’t in your roster. Add them to include their stats and bonuses.'
      )
    ).toBeTruthy()

    const contributorSelect = screen.getByRole('combobox', {
      name: 'Anomaly contributor',
    })
    const benOption = within(contributorSelect).getByRole('option', {
      name: 'Ben',
    }) as HTMLOptionElement
    fireEvent.change(contributorSelect, { target: { value: benOption.value } })

    const lucyOption = within(contributorSelect).getByRole('option', {
      name: 'Lucy',
    }) as HTMLOptionElement
    fireEvent.change(contributorSelect, { target: { value: lucyOption.value } })

    const dmg = score()
    expect(dmg).toBeGreaterThan(0)
    const dmgRow = within(screen.getByText('Vortex DMG').closest('li')!)
    expect(dmgRow.getByText(valueString(dmg))).toBeTruthy()
  }, 20000)

  it('shows Windbite and omits the outside-roster note when Velina is in the roster', async () => {
    const database = setupSquad({
      inRoster: ['Lucy', 'Velina', 'Ben'],
      teammates: ['Velina', 'Ben'],
    })
    open(database, 'Lucy')
    await screen.findByText('Windswept owner', {}, { timeout: 10000 })

    expect(
      screen.queryByText(
        'Velina isn’t in your roster. Add them to include their stats and bonuses.'
      )
    ).toBeNull()

    const contributorSelect = screen.getByRole('combobox', {
      name: 'Anomaly contributor',
    })
    const lucyOption = within(contributorSelect).getByRole('option', {
      name: 'Lucy',
    }) as HTMLOptionElement
    fireEvent.change(contributorSelect, { target: { value: lucyOption.value } })

    const ordinary = score()
    expect(ordinary).toBeGreaterThan(0)
    fireEvent.click(
      screen.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
    )
    expect(score()).toBeGreaterThan(ordinary)
  }, 20000)
})
