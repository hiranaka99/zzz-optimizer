import {
  CardThemed,
  DropdownButton,
  SqBadge,
} from '@genshin-optimizer/common/ui'
import { toggleArr } from '@genshin-optimizer/common/util'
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
import { Button, CardContent, MenuItem, Stack, Typography } from '@mui/material'
import { Box } from '@mui/system'
import { visuallyHidden } from '@mui/utils'
import { memo, type RefObject, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { countDiscSets } from '../assumptions'
import { ActiveDiscFilters } from './ActiveFilters'
import { DiscSetFilter } from './DiscSetFilter'
import {
  EquipmentFilterDialog,
  EquipmentFilterToggle,
} from './EquipmentFilterControls'
import { LevelFilter } from './LevelFilter'
import { ProtectedAgentsButton } from './ProtectedAgents'
import {
  RecommendedIcon,
  RecommendedNote,
  useRecommendedDiscs,
} from './RecommendedDiscs'
import { SetConditionals } from './SetConditionals'

export const DiscFilter = memo(function DiscFilter({
  discSets,
  discsBySlot,
  opener,
  conditionalsOpener,
}: {
  discSets: ReturnType<typeof countDiscSets>
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
  opener: RefObject<HTMLButtonElement | null>
  conditionalsOpener: RefObject<HTMLButtonElement | null>
}) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  const { t } = useTranslation('page_optimize')
  return (
    <CardThemed bgt="light" sx={{ minWidth: 0, flexBasis: '24rem' }}>
      <CardContent>
        <Stack spacing={1} sx={{ containerType: 'inline-size' }}>
          <Box
            sx={{
              display: 'grid',
              gap: 1,
              gridTemplateColumns: 'repeat(3, auto)',
              '@container (min-width: 620px)': {
                gridTemplateColumns: 'repeat(6, auto)',
              },
              justifyContent: 'space-between',
            }}
          >
            {allDiscSlotKeys.map((key) => (
              <DiscTypo key={key} discsBySlot={discsBySlot} slotKey={key} />
            ))}
          </Box>
          <Box
            sx={{
              display: 'grid',
              gap: 1,
              gridTemplateColumns:
                'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))',
            }}
          >
            <EquipmentFilterDialog
              opener={opener}
              title={t('discFilters')}
              filters="disc"
            >
              <RecommendedNote />
              <LevelFilter gear="disc" />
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
              <Typography variant="body2" color="textSecondary">
                {t('squadDiscsLeftOut')}
              </Typography>
              <ProtectedAgentsButton />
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
              <Typography variant="body2" color="textSecondary">
                {t('allowRainbowDesc')}
              </Typography>
              <DiscSetFilter counts={discSets.counts} />
            </EquipmentFilterDialog>
            <SetConditionals
              eligible={discSets.conditionalSets}
              opener={conditionalsOpener}
            />
          </Box>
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
  const recommended = useRecommendedDiscs()
  const discSlotBtns = (slotKey: '4' | '5' | '6') => {
    const all: readonly DiscMainStatKey[] = discSlotToMainStatKeys[slotKey]
    const allowed = optConfig[`slot${slotKey}`]
    const allow = (keys: readonly DiscMainStatKey[]) =>
      database.optConfigs.set(optConfigId, { [`slot${slotKey}`]: [...keys] })
    return (
      <Box
        role="group"
        aria-label={t('discMainStat', { slot: slotKey })}
        sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}
      >
        <Box
          sx={{
            display: 'flex',
            flexBasis: '100%',
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <Box sx={{ mr: 1 }}>
            <DiscTypo slotKey={slotKey} discsBySlot={discsBySlot} />
          </Box>
          <Button
            variant="text"
            color="inherit"
            sx={{ minWidth: 0 }}
            disabled={allowed.length === all.length}
            onClick={() => allow(all)}
          >
            {t('allMainStats')}
          </Button>
          <DropdownButton
            focusMenu
            variant="text"
            color="inherit"
            title={t('onlyMainStat')}
          >
            {all.map((key) => (
              <MenuItem key={key} onClick={() => allow([key])}>
                <StatDisplay statKey={key} showPercent />
              </MenuItem>
            ))}
          </DropdownButton>
        </Box>
        {all.map((key) => {
          const selected = allowed.includes(key)
          return (
            <EquipmentFilterToggle
              key={key}
              selected={selected}
              color={selected ? 'success' : 'inherit'}
              variant="outlined"
              onClick={() => allow(toggleArr(allowed, key))}
            >
              <span style={visuallyHidden}>
                {t('discMainStat', { slot: slotKey })}
              </span>
              <StatDisplay statKey={key} showPercent />
              {recommended[`slot${slotKey}`].includes(key) && (
                <Box component="span" sx={{ ml: 0.5 }}>
                  <RecommendedIcon />
                  <span style={visuallyHidden}>{t('recommended')}</span>
                </Box>
              )}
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
          {discSlotBtns('4')}
          {discSlotBtns('5')}
          {discSlotBtns('6')}
        </Stack>
      </CardContent>
    </CardThemed>
  )
}
