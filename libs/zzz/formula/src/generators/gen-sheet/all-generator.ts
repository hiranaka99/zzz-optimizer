import type { Tree } from '@nx/devkit'
import { sheetKeys } from '../sheetKeys'
import genIndex from './genIndex'
import genSheet from './genSheet'

export default async function genSheetGenerator(tree: Tree) {
  for (const [sheet_type, keys] of Object.entries(sheetKeys))
    for (const sheet of keys) genSheet(tree, { sheet_type, sheet })

  await genIndex(tree)
}
