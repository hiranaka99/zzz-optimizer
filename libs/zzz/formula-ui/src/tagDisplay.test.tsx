import { formulaCatalog, STAT_SHEET } from '@genshin-optimizer/zzz/formula'
import * as Anby from '@genshin-optimizer/zzz/formula/meta/char/Anby'
import * as Soldier0Anby from '@genshin-optimizer/zzz/formula/meta/char/Soldier0Anby'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getCondMap, tagFieldSubset } from './char/tagFieldMap'
import { TagDisplay } from './components/TagDisplay'
import { TagLabel } from './components/TagLabel'
import { TagTitle } from './components/TagTitle'
import { loadTeamSheets } from './teamSheets'

const m6RuntimeTag = () => ({
  ...Soldier0Anby.formulas.m6_additional_dmg.tag,
  src: 'Soldier0Anby' as const,
  preset: 'preset0' as const,
})

describe('tagFieldSubset', () => {
  it('adds authored fields and conditional labels as team and modal sheets open', async () => {
    await loadTeamSheets(['Anby'], [])
    expect(getCondMap().has('Anby:core_after3rdBasic')).toBe(true)
    expect(getCondMap().has('IridescentStarsong:aftershock')).toBe(false)
    await loadTeamSheets(['Soldier0Anby'], ['IridescentStarsong'])
    expect(getCondMap().has('IridescentStarsong:aftershock')).toBe(true)
    const tag = m6RuntimeTag()
    expect(tagFieldSubset(tag)[0]?.fieldRef.name).toBe('m6_additional_dmg')
    expect(tagFieldSubset(tag)[0]?.title).toBeDefined()
  })
})

describe('TagTitle', () => {
  it('uses CharBase title for anomaly inst formulas', () => {
    const tag = Anby.formulas.anomalyDmgInst.tag
    expect(tagFieldSubset(tag)[0]?.title).toBeDefined()
    const { container } = render(<TagTitle tag={tag} />)
    expect(container.textContent).toContain('Anomaly')
    expect(container.textContent).not.toBe('anomalyDmg')
  })

  it('titles ability tags from the tag, not the formula name', () => {
    const tag =
      formulaCatalog.Soldier0Anby!.UltimateVoidstrike_aftershock0.dims
        .standardDmg
    const { container } = render(<TagTitle tag={tag} />)
    expect(container.textContent).toBe('UltimateVoidstrike')
  })

  it('qualifies dmg_ with the live listing attribute', () => {
    const live = {
      ...formulaCatalog[STAT_SHEET]!.dmg_.dims.final!,
      attribute: 'electric' as const,
    }
    const { container } = render(<TagTitle tag={live} />)
    expect(container.textContent).toContain('Electric DMG Bonus')
  })
})

describe('TagDisplay', () => {
  it('uses CharBase title for inst formula tags', () => {
    const tag = Anby.formulas.anomalyDmgInst.tag
    const { container } = render(<TagDisplay tag={tag} />)
    expect(container.textContent).toContain('Anomaly')
    expect(container.textContent).not.toBe('anomalyDmg')
  })
})

describe('TagLabel', () => {
  it('falls back to ability-dim labels for named formulas without sheet title', () => {
    const { container } = render(<TagLabel tag={m6RuntimeTag()} />)
    expect(container.textContent?.trim().length).toBeGreaterThan(0)
    expect(container.textContent).not.toBe('standardDmg')
    expect(container.textContent).toContain('DMG')
  })
})
