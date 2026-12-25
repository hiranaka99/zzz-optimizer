import { useEnemies } from '@genshin-optimizer/zzz/db-ui'
import type { EnemyChoice } from '@genshin-optimizer/zzz/stats/enemies'
import CloseIcon from '@mui/icons-material/Close'
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Skeleton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { useId, useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import {
  type SearchableItem,
  SearchableList,
  SearchableOption,
  type SearchableSection,
  useSearchQuery,
} from '../SearchableList'
import { CurrentEnemiesInfo } from './CurrentEnemiesInfo'
import {
  type EnemyOption,
  EnemyOptionRow,
  type EnemySection,
  enemyOptionSx,
  UnknownEnemyRow,
} from './EnemyOption'
import { useCurrentEnemies } from './useCurrentEnemies'
import { useSectionsWithRecent } from './useSectionsWithRecent'

/** The bosses come first, then the enemies that the game doesn't tag as one. */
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
  picked,
  onPick,
}: {
  open: boolean
  onClose: () => void
  /** The enemy that the Agent has now. */
  picked: EnemyChoice | undefined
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
            <EnemyList sections={sections} picked={picked} onPick={onPick} />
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

type ListedOption = { key: string; name: string; option: EnemyOption }
/** The last row of a section that doesn't show all its options yet. */
type MoreRow = { sectionId: string; first: string; count: number }
type EnemyRow =
  | { kind: 'enemy'; option: EnemyOption }
  | ({ kind: 'more' } & MoreRow)

function EnemyList({
  sections,
  picked,
  onPick,
}: {
  sections: readonly EnemySection[]
  picked: EnemyChoice | undefined
  onPick: (option: EnemyOption) => void
}) {
  const { t } = useTranslation('page_optimize')
  const searchState = useSearchQuery()
  const { search, terms } = searchState
  const [unfolded, setUnfolded] = useState<readonly string[]>([])
  const all = useSectionsWithRecent(sections, !!search)
  const listed = useMemo(
    () =>
      all.map(({ options, ...section }) => ({
        ...section,
        options: options.map(
          (option, i): ListedOption => ({
            // Does not depend on the search, so rows that stay don't render.
            key: `${section.id}-${i}`,
            name: option.enemy.name.toLocaleLowerCase(),
            option,
          })
        ),
      })),
    [all]
  )
  const matches = useMemo(() => {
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
  }, [listed, terms])
  const count = matches.reduce((sum, { options }) => sum + options.length, 0)
  const listSections = useMemo(
    (): readonly SearchableSection<EnemyRow>[] =>
      matches.map(({ id: sectionId, title, shown, options, unknown }) => {
        const hidden = search ? [] : options.slice(shown ?? options.length)
        const truncated = !!hidden.length && !unfolded.includes(sectionId)
        const shownOptions = truncated ? options.slice(0, shown) : options
        const items: SearchableItem<EnemyRow>[] = shownOptions.map(
          ({ key, option }) => ({
            key,
            value: { kind: 'enemy', option },
            selected:
              option.enemy.key === picked?.key &&
              option.enemy.values.def === picked.values.def,
          })
        )
        if (truncated) {
          items.push({
            key: `${sectionId}-more`,
            value: {
              kind: 'more',
              sectionId,
              first: hidden[0].key,
              count: hidden.length,
            },
          })
        }
        return {
          id: sectionId,
          title,
          beforeItems: unknown?.length
            ? unknown.map((enemy) => (
                <UnknownEnemyRow
                  key={`${enemy.name}-${enemy.fight.level}`}
                  {...enemy}
                />
              ))
            : undefined,
          items,
        }
      }),
    [matches, search, unfolded, picked]
  )

  return (
    <SearchableList
      search={searchState}
      sections={listSections}
      searchLabel={t('enemyPicker.search')}
      clearSearchLabel={t('enemyPicker.clearSearch')}
      listLabel={t('enemyPicker.list')}
      // The current enemies can arrive while the player already looks through
      // the others.
      preserveScrollKey={sections}
      listSx={[{ flex: '1 1 0', minHeight: 0 }, enemyOptionSx]}
      status={
        <Typography
          role="status"
          variant="body2"
          sx={{
            color: 'text.secondary',
            px: 1.5,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {matches.length ? (
            <Trans
              t={t}
              i18nKey="enemyPicker.found"
              count={count}
              components={{ strong: <strong /> }}
            />
          ) : (
            t('enemyPicker.noMatch')
          )}
        </Typography>
      }
      onChoose={(row, { setActiveKey }) => {
        if (row.kind === 'enemy') return onPick(row.option)
        setUnfolded((ids) => [...ids, row.sectionId])
        setActiveKey(row.first)
      }}
      renderItem={({ item: row, id, active, selected, choose }) =>
        row.kind === 'enemy' ? (
          <EnemyOptionRow
            id={id}
            option={row.option}
            selected={selected}
            active={active}
            onPick={onPick}
          />
        ) : (
          <SearchableOption
            id={id}
            selected={false}
            active={active}
            onChoose={choose}
          >
            <Trans
              t={t}
              i18nKey="enemyPicker.more"
              count={row.count}
              components={{ strong: <strong /> }}
            />
          </SearchableOption>
        )
      }
    />
  )
}
