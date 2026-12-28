import { compactCatalog, expandCatalog } from './compactCatalog'
import { formulaCatalog } from './meta/formulaCatalog'
import { targetIndex } from './meta/targetIndex'
import { buildTargetIndex } from './targetIndex'

it('preserves every listing and dimension in a compact catalog', () => {
  const packed = compactCatalog(formulaCatalog)
  const index = JSON.parse(JSON.stringify(buildTargetIndex(packed)))
  expect(index).toEqual(targetIndex)
  expect(
    expandCatalog({ templates: packed.templates, sheets: index.sheets })
  ).toEqual(formulaCatalog)
})
