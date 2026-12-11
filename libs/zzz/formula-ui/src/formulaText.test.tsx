import type { FormulaText } from '@genshin-optimizer/game-opt/sheet-ui'
import { read } from '@genshin-optimizer/pando/engine'
import type { Tag, TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  charTagMapNodeEntries,
  enemy,
  enemyDebuff,
  formulas,
  own,
  ownBuff,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { formulaText } from './formulaText'

// Anby Lv60 with Steam Oven, skills 12, against a Lv60 enemy with 953 DEF.
function anbyCalc() {
  const data: TagMapNodeEntries = [
    ...teamData(['Anby']),
    ...withMember(
      'Anby',
      ...charTagMapNodeEntries({
        key: 'Anby',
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
      }),
      ...wengineTagMapNodeEntries({
        key: 'SteamOven',
        level: 60,
        modification: 5,
        phase: 1,
      }),
      ownBuff.initial.pen.add(27),
      ownBuff.initial.dmg_.physical.add(0.3),
      ownBuff.initial.crit_.add(0.168)
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
  ]
  return zzzCalculatorWithEntries(data).withTag({ src: 'Anby', dst: 'Anby' })
}

/** Rendered text, with the spacing left by (empty in jsdom) stat icons collapsed. */
function text(node: ReactNode) {
  const content = render(<>{node}</>).container.textContent ?? ''
  return content.replace(/\s+/g, ' ').replace(/\( /g, '(').trim()
}

/** The tooltip as text: the headline, then one `name := formula` per row. */
function tooltip(name: string) {
  const formula = (formulas.Anby as Record<string, { tag: Tag }>)[name]
  const result = anbyCalc().compute(read(formula.tag, undefined))
  const fText: FormulaText = formulaText(result as never)
  return {
    headline: text(fText.formula),
    rows: fText.deps.map((dep) => `${text(dep.name)} := ${text(dep.formula)}`),
    nestedRows: allRows(fText),
  }
}

/** `name := formula` for every named value under `fText`, nested ones included. */
function allRows(fText: FormulaText, seen = new Set<FormulaText>()): string[] {
  return fText.deps.flatMap((dep) => {
    if (seen.has(dep)) return []
    seen.add(dep)
    return [`${text(dep.name)} := ${text(dep.formula)}`, ...allRows(dep, seen)]
  })
}

const basicHit = 'BasicAttackTurboVolt_0:standardDmg'

describe('formulaText for a Basic Attack hit', () => {
  it('multiplies factors with ×', () => {
    const { headline } = tooltip(basicHit)
    expect(headline).toContain(' × ')
    expect(headline).not.toContain('*')
  })

  it('subtracts with − instead of adding -1 × x or a negative constant', () => {
    const { nestedRows } = tooltip(basicHit)
    const all = nestedRows.join('\n')
    expect(all).toContain('953 − PEN 27')
    expect(all).toContain('12 − 1)')
    expect(all).not.toContain('-1')
  })

  it('writes max in lowercase without doubled parentheses', () => {
    const { rows } = tooltip(basicHit)
    const defRow = rows.find((row) => row.includes('DEF Multiplier'))
    expect(defRow).toMatch(
      / \/ \(Level Factor 794 \+ max\([^()]*953 − PEN 27, 0\)\)$/
    )
  })

  it('formats percentage stats as %, multipliers as decimals, flat stats plainly', () => {
    const { headline, rows } = tooltip(basicHit)
    const all = [headline, ...rows].join('\n')
    // 16.8% from the buff plus Anby's 5% base CRIT Rate
    expect(all).toContain('CRIT Rate 21.8%')
    expect(all).toMatch(/CRIT DMG 50(\.0)?%/)
    expect(all).toMatch(/DMG Bonus 30(\.0)?%/)
    expect(all).toContain('CRIT Multiplier 1.109')
    expect(all).toContain('ATK 1253.8')
    expect(all).toContain('DEF 953 −')
    expect(all).toContain('PEN 27,')
  })

  it("names factors without the hit's skill-type and attribute qualifiers", () => {
    const { headline, rows } = tooltip(basicHit)
    expect(headline).toMatch(/^Base \S+ [\d.]+ × CRIT Multiplier 1\.109 × /)
    expect(headline).toMatch(/ × DEF Multiplier 0\.462$/)
    expect(rows).toContain(
      'CRIT Multiplier 1.109 := 1 + CRIT Rate 21.8% × CRIT DMG 50%'
    )
    const all = [headline, ...rows].join('\n')
    expect(all).not.toMatch(/Basic DEF|Physical|Basic \w+ DMG/)
    expect(all).toMatch(/ \+ DMG Bonus 30(\.0)?%$/m)
  })

  it('labels enemy stats "Enemy …"', () => {
    const { rows } = tooltip(basicHit)
    expect(rows).toContain(
      'DEF Multiplier 0.462 := Level Factor 794 / (Level Factor 794 + max(Enemy DEF 953 − PEN 27, 0))'
    )
  })

  it('labels the skill level "Basic Attack Level"', () => {
    const { nestedRows } = tooltip(basicHit)
    expect(nestedRows.join('\n')).toContain('(Basic Attack Level 12 − 1)')
  })
})
