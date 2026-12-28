import { expect, it } from 'vitest'
import { mindscapes } from '../../../dm-localization/assets/locales/en/char_StarlightBilly_gen.json'
import {
  label,
  renderSheet,
  rows,
  rowTexts,
  Sheet,
  section,
  setupSheets,
} from './sheetTestUtils'

// A Stun Agent, so the Additional Ability is active
const teammates = ['Anby' as const]
setupSheets('StarlightBilly', ...teammates)

const coreSetting = label(
  'Used Special Attack: Drive Suppression in the last 45s'
)
const coreValue = 'CRIT DMG increase'

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json:1580 and 1690
it('shows the Core Passive CRIT DMG only while its setting is on', () => {
  const view = renderSheet('StarlightBilly')
  expect(view.getByText(coreSetting)).toBeTruthy()
  expect(view.queryByText(coreValue)).toBeNull()
  view.rerender(
    <Sheet agent="StarlightBilly" setup={{ conds: { driveSuppression: 1 } }} />
  )
  expect(rowTexts(view, coreValue)).toEqual([
    expect.stringMatching(/90(\.0)?%/),
  ])
})

const starlightSetting = label(
  "Starlight stacks from hitting an enemy with EX Special Attack: Cool Wheelie, the 4th hit of Basic Attack: Knight's Technique, a Chain Attack or an Ultimate (45s)"
)
const starlightValues = [
  'Chain Attack DMG increase',
  'Ultimate DMG increase',
  'EX Special Attack DMG increase',
  'Full-Throttle Starlight DMG increase',
]

it('shows the Starlight stacks and the DMG increase of each kind of skill', () => {
  const view = renderSheet('StarlightBilly', { squad: teammates })
  expect(view.getByText(starlightSetting)).toBeTruthy()
  for (const title of starlightValues) expect(rowTexts(view, title)).toEqual([])
  view.rerender(
    <Sheet
      agent="StarlightBilly"
      setup={{ squad: teammates, conds: { starlight: 2 } }}
    />
  )
  for (const title of starlightValues)
    expect(rowTexts(view, title)).toEqual([expect.stringMatching(/40(\.0)?%/)])
})

it('shows no Starlight DMG increase without a matching teammate', () => {
  const view = renderSheet('StarlightBilly', { conds: { starlight: 2 } })
  for (const title of starlightValues) expect(rowTexts(view, title)).toEqual([])
})

// HakushinData c89ce79, character/1531.json:1690-1724
it('shows the M1 setting, and its RES ignore only while it is on', () => {
  const view = renderSheet('StarlightBilly', { mindscape: 1 })
  const setting = label(
    'Hit an enemy with an EX Special Attack in the last 45s'
  )
  const value = label('Physical Direct DMG RES Ignore')
  expect(section(view, view.getByText(setting))).toBe(mindscapes[1].name)
  expect(view.queryByText(value)).toBeNull()
  view.rerender(
    <Sheet
      agent="StarlightBilly"
      setup={{ mindscape: 1, conds: { exSpecialHit: 1 } }}
    />
  )
  const field = view.getByText(value)
  expect(section(view, field)).toBe(mindscapes[1].name)
  expect(field.closest('li')!.textContent).toMatch(/18(\.0)?%/)
})

const turbochargedSetting = label(
  'EX Special Attack: Cool Wheelie consumed Turbocharged'
)
const m2Dmg = 'Full-Throttle Starlight, Cool Wheelie and Ultimate DMG increase'
const turbochargedCritDmg = 'Turbocharged Cool Wheelie CRIT DMG increase'

it('shows the Mindscape 2 DMG increase, and its CRIT DMG while Turbocharged', () => {
  const view = renderSheet('StarlightBilly', { mindscape: 2 })
  expect(section(view, view.getByText(turbochargedSetting))).toBe(
    mindscapes[2].name
  )
  expect(rows(view, m2Dmg)).toEqual([
    { section: mindscapes[2].name, value: 50 },
  ])
  expect(rowTexts(view, turbochargedCritDmg)).toEqual([])
  view.rerender(
    <Sheet
      agent="StarlightBilly"
      setup={{ mindscape: 2, conds: { turbocharged: 1 } }}
    />
  )
  expect(rows(view, turbochargedCritDmg)).toEqual([
    { section: mindscapes[2].name, value: 50 },
  ])
})

const m4Setting = label(
  'Mindscape 4 stacks from using Special Attack: Drive Suppression (45s, refreshed by each use)'
)
const m4Value = 'Mindscape 4 CRIT DMG increase'

it('shows the Mindscape 4 stacks and their CRIT DMG from Mindscape 4', () => {
  const view = renderSheet('StarlightBilly', { mindscape: 4 })
  expect(section(view, view.getByText(m4Setting))).toBe(mindscapes[4].name)
  expect(view.queryByText(m4Value)).toBeNull()
  view.rerender(
    <Sheet
      agent="StarlightBilly"
      setup={{ mindscape: 4, conds: { m4Stacks: 2 } }}
    />
  )
  expect(rows(view, m4Value)).toEqual([
    { section: mindscapes[4].name, value: 16 },
  ])
})

const stackSetting = label(
  'Brilliant Starlight stacks consumed by the Ultimate or Basic Attack: Full-Throttle Starlight'
)
const sheerDmg = 'Full-Throttle Starlight and Ultimate Sheer DMG increase'
const extraDmg =
  'Full-Throttle Starlight and Ultimate final hit • Extra Physical DMG from Sheer Force'

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json#L1690
it('shows the Mindscape 6 Sheer DMG, and the extra DMG of the stacks used', () => {
  const view = renderSheet('StarlightBilly', { mindscape: 6 })
  expect(section(view, view.getByText(stackSetting))).toBe(mindscapes[6].name)
  expect(rows(view, sheerDmg)).toEqual([
    { section: mindscapes[6].name, value: 18 },
  ])
  expect(rowTexts(view, extraDmg)).toEqual([])
  for (const [brilliantStarlight, value] of [
    [1, 100],
    [2, 200],
  ] as const) {
    view.rerender(
      <Sheet
        agent="StarlightBilly"
        setup={{ mindscape: 6, conds: { brilliantStarlight } }}
      />
    )
    expect(rows(view, extraDmg)).toEqual([
      { section: mindscapes[6].name, value },
    ])
  }
})
