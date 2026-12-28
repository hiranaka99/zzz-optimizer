import { formatText } from '@genshin-optimizer/common/pipeline'
import type { Tree } from '@nx/devkit'
import { sheetKeys, sheetTypes } from '../sheetKeys'

const root = 'libs/zzz/formula/src'

export default async function genIndex(tree: Tree, types = sheetTypes) {
  async function write(dir: string, source: string) {
    const path = `${root}/${dir}/index.ts`
    const formatted = await formatText(path, source)
    tree.write(path, `// WARNING: Generated file, do not modify\n${formatted}`)
  }

  for (const type of types) {
    const keys = sheetKeys[type]
    if (type !== 'common')
      await write(
        `data/${type}`,
        `import type { TagMapNodeEntries } from '../util'
${keys.map((key) => `import ${key} from './sheets/${key}'`).join('\n')}

const data: TagMapNodeEntries[] = [
  ${keys.join(',\n  ')}
]
export default data.flat()
`
      )

    const suffix = type === 'common' ? 'Meta' : ''
    await write(
      `meta/${type}`,
      keys
        .map((key) => `export * as ${key}${suffix} from './${key}'`)
        .join('\n')
    )
  }

  await write(
    'meta',
    [...sheetTypes]
      .sort()
      .map((type) => `export * from './${type}'`)
      .join('\n')
  )
}
