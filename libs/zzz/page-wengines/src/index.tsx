import {
  useDataEntryBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import { SortByButton } from '@genshin-optimizer/common/ui'
import {
  filterFunction,
  objKeyMap,
  sortFunction,
} from '@genshin-optimizer/common/util'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import {
  allSpecialtyKeys,
  allWengineRarityKeys,
} from '@genshin-optimizer/zzz/consts'
import type { IDisplayWengine, WengineSortKey } from '@genshin-optimizer/zzz/db'
import { initialWengine } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import '@genshin-optimizer/zzz/i18n/routes'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import type { ActiveFilterChip } from '@genshin-optimizer/zzz/ui/command-bar'
import {
  ActiveFilterChips,
  CommandBar,
  CommandBarCount,
  CommandBarSearch,
  CommandBarSpacer,
  FilterDrawerButton,
} from '@genshin-optimizer/zzz/ui/command-bar'
import { InventoryGrid } from '@genshin-optimizer/zzz/ui/inventory-grid'
import { WengineToggle } from '@genshin-optimizer/zzz/ui/toggles'
import {
  useWengineNames,
  WENGINE_ROW_CARD_HEIGHT_PX,
  WengineRowCard,
  WengineRowTooltip,
  wengineFilterConfigs,
  wengineSortConfigs,
  wengineSortMap,
} from '@genshin-optimizer/zzz/ui/wengine'
import AddIcon from '@mui/icons-material/Add'
import ClearIcon from '@mui/icons-material/Clear'
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useAddedWengine } from './useAddedWengine'
import { useWengineMove } from './useWengineMove'
import WengineFilter, { ownerFilter } from './WengineFilter'

const WengineSelectionModal = lazy(() =>
  import('./modals.js').then(({ WengineSelectionModal }) => ({
    default: WengineSelectionModal,
  }))
)
const WengineEditor = lazy(() =>
  import('./modals.js').then(({ WengineEditor }) => ({
    default: WengineEditor,
  }))
)
const sortKeys = Object.keys(wengineSortMap)
export default function PageWengine() {
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'))
  const compactSort = useMediaQuery(useTheme().breakpoints.down('xl'))
  const { t, i18n } = useTranslation([
    'page_wengine',
    'disc',
    'ui',
    'common',
    'charNames_gen',
    'wengineNames_gen',
  ])
  const names = useWengineNames()
  const filterConfigs = useMemo(() => wengineFilterConfigs(names), [names])
  const labels = useMemo(
    () => ({
      names,
      rank: t('disc:rank'),
      specialties: objKeyMap(allSpecialtyKeys, (key) => t(`specialty.${key}`)),
      // Resolve the templates once per locale, outside synchronous scrolling.
      level: t('card.level', { skipInterpolation: true }),
      phase: t('ui:phase', { skipInterpolation: true }),
      owner: t('card.owner', { skipInterpolation: true }),
      locked: t('card.unlock', { skipInterpolation: true }),
      unlocked: t('card.lock', { skipInterpolation: true }),
      edit: t('card.edit', { skipInterpolation: true }),
    }),
    [names, t]
  )
  const { database } = useDatabaseContext()
  const inventoryLocked = useInventoryLocked()
  const searchInput = useRef<HTMLInputElement>(null)
  const movement = useWengineMove(searchInput)
  const { moveWengine, saveWengine, moveNotice } = movement
  // Keep the filter state after closing, but defer the first import until needed.
  const [newWengineModalShow, setNewWengineModalShow] = useState<boolean>()
  const displayWengine = useDataEntryBase(database.displayWengine)
  const [searchTerm, setSearchTerm] = useState('')
  const returnFocusId = useRef('')
  const deferredSearchTerm = useDeferredValue(searchTerm)

  const [selection, setSelection] = useState<{
    id: string
    identity: symbol
  }>()
  // IDs can be reused after deletion or when a different slot takes over.
  const editWengineId =
    selection && database.wengines.identity(selection.id) === selection.identity
      ? selection.id
      : ''
  const editWengine = useCallback(
    (id: string) => {
      if (id) returnFocusId.current = id
      setSelection(
        id ? { id, identity: database.wengines.identity(id) } : undefined
      )
    },
    [database]
  )

  const [newWengineKey, setNewWengineKey] = useState<WengineKey>()
  const addition = useAddedWengine(
    names,
    searchTerm,
    () => setSearchTerm(''),
    movement
  )

  const {
    sortType,
    ascending,
    specialty,
    rarity,
    locked,
    showEquipped,
    showInventory,
    locations,
  } = displayWengine

  // A new query, filter or sort starts at the first result. Saving, opening
  // an editor and explicitly revealing a copy must keep their own anchors.
  const viewKey = JSON.stringify([
    searchTerm,
    sortType,
    ascending,
    specialty,
    rarity,
    locked,
    showEquipped,
    showInventory,
    locations,
  ])
  const previousView = useRef(viewKey)
  const revealing = addition.target?.reveal
  useEffect(() => {
    if (previousView.current === viewKey) return
    previousView.current = viewKey
    if (!revealing && window.scrollY) window.scrollTo(0, 0)
  }, [viewKey, revealing])

  const allWengines = useDataManagerValues(database.wengines)
  const totalWengineNum = allWengines.length
  const matchesFilters = useMemo(
    () =>
      filterFunction(
        {
          specialty,
          rarity,
          name: deferredSearchTerm,
          locked,
          showInventory,
          showEquipped,
          locations,
        },
        filterConfigs
      ),
    [
      filterConfigs,
      specialty,
      rarity,
      deferredSearchTerm,
      locked,
      showInventory,
      showEquipped,
      locations,
    ]
  )
  const nameLocale = sortType === 'name' ? i18n.language : undefined
  const sortConfigs = useMemo(
    () => wengineSortConfigs(names, nameLocale),
    [names, nameLocale]
  )
  const wengines = useMemo(
    () =>
      allWengines
        .filter(matchesFilters)
        .sort(
          sortFunction(wengineSortMap[sortType] ?? [], ascending, sortConfigs)
        ),
    [allWengines, sortConfigs, matchesFilters, sortType, ascending]
  )
  // Only specialty counts are visible in the command bar. The rest are
  // computed by WengineFilter when the drawer mounts.
  const specialtyTotals = useMemo(() => {
    const totals = objKeyMap(allSpecialtyKeys, () => 0)
    for (const { key } of allWengines) totals[getWengineStat(key).type]++
    return totals
  }, [allWengines])
  const counts = useMemo(() => {
    const counts = objKeyMap(allSpecialtyKeys, (key) => ({
      current: 0,
      total: specialtyTotals[key],
    }))
    for (const { key } of wengines) counts[getWengineStat(key).type].current++
    return counts
  }, [specialtyTotals, wengines])

  const resetFilters = useCallback(() => {
    database.displayWengine.set({ action: 'reset' })
  }, [database])
  const clearSearch = () => {
    setSearchTerm('')
    searchInput.current?.focus()
  }
  const clearAll = () => {
    resetFilters()
    clearSearch()
  }

  useEffect(() => {
    if (!inventoryLocked) return
    setNewWengineKey(undefined)
    setNewWengineModalShow(undefined)
    if (editWengineId) editWengine('')
  }, [inventoryLocked, editWengineId, editWengine])
  useEffect(() => {
    const id = returnFocusId.current
    if (!id || editWengineId || wengines.some((item) => item.id === id)) return
    returnFocusId.current = ''
    if (document.activeElement === document.body) searchInput.current?.focus()
  }, [editWengineId, wengines])

  const initial = newWengineKey
    ? initialWengine(newWengineKey)
    : database.wengines.get(editWengineId)
  const closeEditor = () => {
    if (newWengineKey) setNewWengineKey(undefined)
    else editWengine('')
  }

  const allSpecialtiesRef = useRef<HTMLButtonElement>(null)
  const chips = useMemo(() => {
    const chips: ActiveFilterChip[] = []
    const set = database.displayWengine.set.bind(database.displayWengine)
    if (specialty.length !== allSpecialtyKeys.length) {
      const names = specialty.map((s) => t(`specialty.${s}`)).join(', ')
      chips.push({
        key: 'specialty',
        label: names,
        removeLabel: t('specialty.remove', { names }),
        onDelete: () => {
          set({ specialty: [...allSpecialtyKeys] })
          allSpecialtiesRef.current?.focus()
        },
      })
    }
    function drawerChip(
      key: string,
      label: string,
      reset: Partial<IDisplayWengine>
    ) {
      chips.push({
        key: `more:${key}`,
        label,
        removeLabel: t('inventory.removeFilter', { label }),
        onDelete: () => {
          set(reset)
          searchInput.current?.focus()
        },
      })
    }
    if (rarity.length !== allWengineRarityKeys.length)
      drawerChip(
        'rarity',
        t('disc:chips.rarity', { value: rarity.join(', ') }),
        { rarity: [...allWengineRarityKeys] }
      )
    if (locked.length === 1)
      drawerChip(
        'locked',
        t(
          locked[0] === 'locked'
            ? 'disc:chips.lockedOnly'
            : 'disc:chips.unlockedOnly'
        ),
        { locked: ['locked', 'unlocked'] }
      )
    if (!showInventory)
      drawerChip('inventory', t('disc:chips.hideInventory'), {
        showInventory: true,
      })
    if (!showEquipped && !locations.length)
      drawerChip('equipped', t('disc:chips.hideEquipped'), ownerFilter([]))
    if (!showEquipped)
      locations.forEach((lk) =>
        drawerChip(
          `loc:${lk}`,
          t('disc:inventory.owners', {
            owners: t(`charNames_gen:${lk}`),
          }),
          ownerFilter(locations.filter((l) => l !== lk))
        )
      )
    return chips
  }, [
    database,
    specialty,
    rarity,
    locked,
    showInventory,
    showEquipped,
    locations,
    t,
  ])
  const drawerOnlyCount = chips.filter((c) => c.key.startsWith('more:')).length
  const addButton = (
    <>
      <Button
        ref={addition.addButton}
        disabled={inventoryLocked}
        size="small"
        onClick={() => {
          addition.dismiss()
          setNewWengineModalShow(true)
        }}
        startIcon={<AddIcon />}
        sx={{
          '@media (max-width: 339px)': {
            '& .MuiButton-startIcon': { display: 'none' },
          },
        }}
      >
        {t('addWengine')}
      </Button>
      {addition.notice}
    </>
  )
  const noMatches = totalWengineNum > 0 && wengines.length === 0
  const countProps = {
    count: wengines.length,
    total: totalWengineNum,
    label: t('inventory.wengines', { count: totalWengineNum }),
  }

  return (
    <Box
      onKeyDown={(event) => {
        if (
          movement.undo &&
          !initial &&
          !newWengineModalShow &&
          !event.repeat &&
          event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          event.code === 'KeyU' &&
          !(event.target as HTMLElement).closest('[role="dialog"]')
        ) {
          event.preventDefault()
          movement.undo.run()
        }
      }}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        // Leave room to scroll the last card above Undo and the back-to-top button.
        paddingBottom: wengines.length ? `${WENGINE_ROW_CARD_HEIGHT_PX}px` : 0,
        '& li:focus': { outline: '2px solid currentColor', outlineOffset: 2 },
      }}
    >
      <Suspense fallback={false}>
        {!inventoryLocked && newWengineModalShow !== undefined && (
          <WengineSelectionModal
            show={newWengineModalShow}
            onHide={() => setNewWengineModalShow(false)}
            onSelect={setNewWengineKey}
          />
        )}
      </Suspense>
      <Suspense fallback={false}>
        {!inventoryLocked && initial && (
          <WengineEditor
            key={initial.id}
            initial={initial}
            onSave={(draft) => {
              const id = saveWengine(draft)
              if (!id) return
              if (!draft.id) addition.announce(id)
              else if (!matchesFilters(draft)) addition.announce(id, 'edited')
              closeEditor()
            }}
            onClose={closeEditor}
          />
        )}
      </Suspense>
      <CommandBar
        chips={
          !!chips.length && (
            <Box
              sx={{
                maxHeight: { xs: 'min(6rem, 18dvh)', sm: 'none' },
                overflowY: 'auto',
              }}
            >
              <ActiveFilterChips
                chips={chips}
                onClearAll={noMatches ? undefined : clearAll}
              />
            </Box>
          )
        }
      >
        <Box sx={{ flex: compact ? '1 1 160px' : '0 1 200px', minWidth: 0 }}>
          <CommandBarSearch
            width={1}
            value={searchTerm}
            onChange={setSearchTerm}
            label={t('wengineName')}
            inputRef={searchInput}
            endAdornment={
              searchTerm && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label={t('inventory.clearSearch')}
                    onClick={clearSearch}
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              )
            }
          />
        </Box>
        {compact && addButton}
        <WengineToggle
          showAll
          allButtonRef={allSpecialtiesRef}
          onChange={(specialty) => database.displayWengine.set({ specialty })}
          value={specialty}
          totals={counts}
          size="small"
          sx={{ '& .MuiToggleButton-root': { py: 0.25, minWidth: 0 } }}
        />
        <FilterDrawerButton
          buttonSx={{ color: 'common.white', borderColor: 'text.secondary' }}
          activeCount={drawerOnlyCount}
          title={t('wengineFilterTitle')}
          count={<CommandBarCount {...countProps} />}
          onReset={resetFilters}
          resetLabel={t('disc:resetFilters')}
        >
          {searchTerm && (
            <Stack direction="row" sx={{ alignItems: 'center', mb: 2, gap: 1 }}>
              <Typography
                variant="body2"
                sx={{ flex: 1, overflowWrap: 'anywhere' }}
              >
                {t('wengineName')} <strong>{searchTerm}</strong>
              </Typography>
              <Button
                size="small"
                color="secondary"
                onClick={() => setSearchTerm('')}
              >
                {t('inventory.clearSearch')}
              </Button>
            </Stack>
          )}
          <WengineFilter allWengines={allWengines} wengines={wengines} />
        </FilterDrawerButton>
        {!compact && <CommandBarSpacer />}
        <Box
          sx={{
            display: { xs: 'block', sm: 'contents' },
            flex: '1 1 0',
            textAlign: 'center',
          }}
        >
          <CommandBarCount {...countProps} compact={compact} />
        </Box>
        <SortByButton
          compact={compactSort}
          size="small"
          sortKeys={[...sortKeys]}
          value={sortType}
          onChange={(sortType) =>
            database.displayWengine.set({
              sortType: sortType as WengineSortKey,
            })
          }
          ascending={ascending}
          onChangeAsc={(ascending) =>
            database.displayWengine.set({ ascending })
          }
        />
        {!compact && addButton}
      </CommandBar>
      {!initial && !newWengineModalShow && addition.hasMoveNotice && moveNotice}
      {wengines.length ? (
        <InventoryGrid
          tooltip={WengineRowTooltip}
          items={wengines}
          onCardFocus={(id) => {
            returnFocusId.current = id
          }}
          target={addition.target}
          cardHeight={WENGINE_ROW_CARD_HEIGHT_PX}
          renderCard={(wengine, imagePriority) => (
            <WengineRowCard
              imagePriority={imagePriority}
              wengine={wengine}
              locked={inventoryLocked}
              labels={labels}
              onEdit={editWengine}
              onMove={moveWengine}
            />
          )}
        />
      ) : (
        <Stack
          spacing={1.5}
          sx={{ py: 6, px: 2, textAlign: 'center', alignItems: 'center' }}
        >
          <Typography variant="h5" component="h2">
            {noMatches ? t('inventory.noMatches') : t('inventory.empty')}
          </Typography>
          {noMatches ? (
            <Button onClick={clearAll}>{t('ui:clearAll')}</Button>
          ) : (
            <Typography color="text.secondary">
              {t('inventory.getStarted')}
            </Typography>
          )}
        </Stack>
      )}
    </Box>
  )
}
