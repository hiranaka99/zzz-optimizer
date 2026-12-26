import * as fs from 'node:fs'
import {
  generateIndexFromObj,
  writeFileIfChanged,
} from '@genshin-optimizer/common/pipeline'
import {
  crawlObject,
  layeredAssignment,
  objMap,
} from '@genshin-optimizer/common/util'
import {
  DM2D_PATH,
  getBangbooDetailedJSONData,
  getCharactersDetailedJSONData,
  getDiscsDetailedJSONData,
  getWengineDetailedJSONData,
} from '@genshin-optimizer/zzz/dm'
import { workspaceRoot } from '@nx/devkit'
import type { GenAssetsExecutorSchema } from './schema'

const DEST_PROJ_PATH = `${workspaceRoot}/libs/zzz/assets/src` as const

// Interknot icons whose id doesn't follow the character icon id.
// Source: PartnerInfo.InterKnotIcon in the character data.
const interknotOverrides: Record<string, string> = {
  '1611': '69', // Claret
  '1601': '1603', // Sunbringer
}

/** The game's file name for every image, by its path in `gen` */
const imageFiles = () => ({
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

export default async function runExecutor(
  options: GenAssetsExecutorSchema
): Promise<{ success: boolean }> {
  const images = imageFiles()
  function copyFile(src: string, dest: string) {
    if (!fs.existsSync(src)) {
      console.warn('Cannot find file', src)
      return
    }
    writeFileIfChanged(dest, fs.readFileSync(src))
  }

  // Dump out the asset List.
  // Best effort and since most of the time we don't use this
  console.log(options)
  if (options.fetchAssets === 'local' && fs.existsSync(DM2D_PATH)) {
    console.log('Copying files')
    crawlObject(
      images,
      [],
      (s) => typeof s === 'string' || Array.isArray(s),
      (filePath: string | string[], keys) => {
        const fileName = keys.slice(-1)[0]
        const folderPath = keys.slice(0, -1).join('/')
        if (typeof filePath === 'string') {
          copyFile(
            `${DM2D_PATH}/${filePath.toLocaleLowerCase()}`,
            `${DEST_PROJ_PATH}/gen/${folderPath}/${fileName}.png`
          )
        } else {
          filePath.forEach((fp, index) =>
            copyFile(
              `${DM2D_PATH}/${fp.toLocaleLowerCase()}`,
              `${DEST_PROJ_PATH}/gen/${folderPath}/${fileName}_${index}.png`
            )
          )
        }
      }
    )
  } else {
    console.log('No assets will be copied.')
  }
  console.log('Generating index')
  // Extract just the filename for the index files
  const indexData = {}
  crawlObject(
    images,
    [],
    (s) => typeof s === 'string' || Array.isArray(s),
    (filePath: string | string[], keys) => {
      const fileName = keys.slice(-1)[0]
      if (keys[0] === 'chars') {
        // Keep the source folders by Agent, but let each route import only
        // the kind of artwork it uses.
        const [, key, kind] = keys
        layeredAssignment(indexData, ['chars', kind, key], `../${key}/${kind}`)
      } else if (typeof filePath === 'string') {
        layeredAssignment(indexData, keys, fileName)
      } else {
        filePath.forEach((_, index) => {
          const newKeys = [...keys]
          newKeys[newKeys.length - 1] = `${
            newKeys[newKeys.length - 1]
          }_${index}`
          layeredAssignment(indexData, newKeys, `${fileName}_${index}`)
        })
      }
    }
  )
  await generateIndexFromObj(indexData, `${DEST_PROJ_PATH}/gen`)
  return { success: true }
}
