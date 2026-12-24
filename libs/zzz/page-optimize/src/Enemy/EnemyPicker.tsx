import type { EnemyChoice } from '@genshin-optimizer/zzz/stats/enemies'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Skeleton,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { CurrentEnemiesInfo } from './CurrentEnemiesInfo'
import {
  type EnemyOption,
  EnemyOptionRow,
  enemyOptionSx,
  type UnknownEnemy,
  UnknownEnemyRow,
} from './EnemyOption'
import { useCurrentEnemies } from './useCurrentEnemies'
import { useEnemies } from './useEnemies'
import { useSectionsWithRecent } from './useSectionsWithRecent'

/** A group of choices with a heading. Search looks through all of them. */
export type EnemySection = {
  id: string
  title: string
  options: readonly EnemyOption[]
  /** Listed by name, without a way to pick them. */
  unknown?: readonly UnknownEnemy[]
  /** How many options show until the player searches or asks for the rest. */
  shown?: number
}

/** The bosses come first, then the enemies that the game has no such tag for. */
function useTableSections(open: boolean) {
  const { t } = useTranslation('page_optimize')
  const { enemies, ...status } = useEnemies(open)
  const sections = useMemo(() => {
    if (!enemies) return undefined
    const optionsOf = (boss: boolean): EnemyOption[] =>
      enemies
        .getAllEnemies()
        .filter((enemy) => enemy.boss === boss)
        .flatMap(({ choices }) => choices.map((enemy) => ({ enemy })))
    return [
      {
        id: 'bosses',
        title: t('enemyPicker.bosses'),
        options: optionsOf(true),
      },
      {
        id: 'others',
        title: t('enemyPicker.others'),
        options: optionsOf(false),
      },
    ] satisfies EnemySection[]
  }, [enemies, t])
  return { sections, ...status }
}

export function EnemyPicker({
  open,
  onClose,
  current: picked,
  onPick,
}: {
  open: boolean
  onClose: () => void
  /** The enemy that is picked now. */
  current: EnemyChoice | undefined
  onPick: (option: EnemyOption) => void
}) {
  const { t } = useTranslation('page_optimize')
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'))
  const titleId = useId()
  const { sections: table, failed, retry } = useTableSections(open)
  const current = useCurrentEnemies(open)
  const sections = useMemo(
    () => table && [...(current.sections ?? []), ...table],
    [current.sections, table]
  )
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      slotProps={{
        paper: {
          sx: {
            bgcolor: 'contentNormal.main',
            backgroundImage: 'none',
            // Keep the height while a search shortens the list.
            height: '100%',
          },
        },
      }}
    >
      <DialogTitle
        id={titleId}
        sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}
      >
        {t('enemyPicker.choose')}
        <IconButton
          aria-label={t('enemyPicker.close')}
          onClick={onClose}
          sx={{ ml: 'auto', mr: -1, width: 44, height: 44 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          px: { xs: 1, sm: 2 },
          pb: 1,
          overflow: 'hidden',
        }}
      >
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('enemyPicker.help')}
        </Typography>
        {sections ? (
          <>
            <CurrentEnemiesInfo {...current} />
            <EnemyList sections={sections} current={picked} onPick={onPick} />
          </>
        ) : failed ? (
          <Stack role="alert" spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Typography>{t('enemyPicker.loadFailed')}</Typography>
            <Button onClick={retry}>{t('retry')}</Button>
          </Stack>
        ) : (
          <Skeleton
            variant="rounded"
            height={240}
            aria-label={t('enemyPicker.loading')}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

type ListedOption = { id: string; name: string; option: EnemyOption }
/** The last row of a section that doesn't show all its options yet. */
type MoreRow = { id: string; sectionId: string; first: string; count: number }

function EnemyList({
  sections,
  current,
  onPick,
}: {
  sections: readonly EnemySection[]
  current: EnemyChoice | undefined
  onPick: (option: EnemyOption) => void
}) {
  const { t } = useTranslation('page_optimize')
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<string>()
  const [unfolded, setUnfolded] = useState<readonly string[]>([])
  const normalizedQuery = query.trim().toLocaleLowerCase()
  // Typing stays responsive while the hundreds of rows follow.
  const search = useDeferredValue(normalizedQuery)
  const all = useSectionsWithRecent(sections, !!search)
  const listed = useMemo(
    () =>
      all.map(({ options, ...section }) => ({
        ...section,
        options: options.map(
          (option, i): ListedOption => ({
            // Does not depend on the search, so rows that stay don't render.
            id: `${id}-${section.id}-${i}`,
            name: option.enemy.name.toLocaleLowerCase(),
            option,
          })
        ),
      })),
    [id, all]
  )
  const matches = useMemo(() => {
    const terms = search.split(/\s+/)
    const matching = (name: string) =>
      terms.every((term) => name.includes(term))
    return listed
      .map((section) => ({
        ...section,
        options: section.options.filter(({ name }) => matching(name)),
        unknown: section.unknown?.filter(({ name }) =>
          matching(name.toLocaleLowerCase())
        ),
      }))
      .filter(({ options, unknown }) => options.length || unknown?.length)
  }, [listed, search])
  const isSelected = ({ option: { enemy } }: ListedOption) =>
    enemy.key === current?.key && enemy.values.def === current.values.def
  const visible = matches.map(({ shown, options, ...section }) => {
    const hidden = search ? [] : options.slice(shown ?? options.length)
    if (!hidden.length || unfolded.includes(section.id))
      return { ...section, options, more: undefined }
    const more: MoreRow = {
      id: `${id}-${section.id}-more`,
      sectionId: section.id,
      first: hidden[0].id,
      count: hidden.length,
    }
    return { ...section, options: options.slice(0, shown), more }
  })
  const rows = visible.flatMap(({ options, more }) =>
    more ? [...options, more] : options
  )
  const active =
    rows.find((row) => row.id === cursor) ??
    rows.find((row) => 'option' in row && isSelected(row)) ??
    rows[0]
  const activeId = active?.id
  const choose = (row: ListedOption | MoreRow) => {
    if ('option' in row) return onPick(row.option)
    setUnfolded((ids) => [...ids, row.sectionId])
    setCursor(row.first)
  }
  const count = matches.reduce((sum, { options }) => sum + options.length, 0)

  const scrolledFor = useRef(sections)
  useEffect(() => {
    const arrived = scrolledFor.current !== sections
    scrolledFor.current = sections
    // The current enemies can arrive while the player already looks through
    // the others.
    if (arrived && list.current?.scrollTop) return
    if (activeId)
      document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' })
  }, [activeId, sections, matches])

  return (
    <>
      <TextField
        inputRef={input}
        autoFocus
        size="small"
        fullWidth
        label={t('enemyPicker.search')}
        // Room for the floating label
        sx={{ mt: 0.75 }}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setCursor(undefined)
        }}
        onKeyDown={(event) => {
          if (
            event.nativeEvent.isComposing ||
            !active ||
            search !== normalizedQuery
          )
            return
          const last = rows.length - 1
          const index = rows.indexOf(active)
          const next = {
            Home: 0,
            End: last,
            ArrowDown: index === last ? 0 : index + 1,
            ArrowUp: index === 0 ? last : index - 1,
          }[event.key]
          if (event.key === 'Enter') {
            event.preventDefault()
            choose(active)
          } else if (next !== undefined) {
            event.preventDefault()
            setCursor(rows[next].id)
          }
        }}
        slotProps={{
          input: {
            endAdornment: query && (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  edge="end"
                  aria-label={t('enemyPicker.clearSearch')}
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
            'aria-activedescendant': activeId,
          },
        }}
      />
      <Typography
        role="status"
        variant="body2"
        sx={{ color: 'text.secondary', px: 1.5 }}
      >
        {matches.length
          ? t('enemyPicker.found', { count })
          : t('enemyPicker.noMatch')}
      </Typography>
      <Box
        ref={list}
        id={id}
        role="listbox"
        aria-label={t('enemyPicker.list')}
        sx={[{ flex: '1 1 0', minHeight: 0, overflowY: 'auto' }, enemyOptionSx]}
      >
        {visible.map(({ id: sectionId, title, options, unknown, more }) => (
          <Box
            key={sectionId}
            role="group"
            aria-labelledby={`${id}-${sectionId}`}
          >
            <Box
              id={`${id}-${sectionId}`}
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
              {title}
            </Box>
            {unknown?.map((enemy) => (
              <UnknownEnemyRow
                key={`${enemy.name}-${enemy.fight.level}`}
                {...enemy}
              />
            ))}
            {options.map((listed) => (
              <EnemyOptionRow
                key={listed.id}
                id={listed.id}
                option={listed.option}
                selected={isSelected(listed)}
                active={listed === active}
                onPick={onPick}
              />
            ))}
            {more && (
              // biome-ignore lint/a11y/useKeyWithClickEvents: The combobox handles the keyboard, as for the enemies.
              <div
                id={more.id}
                role="option"
                tabIndex={-1}
                aria-selected={false}
                data-active={more === active || undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(more)}
              >
                {t('enemyPicker.more', { count: more.count })}
              </div>
            )}
          </Box>
        ))}
      </Box>
    </>
  )
}
