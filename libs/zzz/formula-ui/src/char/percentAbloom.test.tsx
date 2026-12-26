import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { renderSheet, setupSheets } from './sheetTestUtils'

setupSheets('Vivian', 'Burnice', 'Grace')

/** The text of `key`'s sheet with one of its settings at `value` */
function sheetText(
  key: CharacterKey,
  value: number,
  { setting = 'abloom', mindscape = 2 } = {}
) {
  const { container } = renderSheet(key, {
    mindscape,
    // Burnice's and Grace's Abloom need Potential Lv. 1
    potential: 1,
    skillLevel: 1,
    conds: { [setting]: value },
  })
  return container.textContent!.replace(/\s+/g, ' ')
}

// Ether, Electric, Fire, Physical, Ice and Wind (3.4 char_<Agent>_gen.json).
// Vivian: 6.15%, 3.2%, 8%, 0.75%, 1.08% and 0.32% per 10 AP at Core F, with 118
// AP and Mindscape 2's 130%
it.each([
  [
    'Vivian',
    'Vivian: Core Passive Abloom DMG',
    ['94.3%', '49.1%', '122.7%', '11.5%', '16.6%', '4.9%'],
  ],
  [
    'Burnice',
    'Burnice: Intense Heat Tossing Method Abloom DMG',
    ['480%', '240%', '600%', '42.1%', '60%', '24%'],
  ],
  [
    'Grace',
    'Grace: Pulse Grenade Abloom DMG',
    ['560%', '280%', '700%', '50%', '70%', '28.0%'],
  ],
] as const)(
  'shows %s’s multipliers and hit next to the setting',
  (key, label, multipliers) => {
    const text = sheetText(key, 1)
    const shown = [
      ...text.matchAll(/Abloom[^%]*?Anomaly Damage Multiplier([\d.]+%)/g),
    ].map(([, value]) => value)
    expect(shown).toEqual(multipliers)
    expect(text).toMatch(
      new RegExp(`Anomaly Damage Multiplier${multipliers[5]}${label}[\\d,.]+`)
    )
    expect(sheetText(key, 0)).not.toContain(label)
  }
)

it('shows Vivian’s M2 RES ignore as an Abloom bonus', () => {
  expect(sheetText('Vivian', 1)).toMatch(/Abloom[^%]*RES Ignore15%/i)
})

// 3.4 char_Vivian_gen.json, mindscapes.6: up to 5 Guard Feathers, for 5 times
// the shares above
it('shows Vivian’s M6 Abloom once Guard Feathers are consumed', () => {
  const label = 'Vivian: Mindscape 6 Abloom DMG'
  const at = (feathers: number, mindscape = 6) =>
    sheetText('Vivian', feathers, {
      setting: 'guard_feathers_consumed',
      mindscape,
    })
  const text = at(5)
  expect(
    [...text.matchAll(/Anomaly Damage Multiplier([\d.]+%)/g)].map(
      ([, value]) => value
    )
  ).toEqual(['471.7%', '245.4%', '613.6%', '57.5%', '82.8%', '24.5%'])
  expect(text).toMatch(new RegExp(`24.5%${label}[\\d,.]+`))
  // Mindscape 2's RES ignore covers this hit too, without the other setting
  expect(text).toMatch(/Abloom[^%]*RES Ignore15%/i)
  expect(at(0)).not.toContain(label)
  expect(at(5, 5)).not.toContain(label)
})
