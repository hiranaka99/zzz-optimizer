import { join } from 'node:path'
import { formatText } from '@genshin-optimizer/common/pipeline'
import { objMap } from '@genshin-optimizer/common/util'
import { generateFiles, readJson, type Tree } from '@nx/devkit'
import type { WengineDatum } from '../../allStats'
import type { CharacterDatum } from '../../char'
import type { GenMapGeneratorSchema } from './schema'

export default async function genMap(
  tree: Tree,
  { map_type, map }: GenMapGeneratorSchema,
  verbose = false
) {
  const dir = `libs/zzz/stats/src/mappedStats/${map_type}/maps`
  const dest = `${dir}/${map}.ts`
  if (tree.exists(dest)) {
    if (verbose) console.warn(`Map at ${dest} already exists.`)
    return
  }

  if (map_type === 'wengine') {
    const { phase } = readJson<WengineDatum>(
      tree,
      `libs/zzz/stats/Data/Wengine/${map}.json`
    )
    generateFiles(tree, join(__dirname, 'wengine'), dir, {
      map,
      params: phase[0].params,
    })
    return
  }

  const { skillParams } = readJson<CharacterDatum>(
    tree,
    `libs/zzz/stats/Data/Characters/${map}.json`
  )
  const file = `
import * as stats from '../../../../Data/Characters/${map}.json'
import type { AllStats } from '../../../allStats'

export const data_gen = stats as unknown as AllStats['char']['${map}']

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

  tree.write(dest, await formatText(dest, file))
}
