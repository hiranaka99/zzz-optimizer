import { dumpFile } from '@genshin-optimizer/common/pipeline'
import { objMap } from '@genshin-optimizer/common/util'
import {
  type BangbooData,
  getBangbooDetailedJSONData,
} from '@genshin-optimizer/zzz/dm'
import { processText } from './util'

const skill = (levels: BangbooData['activeSkill']) => ({
  name: levels[0].name,
  descs: levels.map(({ desc }) => processText(desc)),
})

export function dumpBangboos(fileDir: string) {
  const bangboos = getBangbooDetailedJSONData()
  for (const [key, data] of Object.entries(bangboos))
    dumpFile(`${fileDir}/bangboo_${key}_gen.json`, {
      name: data.name,
      desc: processText(data.desc),
      activeSkill: skill(data.activeSkill),
      additionalAbility: skill(data.additionalAbility),
    })
  dumpFile(
    `${fileDir}/bangbooNames_gen.json`,
    objMap(bangboos, ({ name }) => name)
  )
}
