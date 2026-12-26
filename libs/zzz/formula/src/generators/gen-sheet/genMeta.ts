import { existsSync } from 'node:fs'
import * as path from 'node:path'
import type { Tree } from '@nx/devkit'
import { generateFiles } from '@nx/devkit'
import type { GenSheetGeneratorSchema } from './schema'

export default async function genMeta(
  tree: Tree,
  options: GenSheetGeneratorSchema,
  verbose = false
) {
  console.log(options)
  const { sheet_type, sheet } = options
  const file_location = 'libs/zzz/formula/src/meta'
  const file = path.join(file_location, sheet_type, `${sheet}.ts`)
  if (existsSync(path.join(tree.root, file))) {
    verbose && console.warn(`Meta at ${file} already exists.`)
    return
  }

  generateFiles(tree, path.join(__dirname, 'meta'), file_location, options)
}
