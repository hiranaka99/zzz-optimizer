import {
  fetchJsonFromUrl,
  formatAndWriteFiles,
} from '@genshin-optimizer/common/pipeline'
import { objKeyValMap, objMap } from '@genshin-optimizer/common/util'
import { HAKUSHIN_PATH } from '../../consts'
import { DEBUG } from './debug'

const URL_BASE = 'https://static.nanoka.cc/zzz/'
const VERSION = '3.4'

function convertHakushinIndex(obj: object) {
  // Convert 2-layer nested objects, except language object for equipment
  obj = objMap(obj, (v) =>
    objMap(v as object, (v, k) =>
      ['en', 'ko', 'ja', 'zh'].includes(k) ? v : convertSnakeToPascal(v)
    )
  )
  // Convert language keys for 1-layer nested objects
  return objMap(obj, (nestedObj: object) =>
    objKeyValMap(Object.entries<string, unknown>(nestedObj), ([k, v]) => [
      snakeKeyToPascal(k, false),
      v,
    ])
  )
}
// Convert snake_case to PascalCase to avoid converting all the types
function convertSnakeToPascal(objOrVal: unknown): unknown {
  if (typeof objOrVal !== 'object' || objOrVal == null) return objOrVal
  if (Array.isArray(objOrVal)) {
    return objOrVal.map((v) => convertSnakeToPascal(v))
  }
  return objKeyValMap(
    Object.entries<string, unknown>(objOrVal),
    ([k, v]) =>
      [snakeKeyToPascal(k), convertSnakeToPascal(v)] as [string, unknown]
  )
}
function snakeKeyToPascal(key: string, convertEveryString = true) {
  switch (key) {
    case 'level_exp':
      return 'LevelEXP'
    case 'en':
    case 'ko':
    case 'ja':
      return key.toUpperCase()
    case 'zh':
      return 'CHS'
    default:
      if (convertEveryString) {
        return (
          key[0].toUpperCase() +
          key
            .slice(1)
            .replace(/_([a-z])/g, (_match: string, char: string) =>
              char.toUpperCase()
            )
        )
      } else return key
  }
}

const categories = [
  'character',
  'weapon',
  'bangboo',
  'equipment', // discs
  'monster', // enemies
] as const
type Category = (typeof categories)[number]
export async function getDataFromHakushin() {
  const files: Record<string, string> = {}
  await Promise.all([
    ...categories.map((category) => getCategoryData(category, files)),
    getItemData('noun.json', files),
  ])
  await formatAndWriteFiles(files)
}
const BATCH_SIZE = 10
async function getCategoryData(
  category: Category,
  files: Record<string, string>
) {
  const indexData = (await fetchJsonFromUrl(
    `${URL_BASE + VERSION}/${category}.json`,
    DEBUG
  )) as Record<string, unknown>
  files[`${HAKUSHIN_PATH}/${category}.json`] = JSON.stringify(
    convertHakushinIndex(indexData)
  )
  const ids = Object.keys(indexData)
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    await Promise.all(
      ids
        .slice(i, i + BATCH_SIZE)
        .map((id) => getItemData(`${category}/${id}.json`, files))
    )
  }
}
async function getItemData(filename: string, files: Record<string, string>) {
  const data = await fetchJsonFromUrl(`${URL_BASE + VERSION}/en/${filename}`)
  files[`${HAKUSHIN_PATH}/${filename}`] = JSON.stringify(
    convertSnakeToPascal(data)
  )
}
