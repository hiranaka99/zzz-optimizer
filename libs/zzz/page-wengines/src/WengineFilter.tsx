import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { SolidToggleButtonGroup } from '@genshin-optimizer/common/ui'
import {
  bulkCatTotal,
  handleMultiSelect,
  objKeyMap,
} from '@genshin-optimizer/common/util'
import {
  allLocationKeys,
  allSpecialtyKeys,
  allWengineRarityKeys,
} from '@genshin-optimizer/zzz/consts'
import type { IDisplayWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { LocationFilterMultiAutocomplete } from '@genshin-optimizer/zzz/ui/character'
import { WengineRarityToggle } from '@genshin-optimizer/zzz/ui/toggles'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import { Button, Chip, Stack, ToggleButton, Typography } from '@mui/material'
import { Suspense, useMemo } from 'react'
import { Trans, useTranslation } from 'react-i18next'

const selectedText = {
  color: 'common.black',
  '&:hover': { color: 'common.white' },
}
const countStyle = { bgcolor: 'contentDark.main', color: 'common.white' }

export const lockedValues = ['locked', 'unlocked'] as const

const lockedHandler = handleMultiSelect([...lockedValues])

export function ownerFilter(locations: IDisplayWengine['locations']) {
  return { locations, showEquipped: locations.length === 0 }
}

/** Per-category totals for the W-Engine filters, as "shown/total" counts. */
export function useWengineFilterTotals(wengineIds: string[]) {
  const { database } = useDatabaseContext()
  return useMemo(() => {
    const idSet = new Set(wengineIds)
    const catKeys = {
      lockedTotal: ['locked', 'unlocked'],
      equippedTotal: ['equipped', 'unequipped'],
      locationTotal: [...allLocationKeys, ''],
      wengineRarityTotals: [...allWengineRarityKeys],
    } as const
    const wengineTotals = objKeyMap(allSpecialtyKeys, () => ({
      current: 0,
      total: 0,
    }))
    const drawerTotals = bulkCatTotal(catKeys, (ctMap) =>
      database.wengines.entries.forEach(([id, wengine]) => {
        const location = wengine.location
        const lock = wengine.lock ? 'locked' : 'unlocked'
        const equipped = location ? 'equipped' : 'unequipped'
        const specialty = getWengineStat(wengine.key).type
        const rarity = getWengineStat(wengine.key).rarity
        ctMap['lockedTotal'][lock].total++
        ctMap['equippedTotal'][equipped].total++
        ctMap['locationTotal'][location].total++
        wengineTotals[specialty].total++
        if (rarity) ctMap['wengineRarityTotals'][rarity].total++
        if (idSet.has(id)) {
          ctMap['lockedTotal'][lock].current++
          ctMap['equippedTotal'][equipped].current++
          ctMap['locationTotal'][location].current++
          wengineTotals[specialty].current++
          if (rarity) ctMap['wengineRarityTotals'][rarity].current++
        }
      })
    )
    return { drawerTotals, wengineTotals }
  }, [database.wengines.entries, wengineIds])
}

/** The W-Engine filters that live in the "More filters" drawer. */
export default function WengineFilter({
  totals,
}: {
  totals: ReturnType<typeof useWengineFilterTotals>
}) {
  const { t } = useTranslation(['page_wengine', 'ui'])
  const { database } = useDatabaseContext()
  const state = useDataEntryBase(database.displayWengine)

  const { rarity, locked, showEquipped, showInventory, locations } = state
  const { lockedTotal, equippedTotal, locationTotal, wengineRarityTotals } =
    totals.drawerTotals

  return (
    <Stack spacing={2}>
      <Stack spacing={1}>
        <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
          {t('subheadings.rank')}
        </Typography>
        <WengineRarityToggle
          fullWidth
          onChange={(rarity) => database.displayWengine.set({ rarity })}
          value={rarity}
          totals={wengineRarityTotals}
          size="small"
        />
      </Stack>
      <Stack spacing={1}>
        <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
          <Trans t={t} i18nKey="subheadings.inventory" />
        </Typography>
        <SolidToggleButtonGroup fullWidth value={locked} size="small">
          {lockedValues.map((v, i) => (
            <ToggleButton
              key={v}
              value={v}
              sx={{ display: 'flex', gap: 1, '&&&.Mui-selected': selectedText }}
              onClick={() =>
                database.displayWengine.set({
                  locked: lockedHandler(locked, v),
                })
              }
            >
              {i ? <LockOpenIcon /> : <LockIcon />}
              <Trans t={t} i18nKey={`ui:${v}`} />
              <Chip
                label={lockedTotal[i ? 'unlocked' : 'locked']}
                size="small"
                sx={countStyle}
              />
            </ToggleButton>
          ))}
        </SolidToggleButtonGroup>
        <Button
          startIcon={
            showInventory ? <CheckBoxIcon /> : <CheckBoxOutlineBlankIcon />
          }
          aria-pressed={showInventory}
          color={showInventory ? 'success' : 'secondary'}
          sx={showInventory ? selectedText : undefined}
          onClick={() =>
            database.displayWengine.set({
              showInventory: !showInventory,
            })
          }
        >
          {t('wengineInInv')}{' '}
          <Chip
            sx={{ ml: 1, ...countStyle }}
            label={equippedTotal['unequipped']}
            size="small"
          />
        </Button>
        <Button
          startIcon={
            showEquipped ? <CheckBoxIcon /> : <CheckBoxOutlineBlankIcon />
          }
          aria-pressed={showEquipped}
          color={showEquipped ? 'success' : 'secondary'}
          sx={showEquipped ? selectedText : undefined}
          onClick={() =>
            database.displayWengine.set({
              showEquipped: !showEquipped,
              locations: [],
            })
          }
        >
          {t('equippedWengine')}{' '}
          <Chip
            sx={{ ml: 1, ...countStyle }}
            label={equippedTotal['equipped']}
            size="small"
          />
        </Button>
        <Typography variant="body2" color="text.secondary" role="status">
          {!showInventory && !showEquipped && !locations.length
            ? t('restoreScope')
            : t('chooseOwners')}
        </Typography>
        <Suspense fallback={null}>
          <LocationFilterMultiAutocomplete
            label={t('subheadings.agents')}
            totals={locationTotal}
            locations={showEquipped ? [] : locations}
            setLocations={(locations) =>
              database.displayWengine.set(ownerFilter(locations))
            }
          />
        </Suspense>
      </Stack>
    </Stack>
  )
}
