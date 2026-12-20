import type { TagRowSxFunc } from '@genshin-optimizer/game-opt/sheet-ui'
import { TagRowSxContext } from '@genshin-optimizer/game-opt/sheet-ui'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { isFormulaSheet, STAT_SHEET } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { useResolvedOptTarget } from './hooks'

/** Inset ring so opt-target rows show on striped `FieldDisplayList` rows. */
export const optTargetRowSx = {
  boxShadow: '0px 0px 0px 2px rgba(0, 200, 0, 0.55) inset',
} as const

// Every dimension of a catalog field shares its sheet and name. Only the
// scope attribute changes when the player chooses a different target.
function getTagRowSx(tag: Tag) {
  const sheet = tag.name ? tag.sheet : STAT_SHEET
  const name = tag.name || tag.q
  if (!name || !isFormulaSheet(sheet)) return undefined
  return { [`[data-opt-target="${sheet}:${name}"] &`]: optTargetRowSx }
}

export function OptTargetTagRowSxProvider({
  children,
}: {
  children: ReactNode
}) {
  const { ref } = useResolvedOptTarget()

  return (
    <TagRowSxContext.Provider value={getTagRowSx as TagRowSxFunc}>
      <div data-opt-target={ref && `${ref.sheet}:${ref.name}`}>{children}</div>
    </TagRowSxContext.Provider>
  )
}
