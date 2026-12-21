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
  const [category, setCategory] = useState('')
  const groups = useMemo(
    () =>
      [
        { category: 'stats', rows: catalog.statRows },
        { category: 'other', rows: catalog.otherRows },
        ...catalog.categorySections,
      ].filter((group) => group.rows.length),
    [catalog]
  )
  const group = groups.find((group) => group.category === category)
  const options = useMemo(
    () =>
      (group?.rows ?? groups.flatMap(({ rows }) => rows)).flatMap((row) => {
        const ref = refFromJoinedRow(row)
        if (!ref) return []
        const live = row.reads.get(ref.dim)?.tag.attribute
        return [{ ref, label: labelFor(ref, live) }]
      }),
    [group, groups, labelFor]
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
      labels: Array.from(list.current.children, (node) =>
        node.textContent.toLocaleLowerCase()
      ),
    })
  }, [needsIndex, options])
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

  useEffect(() => {
    if (!activeOption || needsIndex) return
    const frame = requestAnimationFrame(() => {
      list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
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

  function categoryLabel(category: string) {
    if (category === 'stats') return t('targetStats')
    if (category === 'other') return t('targetOther')
    if (isSkillKey(category)) return t(`sheet:skills.${category}`)
    if (category === 'core') return t('targetCore')
    if (category === 'potential') return t('targetPotential')
    return t('targetMindscape', { number: category.slice(1) })
  }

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
            px: 2,
            cursor: 'pointer',
            overflowWrap: 'anywhere',
            '&:hover': { bgcolor: 'action.hover' },
            '&[data-active]': {
              bgcolor: 'action.selected',
              outline: '2px solid currentColor',
              outlineOffset: -2,
            },
            '& > img + span': { typography: 'body2' },
            '& small': {
              display: 'block',
              typography: 'caption',
              color: 'text.secondary',
            },
          },
        }}
      >
        {matches.map((option, index) => (
          <TargetOption
            key={`${option.ref.sheet}:${option.ref.name}`}
            id={`${id}-${index}`}
            option={option}
            selected={selected === index}
            active={active === index}
            choose={choose}
          />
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
  option: { ref: FormulaRef; label: React.ReactNode }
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
      data-active={active || undefined}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => choose(option.ref)}
    >
      {option.label}
    </div>
  )
})
