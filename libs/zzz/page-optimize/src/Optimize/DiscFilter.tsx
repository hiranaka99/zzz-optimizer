import { useBoolState } from '@genshin-optimizer/common/react-util'
import { CardThemed, ModalWrapper, SqBadge } from '@genshin-optimizer/common/ui'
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
import { StatDisplay } from '@genshin-optimizer/zzz/ui'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import CloseIcon from '@mui/icons-material/Close'
import {
  Button,
  CardContent,
  CardHeader,
  Divider,
  IconButton,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import { Box } from '@mui/system'
import { Suspense, useContext, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ActiveDiscFilters } from './ActiveFilters'
import { DiscLevelFilter } from './DiscLevelFilter'
import { DiscSetFilter } from './DiscSetFilter'

export function DiscFilter({
  discsBySlot,
}: {
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
}) {
  const [show, onOpen, onClose] = useBoolState()
  const opener = useRef<HTMLButtonElement>(null)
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
          <DiscFilterModal
            show={show}
            onClose={onClose}
            discsBySlot={discsBySlot}
          />
          {/* TODO: localization */}
          <Button
            ref={opener}
            variant="outlined"
            color="inherit"
            fullWidth
            onClick={onOpen}
          >
            Disc Filter Config
          </Button>
          <ActiveDiscFilters opener={opener} />
        </Stack>
      </CardContent>
    </CardThemed>
  )
}
function DiscTypo({
  discsBySlot,
  slotKey,
}: {
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
  slotKey: DiscSlotKey
}) {
  return (
    <Typography>
      Disc {slotKey}{' '}
      <SqBadge color={discsBySlot[slotKey].length ? 'primary' : 'error'}>
        {discsBySlot[slotKey].length}
      </SqBadge>
    </Typography>
  )
}

function DiscFilterModal({
  discsBySlot,
  show,
  onClose,
  disabled,
}: {
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
  show: boolean
  onClose: () => void
  disabled?: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
  return (
    <ModalWrapper open={show} onClose={onClose}>
      <CardThemed>
        <CardHeader
          title="Disc Filter"
          action={
            <IconButton onClick={onClose}>
              <CloseIcon />
            </IconButton>
          }
        />
        <Divider />
        <CardContent>
          <Suspense fallback={<Skeleton width="100%" height={'500px'} />}>
            <Stack spacing={1}>
              <DiscLevelFilter disabled={disabled} />
              <MainStatSelector discsBySlot={discsBySlot} disabled={disabled} />
              <Button
                disabled={disabled}
                fullWidth
                startIcon={
                  optConfig.useEquipped ? (
                    <CheckBoxIcon />
                  ) : (
                    <CheckBoxOutlineBlankIcon />
                  )
                }
                onClick={() =>
                  database.optConfigs.set(optConfigId, {
                    useEquipped: !optConfig.useEquipped,
                  })
                }
                color={optConfig.useEquipped ? 'success' : 'secondary'}
              >
                Use equipped Discs
              </Button>
              <Button
                disabled={disabled}
                fullWidth
                startIcon={
                  optConfig.allowRainbow ? (
                    <CheckBoxIcon />
                  ) : (
                    <CheckBoxOutlineBlankIcon />
                  )
                }
                onClick={() =>
                  database.optConfigs.set(optConfigId, {
                    allowRainbow: !optConfig.allowRainbow,
                  })
                }
                color={optConfig.allowRainbow ? 'success' : 'secondary'}
              >
                {t('allowRainbow')}
              </Button>
              <Typography
                variant="body2"
                sx={{
                  color: 'text.secondary',
                }}
              >
                {t('allowRainbowDesc')}
              </Typography>
              <DiscSetFilter discBySlot={discsBySlot} />
            </Stack>
          </Suspense>
        </CardContent>
      </CardThemed>
    </ModalWrapper>
  )
}

function MainStatSelector({
  discsBySlot,
  disabled,
}: {
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
  disabled?: boolean
}) {
  const { database } = useDatabaseContext()
  const { optConfigId, optConfig } = useContext(OptConfigContext)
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
        {discSlotToMainStatKeys[slotKey].map((key) => (
          <Button
            disabled={disabled}
            key={key}
            variant={keysMap[slotKey].includes(key) ? 'contained' : 'outlined'}
            onClick={() =>
              funcMap[slotKey](mainKeysHandler([...keysMap[slotKey]], key))
            }
          >
            <StatDisplay statKey={key} showPercent />
          </Button>
        ))}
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
