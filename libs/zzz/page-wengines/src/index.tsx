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
import type { WengineSortKey } from '@genshin-optimizer/zzz/db'
import { initialWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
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
import { LocationOptionsProvider } from '@genshin-optimizer/zzz/ui/location'
import { WengineToggle } from '@genshin-optimizer/zzz/ui/toggles'
import {
  useWengineNames,
  WENGINE_ROW_CARD_HEIGHT_PX,
  WengineRowCard,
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
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useAddedWengine } from './useAddedWengine'
import { useWengineMove } from './useWengineMove'
import WengineFilter, { useWengineFilterTotals } from './WengineFilter'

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
  const { t, i18n } = useTranslation([
    'page_wengine',
    'disc',
    'ui',
    'common',
    'charNames_gen',
  ])
  const names = useWengineNames()
  const collator = useMemo(
    () => new Intl.Collator(i18n.language),
    [i18n.language]
  )
  const labels = useMemo(
    () => ({
      names,
      location: t('disc:filterLocation.location'),
      rank: t('disc:rank'),
      specialties: objKeyMap(allSpecialtyKeys, (key) => t(`specialty.${key}`)),
      level: (value: number) => t('card.level', { value }),
      phase: (value: number) => t('ui:phase', { value }),
      actions: (name: string, level: number, phase: number) => {
        const copy = { name, level, phase }
        return {
          locked: t('card.unlock', copy),
          unlocked: t('card.lock', copy),
          edit: t('card.edit', copy),
        }
      },
    }),
    [names, t]
  )
  const { database } = useDatabaseContext()
  const movement = useWengineMove()
  const { moveWengine, saveWengine, moveNotice } = movement
  // Keep the filter state after closing, but defer the first import until needed.
  const [newWengineModalShow, setNewWengineModalShow] = useState<boolean>()
  const displayWengine = useDataEntryBase(database.displayWengine)
  const [searchTerm, setSearchTerm] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const deferredSearchTerm = useDeferredValue(searchTerm)

  const editWengine = useCallback(
    (id: string) => {
      database.displayWengine.set({ editWengineId: id })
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

  const allWegines = useDataManagerValues(database.wengines)
  const totalWengineNum = allWegines.length
  const wengineIds = useMemo(
    () =>
      allWegines
        .filter(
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
            wengineFilterConfigs(names)
          )
        )
        .sort(
          sortType === 'name'
            ? (a, b) =>
                (ascending ? 1 : -1) *
                collator.compare(names[a.key], names[b.key])
            : sortFunction(
                wengineSortMap[sortType] ?? [],
                ascending,
                wengineSortConfigs(names)
              )
        )
        .map((key) => key.id),
    [
      allWegines,
      names,
      collator,
      specialty,
      rarity,
      deferredSearchTerm,
      locked,
      showInventory,
      showEquipped,
      locations,
      sortType,
      ascending,
    ]
  )
  const totals = useWengineFilterTotals(wengineIds)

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

  const { editWengineId } = displayWengine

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
    if (rarity.length !== allWengineRarityKeys.length)
      chips.push({
        key: 'more:rarity',
        label: t('disc:chips.rarity', { value: rarity.join(', ') }),
        onDelete: () => set({ rarity: [...allWengineRarityKeys] }),
      })
    if (locked.length === 1)
      chips.push({
        key: 'more:locked',
        label: t(
          locked[0] === 'locked'
            ? 'disc:chips.lockedOnly'
            : 'disc:chips.unlockedOnly'
        ),
        onDelete: () => set({ locked: ['locked', 'unlocked'] }),
      })
    if (!showInventory)
      chips.push({
        key: 'more:inventory',
        label: t('disc:chips.hideInventory'),
        onDelete: () => set({ showInventory: true }),
      })
    if (!showEquipped && !locations.length)
      chips.push({
        key: 'more:equipped',
        label: t('disc:chips.hideEquipped'),
        onDelete: () => set({ showEquipped: true, locations: [] }),
      })
    if (!showEquipped)
      locations.forEach((lk) =>
        chips.push({
          key: `more:loc:${lk}`,
          label: t('disc:inventory.owners', {
            owners: t(`charNames_gen:${lk}`),
          }),
          onDelete: () => {
            const remaining = locations.filter((l) => l !== lk)
            set({ locations: remaining, showEquipped: remaining.length === 0 })
          },
        })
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
        size="small"
        onClick={() => {
          addition.dismiss()
          setNewWengineModalShow(true)
        }}
        startIcon={<AddIcon />}
      >
        {t('addWengine')}
      </Button>
      {addition.notice}
    </>
  )
  const noMatches = totalWengineNum > 0 && wengineIds.length === 0
  const countProps = {
    count: wengineIds.length,
    total: totalWengineNum,
    label: t('inventory.wengines', { count: totalWengineNum }),
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        // Let the final row scroll clear of Undo when revealing an equipped copy.
        paddingBottom: moveNotice ? `${WENGINE_ROW_CARD_HEIGHT_PX}px` : 0,
        '& li:focus': { outline: '2px solid currentColor', outlineOffset: 2 },
      }}
    >
      <Suspense fallback={false}>
        {newWengineModalShow !== undefined && (
          <WengineSelectionModal
            show={newWengineModalShow}
            onHide={() => setNewWengineModalShow(false)}
            onSelect={setNewWengineKey}
          />
        )}
      </Suspense>
      <Suspense fallback={false}>
        {initial && (
          <WengineEditor
            key={initial.id}
            initial={initial}
            onSave={(draft) => {
              const id = saveWengine(draft)
              if (!id) return
              if (!draft.id) addition.announce(id)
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
          totals={totals.wengineTotals}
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
          <WengineFilter totals={totals} />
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
          compact={compact}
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
      {wengineIds.length ? (
        <LocationOptionsProvider>
          <InventoryGrid
            ids={wengineIds}
            target={addition.target}
            cardHeight={WENGINE_ROW_CARD_HEIGHT_PX}
            renderCard={(id) => (
              <WengineRowCard
                wengineId={id}
                labels={labels}
                onEdit={editWengine}
                onMove={moveWengine}
              />
            )}
          />
        </LocationOptionsProvider>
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
