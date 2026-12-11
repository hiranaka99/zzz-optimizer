import type { CalcMeta } from '@genshin-optimizer/game-opt/engine'
import type { FormulaText } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CalcResult, NumNode } from '@genshin-optimizer/pando/engine'
import { constant, read, tag } from '@genshin-optimizer/pando/engine'
import type { Tag, TagMapNodeEntries } from '@genshin-optimizer/zzz/formula'
import {
  charTagMapNodeEntries,
  enemy,
  enemyDebuff,
  formulas,
  own,
  teamData,
  wengineTagMapNodeEntries,
  withMember,
  zzzCalculatorWithEntries,
} from '@genshin-optimizer/zzz/formula'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { formulaText } from './formulaText'

// Anby with a W-Engine against a non-resistant (Physical RES 0%), unstunned
// enemy, so RES, DMG Taken, Stun DMG, Buff and Direct DMG Multipliers are all 1
function anbyCalc() {
  const data: TagMapNodeEntries = [
    ...teamData(['Anby']),
    ...withMember(
      'Anby',
      ...charTagMapNodeEntries({
        level: 60,
        promotion: 5,
        key: 'Anby',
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
      })
    ),
    own.common.critMode.add('avg'),
    enemy.common.def.add(953),
    enemyDebuff.common.stun_.add(1.5),
    enemyDebuff.common.unstun_.add(1),
  ]
  return zzzCalculatorWithEntries(data).withTag({ src: 'Anby', dst: 'Anby' })
}

const text = (node: ReactNode) =>
  render(<span>{node}</span>).container.textContent!

function textOf(node: NumNode) {
  return formulaText(
    anbyCalc().compute(node) as CalcResult<number, CalcMeta<Tag, never>>
  )
}

function standardHit() {
  const hit = formulas.Anby['BasicAttackTurboVolt_0:standardDmg']
  return textOf(read(hit.tag, undefined))
}

function row(fText: FormulaText, name: string) {
  const dep = fText.deps.find((dep) => text(dep.name).includes(name))
  if (!dep) throw new Error(`no row named ${name}`)
  return text(dep.formula)
}

describe('damage tooltip keeps named factors of 1', () => {
  it('lists every factor of a standard hit in the headline, including those equal to 1', () => {
    const headline = text(standardHit().formula)
    for (const factor of [
      'Base Damage',
      'CRIT Multiplier',
      'DMG Multiplier',
      'Resistance Multiplier',
      'DMG Taken Multiplier',
      'Stun DMG Multiplier',
      'Buff Multiplier',
      'Direct DMG Multiplier',
      'DEF Multiplier',
    ])
      expect(headline).toContain(factor)
    // The Stun DMG Multiplier keeps its own name, not its child's
    expect(headline).not.toContain('Unstun')
  })

  it('keeps the named zero terms of a factor equal to 1, and drops them elsewhere', () => {
    const fText = standardHit()
    const res = row(fText, 'Resistance Multiplier')
    expect(res).toContain('Resistance')
    expect(res).toContain('Res Ignore')
    const stun = row(fText, 'Stun DMG Multiplier')
    expect(stun).toContain('Unstun DMG Multiplier')
    // DEF Reduction 0% inside the DEF Multiplier is still dropped
    expect(row(fText, 'DEF Multiplier')).not.toContain('DEF Reduction')
  })

  it('labels a constant named with a tag', () => {
    const named = tag(constant(794), { qt: 'dmg', q: 'def_mult_' })
    const fText = textOf(named)
    expect(text(fText.name)).toContain('DEF Multiplier')
  })
})
