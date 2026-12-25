import { dumpFile } from '@genshin-optimizer/common/pipeline'
import { objMap } from '@genshin-optimizer/common/util'
import type {
  BangbooKey,
  CharacterKey,
  DiscSetKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  getBangbooDetailedJSONData,
  getCharactersDetailedJSONData,
  getDiscsDetailedJSONData,
  getWengineDetailedJSONData,
} from '@genshin-optimizer/zzz/dm'
import type { PromiseExecutor } from '@nx/devkit'
import { workspaceRoot } from '@nx/devkit'
import type { GenAssetsDataExecutorSchema } from './schema'

export type AssetData = {
  discs: Record<
    DiscSetKey,
    {
      circle: string
      cd_s: string
      cd_a: string
      cd_b: string
    }
  >
  chars: Record<
    CharacterKey,
    {
      full: string
      circle: string
      select: string
      interknot: string
    }
  >
  wengines: Record<
    WengineKey,
    {
      icon: string
      big: string
    }
  >
  bangboos: Record<BangbooKey, { icon: string }>
}

// Interknot icons whose id doesn't follow the character icon id.
// Source: PartnerInfo.InterKnotIcon in the character data.
const interknotOverrides: Record<string, string> = {
  '1611': '69', // Claret
  '1601': '1603', // Sunbringer
}

const runExecutor: PromiseExecutor<GenAssetsDataExecutorSchema> = async (
  options
) => {
  console.log('Executor ran for GenAssetsData', options)
  const assetData: AssetData = {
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
  } as const

  // Dump out the asset List.
  dumpFile(
    `${workspaceRoot}/libs/zzz/assets-data/src/AssetsData_gen.json`,
    assetData
  )

  return {
    success: true,
  }
}

export default runExecutor
