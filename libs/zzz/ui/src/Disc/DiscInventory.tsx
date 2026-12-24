import {
  filterFunction,
  handleMultiSelect,
} from '@genshin-optimizer/common/util'
import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  allDiscRarityKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import {
  useDatabaseContext,
  useDisplayDisc,
  useInventoryDiscs,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import type { DiscFilterOption } from '@genshin-optimizer/zzz/util'
import {
  discFilterConfigs,
  initialDiscFilterOption,
} from '@genshin-optimizer/zzz/util'
import AddIcon from '@mui/icons-material/Add'
import AlbumIcon from '@mui/icons-material/Album'
import DifferenceIcon from '@mui/icons-material/Difference'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import {
  Box,
  Button,
  Skeleton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import {
  memo,
  type ReactNode,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { ActiveFilterChip } from '../Components'
import {
  ActiveFilterChips,
  CommandBar,
  CommandBarCount,
  FilterDrawerButton,
  InventoryGrid,
} from '../Components'
import { DiscFilterPanel, useDiscFilterTotals } from './DiscFilterDisplay'
import { DiscMainStatMultiAutocomplete } from './DiscMainStatMultiAutocomplete'
import {
  DISC_ROW_CARD_HEIGHT_PX,
  DiscRowCard,
  DiscRowTooltip,
} from './DiscRowCard'
import { DiscSetMultiAutocomplete } from './DiscSetMultiAutocomplete'
import { DiscSortButton, useDiscSort } from './DiscSort'
import { DiscSetName, useDiscInventoryLabels } from './DiscTrans'
import { FilterPopoverButton } from './FilterPopoverButton'
import { SubstatMultiAutocomplete } from './SubstatMultiAutocomplete'
import { useDiscMove } from './useDiscMove'

const slotHandler = handleMultiSelect([...allDiscSlotKeys])

// Popovers mount their children on open. Keep the counting hook inside
// that boundary so a closed filter never scans the inventory.
function FilterTotals({
  children,
  ...input
}: Parameters<typeof useDiscFilterTotals>[0] & {
  children: (totals: ReturnType<typeof useDiscFilterTotals>) => ReactNode
}) {
  const totals = useDiscFilterTotals(input)
  return children(totals)
}

export type DiscInventoryProps = {
  onAdd?: () => void
  onEdit?: (id: string) => void
  onShowDup?: () => void
  /** More buttons for the command bar */
  actions?: ReactNode
  /** Shows a checkbox on each disc */
  selection?: DiscSelection | undefined
  /** Stays in view below the command bar's controls */
  selectionBar?: ReactNode
}

export type DiscSelection = {
  ids: ReadonlySet<string>
  onSelect: (id: string, selected: boolean) => void
}

export const DiscInventory = memo(function DiscInventory({
  onAdd,
  onEdit,
  onShowDup,
  actions,
  selection,
  selectionBar,
}: DiscInventoryProps) {
  const { t } = useTranslation([
    'disc',
    'ui',
    'discNames_gen',
    'charNames_gen',
    'common',
  ])
  const { database } = useDatabaseContext()
  const labels = useDiscInventoryLabels()
  const locked = useInventoryLocked()
  const { moveDisc, moveNotice } = useDiscMove()
  const discDisplayState = useDisplayDisc()
  const filterConfigs = useMemo(() => discFilterConfigs(), [])
  const deferredDiscDisplayState = useDeferredValue(discDisplayState)
  const allDiscs = useInventoryDiscs()
  const totalDiscsNum = allDiscs.length
  const { filterOption } = discDisplayState
  const { filterOption: deferredFilterOption } = deferredDiscDisplayState
  const compareDiscs = useDiscSort(deferredDiscDisplayState)
  // Sort first, so that changing a filter doesn't sort again.
  const sortedDiscs = useMemo(
    () => [...allDiscs].sort(compareDiscs),
    [allDiscs, compareDiscs]
  )
  const discs = useMemo(
    () =>
      sortedDiscs.filter(filterFunction(deferredFilterOption, filterConfigs)),
    [sortedDiscs, deferredFilterOption, filterConfigs]
  )

  // A new order starts at the first disc. Added and changed discs move to
  // their place without scrolling the page.
  const { sortType, ascending } = discDisplayState
  const order = `${sortType} ${ascending}`
  const previousOrder = useRef(order)
  useEffect(() => {
    if (previousOrder.current === order) return
    previousOrder.current = order
    if (window.scrollY) window.scrollTo(0, 0)
  }, [order])

  const discIds = useMemo(() => discs.map((disc) => disc.id), [discs])
  const filterOptionDispatch = useCallback(
    (option: Partial<DiscFilterOption>) =>
      database.displayDisc.set({
        filterOption: { ...filterOption, ...option },
      }),
    [database, filterOption]
  )
  const onReset = useCallback(
    () => database.displayDisc.set({ action: 'reset' }),
    [database]
  )
  const filterInput = {
    allDiscs,
    filteredIds: discIds,
    slotKeys: deferredFilterOption.slotKeys,
  }

  const chips = useActiveDiscFilterChips(filterOption, filterOptionDispatch)
  // Filters that live only in the drawer
  const drawerOnlyCount = chips.filter((c) => c.key.startsWith('more:')).length

  const { slotKeys, discSetKeys, mainStatKeys, substats } = filterOption
  const count = (
    <CommandBarCount
      count={discIds.length}
      total={totalDiscsNum}
      label={t('inventory.discs', { count: totalDiscsNum })}
    />
  )

  return (
    <>
      <CommandBar
        chips={
          <>
            {chips.length > 0 && (
              <Box sx={{ maxHeight: '25dvh', overflowY: 'auto' }}>
                <ActiveFilterChips chips={chips} onClearAll={onReset} />
              </Box>
            )}
            {selectionBar}
          </>
        }
        sx={{
          '& .MuiButton-outlined.MuiButton-colorSecondary, & .MuiButton-text.MuiButton-colorSecondary':
            {
              color: 'text.secondary',
            },
          '& .MuiButton-outlined.MuiButton-colorPrimary': {
            color: 'text.primary',
          },
          '& .MuiChip-label': {
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
          },
          '& .MuiChip-root': { height: 'auto', minHeight: 24 },
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', width: { xs: '100%', sm: 'auto' } }}
        >
          <Typography variant="body2" color="text.secondary">
            {t('slot')}
          </Typography>
          <ToggleButtonGroup
            size="small"
            aria-label={t('slot')}
            value={slotKeys}
            sx={{
              flexGrow: 1,
              '& .MuiToggleButton-root': {
                flexGrow: 1,
                px: 1.25,
                py: 0.25,
                '@media (pointer: coarse)': { minWidth: 44, minHeight: 44 },
              },
              '& .MuiToggleButton-root.Mui-selected': {
                bgcolor: 'primary.dark',
                color: 'primary.contrastText',
                '&:hover': { bgcolor: 'primary.main' },
              },
            }}
          >
            {allDiscSlotKeys.map((slotKey) => (
              <ToggleButton
                key={slotKey}
                value={slotKey}
                aria-label={t('slotName', { slotKey })}
                onClick={() =>
                  filterOptionDispatch({
                    slotKeys: slotHandler(slotKeys, slotKey) as DiscSlotKey[],
                  })
                }
              >
                {slotKey}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Stack>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, 1fr)',
              sm: 'repeat(4, auto)',
            },
            gap: { xs: 1, sm: 0.5 },
            width: { xs: '100%', sm: 'auto' },
          }}
        >
          <FilterPopoverButton
            label={t('filterSet')}
            activeCount={discSetKeys.length}
          >
            <FilterTotals {...filterInput}>
              {({ setTotal }) => (
                <DiscSetMultiAutocomplete
                  totals={setTotal}
                  discSetKeys={discSetKeys}
                  setDiscSetKeys={(discSetKeys) =>
                    filterOptionDispatch({ discSetKeys })
                  }
                />
              )}
            </FilterTotals>
          </FilterPopoverButton>
          <FilterPopoverButton
            label={t('mainStat')}
            activeCount={mainStatKeys.length}
          >
            <FilterTotals {...filterInput}>
              {({ mainStatTotal }) => (
                <DiscMainStatMultiAutocomplete
                  totals={mainStatTotal}
                  mainStatKeys={mainStatKeys}
                  setMainStatKeys={(mainStatKeys) =>
                    filterOptionDispatch({ mainStatKeys })
                  }
                />
              )}
            </FilterTotals>
          </FilterPopoverButton>
          <FilterPopoverButton
            label={t('filterSubstats')}
            activeCount={substats.length}
          >
            <FilterTotals {...filterInput}>
              {({ subStatTotal }) => (
                <SubstatMultiAutocomplete
                  fullWidth
                  totals={subStatTotal}
                  substatKeys={substats}
                  setSubstatKeys={(substats) =>
                    filterOptionDispatch({ substats })
                  }
                  allSubstatKeys={allDiscSubStatKeys}
                />
              )}
            </FilterTotals>
          </FilterPopoverButton>
          <FilterDrawerButton
            activeCount={drawerOnlyCount}
            title={
              <>
                {t('discFilter')} {count}
              </>
            }
            onReset={onReset}
          >
            <Suspense
              fallback={
                <Skeleton variant="rectangular" width="100%" height={400} />
              }
            >
              <DiscFilterPanel
                allDiscs={allDiscs}
                filteredIds={discIds}
                columns={1}
                filterOption={filterOption}
                filterOptionDispatch={filterOptionDispatch}
              />
            </Suspense>
          </FilterDrawerButton>
        </Box>
        <Stack
          direction="row"
          spacing={{ xs: 1, sm: 0.5 }}
          useFlexGap
          sx={{
            alignItems: 'center',
            flexWrap: { xs: 'wrap', sm: 'nowrap' },
            justifyContent: 'space-between',
            ml: 'auto',
            width: { xs: '100%', sm: 'auto' },
            '& > button': { flexShrink: 0 },
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            sx={{
              alignItems: 'center',
              width: { xs: '100%', sm: 'auto' },
              '& > [role="status"]': { flexGrow: 1 },
            }}
          >
            {count}
            <DiscSortButton compact />
          </Stack>
          <Button
            size="small"
            color="secondary"
            variant="text"
            onClick={onShowDup}
            startIcon={<DifferenceIcon />}
          >
            {t('duplicates')}
          </Button>
          {actions}
          <Button
            disabled={locked}
            size="small"
            onClick={onAdd}
            startIcon={<AddIcon />}
          >
            {t('addDisc')}
          </Button>
        </Stack>
      </CommandBar>
      {moveNotice}
      {!discIds.length ? (
        <Stack
          spacing={1.5}
          sx={{ py: 6, px: 2, textAlign: 'center', alignItems: 'center' }}
        >
          {totalDiscsNum ? (
            <>
              <Typography variant="h5" component="h2">
                {t('inventory.noMatches')}
              </Typography>
              <Button
                color="error"
                onClick={onReset}
                startIcon={<RestartAltIcon />}
              >
                {t('resetFilters')}
              </Button>
            </>
          ) : (
            <>
              <AlbumIcon sx={{ fontSize: 48, color: 'text.secondary' }} />
              <Typography variant="h5" component="h2">
                {t('inventory.empty')}
              </Typography>
              <Typography color="text.secondary" sx={{ maxWidth: '46ch' }}>
                {t('inventory.getStarted')}
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button
                  disabled={locked}
                  onClick={onAdd}
                  startIcon={<AddIcon />}
                >
                  {t('inventory.addOrScan')}
                </Button>
                <Button href="#/settings" variant="outlined" color="inherit">
                  {t('inventory.import')}
                </Button>
              </Stack>
            </>
          )}
        </Stack>
      ) : (
        <Suspense
          fallback={
            <Skeleton variant="rectangular" width="100%" height="60vh" />
          }
        >
          <InventoryGrid
            tooltip={DiscRowTooltip}
            items={discs}
            cardHeight={DISC_ROW_CARD_HEIGHT_PX}
            renderCard={(disc, imagePriority) => (
              <DiscRowCard
                imagePriority={imagePriority}
                disc={disc}
                locked={locked}
                labels={labels}
                onEdit={onEdit}
                onMove={moveDisc}
                selected={!!selection?.ids.has(disc.id)}
                onSelect={selection?.onSelect}
              />
            )}
          />
        </Suspense>
      )}
    </>
  )
})

/**
 * One removable chip per active disc filter. Keys of filters that only the
 * drawer can change start with `more:`, so the drawer button can count them.
 */
function useActiveDiscFilterChips(
  filterOption: DiscFilterOption,
  dispatch: (option: Partial<DiscFilterOption>) => void
): ActiveFilterChip[] {
  const { t } = useTranslation(['disc', 'charNames_gen'])
  return useMemo(() => {
    const init = initialDiscFilterOption()
    const {
      slotKeys,
      discSetKeys,
      mainStatKeys,
      substats,
      rarity,
      levelLow,
      levelHigh,
      lines,
      locked,
      showEquipped,
      showInventory,
      locations,
    } = filterOption
    const chips: ActiveFilterChip[] = []
    if (slotKeys.length !== init.slotKeys.length)
      chips.push({
        key: 'slots',
        label:
          slotKeys.length === 1
            ? t('slotName', { slotKey: slotKeys[0] })
            : t('inventory.slots', { slots: slotKeys.join(', ') }),
        onDelete: () => dispatch({ slotKeys: init.slotKeys }),
      })
    discSetKeys.forEach((setKey) =>
      chips.push({
        key: `set:${setKey}`,
        label: <DiscSetName setKey={setKey} />,
        onDelete: () =>
          dispatch({ discSetKeys: discSetKeys.filter((k) => k !== setKey) }),
      })
    )
    mainStatKeys.forEach((key) =>
      chips.push({
        key: `main:${key}`,
        label: `${t('mainStat')}: ${statKeyTextMap[key] ?? key}`,
        onDelete: () =>
          dispatch({ mainStatKeys: mainStatKeys.filter((k) => k !== key) }),
      })
    )
    substats.forEach((key) =>
      chips.push({
        key: `sub:${key}`,
        label: t('chips.sub', { value: statKeyTextMap[key] ?? key }),
        onDelete: () =>
          dispatch({ substats: substats.filter((k) => k !== key) }),
      })
    )
    if (rarity.length !== allDiscRarityKeys.length)
      chips.push({
        key: 'more:rarity',
        label: t('chips.rarity', { value: rarity.join(', ') }),
        onDelete: () => dispatch({ rarity: init.rarity }),
      })
    if (levelLow !== init.levelLow || levelHigh !== init.levelHigh)
      chips.push({
        key: 'more:level',
        label: t('chips.level', { low: levelLow, high: levelHigh }),
        onDelete: () =>
          dispatch({ levelLow: init.levelLow, levelHigh: init.levelHigh }),
      })
    if (lines.length !== init.lines.length)
      chips.push({
        key: 'more:lines',
        label: t('chips.substatCount', { value: lines.join(', ') }),
        onDelete: () => dispatch({ lines: init.lines }),
      })
    if (locked.length === 1)
      chips.push({
        key: 'more:locked',
        label: t(
          locked[0] === 'locked' ? 'chips.lockedOnly' : 'chips.unlockedOnly'
        ),
        onDelete: () => dispatch({ locked: init.locked }),
      })
    if (!showInventory || !showEquipped) {
      const owners = locations
        .map((key) => t(`charNames_gen:${key}`))
        .join(', ')
      const label = showEquipped
        ? t('inventory.equipped')
        : locations.length
          ? t(showInventory ? 'inventory.withOwners' : 'inventory.owners', {
              owners,
            })
          : t(showInventory ? 'inventory.unequipped' : 'inventory.neither')
      chips.push({
        key: 'more:owners',
        label,
        onDelete: () =>
          dispatch({ showEquipped: true, showInventory: true, locations: [] }),
      })
    }
    return chips
  }, [filterOption, dispatch, t])
}
