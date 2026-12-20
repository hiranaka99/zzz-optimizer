import { CardThemed, SqBadge } from '@genshin-optimizer/common/ui'
import { handleMultiSelect } from '@genshin-optimizer/common/util'
import type {
  DiscMainStatKey,
  DiscSlotKey,
} from '@genshin-optimizer/zzz/consts'
import {
  allDiscSlotKeys,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  OptConfigContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { StatDisplay } from '@genshin-optimizer/zzz/ui/character'
import { CardContent, Stack, Typography } from '@mui/material'
import { Box } from '@mui/system'
import { visuallyHidden } from '@mui/utils'
import { memo, type RefObject, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { ActiveDiscFilters } from './ActiveFilters'
import { DiscLevelFilter } from './DiscLevelFilter'
import { DiscSetFilter } from './DiscSetFilter'
import {
  EquipmentFilterDialog,
  EquipmentFilterToggle,
} from './EquipmentFilterControls'

export const DiscFilter = memo(function DiscFilter({
  discsBySlot,
  opener,
}: {
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
  opener: RefObject<HTMLButtonElement | null>
}) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { t } = useTranslation('page_optimize')
  return (
    <CardThemed bgt="light" sx={{ minWidth: 0, flexBasis: '24rem' }}>
      <CardContent>
        <Stack spacing={1}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1,
              justifyContent: 'space-between',
            }}
          >
            {allDiscSlotKeys.map((key) => (
              <DiscTypo key={key} discsBySlot={discsBySlot} slotKey={key} />
            ))}
          </Box>
          <EquipmentFilterDialog opener={opener} title={t('discFilters')}>
            <DiscLevelFilter />
            <MainStatSelector discsBySlot={discsBySlot} />
            <EquipmentFilterToggle
              selected={optConfig.useEquipped}
              onClick={() =>
                database.optConfigs.set(optConfigId, {
                  useEquipped: !optConfig.useEquipped,
                })
              }
            >
              {t('useEquippedDiscs')}
            </EquipmentFilterToggle>
            <EquipmentFilterToggle
              selected={optConfig.allowRainbow}
              onClick={() =>
                database.optConfigs.set(optConfigId, {
                  allowRainbow: !optConfig.allowRainbow,
                })
              }
            >
              {t('allowRainbow')}
            </EquipmentFilterToggle>
            <Typography variant="body2" color="text.secondary">
              {t('allowRainbowDesc')}
            </Typography>
            <DiscSetFilter discBySlot={discsBySlot} />
          </EquipmentFilterDialog>
          <ActiveDiscFilters opener={opener} />
        </Stack>
      </CardContent>
    </CardThemed>
  )
})
function DiscTypo({
  discsBySlot,
  slotKey,
}: {
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
  slotKey: DiscSlotKey
}) {
  const { t } = useTranslation('page_optimize')
  return (
    <Typography noWrap>
      {t('discSlot', { slot: slotKey })}{' '}
      <SqBadge color={discsBySlot[slotKey].length ? 'primary' : 'error'}>
        {discsBySlot[slotKey].length}
      </SqBadge>
    </Typography>
  )
}

function MainStatSelector({
  discsBySlot,
}: {
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
}) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { t } = useTranslation('page_optimize')
  const discSlotBtns = (slotKey: '4' | '5' | '6') => {
    const mainKeysHandler = handleMultiSelect([
      ...discSlotToMainStatKeys[slotKey],
    ])
    const keysMap = {
      '4': optConfig.slot4 ?? [],
      '5': optConfig.slot5 ?? [],
      '6': optConfig.slot6 ?? [],
    } as Record<'4' | '5' | '6', DiscMainStatKey[]>
    const funcMap = {
      '4': (slot4: DiscMainStatKey[]) =>
        database.optConfigs.set(optConfigId, { slot4 }),
      '5': (slot5: DiscMainStatKey[]) =>
        database.optConfigs.set(optConfigId, { slot5 }),
      '6': (slot6: DiscMainStatKey[]) =>
        database.optConfigs.set(optConfigId, { slot6 }),
    } as Record<'4' | '5' | '6', (slots: DiscMainStatKey[]) => void>
    return (
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {discSlotToMainStatKeys[slotKey].map((key) => {
          const selected = keysMap[slotKey].includes(key)
          return (
            <EquipmentFilterToggle
              key={key}
              selected={selected}
              color={selected ? 'primary' : 'inherit'}
              variant={selected ? 'contained' : 'outlined'}
              onClick={() =>
                funcMap[slotKey](mainKeysHandler([...keysMap[slotKey]], key))
              }
            >
              <span style={visuallyHidden}>
                {t('discMainStat', { slot: slotKey })}
              </span>
              <StatDisplay statKey={key} showPercent />
            </EquipmentFilterToggle>
          )
        })}
      </Box>
    )
  }
  return (
    <CardThemed bgt="light">
      <CardContent>
        <Stack spacing={1}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <DiscTypo slotKey="1" discsBySlot={discsBySlot} />
            <DiscTypo slotKey="2" discsBySlot={discsBySlot} />
            <DiscTypo slotKey="3" discsBySlot={discsBySlot} />
          </Box>
          <DiscTypo slotKey="4" discsBySlot={discsBySlot} />
          {discSlotBtns('4')}
          <DiscTypo slotKey="5" discsBySlot={discsBySlot} />
          {discSlotBtns('5')}
          <DiscTypo slotKey="6" discsBySlot={discsBySlot} />
          {discSlotBtns('6')}
        </Stack>
      </CardContent>
    </CardThemed>
  )
}
