import { isIn } from '@genshin-optimizer/common/util'
import type { Tree } from '@nx/devkit'
import { sheetKeys, sheetTypes } from '../sheetKeys'
import genIndex from './genIndex'
import genSheet from './genSheet'
import type { GenSheetGeneratorSchema } from './schema'

export default async function genSheetGenerator(
  tree: Tree,
  options: GenSheetGeneratorSchema
) {
  const { sheet_type, sheet } = options
  if (sheet_type === 'common' || !isIn(sheetTypes, sheet_type))
    return console.error('Invalid sheet type')
  if (!isIn(sheetKeys[sheet_type], sheet))
    return console.error(`No ${sheet_type} sheet with key ${sheet}.`)

  genSheet(tree, options, true)
  await genIndex(tree, [sheet_type])
  console.log('Generated sheet and index file.')
}
