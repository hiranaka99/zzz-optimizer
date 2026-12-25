import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import { isSkillKey } from '@genshin-optimizer/zzz/consts'
import type { FormulaRef } from '@genshin-optimizer/zzz/db'
import {
  isDamageRef,
  recommendedTarget,
  sameFormula,
} from '@genshin-optimizer/zzz/formula'
import {
  AriaAbloomStatus,
  OrdinaryLuminizeStatus,
  refFromJoinedRow,
  useCharCatalogRows,
  useEquippedValue,
  useSetupOwner,
  useTargetOptionLabel,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { Box, Select, Typography } from '@mui/material'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type SearchableItem,
  SearchableList,
  SearchableOption,
  useSearchQuery,
} from '../SearchableList'

/** Heads the list, above the categories of the catalog */
const RECOMMENDED = 'recommended'

const targetListSx = {
  maxHeight: '40dvh',
  '& [role="option"]': {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 1,
    '&[data-active]': { bgcolor: 'action.selected' },
    '& > [id$="-label"]': {
      display: 'flex',
      alignItems: 'center',
      gap: 1,
      flex: '1 1 0',
      minWidth: 0,
      typography: 'body2',
    },
    '& > [id$="-reason"]': {
      flexBasis: '100%',
      typography: 'body2',
      color: 'text.secondary',
    },
    '& > [id$="-value"]': {
      flexShrink: 0,
      typography: 'body2',
      color: 'text.secondary',
      fontVariantNumeric: 'tabular-nums',
    },
    '& small': {
      display: 'block',
      typography: 'caption',
      color: 'text.secondary',
    },
  },
} as const

export function TargetPicker({
  currentRef,
  damageOnly = false,
  onSelect,
}: {
  currentRef?: FormulaRef
  /** Lists only what several hits can add up. */
  damageOnly?: boolean
  onSelect: (ref: FormulaRef) => void
}) {
  const { t } = useTranslation(['page_optimize', 'sheet'])
  const key = useSetupOwner()!
  const calc = useZzzCalcContext()
  const allRows = useCharCatalogRows(key, calc)
  const catalog = useMemo(
    () => (damageOnly ? damageRows(allRows) : allRows),
    [damageOnly, allRows]
  )
  const labelFor = useTargetOptionLabel(key, calc)
  const equippedValue = useEquippedValue()
  const [category, setCategory] = useState('')
  const groups = useMemo(
    () =>
      [
        ...catalog.categorySections,
        { category: 'other', rows: catalog.otherRows },
        { category: 'stats', rows: catalog.statRows },
      ].filter((group) => group.rows.length),
    [catalog]
  )
  const group = groups.find((group) => group.category === category)
  const options = useMemo(() => {
    const recommended = recommendedTarget(key)
    function toOption(
      row: (typeof catalog.rows)[number],
      dim: string | undefined,
      category: string,
      reason?: string
    ) {
      const ref = refFromJoinedRow(row, dim)
      const read = ref && row.reads.get(ref.dim)
      if (!read) return []
      const value = valueString(
        equippedValue(read) ?? 0,
        getUnitStr(read.tag.q ?? '')
      )
      return [
        {
          ref,
          category,
          label: labelFor(ref, read.tag.attribute),
          // Most values are DMG, so name the others
          value:
            ref.dim === 'dazeBuildup' || ref.dim === 'anomBuildup'
              ? `${value} ${t(`metric.${ref.dim}`)}`
              : value,
          reason,
        },
      ]
    }
    const pinned =
      !group &&
      catalog.rows.find(
        ({ entry, reads }) =>
          sameFormula(entry, recommended) && reads.has(recommended.dim)
      )
    return [
      // Also stays in its own category
      ...(pinned
        ? toOption(
            pinned,
            recommended.dim,
            RECOMMENDED,
            t(`recommendedReason.${key}`)
          )
        : []),
      ...(group ? [group] : groups).flatMap(({ category, rows }) =>
        rows.flatMap((row) => {
          // Keep the metric of the current or recommended target. Otherwise
          // lead with a metric this hit has. Some moves only deal Daze.
          const known = [currentRef, recommended].find(
            (ref) => sameFormula(row.entry, ref) && row.reads.has(ref!.dim)
          )
          const live = [...row.reads].find(([, read]) => equippedValue(read))
          return toOption(row, known?.dim ?? live?.[0], category)
        })
      ),
    ]
  }, [catalog, key, group, groups, currentRef, labelFor, equippedValue, t])

  const categoryLabel = useCallback(
    (category: string) => {
      if (category === RECOMMENDED) return t('recommendedTarget')
      if (category === 'stats') return t('targetStats')
      if (category === 'other') return t('targetOther')
      if (isSkillKey(category)) return t(`sheet:skills.${category}`)
      if (category === 'core') return t('targetCore')
      if (category === 'potential') return t('targetPotential')
      return t('targetMindscape', { number: category.slice(1) })
    },
    [t]
  )

  const list = useRef<HTMLDivElement>(null)
  const searchState = useSearchQuery()
  const { search, terms } = searchState
  const [index, setIndex] = useState<{
    options: typeof options
    labels: string[]
  }>()
  // Authored titles can contain live, translated React elements. Read their
  // text only when a search first needs it, while all options are present.
  const labels = index?.options === options ? index.labels : undefined
  const needsIndex = !!search && !labels
  useEffect(() => {
    if (!needsIndex || !list.current) return
    setIndex({
      options,
      labels: Array.from(
        list.current.querySelectorAll('[role="option"]'),
        (node, i) =>
          `${categoryLabel(options[i].category)} ${node.firstElementChild?.textContent}`.toLocaleLowerCase()
      ),
    })
  }, [needsIndex, options, categoryLabel])
  const matches = useMemo(() => {
    if (!search || !labels) return options
    return options.filter(
      ({ category }, i) =>
        // Its own category already has a match
        category !== RECOMMENDED &&
        terms.every((term) => labels[i].includes(term))
    )
  }, [labels, options, search, terms])
  const selected = useMemo(
    () =>
      matches.findIndex(
        ({ ref, category }) =>
          sameFormula(currentRef, ref) &&
          // Enter must not replace a chosen metric with the recommended one
          (category !== RECOMMENDED || currentRef?.dim === ref.dim)
      ),
    [currentRef, matches]
  )
  // Matches keep the order of their groups
  const sections = useMemo(() => {
    const grouped: {
      id: string
      title: string
      items: SearchableItem<(typeof options)[number]>[]
    }[] = []
    matches.forEach((option, i) => {
      const item: SearchableItem<(typeof options)[number]> = {
        key: `${option.category}-${option.ref.sheet}:${option.ref.name}`,
        value: option,
        selected: selected === i,
      }
      const last = grouped[grouped.length - 1]
      if (last?.id === option.category) last.items.push(item)
      else
        grouped.push({
          id: option.category,
          title: categoryLabel(option.category),
          items: [item],
        })
    })
    return grouped
  }, [matches, selected, categoryLabel])

  return (
    <SearchableList
      search={searchState}
      sections={sections}
      listRef={list}
      pending={needsIndex}
      defaultActive="selected"
      resetCursorKey={group?.category ?? ''}
      searchLabel={t('searchTargets')}
      clearSearchLabel={t('clearTargetSearch')}
      listLabel={t('target')}
      beforeSearch={
        <Select
          native
          size="small"
          inputProps={{ 'aria-label': t('targetCategory') }}
          value={group?.category ?? ''}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">{t('allTargetCategories')}</option>
          {groups.map(({ category }) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </Select>
      }
      status={
        <>
          {!matches.length && (
            <Typography role="status" sx={{ p: 1 }}>
              {t('noMatchingTargets')}
            </Typography>
          )}
          {(key === 'Remielle' || key === 'Aria') && (
            <Box sx={{ py: 1, typography: 'body2' }}>
              {key === 'Aria' ? (
                <AriaAbloomStatus />
              ) : (
                <OrdinaryLuminizeStatus />
              )}
            </Box>
          )}
        </>
      }
      listSx={targetListSx}
      onChoose={(option) => onSelect(option.ref)}
      renderItem={({ item: option, id, active, selected }) => (
        <TargetOption
          id={id}
          option={option}
          selected={selected}
          active={active}
          choose={onSelect}
        />
      )}
    />
  )
}

type CatalogRows = ReturnType<typeof useCharCatalogRows>

/** Without the metrics that aren't DMG, and without rows that have no other. */
function damageRows(catalog: CatalogRows): CatalogRows {
  const only = (rows: CatalogRows['rows']) =>
    rows.flatMap((row) => {
      const { sheet } = row.entry
      const reads = new Map(
        [...row.reads].filter(([dim]) => isDamageRef({ sheet, dim }))
      )
      return reads.size ? [{ ...row, reads }] : []
    })
  return {
    ...catalog,
    rows: only(catalog.rows),
    statRows: only(catalog.statRows),
    otherRows: only(catalog.otherRows),
    categorySections: catalog.categorySections.map(({ category, rows }) => ({
      category,
      rows: only(rows),
    })),
  }
}

const TargetOption = memo(function TargetOption({
  id,
  option,
  selected,
  active,
  choose,
}: {
  id: string
  option: {
    ref: FormulaRef
    label: React.ReactNode
    value: string
    reason?: string
  }
  selected: boolean
  active: boolean
  choose: (ref: FormulaRef) => void
}) {
  return (
    <SearchableOption
      id={id}
      selected={selected}
      active={active}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-value${option.reason ? ` ${id}-reason` : ''}`}
      onChoose={() => choose(option.ref)}
    >
      <div id={`${id}-label`}>{option.label}</div>
      <div id={`${id}-value`}>{option.value}</div>
      {option.reason && <div id={`${id}-reason`}>{option.reason}</div>}
    </SearchableOption>
  )
})
