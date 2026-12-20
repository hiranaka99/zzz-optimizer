import { compactCatalog, expandCatalog } from './compactCatalog'
import { Anby } from './meta/char'
import { formulaCatalog } from './meta/formulaCatalog'
import { buildTargetIndex, expandTargetIndex } from './targetIndex'

it('preserves every listing and dimension in a compact catalog', () => {
  const packed = compactCatalog(formulaCatalog)
  expect(JSON.stringify(packed).length).toBeLessThan(
    JSON.stringify(formulaCatalog).length / 14
  )
  const { sheets } = expandTargetIndex(
    JSON.parse(JSON.stringify(buildTargetIndex(packed)))
  )
  expect(expandCatalog({ ...packed, sheets })).toEqual(formulaCatalog)
})
it('exposes ability hits through the catalog without duplicate sheet metadata', () => {
  expect(
    formulaCatalog.Anby!.BasicAttackTurboVolt_0.dims.standardDmg.attribute
  ).toBe('physical')
  expect(Anby.formulas).not.toHaveProperty('BasicAttackTurboVolt_0:standardDmg')
})
