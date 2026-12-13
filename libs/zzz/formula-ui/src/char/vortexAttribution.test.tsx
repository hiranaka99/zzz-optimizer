import { valueString } from '@genshin-optimizer/common/util'
import { TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import {
  DocumentDisplay,
  type SetConditionalFunc,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  own,
  ownBuff,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { fireEvent, render, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { joinCatalogRows, listingReadForRef } from '../catalogListing'
import { formulaText } from '../formulaText'
import { useTeammateBuffDisplayData } from '../teammate'
import { AnomalyTiming } from './AnomalyTiming'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

setupVelinaSheet([
  'Velina',
  'Roxy',
  'Piper',
  'Miyabi',
  'Ellen',
  'Remielle',
  'Soldier11',
  'Aria',
  'Promeia',
])

function TeammateKit({ mindscape }: { mindscape: number }) {
  const { kitDocuments } = useTeammateBuffDisplayData({
    teammateKey: 'Velina',
    mindscape,
    sets: {},
    wengine: undefined,
  })
  return kitDocuments.map((document, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: Mirror TeammateBuffsContent's fixed sheet order.
    <DocumentDisplay key={index} document={document} />
  ))
}

function renderSheet(members: CharacterKey[], mindscape = 0, mastery = 0) {
  const main = members[0]
  const source = (name: string) =>
    sheetFor(name) === 'anomaly' ? main : 'Velina'
  const values: Record<string, number> = {}
  let ariaCore = 6
  const sheetFor = (name: string) =>
    ['anomTimePassed', 'vortexWindsweptFirst', 'windswept'].includes(name)
      ? 'anomaly'
      : 'Velina'
  function build() {
    return zzzCalculatorWithEntries([
      ...teamData(members),
      ...members.flatMap((member) =>
        withMember(
          member,
          ...charTagMapNodeEntries({
            ...initialCharacterData(member),
            promotion: 5,
            core: member === 'Aria' ? ariaCore : 6,
            mindscape: member === 'Velina' ? mindscape : 0,
          }),
          ...(member === 'Promeia'
            ? [ownBuff.initial.anomMas.add(mastery)]
            : [])
        )
      ),
      own.common.critMode.add('avg'),
      enemy.common.def.add(953),
      enemy.common.stun_.add(1.5),
      enemy.common.unstun_.add(1),
      ...Object.entries(values).map(([name, value]) =>
        conditionalEntries(sheetFor(name), source(name), null)(name, value)
      ),
    ])
  }
  let calc = build()
  const setConditional: SetConditionalFunc = (sheet, name, src, dst, value) => {
    expect([sheet, src, dst]).toEqual([sheetFor(name), source(name), null])
    values[name] = value
    refresh(members)
  }
  function refresh(next: CharacterKey[], core = ariaCore) {
    ariaCore = core
    members = next
    calc = build()
    view.rerender(sheetView())
  }
  function sheetView() {
    const selections = Object.entries(values).map(([condKey, condValue]) => ({
      sheet: sheetFor(condKey),
      src: source(condKey),
      dst: null,
      condKey,
      condValue,
    }))
    return (
      <VelinaSheet
        main={main}
        calc={calc}
        values={selections}
        update={setConditional}
      >
        <AnomalyTiming />
        {main === 'Velina' ? (
          <CharMechanicsGroupedDisplay charKey="Velina" />
        ) : (
          <TagContext.Provider
            value={{ src: 'Velina', dst: main, preset: 'preset0' }}
          >
            <TeammateKit mindscape={mindscape} />
          </TagContext.Provider>
        )}
      </VelinaSheet>
    )
  }
  const view = render(sheetView())
  function target(
    key: CharacterKey,
    name: string,
    dim: 'anomalyDmg' | 'standardDmg' = 'anomalyDmg'
  ) {
    const member = calc.withTag({ src: key, dst: key })
    const rows = joinCatalogRows(key, member.listFormulas(own.listing.formulas))
    const read = listingReadForRef({ sheet: key, name, dim }, rows)
    return read && member.compute(read)
  }
  function optimize(...args: Parameters<typeof target>) {
    return target(...args)?.val
  }
  function choose(label: string, name: string) {
    const select = view.getByRole('combobox', { name: label })
    const option = within(select).getByRole('option', {
      name,
    }) as HTMLOptionElement
    fireEvent.change(select, { target: { value: option.value } })
  }
  return { view, optimize, choose, target, refresh }
}

// #141 Testing Decisions, CNPRODWin3.4.0, Core F Physical Vortex.
it('configures Vortex from Piper’s teammate card with one shared clock and both M1 rows', () => {
  const { view, choose, optimize, refresh } = renderSheet(
    ['Piper', 'Velina', 'Roxy'],
    1
  )
  const hit = 'vortexDmgInst_physical'
  expect(optimize('Piper', hit)).toBeUndefined()
  expect(view.getByText('Choose who inflicted Windswept.')).toBeTruthy()
  choose('Windswept owner', 'Velina')
  const ordinary = optimize('Piper', hit)!
  expect(ordinary).toBeGreaterThan(0)
  const toggle = () =>
    fireEvent.click(
      view.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
    )
  toggle()
  const spent = optimize('Piper', hit)!
  expect(spent / ordinary).toBeCloseTo(10.25 / 8.75, 8)
  expect(view.getByText(valueString(spent))).toBeTruthy()
  for (const label of [
    'Squad Wind Anomaly DMG RES Ignore',
    'Velina’s Vortex All-Attribute DMG RES Ignore',
  ]) {
    expect(
      within(view.getByText(label).closest('li')!).getByText('20%')
    ).toBeTruthy()
  }
  choose('Windswept owner', 'Roxy')
  const roxy = optimize('Roxy', hit)!
  expect(optimize('Piper', hit)).toBe(roxy)
  expect(view.getByText(valueString(roxy))).toBeTruthy()
  toggle()
  expect(optimize('Piper', hit)).toBe(roxy)
  refresh(['Piper', 'Velina', 'Soldier11'])
  expect(
    view.getByText('Choose one contributor. Mixed buildup is unsupported.')
  ).toBeTruthy()
  choose('Anomaly contributor', 'Piper')
  expect(optimize('Piper', hit)).toBe(ordinary)
  fireEvent.change(
    view.getByRole('slider', { name: 'Elapsed Anomaly time (s)' }),
    { target: { value: '5' } }
  )
  expect(optimize('Piper', hit)).toBeLessThan(ordinary)
  fireEvent.click(
    view.getByRole('button', { name: 'Windswept was applied first' })
  )
  expect(optimize('Piper', hit)).toBe(ordinary)
  refresh(['Piper', 'Velina'])
  toggle()
  expect(optimize('Piper', hit)).toBe(spent)
})

// 3.4 stats/Data/Characters/Aria.json, char_Aria_gen.json:192–226,
// char_Velina_gen.json:245–246 and #141 Ether Vortex (13s remaining).
it('shows Aria’s Core upgrades on both Optimize listings and Velina’s sheet', () => {
  const members: CharacterKey[] = ['Velina', 'Aria']
  const { view, refresh, choose, optimize } = renderSheet(members)
  const hit = 'vortexDmgInst_ether'
  function check(atk: number, ap: number) {
    const expected = atk * (ap / 100) * 2 * (794 / (794 + 953)) * 22.75 * 1.1
    expect(optimize('Velina', hit)).toBeCloseTo(expected, 6)
    expect(optimize('Aria', hit)).toBeCloseTo(expected, 6)
    expect(view.getByText(valueString(expected))).toBeTruthy()
  }
  const atk = 124 + 59 * 7.4992 + 222
  check(atk + 75, 206)
  refresh(members, 0)
  check(atk, 161)
  refresh([...members, 'Piper'])
  expect(optimize('Velina', hit)).toBeUndefined()
  choose('Anomaly contributor', 'Aria')
  check(atk, 161)
  refresh(['Velina', 'Soldier11', 'Piper'])
  expect(optimize('Velina', hit)).toBeUndefined()
  expect(view.getByText(/Choose one contributor/)).toBeTruthy()
})

it('explains unavailable Core bonuses while preserving a supported contributor', () => {
  const { view, refresh, choose, optimize } = renderSheet(
    ['Velina', 'Promeia'],
    0,
    100
  )
  expect(view.getByText(/Promeia’s Core Anomaly Proficiency/)).toBeTruthy()
  refresh(['Velina', 'Promeia', 'Piper'])
  choose('Anomaly contributor', 'Promeia')
  expect(view.getByText(/Promeia’s Core Anomaly Proficiency/)).toBeTruthy()
  choose('Wind Abloom event', 'Condensed Cyclone dissipation')
  fireEvent.click(view.getByRole('button', { name: 'Enemy is Windswept' }))
  expect(view.getByText(/Promeia’s squad Abloom/)).toBeTruthy()
  expect(view.queryByText('Wind Abloom DMG')).toBeNull()
  expect(
    within(
      view.getByText('Wind Abloom DMG Multiplier').closest('li')!
    ).getByText('145%')
  ).toBeTruthy()
  choose('Anomaly contributor', 'Piper')
  expect(view.queryByText(/Promeia’s Core Anomaly Proficiency/)).toBeNull()
  expect(optimize('Piper', 'vortexDmgInst_physical')).toBeGreaterThan(0)
})

// CNPRODWin3.4.0, #141 Testing Decisions. With five seconds of Burn left,
// spending two Windbite at Core F raises the multiplier from 1,400% to 1,550%.
it('retains the Vortex clock but withholds a replaced contributor on both listings', () => {
  const members: CharacterKey[] = ['Velina', 'Soldier11', 'Piper']
  const { view, optimize, choose, refresh } = renderSheet(members)
  choose('Anomaly contributor', 'Soldier 11')
  fireEvent.change(
    view.getByRole('slider', { name: 'Elapsed Anomaly time (s)' }),
    { target: { value: '5' } }
  )
  const hit = 'vortexDmgInst_fire'
  const ordinary = optimize('Velina', hit)!
  fireEvent.click(
    view.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
  )
  const spent = optimize('Soldier11', hit)!
  expect(spent / ordinary).toBeCloseTo(15.5 / 14, 8)
  expect(view.getByText(valueString(spent))).toBeTruthy()
  refresh(['Velina', 'Ellen', 'Piper'])
  expect(
    view.getByText('Choose one contributor. Mixed buildup is unsupported.')
  ).toBeTruthy()
  expect(optimize('Velina', hit)).toBeUndefined()
  expect(optimize('Ellen', 'vortexDmgInst_ice')).toBeUndefined()
  refresh(members)
  expect(optimize('Velina', hit)).toBe(spent)
})

it('shows the Cyclone and separate Vortex modifiers for the same hit as Optimize', () => {
  const { view, optimize, choose, target } = renderSheet(
    ['Velina', 'Piper', 'Roxy'],
    2
  )
  const hit = 'vortexDmgInst_physical'
  function field(label: string, value: string) {
    expect(
      within(view.getByText(label).closest('li')!).getByText(value)
    ).toBeTruthy()
  }
  choose('Windswept owner', 'Roxy')
  const roxy = optimize('Roxy', hit)!
  expect(roxy).toBeGreaterThan(0)
  choose('Windswept owner', 'Velina')
  const ordinary = optimize('Velina', hit)!
  field('Cyclone summoned by Vortex', 'Condensed Cyclone')
  field('Vortex DMG Multiplier from Windbite', '0%')
  field('Velina’s Vortex Anomaly DMG Bonus', '25%')
  field('Velina’s Vortex All-Attribute DMG RES Ignore', '20%')
  const toggle = () =>
    fireEvent.click(
      view.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
    )
  toggle()
  const spent = optimize('Velina', hit)!
  expect(spent / ordinary).toBeCloseTo(10.25 / 8.75, 8)
  expect(optimize('Piper', hit)).toBe(spent)
  field('Vortex DMG', valueString(spent))
  field('Vortex DMG Multiplier from Windbite', '150%')
  const breakdown = formulaText(target('Velina', hit)!)
  const rows = breakdown.deps.map(
    ({ formula }) => render(formula).container.textContent
  )
  expect(rows).toContainEqual(expect.stringContaining('Windbite 150%'))
  field('Cyclone summoned by Vortex', 'Sweeping Cyclone')
  choose('Windswept owner', 'Roxy')
  field('Vortex DMG Multiplier from Windbite', '0%')
  expect(optimize('Roxy', hit)).toBe(roxy)
  expect(optimize('Piper', hit)).toBe(roxy)
  choose('Windswept owner', 'Velina')
  toggle()
  field('Vortex DMG', valueString(ordinary))
})

// 3.4 in-game Eye of the Storm description, char_Velina_gen.json lines 92–96.
it('keeps Sweeping Cyclone available via Eye of the Storm without Windbite', () => {
  const { view, optimize } = renderSheet(['Velina', 'Piper'])
  const sweeping = () => optimize('Velina', 'SweepingCyclone_0', 'standardDmg')
  const ordinary = sweeping()
  expect(ordinary).toBeGreaterThan(0)
  expect(
    view.getByText(
      'Eye of the Storm also summons Sweeping Cyclone without spending Windbite.'
    )
  ).toBeTruthy()
  fireEvent.click(
    view.getByRole('button', { name: 'Velina spends 2 Windbite on Vortex' })
  )
  expect(sweeping()).toBe(ordinary)
})

it('asks for an owner and shows the chosen reaction from Optimize', () => {
  const { view, optimize, choose } = renderSheet(['Velina', 'Piper', 'Roxy'])
  const hit = 'vortexDmgInst_physical'
  expect(view.getByText('Choose who inflicted Windswept.')).toBeTruthy()
  expect(optimize('Velina', hit)).toBeUndefined()
  choose('Windswept owner', 'Velina')
  expect(view.getByText('Piper')).toBeTruthy()
  expect(view.getByText('Physical')).toBeTruthy()
  const dmg = optimize('Velina', hit)!
  expect(dmg).toBeGreaterThan(0)
  expect(optimize('Piper', hit)).toBe(dmg)
  expect(view.getByText(valueString(dmg))).toBeTruthy()
  choose('Windswept owner', 'Roxy')
  expect(optimize('Velina', hit)).toBeUndefined()
  expect(optimize('Roxy', hit)).toBe(optimize('Piper', hit))
})

it('explains unavailable Vortex for mixed buildup and distinguishes Ice and Frost', () => {
  const { view, optimize, choose } = renderSheet(['Velina', 'Miyabi', 'Ellen'])
  const warning = 'Choose one contributor. Mixed buildup is unsupported.'
  expect(view.getByText(warning)).toBeTruthy()
  expect(optimize('Velina', 'vortexDmgInst_ice')).toBeUndefined()
  choose('Anomaly contributor', 'Miyabi')
  expect(view.getByText('Frost')).toBeTruthy()
  expect(
    view.getByText(valueString(optimize('Miyabi', 'vortexDmgInst_frost')!))
  ).toBeTruthy()
  choose('Anomaly contributor', 'Ellen')
  expect(view.getByText('Ice')).toBeTruthy()
  expect(
    view.getByText(valueString(optimize('Ellen', 'vortexDmgInst_ice')!))
  ).toBeTruthy()
  choose('Anomaly contributor', 'Choose an agent')
  expect(view.getByText(warning)).toBeTruthy()
  expect(optimize('Ellen', 'vortexDmgInst_ice')).toBeUndefined()
})

it('withholds Vortex and explains why Lumiflux cannot supply a consumed Anomaly', () => {
  const { view, optimize } = renderSheet(['Velina', 'Remielle'])
  expect(
    view.getByText(
      'Add a non-Wind Anomaly contributor. Lumiflux is unsupported.'
    )
  ).toBeTruthy()
  expect(
    view.queryByRole('combobox', { name: 'Anomaly contributor' })
  ).toBeNull()
  expect(optimize('Velina', 'vortexDmgInst_ether')).toBeUndefined()
})
