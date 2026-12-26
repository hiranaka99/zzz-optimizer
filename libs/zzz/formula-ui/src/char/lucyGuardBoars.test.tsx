import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { ownBuff } from '@genshin-optimizer/zzz/formula'
import { expect, it } from 'vitest'
import generated from '../../../dm-localization/assets/locales/en/char_Lucy_gen.json'
import { calc, hitTag, openPanel, type Setup, text } from '../formulaTestUtils'
import { formulaText } from '../formulaText'
import { renderSheet, sectionRows, setupSheets } from './sheetTestUtils'

const key: CharacterKey = 'Lucy'

setupSheets(key, 'Soldier11')

// Soldier 11 (Fire) unlocks her Additional Ability. The boars inherit neither
// the DMG Bonus and PEN, nor the in-combat CRIT stats.
const setup: Setup = {
  mindscape: 6,
  conds: { cheerOn: 1 },
  squad: ['Soldier11'],
  member: [
    ownBuff.initial.crit_.add(0.35),
    ownBuff.initial.crit_dmg_.add(0.3),
    ownBuff.combat.crit_.add(0.2),
    ownBuff.combat.crit_dmg_.add(0.3),
    ownBuff.combat.common_dmg_.add(0.2),
    ownBuff.initial.pen.add(18),
  ],
}

/** The rows of a section of her sheet, e.g. `Guard boars' CRIT Rate40%` */
function sheetRows(name: string, changes: Setup = {}) {
  const view = renderSheet(key, { ...setup, ...changes })
  const rows = sectionRows(view, name)
  view.unmount()
  return rows
}

function tooltip(hit: string, changes: Setup = {}) {
  const result = calc(key, { ...setup, ...changes }).compute(
    read(hitTag(key, hit), undefined)
  )
  const { formula, deps } = formulaText(result as never)
  return {
    headline: text(formula),
    rows: deps.map((dep) => `${text(dep.name)} := ${text(dep.formula)}`),
  }
}

it('shows the Mindscape 6 explosion only at Mindscape 6', () => {
  const m6 = generated.mindscapes[6].name
  expect(sheetRows(m6)).toEqual([
    expect.stringMatching(/^Guard Boar Explosion DMG[\d.]+$/),
  ])
  expect(sheetRows(m6, { mindscape: 5 })).toEqual([])
})

it("shows the guard boars' CRIT stats while her Additional Ability is active", () => {
  const ability = 'Additional Ability: Batter Up!'
  expect(sheetRows(ability)).toEqual([
    "Guard boars' CRIT Rate40%",
    "Guard boars' CRIT DMG90%",
  ])
  expect(sheetRows(ability, { squad: [] })).toEqual([])
})

it("lists only what a guard boar's hit takes in its damage tooltip", () => {
  const { headline, rows } = tooltip('GuardBoarsToArms_0:standardDmg')
  expect(headline).toMatch(
    /^Base DMG [\d.]+ × CRIT Multiplier 1\.360 × RES Multiplier 1\.000 × DMG Taken Multiplier 1\.000 × Stun DMG Multiplier 1\.000 × Direct DMG Multiplier 1\.000 × DEF Multiplier 0\.454$/
  )
  expect(rows).toEqual([
    expect.stringMatching(
      /^Base DMG [\d.]+ := Final ATK [\d.]+ × DMG Multiplier 220\.0%$/
    ),
    'DMG Multiplier 220.0% := Base 92.5% + Growth 8.5% × (Basic Attack Level 16 − 1)',
    'CRIT Multiplier 1.360 := 1 + min(CRIT Rate 40%, 1) × (CRIT DMG 80% + Mindscape 4 CRIT DMG 10%)',
    'RES Multiplier 1.000 := 1 − Enemy RES 0% + Enemy RES Reduction 0%',
    'DMG Taken Multiplier 1.000 := 1 + Enemy DMG Taken Increase 0% − Enemy DMG Taken Reduction 0%',
    'Stun DMG Multiplier 1.000 := Enemy Unstun DMG Multiplier 1.000',
    'Direct DMG Multiplier 1.000 := 1 + Direct DMG Bonus 0%',
    'DEF Multiplier 0.454 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953, 0))',
  ])
})

it('breaks the Mindscape 6 explosion down the same way', () => {
  const { rows } = tooltip('m6_dmg')
  expect(rows[0]).toMatch(
    /^Base DMG [\d.]+ := Final ATK [\d.]+ × DMG Multiplier 300%$/
  )
  expect(rows[1]).toMatch(/^CRIT Multiplier 1\.360 := /)
  expect(tooltip('m6_dmg', { squad: [] }).headline).toContain(
    ' × CRIT Multiplier 1.000 × '
  )
})

it('opens the stats of a guard boar into their sources in the formula panel', () => {
  const { sources } = openPanel(key, 'm6_dmg', setup)
  expect(sources('CRIT Rate 40%')).toEqual(['Base stat 5%', 'Other source 35%'])
  expect(sources('CRIT DMG 80%')).toEqual(['Base stat 50%', 'Other source 30%'])
  expect(sources(/^Final ATK/)).toEqual([
    'Initial ATK 658.96',
    'Combat flat ATK 548.02',
  ])
})
