import {
  useDataEntryBase,
  useDataManagerValues,
} from '@genshin-optimizer/common/database-ui'
import { ImgIcon, SortByButton } from '@genshin-optimizer/common/ui'
import {
  filterFunction,
  objKeyMap,
  sortFunction,
} from '@genshin-optimizer/common/util'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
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
import { Box, Button } from '@mui/material'
import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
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
  // Keep the filter state after closing, but defer the first import until needed.
  const [newWengineModalShow, setNewWengineModalShow] = useState<boolean>()
  const displayWengine = useDataEntryBase(database.displayWengine)
  const [searchTerm, setSearchTerm] = useState('')
  const deferredSearchTerm = useDeferredValue(searchTerm)

  const editWegine = useCallback(
    (key: string | undefined) => {
      database.displayWengine.set({ editWengineId: key })
    },
    [database]
  )

  const newWengine = useCallback(
    (wengineKey: WengineKey) => {
      editWegine(database.wengines.new(initialWengine(wengineKey)))
    },
    [database.wengines, editWegine]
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

  const resetEditWengine = useCallback(
    () => database.displayWengine.set({ editWengineId: '' }),
    [database]
  )
  const onReset = useCallback(() => {
    database.displayWengine.set({ action: 'reset' })
    setSearchTerm('')
  }, [database])

  const { editWengineId } = displayWengine

  // Validate wengineId to be an actual wengine
  if (editWengineId && !database.wengines.get(editWengineId)) resetEditWengine()

  const chips = useMemo(() => {
    const chips: ActiveFilterChip[] = []
    const set = database.displayWengine.set.bind(database.displayWengine)
    if (specialty.length !== allSpecialtyKeys.length)
      chips.push({
        key: 'specialty',
        label: (
          <Box component="span" sx={{ display: 'inline-flex', gap: 0.5 }}>
            {specialty.map((s) => (
              <ImgIcon key={s} src={specialtyDefIcon(s)} size={1.25} />
            ))}
          </Box>
        ),
        onDelete: () => set({ specialty: [...allSpecialtyKeys] }),
      })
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

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Suspense fallback={false}>
        {newWengineModalShow !== undefined && (
          <WengineSelectionModal
            show={newWengineModalShow}
            onHide={() => setNewWengineModalShow(false)}
            onSelect={newWengine}
          />
        )}
      </Suspense>
      <Suspense fallback={false}>
        {editWengineId && (
          <WengineEditor
            wengineId={editWengineId}
            footer
            onClose={resetEditWengine}
          />
        )}
      </Suspense>
      <CommandBar
        chips={
          <ActiveFilterChips
            chips={chips}
            onClearAll={chips.length > 1 ? onReset : undefined}
          />
        }
      >
        <CommandBarSearch
          value={searchTerm}
          onChange={setSearchTerm}
          label={t('wengineName')}
        />
        <WengineToggle
          onChange={(specialty) => database.displayWengine.set({ specialty })}
          value={specialty}
          totals={totals.wengineTotals}
          size="small"
          sx={{ '& .MuiToggleButton-root': { py: 0.25, minWidth: 0 } }}
        />
        <FilterDrawerButton
          activeCount={drawerOnlyCount}
          title={t('wengineFilterTitle')}
          onReset={onReset}
        >
          <WengineFilter totals={totals} />
        </FilterDrawerButton>
        <CommandBarSpacer />
        <CommandBarCount count={wengineIds.length} total={totalWengineNum} />
        <SortByButton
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
        <Button
          size="small"
          onClick={() => setNewWengineModalShow(true)}
          startIcon={<AddIcon />}
        >
          {t('addWengineShort')}
        </Button>
      </CommandBar>
      <LocationOptionsProvider>
        <InventoryGrid
          ids={wengineIds}
          cardHeight={WENGINE_ROW_CARD_HEIGHT_PX}
          renderCard={(id) => (
            <WengineRowCard
              wengineId={id}
              labels={labels}
              onEdit={editWegine}
            />
          )}
        />
      </LocationOptionsProvider>
    </Box>
  )
}
