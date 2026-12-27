import type { FormulaRef } from '@genshin-optimizer/zzz/formula'
import { render, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import remielleLabels from '../../localization/assets/locales/en/char_Remielle.json'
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

  // A saved target must load its own sheet via readTeamSheets. The all-sheet
  // title tests preload the sheet before rendering.
  it('titles a saved target before Remielle’s sheet has loaded', async () => {
    const name = 'assist_luminize_dmg'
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
