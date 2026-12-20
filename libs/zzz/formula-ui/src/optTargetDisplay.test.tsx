import { type FormulaRef, toTag } from '@genshin-optimizer/zzz/formula'
import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import remielleLabels from '../../localization/assets/locales/en/char_Remielle.json'
import { TagTitle } from './components/TagTitle'
import { OptTargetSelectedLabel } from './optTargetDisplay'

describe('OptTargetSelectedLabel', () => {
  it.each([
    ['Claret', 'Electric'],
    ['Sunbringer', 'Fire'],
  ] as const)(
    'labels the %s Sharp target with its attribute and selection',
    (sheet, label) => {
      const ref = { sheet, name: 'sharpDmgInst', dim: 'sharpDmg' }
      const { container, rerender } = render(
        <OptTargetSelectedLabel formulaRef={ref} />
      )
      expect(container.textContent).toBe(`${label} Damage`)
      rerender(
        <OptTargetSelectedLabel formulaRef={{ ...ref, damageType1: 'basic' }} />
      )
      expect(container.textContent).toBe(`${label} Basic Damage`)
    }
  )

  it('renders CharBase inst formulas from the Other opt-target section', () => {
    const formulaRef: FormulaRef = {
      sheet: 'Yixuan',
      name: 'sheerDmgInst',
      dim: 'sheerDmg',
    }
    const { container } = render(
      <OptTargetSelectedLabel formulaRef={formulaRef} />
    )
    expect(container.textContent).toContain('Damage')
    expect(container.textContent).not.toBe('sheerDmg')
  })
})

describe('opt target labels from formula tags', () => {
  it('falls back to TagTitle for generic inst', () => {
    const formulaRef: FormulaRef = {
      sheet: 'Anby',
      name: 'standardDmgInst',
      dim: 'standardDmg',
    }
    const tag = toTag(formulaRef)!
    const { container: field } = render(<TagTitle tag={tag} />)
    const { container: selected } = render(
      <OptTargetSelectedLabel formulaRef={formulaRef} />
    )
    expect(selected.textContent).toBe(field.textContent)
  })

  it('uses parsed ability identity, not the raw meta name', async () => {
    const formulaRef: FormulaRef = {
      sheet: 'Soldier0Anby',
      name: 'UltimateVoidstrike_aftershock0',
      dim: 'standardDmg',
    }
    const { container } = render(
      <OptTargetSelectedLabel formulaRef={formulaRef} />
    )
    await waitFor(() => {
      expect(container.textContent).toContain('UltimateVoidstrike')
    })
    expect(container.textContent).not.toContain('_aftershock')
  })

  it.each([
    'assist_luminize_dmg',
    'ult_luminize_dmg',
    'basic_rainbowsEnd_luminize_dmg',
    'basic_fleetingGrace_luminize_dmg',
  ] as const)("titles Remielle's %s from her sheet's label", async (name) => {
    const formulaRef: FormulaRef = {
      sheet: 'Remielle',
      name,
      dim: 'derivedDmg',
    }
    const { container } = render(
      <OptTargetSelectedLabel formulaRef={formulaRef} />
    )
    await waitFor(() => {
      expect(container.textContent).toBe(remielleLabels[name])
    })
  })
})
