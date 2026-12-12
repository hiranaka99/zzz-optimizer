import { dumpFile } from '@genshin-optimizer/common/pipeline'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { getDiscsDetailedJSONData } from '@genshin-optimizer/zzz/dm'
import { processText } from './util'
export function dumpDiscs(fileDir: string) {
  const discNames = {} as Record<DiscSetKey, string>

  Object.entries(getDiscsDetailedJSONData()).forEach(([setKey, discData]) => {
    discNames[setKey] = discData.name

    dumpFile(`${fileDir}/disc_${setKey}_gen.json`, {
      name: discData.name,
      desc2: processText(discData.desc2),
      desc4: processText(discData.desc4),
      story: processText(discData.story),
    })
  })
  dumpFile(`${fileDir}/discNames_gen.json`, discNames)
}
