import {
  formatAndWriteFiles,
  writeFileIfChanged,
} from '@genshin-optimizer/common/pipeline'
import {
  characterIndexFiles,
  discIndexFiles,
  wengineIndexFiles,
} from '@genshin-optimizer/zzz/dm'
import { workspaceRoot } from '@nx/devkit'
import type { GenStatsExecutorSchema } from './schema'
import { getCharactersData } from './src/characterData'
import { getDiscsData } from './src/discData'
import { getWenginesData } from './src/wengineData'

const proj_path = `${workspaceRoot}/libs/zzz/stats`
const path = `${proj_path}/Data`
const characterDataDump = getCharactersData()
const wengineDataDump = getWenginesData()
const discDataDump = getDiscsData()
const allStat = {
  disc: discDataDump,
  char: characterDataDump,
  wengine: wengineDataDump,
} as const

export type AllStats = typeof allStat

export default async function runExecutor(_options: GenStatsExecutorSchema) {
  console.log('Generating ZZZ stats')
  const files: Record<string, string> = {}
  for (const [filename, data] of Object.entries({
    ...characterIndexFiles,
    ...discIndexFiles,
    ...wengineIndexFiles,
  }))
    files[filename] = JSON.stringify(data)
  for (const [folder, entries] of Object.entries({
    Characters: characterDataDump,
    Wengine: wengineDataDump,
    Discs: discDataDump,
  })) {
    for (const [key, data] of Object.entries(entries))
      files[`${path}/${folder}/${key}.json`] = JSON.stringify(data)
  }
  await formatAndWriteFiles(files)
  writeFileIfChanged(
    `${proj_path}/src/allStat_gen.json`,
    JSON.stringify(allStat, undefined, 2)
  )

  return { success: true }
}
