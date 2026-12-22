import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import { isSkillKey } from '@genshin-optimizer/zzz/consts'
import type { FormulaRef } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { sameFormula } from '@genshin-optimizer/zzz/formula'
import {
  AriaAbloomStatus,
  OrdinaryLuminizeStatus,
  refFromJoinedRow,
  useCharCatalogRows,
  useEquippedValue,
  useTargetOptionLabel,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  IconButton,
  InputAdornment,
  Select,
  TextField,
  Typography,
} from '@mui/material'
import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

export function TargetPicker({
  currentRef,
  onSelect,
}: {
  currentRef?: FormulaRef
  onSelect: () => void
}) {
  const { t } = useTranslation(['page_optimize', 'sheet'])
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const calc = useZzzCalcContext()
  const catalog = useCharCatalogRows(key, calc)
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
  const options = useMemo(
    () =>
      (group ? [group] : groups).flatMap(({ category, rows }) =>
        rows.flatMap((row) => {
          // Lead with a metric this hit has. Some moves only deal Daze.
          const live = [...row.reads].find(([, read]) => equippedValue(read))
          const ref = refFromJoinedRow(row, live?.[0])
          const read = ref && row.reads.get(ref.dim)
          if (!read) return []
          return [
            {
              ref,
              category,
              label: labelFor(ref, read.tag.attribute),
              value: valueString(
                equippedValue(read) ?? 0,
                getUnitStr(read.tag.q ?? '')
              ),
            },
          ]
        })
      ),
    [group, groups, labelFor, equippedValue]
  )

  const categoryLabel = useCallback(
    (category: string) => {
      if (category === 'stats') return t('targetStats')
      if (category === 'other') return t('targetOther')
      if (isSkillKey(category)) return t(`sheet:skills.${category}`)
      if (category === 'core') return t('targetCore')
      if (category === 'potential') return t('targetPotential')
      return t('targetMindscape', { number: category.slice(1) })
    },
    [t]
  )

  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<number>()
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const search = useDeferredValue(normalizedQuery)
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
    const terms = search.split(/\s+/)
    return options.filter((_, i) =>
      terms.every((term) => labels[i].includes(term))
    )
  }, [labels, options, search])
  const selected = useMemo(
    () => matches.findIndex(({ ref }) => sameFormula(currentRef, ref)),
    [currentRef, matches]
  )
  const active =
    cursor !== undefined && matches[cursor] ? cursor : Math.max(0, selected)
  const activeOption = matches[active]
  // Matches keep the order of their groups
  const sections = useMemo(() => {
    const sections: { category: string; start: number; end: number }[] = []
    matches.forEach(({ category }, i) => {
      const last = sections[sections.length - 1]
      if (last?.category === category) last.end = i + 1
      else sections.push({ category, start: i, end: i + 1 })
    })
    return sections
  }, [matches])

  useEffect(() => {
    if (!activeOption || needsIndex) return
    const frame = requestAnimationFrame(() => {
      list.current
        ?.querySelectorAll('[role="option"]')
        [active]?.scrollIntoView?.({ block: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [active, activeOption, matches, needsIndex])

  const choose = useCallback(
    (ref: FormulaRef) => {
      database.teams.setFrame0(key, { ref })
      onSelect()
    },
    [database.teams, key, onSelect]
  )

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'minmax(0, 1fr) minmax(0, 1.3fr)',
          },
          gap: 1.5,
          py: 1,
        }}
      >
        <Select
          native
          size="small"
          inputProps={{ 'aria-label': t('targetCategory') }}
          value={group?.category ?? ''}
          onChange={(event) => {
            setCategory(event.target.value)
            setCursor(undefined)
          }}
        >
          <option value="">{t('allTargetCategories')}</option>
          {groups.map(({ category }) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </Select>
        <TextField
          inputRef={input}
          autoFocus
          size="small"
          fullWidth
          label={t('searchTargets')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setCursor(undefined)
          }}
          onKeyDown={(event) => {
            if (
              event.nativeEvent.isComposing ||
              !activeOption ||
              needsIndex ||
              search !== normalizedQuery
            )
              return
            if (event.key === 'Enter') {
              event.preventDefault()
              choose(activeOption.ref)
            } else if (event.key === 'Home' || event.key === 'End') {
              event.preventDefault()
              setCursor(event.key === 'Home' ? 0 : matches.length - 1)
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const step = event.key === 'ArrowDown' ? 1 : -1
              setCursor((active + step + matches.length) % matches.length)
            }
          }}
          slotProps={{
            input: {
              endAdornment: query && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label={t('clearTargetSearch')}
                    onClick={() => {
                      setQuery('')
                      setCursor(undefined)
                      input.current?.focus()
                    }}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            },
            htmlInput: {
              role: 'combobox',
              'aria-expanded': true,
              'aria-controls': id,
              'aria-autocomplete': 'list',
              'aria-activedescendant': !activeOption
                ? undefined
                : `${id}-${active}`,
            },
          }}
        />
      </Box>
      {!matches.length && (
        <Typography role="status" sx={{ p: 1 }}>
          {t('noMatchingTargets')}
        </Typography>
      )}
      {(key === 'Remielle' || key === 'Aria') && (
        <Box sx={{ py: 1, typography: 'body2' }}>
          {key === 'Aria' ? <AriaAbloomStatus /> : <OrdinaryLuminizeStatus />}
        </Box>
      )}
      <Box
        ref={list}
        id={id}
        role="listbox"
        aria-label={t('target')}
        sx={{
          maxHeight: '40dvh',
          overflowY: 'auto',
          '& [role="option"]': {
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            minHeight: 44,
            py: 1,
            px: 1.5,
            cursor: 'pointer',
            // Clear the sticky heading when keys move up the list
            scrollMarginTop: 32,
            overflowWrap: 'anywhere',
            '&:hover': { bgcolor: 'action.hover' },
            '&[data-active]': {
              bgcolor: 'action.selected',
              outline: '2px solid currentColor',
              outlineOffset: -2,
            },
            '& > [id$="-label"]': {
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexGrow: 1,
              minWidth: 0,
              typography: 'body2',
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
        }}
      >
        {sections.map(({ category, start, end }) => (
          <Box
            key={category}
            role="group"
            aria-labelledby={`${id}-${category}`}
          >
            <Box
              id={`${id}-${category}`}
              role="presentation"
              sx={{
                position: 'sticky',
                top: 0,
                zIndex: 1,
                px: 1.5,
                lineHeight: '32px',
                fontSize: '0.8125rem',
                fontWeight: 700,
                color: 'text.secondary',
                bgcolor: 'contentNormal.main',
              }}
            >
              {categoryLabel(category)}
            </Box>
            {matches.slice(start, end).map((option, i) => {
              const index = start + i
              return (
                <TargetOption
                  key={`${option.ref.sheet}:${option.ref.name}`}
                  id={`${id}-${index}`}
                  option={option}
                  selected={selected === index}
                  active={active === index}
                  choose={choose}
                />
              )
            })}
          </Box>
        ))}
      </Box>
    </>
  )
}

const TargetOption = memo(function TargetOption({
  id,
  option,
  selected,
  active,
  choose,
}: {
  id: string
  option: { ref: FormulaRef; label: React.ReactNode; value: string }
  selected: boolean
  active: boolean
  choose: (ref: FormulaRef) => void
}) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: The combobox owns focus and handles keyboard selection via aria-activedescendant.
    <div
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-value`}
      data-active={active || undefined}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => choose(option.ref)}
    >
      <div id={`${id}-label`}>{option.label}</div>
      <div id={`${id}-value`}>{option.value}</div>
    </div>
  )
})
