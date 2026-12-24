import { shallowCompareObj } from '@genshin-optimizer/common/util'
import type { Read, Tag } from '@genshin-optimizer/game-opt/engine'
import {
  FieldDisplayList,
  MultiTagFieldDisplay,
  TagFieldDisplay,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import type { FormulaRef, Tag as ZzzTag } from '@genshin-optimizer/zzz/formula'
import { listingJoinId, sameFormula } from '@genshin-optimizer/zzz/formula'
import { ZCard } from '@genshin-optimizer/zzz/ui/card'
import {
  statHighlightSx,
  statOverlaySx,
} from '@genshin-optimizer/zzz/ui/highlight'
import { ListItem } from '@mui/material'
import { memo, useCallback, useMemo } from 'react'
import type { CatalogJoinedRow } from '../catalogListing'
import { dimReadForDisplay } from '../catalogListing'
import { TagTitle } from '../components/TagTitle'
import { dimLabel } from '../dimLabels'
import {
  useCharCatalogRows,
  useOptCategoryCollapse,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '../hooks'
import { statKeyFromListingTag } from '../listingStatLabels'
import { OptFormulaSections } from '../OptFormulaSections'

export function CharStatsDisplay() {
  const character = useCharacterContext()
  const calc = useZzzCalcContext()
  const collapse = useOptCategoryCollapse()
  const { hits } = useResolvedOptTarget()
  const { statRows, categorySections, otherRows } = useCharCatalogRows(
    character?.key,
    calc
  )

  const renderRow = useCallback(
    (row: CatalogJoinedRow) => (
      <CatalogFieldRow
        key={`${row.entry.sheet}:${row.entry.name}`}
        row={row}
        optRefs={hits.flatMap(({ ref }) =>
          ref && sameFormula(ref, row.entry) ? [ref] : []
        )}
      />
    ),
    [hits]
  )

  return (
    <ZCard>
      <FieldDisplayList sx={{ m: 0 }} bgt="normal">
        <OptFormulaSections
          statRows={statRows}
          otherRows={otherRows}
          categorySections={categorySections}
          collapse={collapse}
          renderRow={renderRow}
        />
      </FieldDisplayList>
    </ZCard>
  )
}

type DisplayedDim = {
  dim: string
  tag: ZzzTag
  read: Read<ZzzTag>
}

type CatalogFieldProps = {
  row: CatalogJoinedRow
  /**
   * The hits of the target that are this formula. The row shows it the way that
   * the target has it, or the first of several hits with the same metric.
   */
  optRefs: FormulaRef[]
}

// Calculators rebuild their listing reads on frame edits. A read's tag and
// accumulator fully specify the query. The values still follow CalcContext.
function sameFields(prev: CatalogFieldProps, next: CatalogFieldProps) {
  if (
    prev.row.entry !== next.row.entry ||
    prev.optRefs.length !== next.optRefs.length ||
    !prev.optRefs.every((ref, i) => shallowCompareObj(ref, next.optRefs[i]))
  )
    return false
  if (prev.row === next.row) return true
  if (prev.row.reads.size !== next.row.reads.size) return false
  for (const [dim, read] of prev.row.reads) {
    const other = next.row.reads.get(dim)
    if (
      !other ||
      read.ex !== other.ex ||
      !shallowCompareObj(read.tag, other.tag)
    )
      return false
  }
  return true
}

const CatalogFieldRow = memo(function CatalogFieldRow({
  row,
  optRefs,
}: CatalogFieldProps) {
  const { entry, reads } = row
  const displayed = useMemo((): DisplayedDim[] => {
    const dims: DisplayedDim[] = []
    for (const dim of reads.keys()) {
      const shown = dimReadForDisplay(
        { entry, reads },
        dim,
        optRefs.find((ref) => ref.dim === dim)
      )
      if (!shown) continue
      dims.push({ dim, ...shown })
    }
    return dims
  }, [entry, reads, optRefs])

  const readByJoinId = useMemo(() => {
    const map = new Map<string, Read<ZzzTag>>()
    for (const dim of displayed) map.set(listingJoinId(dim.tag), dim.read)
    return map
  }, [displayed])

  const getRead = useCallback(
    (tag: Tag) => {
      const key = listingJoinId(tag)
      const read = readByJoinId.get(key)
      if (!read) {
        throw new Error(
          `[zzz-formula-ui] CatalogFieldRow: missing read for ${key}`
        )
      }
      return read
    },
    [readByJoinId]
  )

  const sampleTag = displayed[0]?.tag
  const tagQStatKey = sampleTag ? statKeyFromListingTag(sampleTag) : ''
  const fieldRefs = useMemo(
    () => displayed.map(({ dim, tag }) => ({ label: dimLabel(dim), ref: tag })),
    [displayed]
  )

  const rowSx = useMemo(
    () =>
      tagQStatKey
        ? {
            ...statHighlightSx(tagQStatKey),
            position: 'relative' as const,
            '::after': {
              content: '""',
              position: 'absolute' as const,
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              ...statOverlaySx,
            },
          }
        : undefined,
    [tagQStatKey]
  )

  const field = useMemo(() => {
    if (!sampleTag) return
    const title = <TagTitle tag={sampleTag} />
    return { title, fieldRef: sampleTag, fieldRefs }
  }, [sampleTag, fieldRefs])
  if (!field) return null

  if (displayed.length === 1) {
    const { read } = displayed[0]!
    return (
      <TagFieldDisplay
        field={field}
        calcRead={read}
        showZero
        component={ListItem}
        data-stat={tagQStatKey || undefined}
        rowSx={rowSx}
      />
    )
  }

  return (
    <MultiTagFieldDisplay
      field={field}
      getRead={getRead}
      showZero
      component={ListItem}
      rowSx={rowSx}
      data-stat={tagQStatKey || undefined}
    />
  )
}, sameFields)
