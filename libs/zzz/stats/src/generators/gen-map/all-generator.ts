import { allCharacterKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import type { Tree } from '@nx/devkit'
import genMap from './genMap'
export default async function genMapGenerator(tree: Tree) {
  for (const map of allCharacterKeys)
    await genMap(tree, { map_type: 'char', map })
  for (const map of allWengineKeys)
    await genMap(tree, { map_type: 'wengine', map })
}
