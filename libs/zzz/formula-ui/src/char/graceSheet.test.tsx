import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import { DocumentDisplay } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Grace_gen.json'
import english from '../../../localization/assets/locales/en/char_Grace.json'
import { calc, type Setup } from '../formulaTestUtils'
import { useTeammateBuffDisplayData } from '../teammate'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { rows, section } from './cissiaTestFixture'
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

/** Grace's settings and buffs as the page of a teammate shows them */
function TeammateCard() {
  const { kitDocuments } = useTeammateBuffDisplayData({
    teammateKey: key,
    mindscape: 0,
    sets: {},
    wengine: undefined,
  })
  return kitDocuments.map((document, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: fixed teammate sheet order
    <DocumentDisplay key={index} document={document} />
  ))
}

it('shows the Shock multiplier on a teammate’s page, but not her own buffs', () => {
  const mate: CharacterKey = 'Harumasa'
  const conds = { exSpecialHit: 2, fullZap: 1 }
  const view = render(
    <VelinaSheet main={key} calc={calc(key, { squad: [mate], conds })}>
      <TagContext.Provider value={{ src: key, dst: mate }}>
        <TeammateCard />
      </TagContext.Provider>
    </VelinaSheet>
  )
  expect(
    [...view.container.querySelectorAll('li')].map((row) =>
      row.textContent!.trim()
    )
  ).toEqual(['Electric Anomaly Buff Bonus36%'])
})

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

// character/1181.json:1615. The rows have one and two grenades without it.
it('shows Mindscape 6 on the two skills it enhances only', () => {
  const m6Rows = (mindscape: number) => {
    const view = graceSheet({ mindscape, potential: 1, conds: { fullZap: 1 } })
    const found = [...view.container.querySelectorAll('li')]
      .filter((row) => section(view, row) === generated.mindscapes[6].name)
      .map((row) => row.textContent!.trim())
    view.unmount()
    return found
  }
  expect(m6Rows(6)).toEqual([
    'Special Attack: Obstruction Removal DMG (2 grenades at 200% instead of 1)400%',
    'EX Special Attack: Supercharged Obstruction Removal DMG (3 grenades at 200% instead of 2)300%',
  ])
  expect(m6Rows(5)).toEqual([])
})
