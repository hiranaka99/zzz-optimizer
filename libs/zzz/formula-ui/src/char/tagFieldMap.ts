import type { Tag } from '@genshin-optimizer/zzz/formula'
import { stripCalcContextTag } from '@genshin-optimizer/zzz/formula'
import { sheetRevision } from '../teamSheets'
import { buildTagFieldMaps } from './buildTagFieldMaps'

let tagFieldMaps: ReturnType<typeof buildTagFieldMaps> | undefined

let revision = -1
function ensureTagFieldMaps() {
  if (!tagFieldMaps || revision !== sheetRevision) {
    tagFieldMaps = buildTagFieldMaps()
    revision = sheetRevision
  }
  return tagFieldMaps
}

export function tagFieldSubset(tag: Tag) {
  return ensureTagFieldMaps().tagFieldMap.subset(stripCalcContextTag(tag))
}

export function getCondMap() {
  return ensureTagFieldMaps().condMap
}
