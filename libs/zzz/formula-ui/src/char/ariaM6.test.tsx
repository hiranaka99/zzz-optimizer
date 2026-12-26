import { valueString } from '@genshin-optimizer/common/util'
import { initialCharacterData } from '@genshin-optimizer/zzz/db'
import {
  charTagMapNodeEntries,
  conditionalEntries,
  enemy,
  type FormulaRef,
  own,
  ownBuff,
  sameFormula,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { render, within } from '@testing-library/react'
import { beforeAll, expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Aria_gen.json'
import english from '../../../localization/assets/locales/en/char_Aria.json'
import { dimReadForDisplay, joinCatalogRows } from '../catalogListing'
import { CharMechanicsGroupedDisplay } from './charMechanicsDisplay'
import { setupVelinaSheet, VelinaSheet } from './velinaTestFixture'

const key = 'Aria'
setupVelinaSheet([key, 'Phoenix'])
beforeAll(() => {
  i18n.addResourceBundle('en', 'char_Aria_gen', generated)
  i18n.addResourceBundle('en', 'char_Aria', english)
})

function sheet(mindscape: number, savedToggle = 0) {
  const calc = zzzCalculatorWithEntries([
    ...teamData([key, 'Phoenix']),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        ...initialCharacterData(key),
        level: 1,
        promotion: 0,
        core: 0,
        basic: 1,
        chain: 1,
        mindscape,
      }),
      ownBuff.combat.dmg_.ether.add(0.2)
    ),
    ...withMember(
      'Phoenix',
      ...charTagMapNodeEntries(initialCharacterData('Phoenix'))
    ),
    conditionalEntries('Phoenix', 'Phoenix', null)('basicAbloom', 1),
    conditionalEntries(
      key,
      key,
      null
    )('abloomContributor', Number(getCharacterMeta('Aria').id)),
    own.common.critMode.add('nonCrit'),
    enemy.common.unstun_.add(1),
    conditionalEntries(key, key, null)('boolConditional', savedToggle),
  ])
  const member = calc.withTag({ src: key, dst: key })
  const rows = joinCatalogRows(key, member.listFormulas(own.listing.formulas))
  return {
    damage(
      name: string,
      dim = 'standardDmg',
      sheet: FormulaRef['sheet'] = key
    ) {
      const ref = { sheet, name, dim }
      const row = rows.find(({ entry }) => sameFormula(entry, ref))
      const read = row && dimReadForDisplay(row, dim, ref)?.read
      if (!read) throw new Error(`Missing Optimize target ${name}`)
      return member.compute(read).val
    },
    content: (
      <VelinaSheet main={key} calc={calc}>
        <CharMechanicsGroupedDisplay charKey={key} />
      </VelinaSheet>
    ),
  }
}

function expectDamage(
  state: ReturnType<typeof sheet>,
  view: ReturnType<typeof render>,
  name: string,
  title: string,
  expected: number
) {
  expect(state.damage(name), name).toBeCloseTo(expected, 6)
  const row = view.getAllByText(title).find((el) => el.closest('li'))!
  expect(
    within(row.closest('li')!).getByText(valueString(expected))
  ).toBeTruthy()
}

// ZZZ 3.4 character/1501.json: Stats.Attack = 124, M3 and M5 give +4 levels.
// Skill 1501008 = 320.9% + 4 × 29.2%, 1501016 = 1622.5% + 4 × 147.5%,
// 1501022 = 41.3% + 4 × 3.8%. See #233 and Aria_CoAttackManager.json:329–401.
// 20% test bonus plus 40% from M6 override 15011404. No DEF, RES or CRIT.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L16154-L16161
it('shows the same enhanced Perfect Pitch and Ultimate damage as Optimize at M5 and M6', () => {
  const locked = sheet(5)
  const view = render(locked.content)
  for (const [state, bonus] of [
    [locked, 1.2],
    [sheet(6), 1.6],
  ] as const) {
    view.rerender(state.content)
    for (const [name, title, multiplier] of [
      ['BasicAttackPerfectPitch_4', 'Enhanced Charge Attack', 4.377],
      ['Ultimate100Energy_0', 'Ultimate: 100% Energy', 22.125],
      [
        'BasicAttackPerfectPitch_5',
        'Enhanced Charge Attack (Coordinated)',
        4.377 + 0.565,
      ],
    ] as const) {
      expectDamage(state, view, name, title, 124 * multiplier * bonus)
    }
  }
})

it('ignores a saved placeholder and keeps ordinary hits, Chain Attack and Abloom unchanged', () => {
  const locked = sheet(5)
  const active = sheet(6)
  const restored = sheet(6, 1)
  const view = render(locked.content)
  for (const state of [locked, active, restored]) {
    view.rerender(state.content)
    // Same 3.4 skill rows, 1501007, 1501022 and 1501015 at skill level 5.
    for (const [name, title, multiplier] of [
      ['BasicAttackPerfectPitch_2', 'Charge Level Three Attack', 3.75],
      [
        'BasicAttackPerfectPitch_3',
        'Charge Level Three Attack (Coordinated)',
        3.75 + 0.565,
      ],
      ['ChainAttackDreamCollab_0', 'Chain Attack: Dream Collab', 11.13],
    ] as const) {
      expectDamage(state, view, name, title, 124 * multiplier * 1.2)
    }
    const phoenix = ['basicAbloomDmg', 'anomalyDmg', 'Phoenix'] as const
    const abloom = state.damage(...phoenix)
    expect(abloom).toBeGreaterThan(0)
    expect(abloom).toBe(locked.damage(...phoenix))
    const pitch = state.damage('perfectPitchAbloomDmg', 'derivedDmg')
    expect(pitch).toBeGreaterThan(0)
    expect(pitch).toBe(locked.damage('perfectPitchAbloomDmg', 'derivedDmg'))
  }
})

it('explains coordinated damage and shows the automatic Ether bonus only at M6', () => {
  const view = render(sheet(5).content)
  const title = 'Enhanced Perfect Pitch and Ultimate Ether DMG Bonus'
  expect(view.queryByText(title)).toBeNull()
  view.rerender(sheet(6).content)
  expect(
    within(view.getByText(title).closest('li')!).getByText('40%')
  ).toBeTruthy()
  expect(
    view.getByText(/Coordinated rows already include the main hit/)
  ).toBeTruthy()
})
