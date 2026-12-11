import { join } from 'node:path'
import {
  formatText,
  writeFileIfChanged,
} from '@genshin-optimizer/common/pipeline'
import type { Tree } from '@nx/devkit'
import { workspaceRoot } from '@nx/devkit'
import { sheetKeys } from '../sheetKeys'

const metaDir = 'libs/zzz/formula/src/meta'

export default async function genIndex(tree: Tree, ...sheetTypes: string[]) {
  for (const type of sheetTypes) await writeSheetIndexes(type)
  await writeMetaIndexes(tree)
}

async function writeSheetIndexes(sheet_type: string) {
  const file_location = `${workspaceRoot}/libs/zzz/formula/src/data/${sheet_type}/index.ts`
  const meta_file_location = join(
    workspaceRoot,
    metaDir,
    sheet_type,
    'index.ts'
  )
  switch (sheet_type) {
    case 'char':
      await writeCharIndex(file_location)
      await writeCharMetaIndex(meta_file_location)
      break
    case 'disc':
      await writeDiscIndex(file_location)
      await writeDiscMetaIndex(meta_file_location)
      break
    case 'wengine':
      await writeWengineIndex(file_location)
      await writeWengineMetaIndex(meta_file_location)
      break
    case 'common':
      await writeCommonMetaIndex(meta_file_location)
      break
  }
}

async function writeCharIndex(path: string) {
  const index = `
// WARNING: Generated file, do not modify
import { type TagMapNodeEntries } from '../util'
${sheetKeys.char
  .map((charKey) => `import ${charKey} from './sheets/${charKey}'`)
  .join('\n')}

const data: TagMapNodeEntries[] = [
  ${sheetKeys.char.join('\n,  ')}
]
export default data.flat()
  `
  writeFileIfChanged(path, await formatText(path, index))
}

async function writeCharMetaIndex(path: string) {
  const index = `
// WARNING: Generated file, do not modify
${sheetKeys.char.map((charKey) => `export * as ${charKey} from './${charKey}'`).join('\n')}
`

  writeFileIfChanged(path, await formatText(path, index))
}

async function writeDiscIndex(path: string) {
  const index = `
// WARNING: Generated file, do not modify
import type { TagMapNodeEntries } from '../util'
${sheetKeys.disc
  .map((setKey) => `import ${setKey} from './sheets/${setKey}'`)
  .join('\n')}

const data: TagMapNodeEntries[] = [
  ${sheetKeys.disc.join('\n,  ')}
]
export default data.flat()

  `
  writeFileIfChanged(path, await formatText(path, index))
}

async function writeDiscMetaIndex(path: string) {
  const index = `
// WARNING: Generated file, do not modify
${sheetKeys.disc.map((setKey) => `export * as ${setKey} from './${setKey}'`).join('\n')}
`

  writeFileIfChanged(path, await formatText(path, index))
}

async function writeWengineIndex(path: string) {
  const index = `
// WARNING: Generated file, do not modify
import type { TagMapNodeEntries } from '../util'
${sheetKeys.wengine
  .map((wKey) => `import ${wKey} from './sheets/${wKey}'`)
  .join('\n')}

const data: TagMapNodeEntries[] = [
  ${sheetKeys.wengine.join(',\n  ')}
]

export default data.flat()

  `
  writeFileIfChanged(path, await formatText(path, index))
}

async function writeWengineMetaIndex(path: string) {
  const index = `
// WARNING: Generated file, do not modify
${sheetKeys.wengine.map((wKey) => `export * as ${wKey} from './${wKey}'`).join('\n')}
`

  writeFileIfChanged(path, await formatText(path, index))
}

async function writeCommonMetaIndex(path: string) {
  const index = `
// WARNING: Generated file, do not modify
${sheetKeys.common.map((sheet) => `export * as ${sheet}Meta from './${sheet}'`).join('\n')}
`
  writeFileIfChanged(path, await formatText(path, index))
}

async function writeMetaIndexes(tree: Tree) {
  const allKeys = Object.values(sheetKeys).flat()

  // Import each sheet's conditionals directly so restoring a team skips formulas and buffs.
  const conditionalImports = Object.entries(sheetKeys)
    .flatMap(([type, keys]) =>
      keys.map(
        (key) =>
          `import { conditionals as ${key} } from './${type}/${key}/conditionals'`
      )
    )
    .join('\n')
  const conditionalIndex = `
// WARNING: Generated file, do not modify
${conditionalImports}

export const conditionals = { ${allKeys.join(', ')} }
`
  const formulaEntries = allKeys
    .map((key) => `  ${key}: ${key}.formulas,`)
    .join('\n')
  const buffEntries = allKeys.map((key) => `  ${key}: ${key}.buffs,`).join('\n')

  const index = `
// WARNING: Generated file, do not modify
export * from './char'
export * from './common'
export { conditionals } from './conditionals'
export * from './disc'
export * from './wengine'

import * as char from './char'
import * as common from './common'
import * as disc from './disc'
import * as wengine from './wengine'

const { ${sheetKeys.char.join(', ')} } = char
const { ${sheetKeys.disc.join(', ')} } = disc
const { ${sheetKeys.wengine.join(', ')} } = wengine
const { ${sheetKeys.common.map((sheet) => `${sheet}Meta: ${sheet}`).join(', ')} } = common

export const formulas = {
${formulaEntries}
} as any

export const buffs = {
${buffEntries}
} as any
`
  tree.write(
    join(metaDir, 'conditionals.ts'),
    await formatText('conditionals.ts', conditionalIndex)
  )
  tree.write(join(metaDir, 'index.ts'), await formatText('index.ts', index))
}
