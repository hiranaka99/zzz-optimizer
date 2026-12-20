import { formulaCatalog, STAT_SHEET } from '@genshin-optimizer/zzz/formula'
import * as Anby from '@genshin-optimizer/zzz/formula/meta/char/Anby'
import * as Soldier0Anby from '@genshin-optimizer/zzz/formula/meta/char/Soldier0Anby'
import { i18n } from '@genshin-optimizer/zzz/i18n'
import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { getCondMap, tagFieldSubset } from './char/tagFieldMap'
import { TagDisplay } from './components/TagDisplay'
import { TagLabel } from './components/TagLabel'
import { TagTitle } from './components/TagTitle'
import { trans } from './sheetTranslate'
import { loadTeamSheets } from './teamSheets'

const m6RuntimeTag = () => ({
  ...Soldier0Anby.formulas.m6_additional_dmg.tag,
  src: 'Soldier0Anby' as const,
  preset: 'preset0' as const,
})

it('renders authored Drive Disc and W-Engine labels without locale requests', () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const [, disc] = trans('disc', 'BranchBladeSong')
  const [, engine] = trans('wengine', 'HellfireGears')
  render(
    <>
      {disc('set4_cond')}
      {engine('cond1')}
    </>
  )
  expect(screen.getByText(/When any squad member applies Freeze/)).toBeTruthy()
  expect(screen.getByText('Equipper off-field')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
})

it('starts both generated locales when a cold team loads, without waiting for either response', async () => {
  const requests = new Map<string, (response: Response) => void>()
  vi.stubGlobal(
    'fetch',
    (url: string) =>
      new Promise<Response>((resolve) => requests.set(url, resolve))
  )
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const loading = loadTeamSheets(['Nicole'], ['HellfireGears'])
  const agent = './assets/locales/en/char_Nicole_gen.json'
  const engine = './assets/locales/en/wengine_HellfireGears_gen.json'
  await waitFor(() =>
    expect([...requests.keys()].sort()).toEqual([agent, engine])
  )
  requests.get(agent)!(Response.json({ name: 'Test agent' }))
  requests.get(engine)!(Response.json({ name: 'Test engine' }))
  await loading
  await waitFor(() => {
    expect(i18n.t('char_Nicole_gen:name')).toBe('Test agent')
    expect(i18n.t('wengine_HellfireGears_gen:name')).toBe('Test engine')
  })
  expect(i18n.t('char_Nicole:coreCond')).toContain('When her enhanced bullets')
  expect(loadTeamSheets(['Nicole'], ['HellfireGears'])).toBeUndefined()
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
