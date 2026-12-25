import type {
  BuildEquipPlan,
  BuildSearch,
  SavedBuild,
} from '@genshin-optimizer/zzz/db'
import type { TFunction } from 'i18next'
import { hitSeparator } from '../OptTargetRow/OptSelector'

type T = TFunction<'page_optimize'>

export const savedTime = (t: T, date: number) =>
  date ? new Date(date).toLocaleString() : t('unknownTime')

export const slotNames = (t: T, slots: BuildEquipPlan['kept']) =>
  slots
    .map((slot) =>
      slot === 'wengine' ? t('wengine') : t('discSlot', { slot })
    )
    .join(', ')

export const maxBuildNameLength = 100

/**
 * Names a build after the target of its search: its name or its hit. Several
 * hits without a name go by the first one, as the label of all would be too long.
 * @returns undefined for an old search that didn't save its target
 */
export function targetBuildName(
  t: T,
  search: BuildSearch,
  /** The name of the Agent whose target it was, if not the build's own Agent */
  agent?: string
): string | undefined {
  const whose = agent ? `${agent}${agentSeparator}` : ''
  const name = targetNameInText(t, search, whose.length)
  return name && whose + name
}

/** Between an Agent and their target */
export const agentSeparator = ' · '

function targetNameInText(
  t: T,
  { targetName, targetLabel, hits }: BuildSearch,
  /** Room to leave before it */
  room: number
): string | undefined {
  if (targetName || !hits) return targetName ?? targetLabel
  const labels = targetLabel?.split(hitSeparator)
  if (labels?.length !== hits.length) return t('hits', { count: hits.length })
  const more = ` ${t('moreHits', { count: hits.length - 1 })}`
  // Leaves room for the number that a name in use gets
  return shorten(labels[0], maxBuildNameLength - 10 - room - more.length) + more
}

/** The name within its limit, with a number if another build already has it. */
export function freeBuildName(name: string, used: readonly string[]) {
  let free = shorten(name, maxBuildNameLength)
  for (let i = 2; used.includes(free); i++) {
    const number = ` (${i})`
    free = shorten(name, maxBuildNameLength - number.length) + number
  }
  return free
}

const shorten = (text: string, length: number) =>
  text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text

/** The date tells Before copies apart, also in the names of buttons. */
export const savedBuildName = (
  t: T,
  { name, automatic, savedDate }: SavedBuild
) =>
  automatic
    ? t('savedCopy', { date: savedTime(t, savedDate) })
    : name || t('unnamedBuild')
