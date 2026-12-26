import { writeFileSync } from 'node:fs'
import { formatText } from '@genshin-optimizer/common/pipeline'
import { allDiscSetKeys } from '@genshin-optimizer/zzz/consts'
import { workspaceRoot } from '@nx/devkit'

export default async function genDiscIndex() {
  const path = `${workspaceRoot}/libs/zzz/formula-ui/src/disc/sheets/index.ts`
  const index = `
// WARNING: Generated file, do not modify
import type { UISheet } from '@genshin-optimizer/game-opt/sheet-ui'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
${allDiscSetKeys
  .map((setKey) => `import ${setKey} from './${setKey}'`)
  .join('\n')}

export const discUiSheets: Record<DiscSetKey, UISheet<'2' | '4'>> = {
  ${allDiscSetKeys.join('\n,  ')}
}
  `
  const formatted = await formatText('index.ts', index)
  writeFileSync(path, formatted)
}
