import {
  formatAndWriteFiles,
  writeFileIfChanged,
} from '@genshin-optimizer/common/pipeline'
import { objMap, transposeArray } from '@genshin-optimizer/common/util'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import {
  getCharacterIndexFiles,
  getCharactersDetailedJSONData,
  getDiscIndexFiles,
  getWengineIndexFiles,
} from '@genshin-optimizer/zzz/dm'
import { workspaceRoot } from '@nx/devkit'
import type { GenStatsExecutorSchema } from './schema'
import { getBangboosData } from './src/bangbooData'
import { getCharactersData } from './src/characterData'
import { getDiscsData } from './src/discData'
import { getEnemyTable, serializeEnemyTable } from './src/enemyData'
import { extractRecommendedDiscs } from './src/recommendedDiscs'
import { getWenginesData } from './src/wengineData'

const proj_path = `${workspaceRoot}/libs/zzz/stats`
const path = `${proj_path}/Data`
function getAllStats() {
  return {
    disc: getDiscsData(),
    char: getCharactersData(),
    wengine: getWenginesData(),
    bangboo: getBangboosData(),
  } as const
}

// Keep Data/Wengine and Data/Bangboo in source order for auditing. Runtime maps
// look up a parameter first, then index it by the one-based phase or level.
const paramRows = (levels: { params: number[] }[]) =>
  transposeArray(levels.map(({ params }) => params)).map((row) => [-1, ...row])

function runtimeWengines(data: ReturnType<typeof getWenginesData>) {
  return objMap(data, ({ phase, ...stats }) => ({
    ...stats,
    phaseParams: paramRows(phase),
  }))
}

function runtimeBangboos(data: ReturnType<typeof getBangboosData>) {
  return objMap(data, ({ activeSkill, additionalAbility, ...stats }) => ({
    ...stats,
    activeSkillParams: paramRows(activeSkill),
    additionalAbilityParams: paramRows(additionalAbility),
  }))
}

export type AllStats = Omit<
  ReturnType<typeof getAllStats>,
  'wengine' | 'bangboo'
> & {
  wengine: ReturnType<typeof runtimeWengines>
  bangboo: ReturnType<typeof runtimeBangboos>
}

export default async function runExecutor(_options: GenStatsExecutorSchema) {
  console.log('Generating ZZZ stats')
  const allStat = getAllStats()
  const files: Record<string, string> = {}
  for (const [filename, data] of Object.entries({
    ...getCharacterIndexFiles(),
    ...getDiscIndexFiles(),
    ...getWengineIndexFiles(),
  }))
    files[filename] = JSON.stringify(data)
  for (const [folder, entries] of Object.entries({
    Characters: allStat.char,
    Wengine: allStat.wengine,
    Discs: allStat.disc,
    Bangboo: allStat.bangboo,
  })) {
    for (const [key, data] of Object.entries(entries))
      files[`${path}/${folder}/${key}.json`] = JSON.stringify(data)
  }
  await formatAndWriteFiles(files)
  // Only these team formulas use parameters before the Agent's sheet loads.
  const team = objMap(
    {
      Aria: allStat.char.Aria,
      Burnice: allStat.char.Burnice,
      Jane: allStat.char.Jane,
      Kafka: allStat.char.Kafka,
      Phoenix: allStat.char.Phoenix,
      Promeia: allStat.char.Promeia,
      Remielle: allStat.char.Remielle,
      Rina: allStat.char.Rina,
      Roxy: allStat.char.Roxy,
      Sunna: allStat.char.Sunna,
    },
    ({ coreParams, abilityParams, mindscapeParams }) => ({
      coreParams,
      abilityParams,
      mindscapeParams,
    })
  )
  const potential = objMap(
    allStat.char,
    ({ potentialParams }) => potentialParams
  )
  writeFileIfChanged(
    `${proj_path}/src/sharedParams_gen.json`,
    JSON.stringify({ team, potential }, undefined, 2)
  )
  // Use the canonical key order already shipped with the roster.
  const characterMeta = allCharacterKeys.map((key) => {
    const { id, rarity, attribute, specialty, faction } = allStat.char[key]
    return [id, rarity, attribute, specialty, faction]
  })
  writeFileIfChanged(
    `${proj_path}/src/characterMeta_gen.json`,
    JSON.stringify({ rows: characterMeta }, undefined, 2)
  )
  writeFileIfChanged(
    `${proj_path}/src/recommendedDiscs_gen.json`,
    JSON.stringify(
      objMap(getCharactersDetailedJSONData(), ({ fairyRecommend }, key) =>
        extractRecommendedDiscs(key, fairyRecommend)
      ),
      undefined,
      2
    )
  )
  writeFileIfChanged(
    `${proj_path}/src/allStat_gen.json`,
    JSON.stringify({ disc: allStat.disc, char: allStat.char }, undefined, 2)
  )
  writeFileIfChanged(
    `${proj_path}/src/wengineStat_gen.json`,
    JSON.stringify({ wengine: runtimeWengines(allStat.wengine) }, undefined, 2)
  )
  writeFileIfChanged(
    `${proj_path}/src/bangbooStat_gen.json`,
    JSON.stringify({ bangboo: runtimeBangboos(allStat.bangboo) }, undefined, 2)
  )
  const { table, leftOut } = getEnemyTable()
  writeFileIfChanged(
    `${proj_path}/src/enemies_gen.json`,
    serializeEnemyTable(table)
  )
  for (const { name, monsterId, variantId, reason } of leftOut)
    console.log(`Left out ${name} (${monsterId}, ${variantId}): ${reason}`)

  return { success: true }
}
