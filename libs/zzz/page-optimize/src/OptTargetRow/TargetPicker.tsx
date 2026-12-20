import { isSkillKey } from '@genshin-optimizer/zzz/consts'
import type { FormulaRef } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { sameFormula } from '@genshin-optimizer/zzz/formula'
import {
  AriaAbloomStatus,
  OptTargetSelectedLabel,
  OrdinaryLuminizeStatus,
  refFromJoinedRow,
  useCharCatalogRows,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  IconButton,
  InputAdornment,
  ListItemButton,
  Select,
  TextField,
  Typography,
} from '@mui/material'
import {
  memo,
  useCallback,
  useId,
  useLayoutEffect,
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
  const { t, i18n } = useTranslation(['page_optimize', 'sheet'])
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const catalog = useCharCatalogRows(key, useZzzCalcContext())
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
      (group?.rows ?? groups.flatMap(({ rows }) => rows))
        .map(refFromJoinedRow)
        .filter((ref) => !!ref),
    [group, groups]
  )

  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<number>()
  const [labels, setLabels] = useState<string[]>([])
  // Sheet authors can supply rich, conditional titles. Search exactly the text
  // the player sees, including translated hit parameters and live attributes.
  useLayoutEffect(() => {
    setLabels(
      Array.from(list.current!.children, (option) =>
        option.textContent.toLocaleLowerCase()
      )
    )
  }, [options, i18n.language])
  const { matches, visible } = useMemo(() => {
    const terms = query.toLocaleLowerCase().trim().split(/\s+/)
    const matches = options
      .map((_, index) => index)
      .filter((index) =>
        terms.every((term) => !term || labels[index]?.includes(term))
      )
    return { matches, visible: new Set(matches) }
  }, [labels, options, query])
  const selected = useMemo(
    () => options.findIndex((ref) => sameFormula(currentRef, ref)),
    [currentRef, options]
  )
  const active =
    cursor !== undefined && visible.has(cursor)
      ? cursor
      : visible.has(selected)
        ? selected
        : matches[0]

  useLayoutEffect(() => {
    list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
  }, [active, query, group])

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
            if (event.nativeEvent.isComposing || active === undefined) return
            if (event.key === 'Enter') {
              event.preventDefault()
              choose(options[active])
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const step = event.key === 'ArrowDown' ? 1 : -1
              setCursor(
                matches[
                  (matches.indexOf(active) + step + matches.length) %
                    matches.length
                ]
              )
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
              'aria-activedescendant':
                active === undefined ? undefined : `${id}-${active}`,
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
        sx={{ maxHeight: '40dvh', overflowY: 'auto' }}
      >
        {options.map((ref, index) => (
          <TargetOption
            key={`${ref.sheet}:${ref.name}`}
            id={`${id}-${index}`}
            formulaRef={ref}
            visible={visible.has(index)}
            selected={selected === index}
            active={active === index}
            choose={choose}
          />
        ))}
      </Box>
    </>
  )
}

const optionSx = {
  whiteSpace: 'normal',
  minHeight: 44,
  '&[hidden]': { display: 'none' },
  '&.Mui-selected': { outline: '2px solid currentColor', outlineOffset: -2 },
} as const

const TargetOption = memo(function TargetOption({
  id,
  formulaRef,
  visible,
  selected,
  active,
  choose,
}: {
  id: string
  formulaRef: FormulaRef
  visible: boolean
  selected: boolean
  active: boolean
  choose: (ref: FormulaRef) => void
}) {
  return (
    <ListItemButton
      id={id}
      role="option"
      tabIndex={-1}
      hidden={!visible}
      aria-selected={selected}
      selected={active}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => choose(formulaRef)}
      sx={optionSx}
    >
      <OptTargetSelectedLabel formulaRef={formulaRef} />
    </ListItemButton>
  )
})
