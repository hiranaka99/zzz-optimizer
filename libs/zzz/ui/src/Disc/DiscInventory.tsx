import { useDataManagerValues } from '@genshin-optimizer/common/database-ui'
import { useMediaQueryUp } from '@genshin-optimizer/common/react-util'
import { useInfScroll } from '@genshin-optimizer/common/ui'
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
} from '@genshin-optimizer/zzz/db-ui'
import type { DiscFilterOption } from '@genshin-optimizer/zzz/util'
import {
  discFilterConfigs,
  initialDiscFilterOption,
} from '@genshin-optimizer/zzz/util'
import AddIcon from '@mui/icons-material/Add'
import DifferenceIcon from '@mui/icons-material/Difference'
import {
  Box,
  Button,
  Skeleton,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material'
import { Suspense, useCallback, useDeferredValue, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ActiveFilterChip } from '../Components'
import {
  ActiveFilterChips,
  CommandBar,
  CommandBarCount,
  CommandBarSpacer,
  FilterDrawerButton,
  FilterPopoverButton,
} from '../Components'
import { DiscFilterControls, useDiscFilterTotals } from './DiscFilterDisplay'
import { DiscMainStatMultiAutocomplete } from './DiscMainStatMultiAutocomplete'
import { DISC_ROW_CARD_HEIGHT_PX, DiscRowCard } from './DiscRowCard'
import { DiscSetMultiAutocomplete } from './DiscSetMultiAutocomplete'
import { DiscSetName } from './DiscTrans'
import { SubstatMultiAutocomplete } from './SubstatMultiAutocomplete'

const numToShowMap = { xs: 12, sm: 18, md: 36, lg: 36, xl: 48 }
const slotHandler = handleMultiSelect([...allDiscSlotKeys])

export type DiscInventoryProps = {
  onAdd?: () => void
  onEdit?: (id: string) => void
  onShowDup?: () => void
}

export function DiscInventory({
  onAdd,
  onEdit,
  onShowDup,
}: DiscInventoryProps) {
  const { t } = useTranslation(['disc', 'ui'])
  const { database } = useDatabaseContext()
  const discDisplayState = useDisplayDisc()
  const filterConfigs = useMemo(() => discFilterConfigs(), [])
  const deferredDiscDisplayState = useDeferredValue(discDisplayState)
  const allDiscs = useDataManagerValues(database.discs)
  const totalDiscsNum = allDiscs.length
  const { filterOption } = discDisplayState
  const { filterOption: deferredFilterOption } = deferredDiscDisplayState
  const discIds = useMemo(
    () =>
      allDiscs
        .filter(filterFunction(deferredFilterOption, filterConfigs))
        .map((disc) => disc.id),
    [allDiscs, deferredFilterOption, filterConfigs]
  )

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
  const totals = useDiscFilterTotals({
    filteredIds: discIds,
    slotKeys: deferredFilterOption.slotKeys,
  })
  const { setTotal, mainStatTotal, subStatTotal } = totals

  const chips = useActiveDiscFilterChips(filterOption, filterOptionDispatch)
  // Filters that live only in the drawer
  const drawerOnlyCount = chips.filter((c) => c.key.startsWith('more:')).length

  const brPt = useMediaQueryUp()
  const { numShow, setTriggerElement } = useInfScroll(
    numToShowMap[brPt],
    discIds.length
  )
  const discsIdsToShow = useMemo(
    () => discIds.slice(0, numShow),
    [discIds, numShow]
  )

  const { slotKeys, discSetKeys, mainStatKeys, substats } = filterOption
  const allSlots = slotKeys.length === allDiscSlotKeys.length
  const count = <CommandBarCount count={discIds.length} total={totalDiscsNum} />

  return (
    <>
      <CommandBar
        chips={
          <ActiveFilterChips
            chips={chips}
            onClearAll={chips.length > 1 ? onReset : undefined}
          />
        }
      >
        <ToggleButtonGroup
          size="small"
          aria-label={t('slot')}
          value={allSlots ? [] : slotKeys}
          sx={{ '& .MuiToggleButton-root': { px: 1.25, py: 0.25 } }}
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
        <FilterPopoverButton
          label={t('filterSet')}
          activeCount={discSetKeys.length}
        >
          <DiscSetMultiAutocomplete
            totals={setTotal}
            discSetKeys={discSetKeys}
            setDiscSetKeys={(discSetKeys) =>
              filterOptionDispatch({ discSetKeys })
            }
          />
        </FilterPopoverButton>
        <FilterPopoverButton
          label={t('mainStat')}
          activeCount={mainStatKeys.length}
        >
          <DiscMainStatMultiAutocomplete
            totals={mainStatTotal}
            mainStatKeys={mainStatKeys}
            setMainStatKeys={(mainStatKeys) =>
              filterOptionDispatch({ mainStatKeys })
            }
          />
        </FilterPopoverButton>
        <FilterPopoverButton
          label={t('filterSubstats')}
          activeCount={substats.length}
        >
          <SubstatMultiAutocomplete
            fullWidth
            totals={subStatTotal}
            substatKeys={substats}
            setSubstatKeys={(substats) => filterOptionDispatch({ substats })}
            allSubstatKeys={[...allDiscSubStatKeys]}
          />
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
            <DiscFilterControls
              columns={1}
              filterOption={filterOption}
              filterOptionDispatch={filterOptionDispatch}
              totals={totals}
            />
          </Suspense>
        </FilterDrawerButton>
        <CommandBarSpacer />
        {count}
        <Button
          size="small"
          color="secondary"
          variant="text"
          onClick={onShowDup}
          startIcon={<DifferenceIcon />}
        >
          {t('duplicates')}
        </Button>
        <Button size="small" onClick={onAdd} startIcon={<AddIcon />}>
          {t('addDisc')}
        </Button>
      </CommandBar>
      <Suspense
        fallback={
          <Skeleton
            variant="rectangular"
            sx={{ width: '100%', height: '100%', minHeight: 5000 }}
          />
        }
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 1,
          }}
        >
          {discsIdsToShow.map((discId) => (
            <DiscRowCard key={discId} discId={discId} onEdit={onEdit} />
          ))}
        </Box>
        {discIds.length !== discsIdsToShow.length && (
          <Skeleton
            ref={(node) => {
              if (!node) return
              setTriggerElement(node)
            }}
            sx={{ borderRadius: 1 }}
            variant="rectangular"
            width="100%"
            height={DISC_ROW_CARD_HEIGHT_PX}
          />
        )}
      </Suspense>
    </>
  )
}

/**
 * One removable chip per active disc filter. Keys of filters that only the
 * drawer can change start with `more:`, so the drawer button can count them.
 */
function useActiveDiscFilterChips(
  filterOption: DiscFilterOption,
  dispatch: (option: Partial<DiscFilterOption>) => void
): ActiveFilterChip[] {
  const { t } = useTranslation(['disc', 'ui'])
  return useMemo(() => {
    const init = initialDiscFilterOption()
    const {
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
    if (!showInventory)
      chips.push({
        key: 'more:inventory',
        label: t('chips.hideInventory'),
        onDelete: () => dispatch({ showInventory: true }),
      })
    if (!showEquipped)
      chips.push({
        key: 'more:equipped',
        label: t('chips.hideEquipped'),
        onDelete: () => dispatch({ showEquipped: true, locations: [] }),
      })
    if (!showEquipped)
      locations.forEach((lk) =>
        chips.push({
          key: `more:loc:${lk}`,
          label: lk,
          onDelete: () =>
            dispatch({ locations: locations.filter((l) => l !== lk) }),
        })
      )
    return chips
  }, [filterOption, dispatch, t])
}
