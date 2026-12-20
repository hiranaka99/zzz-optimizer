import { SolidToggleButtonGroup } from '@genshin-optimizer/common/ui'
import { bulkCatTotal, handleMultiSelect } from '@genshin-optimizer/common/util'
import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import {
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSetKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  allLocationKeys,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { useInventoryDiscs } from '@genshin-optimizer/zzz/db-ui'
import type { DiscFilterOption } from '@genshin-optimizer/zzz/util'
import BusinessCenterIcon from '@mui/icons-material/BusinessCenter'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import PersonSearchIcon from '@mui/icons-material/PersonSearch'
import {
  alpha,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  darken,
  Grid,
  ToggleButton,
  Typography,
} from '@mui/material'
import Stack from '@mui/system/Stack'
import { memo, Suspense, useMemo } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { LocationFilterMultiAutocomplete } from '../Character/LocationFilterMultiAutocomplete'
import { DiscSlotToggle } from '../toggles'
import { DiscLevelSlider } from './DiscLevelSlider'
import { DiscMainStatMultiAutocomplete } from './DiscMainStatMultiAutocomplete'
import { DiscSetMultiAutocomplete } from './DiscSetMultiAutocomplete'
import { SubstatMultiAutocomplete } from './SubstatMultiAutocomplete'

const lockedValues = ['locked', 'unlocked'] as const
const excludedValues = ['excluded', 'included'] as const

const rarityHandler = handleMultiSelect([...allDiscRarityKeys])
const lineHandler = handleMultiSelect([1, 2, 3, 4])
const lockedHandler = handleMultiSelect([...lockedValues])
const excludedHandler = handleMultiSelect([...excludedValues])
interface DiscFilterDisplayProps {
  filterOption: DiscFilterOption
  filterOptionDispatch: (option: Partial<DiscFilterOption>) => void
  filteredIds: string[]
  disableSlotFilter?: boolean
  enableExclusionFilter?: boolean
  excludedIds?: string[]
  /** 1 stacks every group in one column, e.g. inside a narrow drawer */
  columns?: 1 | 2
}

/**
 * Per-category disc counts ("current" = among the filtered discs) used to label
 * every filter control.
 */
export function useDiscFilterTotals({
  allDiscs,
  filteredIds,
  slotKeys,
  disableSlotFilter = false,
  excludedIds,
}: {
  allDiscs: readonly ICachedDisc[]
  filteredIds: string[]
  slotKeys: DiscSlotKey[]
  disableSlotFilter?: boolean | undefined
  excludedIds?: string[] | undefined
}) {
  const swapSlot = disableSlotFilter ? slotKeys[0] : undefined
  const filtered = useMemo(() => new Set(filteredIds), [filteredIds])
  const exclusions = useMemo(
    () => (excludedIds?.length ? new Set(excludedIds) : undefined),
    [excludedIds]
  )
  return useMemo(() => {
    const catKeys = {
      rarityTotal: allDiscRarityKeys,
      slotTotal: allDiscSlotKeys,
      lockedTotal: ['locked', 'unlocked'],
      linesTotal: [0, 1, 2, 3, 4],
      equippedTotal: ['equipped', 'unequipped'],
      setTotal: allDiscSetKeys,
      mainStatTotal: allDiscMainStatKeys,
      subStatTotal: allDiscSubStatKeys,
      locationTotal: [...allLocationKeys, ''],
      excludedTotal: ['excluded', 'included'],
    } as const
    return bulkCatTotal(catKeys, (ctMap) =>
      allDiscs.forEach((disc) => {
        // A swap counts only discs that fit the fixed slot.
        if (disableSlotFilter && disc.slotKey !== swapSlot) return
        const { id, rarity, slotKey, location, setKey, mainStatKey, substats } =
          disc
        const lock = disc.lock ? 'locked' : 'unlocked'
        const lns = disc.substats.length
        const equipped = location ? 'equipped' : 'unequipped'
        const excluded = exclusions?.has(id) ? 'excluded' : 'included'
        const current = filtered.has(id)
        ctMap['rarityTotal'][rarity].total++
        ctMap['slotTotal'][slotKey].total++
        ctMap['lockedTotal'][lock].total++
        ctMap['linesTotal'][lns] && ctMap['linesTotal'][lns].total++
        ctMap['equippedTotal'][equipped].total++
        ctMap['setTotal'][setKey].total++
        ctMap['mainStatTotal'][mainStatKey].total++
        substats.forEach((sub) => {
          const subKey = sub.key
          if (!subKey) return
          ctMap['subStatTotal'][subKey].total++
          if (current) ctMap['subStatTotal'][subKey].current++
        })
        if (location) ctMap['locationTotal'][location].total++
        ctMap['excludedTotal'][excluded].total++

        if (current) {
          ctMap['rarityTotal'][rarity].current++
          ctMap['slotTotal'][slotKey].current++
          ctMap['lockedTotal'][lock].current++
          ctMap['linesTotal'][lns].current++
          ctMap['equippedTotal'][equipped].current++
          ctMap['setTotal'][setKey].current++
          ctMap['mainStatTotal'][mainStatKey].current++
          if (location) ctMap['locationTotal'][location].current++
          ctMap['excludedTotal'][excluded].current++
        }
      })
    )
  }, [allDiscs, disableSlotFilter, exclusions, swapSlot, filtered])
}

export function DiscFilterDisplay(props: DiscFilterDisplayProps) {
  return <DiscFilterPanel {...props} allDiscs={useInventoryDiscs()} />
}

export function DiscFilterPanel({
  allDiscs,
  filteredIds,
  excludedIds,
  ...props
}: DiscFilterDisplayProps & { allDiscs: readonly ICachedDisc[] }) {
  const totals = useDiscFilterTotals({
    allDiscs,
    filteredIds,
    slotKeys: props.filterOption.slotKeys,
    disableSlotFilter: props.disableSlotFilter,
    excludedIds,
  })
  return <DiscFilterControls {...props} totals={totals} />
}

export const DiscFilterControls = memo(function DiscFilterControls({
  filterOption,
  filterOptionDispatch,
  disableSlotFilter = false,
  enableExclusionFilter = false,
  columns = 2,
  totals,
}: Omit<DiscFilterDisplayProps, 'filteredIds' | 'excludedIds'> & {
  totals: ReturnType<typeof useDiscFilterTotals>
}) {
  const { t } = useTranslation(['disc', 'ui'])
  const groupSize = { xs: 12, md: columns === 1 ? 12 : 6 }

  const {
    discSetKeys = [],
    mainStatKeys = [],
    rarity = [],
    slotKeys = [],
    levelLow = 0,
    levelHigh = 15,
    substats = [],
    locations,
    showEquipped,
    showInventory,
    locked = [...lockedValues],
    lines = [],
    excluded = [...excludedValues],
  } = filterOption

  const {
    rarityTotal,
    slotTotal,
    lockedTotal,
    linesTotal,
    equippedTotal,
    setTotal,
    mainStatTotal,
    subStatTotal,
    locationTotal,
    excludedTotal,
  } = totals
  return (
    <Box
      sx={(theme) => ({
        '& .MuiToggleButtonGroup-root .MuiToggleButton-root.Mui-selected, & .MuiButton-contained.MuiButton-colorSuccess':
          {
            bgcolor: darken(theme.palette.success.main, 0.24),
            color: 'common.white',
            '&:hover': { bgcolor: darken(theme.palette.success.main, 0.34) },
          },
        '& .MuiToggleButton-root .MuiChip-root, & .MuiButton-root .MuiChip-root':
          {
            bgcolor: alpha(theme.palette.common.black, 0.2),
            color: 'common.white',
            height: 'auto',
            minHeight: 24,
            '& .MuiChip-label': {
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              px: 0.5,
            },
          },
      })}
    >
      <Grid container spacing={1}>
        {/* left */}
        <Grid
          size={groupSize}
          sx={{
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* General */}
          <Trans t={t} i18nKey="subheadings.general" />
          <Stack spacing={1}>
            <Divider sx={{ bgcolor: 'contentNormal.light' }} />
            {/* Disc level filter */}
            <Typography variant="body2" color="text.secondary">
              {t('inventory.level')}
            </Typography>
            <Card>
              <DiscLevelSlider
                levelLow={levelLow}
                levelHigh={levelHigh}
                setLow={(levelLow) => filterOptionDispatch({ levelLow })}
                setHigh={(levelHigh) => filterOptionDispatch({ levelHigh })}
                setBoth={(levelLow, levelHigh) =>
                  filterOptionDispatch({ levelLow, levelHigh })
                }
              />
            </Card>
            {/* Disc rarity filter */}
            <SolidToggleButtonGroup fullWidth value={rarity} size="small">
              {allDiscRarityKeys.map((rarityKey) => (
                <ToggleButton
                  key={rarityKey}
                  sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}
                  value={rarityKey}
                  onClick={() =>
                    filterOptionDispatch({
                      rarity: rarityHandler(rarity, rarityKey),
                    })
                  }
                >
                  {rarityKey}
                  <Chip label={rarityTotal[rarityKey]} size="small" />
                </ToggleButton>
              ))}
            </SolidToggleButtonGroup>
            {/* Number of Sub stats filter */}
            <SolidToggleButtonGroup fullWidth value={lines} size="small">
              {[1, 2, 3, 4].map((line) => (
                <ToggleButton
                  key={line}
                  sx={{
                    flexDirection: { xs: 'column', sm: 'row' },
                    gap: { xs: 0.25, sm: 1 },
                    flexWrap: 'wrap',
                  }}
                  value={line}
                  onClick={() =>
                    filterOptionDispatch({
                      lines: lineHandler(lines, line) as Array<1 | 2 | 3 | 4>,
                    })
                  }
                >
                  <Box
                    sx={{
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t('sub', { count: line })}
                  </Box>
                  <Chip label={linesTotal[line]} size="small" />
                </ToggleButton>
              ))}
            </SolidToggleButtonGroup>
            {/* Disc Slot */}
            <Typography variant="body2" color="text.secondary">
              {t('slot')}
            </Typography>
            <DiscSlotToggle
              aria-label={t('slot')}
              disabled={disableSlotFilter}
              onChange={(slotKeys: DiscSlotKey[]) =>
                filterOptionDispatch({ slotKeys })
              }
              totals={slotTotal}
              value={slotKeys}
            />
          </Stack>
          <Stack
            spacing={1.5}
            sx={{
              pt: 1.5,
            }}
          >
            {/* Disc set dropdown */}
            <DiscSetMultiAutocomplete
              totals={setTotal}
              discSetKeys={discSetKeys}
              setDiscSetKeys={(discSetKeys) =>
                filterOptionDispatch({ discSetKeys })
              }
            />
            {/* Main stat dropdown */}
            <DiscMainStatMultiAutocomplete
              totals={mainStatTotal}
              mainStatKeys={mainStatKeys}
              setMainStatKeys={(mainStatKeys) =>
                filterOptionDispatch({ mainStatKeys })
              }
            />
            {/* Sub stat dropdown */}
            <SubstatMultiAutocomplete
              fullWidth
              totals={subStatTotal}
              substatKeys={substats}
              setSubstatKeys={(substats) => filterOptionDispatch({ substats })}
              allSubstatKeys={allDiscSubStatKeys}
            />
          </Stack>
        </Grid>
        {/* right */}
        <Grid
          size={groupSize}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
          }}
        >
          {/* Inventory */}
          <Box>
            <Trans t={t} i18nKey="subheadings.inventory" />
            <Stack spacing={1}>
              <Divider sx={{ bgcolor: 'contentNormal.light' }} />
              {/* exclusion + locked */}
              <SolidToggleButtonGroup fullWidth value={locked} size="small">
                {lockedValues.map((v, i) => (
                  <ToggleButton
                    key={v}
                    value={v}
                    sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}
                    onClick={() =>
                      filterOptionDispatch({ locked: lockedHandler(locked, v) })
                    }
                  >
                    {i ? <LockOpenIcon /> : <LockIcon />}
                    <Trans i18nKey={`ui:${v}`} t={t} />
                    <Box sx={{ flexBasis: { xs: '100%', sm: 'auto' } }}>
                      <Chip
                        label={lockedTotal[i ? 'unlocked' : 'locked']}
                        size="small"
                      />
                    </Box>
                  </ToggleButton>
                ))}
              </SolidToggleButtonGroup>
              {/* Excluded from optimization */}
              {enableExclusionFilter && (
                <SolidToggleButtonGroup fullWidth value={excluded} size="small">
                  {excludedValues.map((v, i) => (
                    <ToggleButton
                      key={v}
                      value={v}
                      sx={{ display: 'flex', gap: 1 }}
                      onClick={() =>
                        filterOptionDispatch({
                          excluded: excludedHandler(excluded, v),
                        })
                      }
                    >
                      {/* {i ? <OptimizationIcon /> : <ExcludeIcon />} */}
                      <Trans i18nKey={`ui:${v}`} t={t} />
                      <Chip
                        label={excludedTotal[i ? 'included' : 'excluded']}
                        size="small"
                      />
                    </ToggleButton>
                  ))}
                </SolidToggleButtonGroup>
              )}
              {/* All inventory toggle */}
              <Button
                startIcon={<BusinessCenterIcon />}
                aria-pressed={showInventory}
                color={showInventory ? 'success' : 'secondary'}
                onClick={() =>
                  filterOptionDispatch({ showInventory: !showInventory })
                }
              >
                {t('unequippedDiscs')}{' '}
                <Chip
                  sx={{ ml: 1 }}
                  label={equippedTotal['unequipped']}
                  size="small"
                />
              </Button>
              {/* All equipped toggle */}
              <Button
                startIcon={<PersonSearchIcon />}
                aria-pressed={showEquipped}
                color={showEquipped ? 'success' : 'secondary'}
                onClick={() =>
                  filterOptionDispatch({
                    showEquipped: !showEquipped,
                    locations: [],
                  })
                }
              >
                {t('equippedDiscs')}{' '}
                <Chip
                  sx={{ ml: 1 }}
                  label={equippedTotal['equipped']}
                  size="small"
                />
              </Button>
            </Stack>
            <Stack
              spacing={1.5}
              sx={{
                pt: 1.5,
              }}
            >
              {/* Filter characters */}
              <Suspense fallback={null}>
                <LocationFilterMultiAutocomplete
                  totals={locationTotal}
                  locations={showEquipped ? [] : locations}
                  setLocations={(locations) =>
                    filterOptionDispatch({
                      locations,
                      showEquipped: locations.length === 0,
                    })
                  }
                />
                <Typography variant="body2" color="text.secondary">
                  {t('inventory.chooseOwners')}
                </Typography>
              </Suspense>
            </Stack>
          </Box>
          {/* Role Value */}
        </Grid>
      </Grid>
    </Box>
  )
})
