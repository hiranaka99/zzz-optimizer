import {
  allDiscSetKeys,
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSetKey,
  isWengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type BangbooEffect,
  countStunned,
  type GeneratedBuildList,
  getTeamTarget,
  type ICachedDisc,
  isStunnedConditional,
  type TargetHit,
  type Team,
  type TeamConditional,
} from '@genshin-optimizer/zzz/db'
import { hasConditionals } from '@genshin-optimizer/zzz/formula'
import type { TFunction } from 'i18next'

/** Those that are on and still belong to someone in the squad. */
export function activeConditionals(team: Team): TeamConditional[] {
  const members = new Set<string>(
    team.teammates.map(({ characterKey }) => characterKey)
  )
  return getTeamTarget(team).settings.conditionals.filter(
    ({ condValue, src }) => condValue && members.has(src)
  )
}

export const isDiscSheet = (sheet: string) =>
  (allDiscSetKeys as readonly string[]).includes(sheet)

/**
 * What a search takes for granted, grouped by where the player sets it. A
 * teammate's gear counts as Setup, since only the main Agent's gear varies.
 */
export function countConditionals(
  agent: CharacterKey,
  conditionals: readonly TeamConditional[]
) {
  const counts = { stunned: false, setup: 0, wengine: 0, disc: 0 }
  for (const conditional of conditionals) {
    const { sheet, src } = conditional
    if (isStunnedConditional(conditional)) counts.stunned = true
    else if (src === agent && isDiscSheet(sheet)) counts.disc++
    else if (src === agent && isWengineKey(sheet)) counts.wengine++
    else counts.setup++
  }
  return counts
}

/**
 * Whether the enemy is Stunned, or for how many of the hits if they differ
 * @param shared The state of the hits that don't say so themselves
 */
export function stunnedText(
  t: TFunction<'page_optimize'>,
  hits: readonly Pick<TargetHit, 'stunned'>[],
  shared: boolean
) {
  const stunned = countStunned(hits, shared)
  if (stunned && stunned < hits.length)
    return t('assumptions.stunnedForSome', { stunned, total: hits.length })
  return t(stunned ? 'assumptions.stunned' : 'assumptions.notStunned')
}

export const bangbooText = (
  t: TFunction<['page_optimize', 'bangbooNames_gen']>,
  { key, on }: BangbooEffect
) =>
  t(on ? 'assumptions.bangboo' : 'assumptions.bangbooOff', {
    name: t(`bangbooNames_gen:${key}`),
  })

/** The build's 4p set, if its conditional effects were all off in the search. */
export function idleFourPiece(
  agent: CharacterKey,
  discs: readonly (ICachedDisc | undefined)[],
  { conditionals }: GeneratedBuildList
): DiscSetKey | undefined {
  // Older lists don't say what was on.
  if (!conditionals) return undefined
  const counts = new Map<DiscSetKey, number>()
  for (const disc of discs)
    if (disc) counts.set(disc.setKey, (counts.get(disc.setKey) ?? 0) + 1)
  const set = [...counts].find(([, count]) => count >= 4)?.[0]
  if (
    !set ||
    !hasConditionals(set) ||
    conditionals.some(({ sheet, src }) => sheet === set && src === agent)
  )
    return undefined
  return set
}

/** Whether the pieces can complete a 4p set that has conditional effects. */
export const canUseSetConditionals = (
  discsBySlot: Record<(typeof allDiscSlotKeys)[number], ICachedDisc[]>
) =>
  allDiscSetKeys.some(
    (set) =>
      hasConditionals(set) &&
      allDiscSlotKeys.filter((slot) =>
        discsBySlot[slot].some(({ setKey }) => setKey === set)
      ).length >= 4
  )
