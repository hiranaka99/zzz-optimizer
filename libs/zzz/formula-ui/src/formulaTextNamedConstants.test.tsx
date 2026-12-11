import type { FormulaText } from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Tag, TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  charTagMapNodeEntries,
  enemy,
  enemyDebuff,
  formulas,
  own,
  teamData,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { formulaText } from './formulaText'

// A Lv60 character, skills 12, against a Lv60 enemy with 953 DEF
function calc(key: CharacterKey) {
  const data: TagMapNodeEntries = [
    ...teamData([key]),
    ...withMember(
      key,
      ...charTagMapNodeEntries({
        key,
        level: 60,
        promotion: 5,
        mindscape: 0,
        potential: 0,
        basic: 12,
        dodge: 12,
        special: 12,
        assist: 12,
        chain: 12,
        core: 6,
      })
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
  ]
  return zzzCalculatorWithEntries(data).withTag({ src: key, dst: key })
}

/** Rendered text, with the spacing left by (empty in jsdom) stat icons collapsed. */
function text(node: ReactNode) {
  const content = render(<>{node}</>).container.textContent ?? ''
  return content.replace(/\s+/g, ' ').replace(/\( /g, '(').trim()
}

function hitText(key: CharacterKey, name: string): FormulaText {
  const formula = (formulas[key] as Record<string, { tag: Tag }>)[name]
  if (!formula) throw new Error(`no hit ${key} ${name}`)
  return formulaText(calc(key).compute(read(formula.tag, undefined)) as never)
}

/** `name := formula` for every named value under `fText`, nested ones included. */
function allRows(fText: FormulaText, seen = new Set<FormulaText>()): string[] {
  return fText.deps.flatMap((dep) => {
    if (seen.has(dep)) return []
    seen.add(dep)
    return [`${text(dep.name)} := ${text(dep.formula)}`, ...allRows(dep, seen)]
  })
}

function rowNamed(rows: string[], name: string) {
  const row = rows.find((row) => row.startsWith(`${name} `))
  if (!row) throw new Error(`no row named ${name} in\n${rows.join('\n')}`)
  return row
}

describe('formulaText names the constants of the damage formula', () => {
  it("names a Basic Attack hit's DMG Multiplier inside Base DMG", () => {
    const rows = allRows(hitText('Anby', 'BasicAttackTurboVolt_0:standardDmg'))
    expect(rowNamed(rows, 'Base DMG')).toMatch(
      / := Final ATK [\d.]+ × DMG Multiplier 63\.1%$/
    )
    expect(rowNamed(rows, 'DMG Multiplier')).toBe(
      'DMG Multiplier 63.1% := Base 31.2% + Growth 2.9% × (Basic Attack Level 12 − 1)'
    )
  })

  it("names the DEF Multiplier's Level Factor", () => {
    const rows = allRows(hitText('Anby', 'BasicAttackTurboVolt_0:standardDmg'))
    expect(rowNamed(rows, 'DEF Multiplier')).toBe(
      'DEF Multiplier 0.454 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953, 0))'
    )
  })

  it("names a merged hit's DMG Multiplier the same way", () => {
    const rows = allRows(
      hitText('Miyabi', 'ChainAttackSpringsCall_0:standardDmg')
    )
    expect(rowNamed(rows, 'Base DMG')).toMatch(
      / := Final ATK [\d.]+ × DMG Multiplier [\d.]+%$/
    )
    expect(rowNamed(rows, 'DMG Multiplier')).toMatch(
      /^DMG Multiplier [\d.]+% := Base [\d.]+% \+ Growth [\d.]+% × \(Chain Attack Level 12 − 1\)$/
    )
  })

  it('names the AP and Anomaly Level Multipliers of an Anomaly hit', () => {
    const fText = hitText('Anby', 'anomalyDmgInst')
    const headline = text(fText.formula)
    expect(headline).toMatch(/ × AP Multiplier 0\.\d{3}( |$)/)
    expect(headline).toMatch(/ × Anomaly Level Multiplier 2\.000( |$)/)
    const rows = fText.deps.map(
      (dep) => `${text(dep.name)} := ${text(dep.formula)}`
    )
    expect(rowNamed(rows, 'AP Multiplier')).toMatch(
      /^AP Multiplier 0\.\d{3} := Anomaly Proficiency \d+ × 0\.010$/
    )
    expect(rowNamed(rows, 'Anomaly Level Multiplier')).toMatch(
      /^Anomaly Level Multiplier 2\.000 := 1 \+ [\d.]+ × \(Character Level 60 − 1\)$/
    )
    expect(rows.filter((row) => /^(Anomaly Proficiency|Character Level)/.test(row))).toEqual([])
  })
})
