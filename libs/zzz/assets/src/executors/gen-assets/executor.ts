import * as fs from 'node:fs'
import {
  generateIndexFromObj,
  writeFileIfChanged,
} from '@genshin-optimizer/common/pipeline'
import { objMap } from '@genshin-optimizer/common/util'
import {
  DM2D_PATH,
  getBangbooDetailedJSONData,
  getCharactersDetailedJSONData,
  getDiscsDetailedJSONData,
  getWengineDetailedJSONData,
} from '@genshin-optimizer/zzz/dm'
import { workspaceRoot } from '@nx/devkit'
import type { GenAssetsExecutorSchema } from './schema'

const destination = `${workspaceRoot}/libs/zzz/assets/src/gen`
type ImageGroup = Record<string, Record<string, string>>

// Interknot icons whose id doesn't follow the character icon id.
// Source: PartnerInfo.InterKnotIcon in the character data.
const interknotOverrides: Record<string, string> = {
  '1611': '69', // Claret
  '1601': '1603', // Sunbringer
}

/** The game's file name for every image, by its path in `gen` */
const imageFiles = (): Record<string, ImageGroup> => ({
  discs: objMap(getDiscsDetailedJSONData(), ({ icon }) => {
    const strKey = icon.match(/Suit([^/]+)\.png/)?.[1]
    if (!strKey) throw Error(`Failed to parse disc icon name: ${icon}`)
    return {
      circle: `Suit${strKey}.png`,
      cd_s: `ItemSuit${strKey}_S.png`,
      cd_a: `ItemSuit${strKey}_A.png`,
      cd_b: `ItemSuit${strKey}_B.png`,
    }
  }),
  chars: objMap(getCharactersDetailedJSONData(), ({ icon }) => {
    const strKey = icon.match(/\d+$/)?.[0]
    if (!strKey) throw Error(`Failed to parse character icon name: ${icon}`)
    const interknot =
      interknotOverrides[strKey] ??
      (strKey.length <= 2 ? `00${strKey}` : strKey)
    return {
      full: `IconRole${strKey}.png`,
      circle: `IconRoleCircle${strKey}.png`,
      select: `IconRoleSelect${strKey}.png`,
      interknot: `IconInterKnotRole${interknot}.png`,
    }
  }),
  wengines: objMap(getWengineDetailedJSONData(), ({ icon }) => {
    const strKey = icon.match(/([^/]+)\.png/)?.[1]
    if (!strKey) throw Error(`Failed to parse wengine icon name: ${icon}`)
    return {
      icon: `${strKey}.png`,
      big: `${strKey}Big.png`,
    }
  }),
  bangboos: objMap(getBangbooDetailedJSONData(), ({ icon }) => {
    const file = icon.match(/[^/]+\.png$/)?.[0]
    if (!file) throw Error(`Failed to parse Bangboo icon name: ${icon}`)
    return { icon: file }
  }),
})

export default async function runExecutor({
  fetchAssets,
}: GenAssetsExecutorSchema) {
  const copy = fetchAssets === 'local' && fs.existsSync(DM2D_PATH)
  if (!copy) console.log('No assets will be copied.')

  const indexes = objMap(imageFiles(), (items, group) => {
    const index: ImageGroup = {}
    for (const [key, images] of Object.entries(items)) {
      for (const [kind, file] of Object.entries(images)) {
        if (copy) {
          const source = `${DM2D_PATH}/${file.toLocaleLowerCase()}`
          if (fs.existsSync(source))
            writeFileIfChanged(
              `${destination}/${group}/${key}/${kind}.png`,
              fs.readFileSync(source)
            )
          else console.warn('Cannot find file', source)
        }

        // Store art by Agent, but let each route import only the kind it uses.
        if (group === 'chars') (index[kind] ??= {})[key] = `../${key}/${kind}`
        else (index[key] ??= {})[kind] = kind
      }
    }
    return index
  })
  await generateIndexFromObj(indexes, destination)
  return { success: true }
}
