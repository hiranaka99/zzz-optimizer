import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import * as path from 'node:path'
import { formatText } from '@genshin-optimizer/common/pipeline'
import { objMap } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { Tree } from '@nx/devkit'
import { generateFiles, workspaceRoot } from '@nx/devkit'
import type { CharacterDatum } from '../../char'
import type { GenMapGeneratorSchema } from './schema'

export default async function genMap(
  tree: Tree,
  options: GenMapGeneratorSchema,
  verbose = false
) {
  console.log(options)
  const { map_type } = options
  const file_location = `libs/zzz/stats/src/mappedStats/${map_type}/maps`
  const dest = path.join(tree.root, file_location, `${options.map}.ts`)
  if (existsSync(dest)) {
    verbose &&
      console.warn(
        `Map at ${path.join(
          file_location,
          `${options.map}.ts`
        )} already exists.`
      )
    return
  }
  if (options.map_type === 'char') {
    await generateCharMap(file_location, options.map as CharacterKey)
  } else {
    generateFiles(tree, path.join(__dirname, map_type), file_location, options)
  }
}

// Generate char maps differently so we can have a definitely typed object
async function generateCharMap(file_location: string, charKey: CharacterKey) {
  const { skillParams }: CharacterDatum = JSON.parse(
    readFileSync(
      path.join(
        workspaceRoot,
        `libs/zzz/stats/Data/Characters/${charKey}.json`
      ),
      'utf8'
    )
  )
  const file = `
import * as stats from '../../../../Data/Characters/${charKey}.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['${charKey}']

const dm =
  ${JSON.stringify(
    objMap(skillParams, (param, skillKey) =>
      objMap(
        param,
        (_skillParams, key) => `data_gen.skillParams['${skillKey}']['${key}']`
      )
    )
  )
    // Remove the double quotes inserted by stringify
    .replace(
      /"(data_gen.skillParams\[.*?\]\[.*?\])"/g,
      (_match, contents) => contents
    )} as const

export default dm

  `

  const dest = path.join(file_location, `${charKey}.ts`)
  const formatted = await formatText(dest, file)
  writeFileSync(dest, formatted)
}
