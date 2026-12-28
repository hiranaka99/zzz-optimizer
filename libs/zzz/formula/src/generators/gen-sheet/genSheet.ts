import { join } from 'node:path'
import { generateFiles, type Tree } from '@nx/devkit'
import type { GenSheetGeneratorSchema } from './schema'

export default function genSheet(
  tree: Tree,
  options: GenSheetGeneratorSchema,
  verbose = false
) {
  const { sheet_type, sheet } = options
  if (sheet_type !== 'common') {
    const dir = `libs/zzz/formula/src/data/${sheet_type}/sheets`
    const file = `${dir}/${sheet}.ts`
    if (!tree.exists(file))
      generateFiles(tree, join(__dirname, sheet_type), dir, options)
    else if (verbose) console.warn(`Sheet at ${file} already exists.`)
  }

  const dir = 'libs/zzz/formula/src/meta'
  const file = `${dir}/${sheet_type}/${sheet}.ts`
  if (!tree.exists(file))
    generateFiles(tree, join(__dirname, 'meta'), dir, options)
  else if (verbose) console.warn(`Meta at ${file} already exists.`)
}
