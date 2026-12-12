import { getTeamFrame0 } from '@genshin-optimizer/zzz/db'
import { useCharacterContext, useTeam } from '@genshin-optimizer/zzz/db-ui'
import { lookupFormulaRef, sameFormula } from '@genshin-optimizer/zzz/formula'
import { useMemo } from 'react'
import { dimReadForDisplay } from '../catalogListing'
import { useCharCatalogRows } from './useCharCatalogRows'
import { useZzzCalcContext } from './useZzzCalcContext'

/** Keep the saved identity, but only offer a search tag for a live dimension. */
export function useResolvedOptTarget() {
  const character = useCharacterContext()
  const team = useTeam(character?.key)
  const raw = team ? getTeamFrame0(team).ref : undefined
  const { rows } = useCharCatalogRows(character?.key, useZzzCalcContext())
  return useMemo(() => {
    const looked = lookupFormulaRef(raw)
    const row =
      looked && rows.find(({ entry }) => sameFormula(entry, looked.ref))
    const live = row && dimReadForDisplay(row, looked.ref.dim, looked.ref)
    return {
      ref: looked?.ref,
      tag: live?.tag,
      entry: looked?.entry,
      calcRead: live?.read,
      dims: row ? [...row.reads.keys()] : [],
    }
  }, [raw, rows])
}
