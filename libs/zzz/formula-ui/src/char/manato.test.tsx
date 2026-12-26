import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { describe, expect, it } from 'vitest'
import { calc } from '../formulaTestUtils'
import { renderSheet, section, setupSheets } from './sheetTestUtils'

const key = 'Manato'

setupSheets(key, 'JuFufu', 'Lucia')

/** The heal rows on Manato's sheet at 20,000 final Max HP */
function healRows(squad: CharacterKey[]) {
  const hp = calc(key, { squad }).compute(own.final.hp).val
  const member = [ownBuff.combat.hp.add(20_000 - hp)]
  const view = renderSheet(key, { squad, member })
  return view.queryAllByText(/Healing( per Remnant Flame)?$/).map((title) => ({
    section: section(view, title),
    row: title.closest('li')?.textContent,
  }))
}

// HakushinData c89ce79, character/1441.json:1176 and :1972
describe('Manato — heals', () => {
  const exSpecial = {
    section: 'EX Special Attack: Return to Ashes - Fall',
    row: 'EX Special Attack: Return to Ashes - Fall Healing6600',
  }
  const ability = {
    section: 'Additional Ability: Rekindled Heart',
    row: 'Healing per Remnant Flame400',
  }

  it.each<[string, CharacterKey]>([
    ['Support', 'Lucia'],
    ['Stun', 'JuFufu'],
  ])('shows both heals with a %s teammate', (_, mate) => {
    const rows = healRows([mate])
    expect(rows).toHaveLength(2)
    expect(rows).toEqual(expect.arrayContaining([exSpecial, ability]))
  })

  it('shows no Additional Ability heal without one', () => {
    expect(healRows([])).toEqual([exSpecial])
  })
})
