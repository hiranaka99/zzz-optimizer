import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Grace_gen.json'
import english from '../../../localization/assets/locales/en/char_Grace.json'
import { calc, type Setup } from '../formulaTestUtils'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Grace'

setupVelinaSheet([key, 'Harumasa'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Grace_gen', generated)
  i18n.addResourceBundle('en', 'char_Grace', english)
})

/** Grace's sheet at level 60 and Core F, in a squad with Harumasa */
const graceSheet = (setup: Setup) =>
  render(
    <VelinaSheet main={key} calc={calc(key, { squad: ['Harumasa'], ...setup })}>
      <CharMechanicsGroupedDisplay charKey={key} />
    </VelinaSheet>
  )

// HakushinData c89ce79, character/1181.json:1384 and 1482
it.each([
  [1, 18],
  [2, 36],
])(
  'at %i stacks shows %i percent as an Electric Anomaly multiplier',
  (exSpecialHit, value) => {
    const view = graceSheet({ conds: { exSpecialHit } })
    expect(rows(view, 'Electric Anomaly Buff Bonus')).toEqual([
      { section: generated.ability.name, value },
    ])
    expect(rows(view, 'Electric Anomaly DMG Bonus')).toEqual([])
  }
)

// character/1181.json:727-736 and 854-974 have these at Potential Lv. 1+ only
describe('Grace’s enhanced kit', () => {
  it.each([
    [0, false],
    [1, true],
    [6, true],
  ])('at Potential Lv. %i is on the sheet: %s', (potential, unlocked) => {
    const view = graceSheet({ potential, conds: { abloom: 1 } })
    const sections = [...view.container.querySelectorAll('h4')].map(
      (el) => el.textContent
    )
    for (const { name } of [
      generated.special.Pulse,
      generated.special.SpecialAttackObstructionRemovalCycle,
      generated.special.VortexClusterGrenadeBaseMultiplier,
      generated.special.PulseGrenadeMultiplier,
    ])
      expect(sections.includes(name), name).toBe(unlocked)
    for (const { name } of [
      generated.special.SpecialAttackObstructionRemoval,
      generated.special.EXSpecialAttackSuperchargedObstructionRemoval,
      generated.chain.ChainAttackCollaborativeConstruction,
    ])
      expect(sections).toContain(name)
    expect(
      view.queryAllByRole('button', { name: english.abloom })
    ).toHaveLength(unlocked ? 1 : 0)
    expect(view.container.textContent!.includes(english.grenadeAbloomDmg)).toBe(
      unlocked
    )
  })
})
