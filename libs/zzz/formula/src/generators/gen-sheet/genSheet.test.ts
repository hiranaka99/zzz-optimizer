import { createTree } from '@nx/devkit/testing'
import { sheetKeys } from '../sheetKeys'
import genSheet from './genSheet'

it('preserves pending edits when generating the same sheet twice in one Nx run', () => {
  const tree = createTree()
  const sheet = sheetKeys.char[0]
  const data = `libs/zzz/formula/src/data/char/sheets/${sheet}.ts`
  const meta = `libs/zzz/formula/src/meta/char/${sheet}.ts`

  tree.write(data, 'edited formula')
  genSheet(tree, { sheet_type: 'char', sheet })
  expect(tree.read(data, 'utf8')).toBe('edited formula')
  expect(tree.exists(meta)).toBe(true)

  tree.write(meta, 'edited metadata')
  genSheet(tree, { sheet_type: 'char', sheet })
  expect(tree.read(meta, 'utf8')).toBe('edited metadata')
})
