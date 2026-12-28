import {
  allBangbooKeys,
  allCharacterKeys,
  allDiscSetKeys,
  allWengineKeys,
} from '@genshin-optimizer/zzz/consts'
import { commonSheets } from '../data/util/listing'

export const sheetKeys = {
  char: allCharacterKeys,
  disc: allDiscSetKeys,
  wengine: allWengineKeys,
  bangboo: allBangbooKeys,
  common: commonSheets,
}

export const sheetTypes = Object.keys(sheetKeys) as (keyof typeof sheetKeys)[]
