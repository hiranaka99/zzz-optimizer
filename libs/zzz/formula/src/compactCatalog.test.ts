import { compactCatalog, expandCatalog } from './compactCatalog'
import { formulaCatalog } from './meta/formulaCatalog'
import { buildTargetIndex, expandTargetIndex } from './targetIndex'

it('preserves every listing and dimension in a compact catalog', () => {
  const packed = compactCatalog(formulaCatalog)
  const { sheets } = expandTargetIndex(
    JSON.parse(JSON.stringify(buildTargetIndex(packed)))
  )
  expect(expandCatalog({ ...packed, sheets })).toEqual(formulaCatalog)
})
