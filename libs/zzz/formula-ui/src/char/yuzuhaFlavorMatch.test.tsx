import { valueString } from '@genshin-optimizer/common/util'
import type { SetConditionalFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { own, ownBuff } from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { theme } from '@genshin-optimizer/zzz/theme'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Yuzuha_gen.json'
import english from '../../../localization/assets/locales/en/char_Yuzuha.json'
import { calc } from '../formulaTestUtils'
import {
  OptTargetSelectedLabel,
  useTargetOptionLabel,
} from '../optTargetDisplay'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { section } from './cissiaTestFixture'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Yuzuha'
const label = 'Flavor Match: '
const hits = {
  BasicAttackSugarburstSparkles_0:
    generated.basic.BasicAttackSugarburstSparkles.name,
  BasicAttackSugarburstSparklesMax_0:
    generated.basic.BasicAttackSugarburstSparklesMax.name,
} as const
const hitNames = Object.keys(hits) as (keyof typeof hits)[]

setupVelinaSheet([key, 'Remielle', 'Soldier11'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Yuzuha_gen', generated)
  i18n.addResourceBundle('en', 'char_Yuzuha', english)
})

function build(flavorMatch: number, squad: CharacterKey[]) {
  return calc(key, {
    squad,
    conds: { flavorMatch },
    member: [ownBuff.combat.dmg_.fire.add(0.5)],
  })
}

/** The target picker's name for each hit */
function PickerOptions({ build }: { build: ReturnType<typeof calc> }) {
  const labelFor = useTargetOptionLabel(key, build)
  return hitNames.map((name) => (
    <div key={name} data-testid={`option-${name}`}>
      {labelFor({ sheet: key, name, dim: 'standardDmg' })}
    </div>
  ))
}

/** Yuzuha's sheet and Optimize targets, keeping the choice as the app does */
function Yuzuha({
  squad = [],
  initial = 0,
}: {
  squad?: CharacterKey[]
  initial?: number
}) {
  const [flavorMatch, setFlavorMatch] = useState(initial)
  const update: SetConditionalFunc = (sheet, condKey, src, dst, value) => {
    expect([sheet, condKey, src, dst]).toEqual([key, 'flavorMatch', key, null])
    setFlavorMatch(Number(value))
  }
  const values = flavorMatch
    ? [
        {
          sheet: key,
          condKey: 'flavorMatch',
          src: key,
          dst: null,
          condValue: flavorMatch,
        },
      ]
    : []
  const current = build(flavorMatch, squad)
  return (
    <VelinaSheet main={key} calc={current} values={values} update={update}>
      <CharMechanicsGroupedDisplay charKey={key} />
      <PickerOptions build={current} />
      {hitNames.map((name) => (
        <div key={name} data-testid={`target-${name}`}>
          <OptTargetSelectedLabel
            formulaRef={{ sheet: key, name, dim: 'standardDmg' }}
          />
        </div>
      ))}
    </VelinaSheet>
  )
}

const selectors = (choice: string) =>
  screen.queryAllByRole('button', { name: label + choice })
function choose(from: string, to: string) {
  fireEvent.click(selectors(from)[0])
  fireEvent.click(screen.getByRole('menuitem', { name: label + to }))
}

/** The DMG and Anomaly Buildup of a hit under a choice */
function values(name: string, flavorMatch: number, squad: CharacterKey[] = []) {
  const view = build(flavorMatch, squad)
  const listing = view.listFormulas(own.listing.formulas)
  return ['standardDmg', 'anomBuildup'].map((q) => {
    const target = listing.find(({ tag }) => tag.name === name && tag.q === q)!
    return view.compute(target).val
  })
}

/** Expects the sheet and Optimize to show both hits as `attribute` */
function expectAttribute(
  attribute: string,
  flavorMatch: number,
  squad?: CharacterKey[]
) {
  const swatch = document.createElement('span')
  swatch.style.color =
    theme.palette[attribute.toLowerCase() as 'physical' | 'fire'].main
  for (const name of hitNames) {
    const title = hits[name]
    const row = screen
      .getAllByText(title)
      .flatMap((el) => el.closest('li') ?? [])[0]
    expect(row.textContent).toContain(`${attribute} · ${title}`)
    expect(getComputedStyle(within(row).getByText(title)).color).toBe(
      swatch.style.color
    )
    const [dmg, buildup] = values(name, flavorMatch, squad)
    expect(within(row).getByText(valueString(dmg))).toBeTruthy()
    expect(within(row).getByText(valueString(buildup))).toBeTruthy()

    for (const place of ['option', 'target']) {
      const target = screen.getByTestId(`${place}-${name}`)
      expect(target.textContent, place).toContain(title)
      expect(target.textContent, place).toContain(attribute)
      expect(getComputedStyle(within(target).getByText(title)).color).toBe(
        swatch.style.color
      )
    }
  }
}

it('offers every attribute under Sweet Scare and both Sugarburst Sparkles hits, Physical by default', () => {
  const view = render(<Yuzuha />)
  expect(selectors('Physical').map((button) => section(view, button))).toEqual([
    ...Object.values(hits),
    generated.special.SweetScare.name,
  ])
  fireEvent.click(selectors('Physical')[0])
  const items = screen.getAllByRole('menuitem')
  expect(items.map((item) => item.textContent)).toEqual(
    [
      'Physical',
      'Fire',
      'Ice',
      'Frost',
      'Electric',
      'Ether',
      'Wind',
      'Lumiflux',
    ].map((choice) => label + choice)
  )
  expect(
    items
      .filter((item) => item.classList.contains('Mui-selected'))
      .map((item) => item.textContent)
  ).toEqual([`${label}Physical`])
})

it('follows the chosen attribute in both hits’ titles, colors and values, and back to Physical', () => {
  render(<Yuzuha />)
  expectAttribute('Physical', 0)
  choose('Physical', 'Fire')
  expect(selectors('Fire')).toHaveLength(3)
  expect(selectors('Physical')).toHaveLength(0)
  // Yuzuha has 50% Fire DMG Bonus here
  for (const name of hitNames)
    expect(values(name, 2)[0] / values(name, 0)[0]).toBeCloseTo(1.5, 6)
  expectAttribute('Fire', 2)
  choose('Fire', 'Physical')
  expect(selectors('Physical')).toHaveLength(3)
  expectAttribute('Physical', 0)
})

it('shows Frost as the Ice DMG it deals', () => {
  render(<Yuzuha initial={4} />)
  expect(selectors('Frost')).toHaveLength(3)
  expectAttribute('Ice', 4)
})

it('shows the attribute Remielle fluxes to for Lumiflux', () => {
  render(<Yuzuha initial={8} squad={['Remielle', 'Soldier11']} />)
  expect(selectors('Lumiflux')).toHaveLength(3)
  expectAttribute('Fire', 8, ['Remielle', 'Soldier11'])
})

it('gives no other hit a Flavor Match attribute', () => {
  render(<Yuzuha initial={2} />)
  const titled = screen
    .getAllByRole('listitem')
    .map((row) => row.textContent!)
    .filter((title) => title.startsWith('Fire · '))
  expect(titled).toHaveLength(2)
})
