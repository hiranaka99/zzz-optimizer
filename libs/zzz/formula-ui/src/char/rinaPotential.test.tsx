import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  DocumentDisplay,
  SrcDstDisplayContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { type RenderResult, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Rina_gen.json'
import english from '../../../localization/assets/locales/en/char_Rina.json'
import { useTeammateBuffDisplayData } from '../teammate'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section as sectionOf } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key: CharacterKey = 'Rina'
const mate: CharacterKey = 'Grace'
const section = 'Awakened Potential: Perfect Service'
const label = 'When ordering Drusilla or Anastella to attack'

setupVelinaSheet([key, mate])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Rina_gen', generated)
  i18n.addResourceBundle('en', 'char_Rina', english)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

/** Rina at Core F with 38.4% initial PEN Ratio, and Grace, both level 60 */
function show(
  main: CharacterKey,
  potential: number,
  minions_onField: number,
  children: ReactNode
) {
  const member = (key: CharacterKey, potential = 0) =>
    charTagMapNodeEntries({
      key,
      level: 60,
      promotion: 5,
      mindscape: 0,
      potential,
      basic: 12,
      dodge: 12,
      special: 12,
      assist: 12,
      chain: 12,
      core: 6,
    })
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, mate]),
    ...withMember(
      key,
      ...member(key, potential),
      ownBuff.initial.pen_.add(0.24)
    ),
    ...withMember(mate, ...member(mate)),
    own.common.critMode.add('avg'),
    conditionalEntries(key, key, null)('minions_onField', minions_onField),
  ])
  return render(
    <VelinaSheet main={main} calc={calc}>
      {children}
    </VelinaSheet>
  )
}

const rinaSheet = (potential: number, minions_onField = 1) =>
  show(
    key,
    potential,
    minions_onField,
    <CharMechanicsGroupedDisplay charKey={key} />
  )

/** The text of each value row in the Perfect Service section */
const potentialRows = (view: RenderResult) =>
  [...view.container.querySelectorAll('li')]
    .filter((row) => sectionOf(view, row) === section)
    .map((row) => row.textContent!.trim())

// HakushinData c89ce79, character/1211.json:1667-1712. With the 1.6%, Rina has
// 40% in-combat PEN Ratio
it.each([
  { potential: 2, atk: 120, def: 100 },
  { potential: 3, atk: 168, def: 140 },
  { potential: 4, atk: 220, def: 180 },
  { potential: 5, atk: 268, def: 220 },
  { potential: 6, atk: 320, def: 260 },
])(
  'shows the PEN Ratio, ATK and DEF of Perfect Service at Potential Lv. $potential',
  ({ potential, atk, def }) => {
    expect(potentialRows(rinaSheet(potential))).toEqual([
      'PEN Ratio1.6%',
      `Combat ATK${atk}`,
      `Combat DEF${def}`,
    ])
  }
)

it('keeps only the PEN Ratio while the minions are not ordered', () => {
  const view = rinaSheet(6, 0)
  expect(potentialRows(view)).toEqual(['PEN Ratio1.6%'])
  // One toggle for the Core Passive, one for Perfect Service
  const toggles = view.getAllByRole('button', { name: label })
  expect(toggles.map((toggle) => sectionOf(view, toggle))).toContain(section)
})

it.each([0, 1])('hides the whole section at Potential Lv. %i', (potential) => {
  // Zero rows show in development, so they can't pass for a hidden section
  vi.stubEnv('NODE_ENV', 'development')
  const view = rinaSheet(potential)
  expect(view.queryByRole('heading', { name: 'Potential' })).toBeNull()
  expect(view.queryByText(section)).toBeNull()
  expect(potentialRows(view)).toEqual([])
})

/** Rina's settings and buffs as the page of a teammate shows them */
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

it('shows a teammate the ATK and DEF, but not her own PEN Ratio', () => {
  const view = show(
    mate,
    6,
    1,
    <TagContext.Provider value={{ src: key, dst: mate, preset: 'preset0' }}>
      <SrcDstDisplayContext.Provider
        value={{ srcDisplay: { [key]: key }, dstDisplay: {} }}
      >
        <TeammateCard />
      </SrcDstDisplayContext.Provider>
    </TagContext.Provider>
  )
  const rows = [...view.container.querySelectorAll('li')].map((row) =>
    row.textContent!.trim()
  )
  expect(rows).toContain('Combat ATK320')
  expect(rows).toContain('Combat DEF260')
  expect(rows).not.toContain('PEN Ratio1.6%')
})
